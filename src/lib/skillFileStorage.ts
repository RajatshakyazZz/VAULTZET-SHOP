import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  buildSignedSkillDownloadUrl,
  extractSkillFileId,
  isDirectSkillDownloadUrl,
  isValidSkillFileId,
} from '@/lib/skillFileUrl';

export {
  buildSignedSkillDownloadUrl,
  extractSkillFileId,
  isDirectSkillDownloadUrl,
  isValidSkillFileId,
};

export const MAX_SKILL_FILE_BYTES = 50 * 1024 * 1024; // 50 MB max per skill file

const BLOCKED_EXTENSIONS = new Set([
  'php',
  'phtml',
  'phar',
  'exe',
  'msi',
  'bat',
  'cmd',
  'com',
  'scr',
  'sh',
  'bash',
  'zsh',
  'dll',
  'so',
  'dylib',
  'js',
  'mjs',
  'cjs',
  'html',
  'htm',
  'svg',
  'jsp',
  'asp',
  'aspx',
]);

export interface SkillFileMeta {
  fileId: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
  productId?: string;
  productSlug?: string;
}

export function sanitizeSkillFileName(rawName: string): string {
  const base = path.basename(String(rawName || 'skill-file.zip').trim());
  const cleaned = base
    .replace(/[\r\n\t<>:"/\\|?*\x00-\x1f]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || 'skill-file.zip').slice(0, 140);
}

export function validateSkillUploadFile(name: string, sizeBytes: number): string | null {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return 'Uploaded file is empty.';
  }
  if (sizeBytes > MAX_SKILL_FILE_BYTES) {
    const mb = (sizeBytes / (1024 * 1024)).toFixed(1);
    return `File is ${mb} MB — maximum allowed skill file size is 50 MB.`;
  }
  const safeName = sanitizeSkillFileName(name);
  const extMatch = safeName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch?.[1] || '';
  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    return `Files with .${ext} extension are blocked for security. Upload .zip, .skill, .pdf, .md, or archive files.`;
  }
  return null;
}

function getCandidateStorageDirs(): string[] {
  const dirs: string[] = [];
  const envDir = (process.env.SKILL_FILES_DIR || '').trim();
  if (envDir) dirs.push(envDir);

  // Permanent home directory on Hostinger NVMe (survives git redeploys)
  try {
    const home = os.homedir();
    if (home && home !== '/' && home !== '/root') {
      dirs.push(path.join(home, '.vaultzet-skill-files'));
    }
  } catch {}

  // Fallback inside app .data directory
  dirs.push(path.join(process.cwd(), '.data', 'skill-files'));
  return dirs;
}

export function ensureSkillStorageDir(): string {
  for (const dir of getCandidateStorageDirs()) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
      fs.accessSync(dir, fs.constants.W_OK | fs.constants.R_OK);
      return dir;
    } catch {
      continue;
    }
  }
  throw new Error('Could not initialize writable server directory for skill files.');
}

function findExistingSkillFileDir(fileId: string): string | null {
  if (!isValidSkillFileId(fileId)) return null;
  for (const dir of getCandidateStorageDirs()) {
    try {
      const binPath = path.join(dir, `${fileId}.bin`);
      const metaPath = path.join(dir, `${fileId}.meta.json`);
      if (fs.existsSync(binPath) && fs.existsSync(metaPath)) {
        return dir;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export function saveSkillFile(params: {
  buffer: Buffer;
  originalName: string;
  contentType?: string;
  productId?: string;
  productSlug?: string;
}): SkillFileMeta & { internalUrl: string } {
  const safeName = sanitizeSkillFileName(params.originalName);
  const validationErr = validateSkillUploadFile(safeName, params.buffer.length);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const storageDir = ensureSkillStorageDir();
  const fileId = `sf_${crypto.randomBytes(12).toString('hex')}`;
  const binPath = path.join(storageDir, `${fileId}.bin`);
  const metaPath = path.join(storageDir, `${fileId}.meta.json`);

  const meta: SkillFileMeta = {
    fileId,
    originalName: safeName,
    contentType: (params.contentType || 'application/octet-stream').trim() || 'application/octet-stream',
    sizeBytes: params.buffer.length,
    uploadedAt: new Date().toISOString(),
    productId: params.productId ? String(params.productId).trim().slice(0, 100) : undefined,
    productSlug: params.productSlug ? String(params.productSlug).trim().slice(0, 120) : undefined,
  };

  fs.writeFileSync(binPath, params.buffer, { mode: 0o600 });
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), { encoding: 'utf8', mode: 0o600 });

  return {
    ...meta,
    internalUrl: `vaultzet-skill://${fileId}`,
  };
}

export function readSkillFileMeta(fileId: string): SkillFileMeta | null {
  if (!isValidSkillFileId(fileId)) return null;
  const dir = findExistingSkillFileDir(fileId);
  if (!dir) return null;
  try {
    const raw = fs.readFileSync(path.join(dir, `${fileId}.meta.json`), 'utf8');
    const parsed = JSON.parse(raw) as SkillFileMeta;
    if (!parsed || parsed.fileId !== fileId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readSkillFileWithMeta(
  fileId: string
): { meta: SkillFileMeta; buffer: Buffer } | null {
  if (!isValidSkillFileId(fileId)) return null;
  const dir = findExistingSkillFileDir(fileId);
  if (!dir) return null;
  try {
    const metaRaw = fs.readFileSync(path.join(dir, `${fileId}.meta.json`), 'utf8');
    const meta = JSON.parse(metaRaw) as SkillFileMeta;
    const buffer = fs.readFileSync(path.join(dir, `${fileId}.bin`));
    return { meta, buffer };
  } catch {
    return null;
  }
}

export function deleteSkillFile(fileId: string): boolean {
  if (!isValidSkillFileId(fileId)) return false;
  const dir = findExistingSkillFileDir(fileId);
  if (!dir) return false;
  let removed = false;
  for (const suffix of ['.bin', '.meta.json']) {
    const target = path.join(dir, `${fileId}${suffix}`);
    try {
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
        removed = true;
      }
    } catch {}
  }
  return removed;
}
