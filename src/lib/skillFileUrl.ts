/**
 * Client-safe URL helpers for Vaultzet Direct Skill File downloads.
 * Kept free of Node built-ins (fs/os/path/crypto) so shared modules like
 * driveResolver.ts can be bundled safely.
 */

export function isValidSkillFileId(fileId: string | null | undefined): boolean {
  return Boolean(fileId && /^sf_[a-f0-9]{16,32}$/i.test(String(fileId).trim()));
}

export function extractSkillFileId(rawUrl: string | null | undefined): string | null {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;

  if (clean.toLowerCase().startsWith('vaultzet-skill://')) {
    const candidate = clean.slice('vaultzet-skill://'.length).split(/[/?#]/)[0]?.trim() || '';
    return isValidSkillFileId(candidate) ? candidate : null;
  }

  if (clean.includes('/api/orders/download') && clean.includes('fileId=')) {
    try {
      const parsed = new URL(clean, 'https://www.vaultzet.shop');
      const candidate = parsed.searchParams.get('fileId')?.trim() || '';
      return isValidSkillFileId(candidate) ? candidate : null;
    } catch {
      return null;
    }
  }

  return null;
}

export function isDirectSkillDownloadUrl(rawUrl: string | null | undefined): boolean {
  return Boolean(extractSkillFileId(rawUrl));
}

export function buildSignedSkillDownloadUrl(params: {
  fileId: string;
  orderId: string;
  token: string;
  siteUrl?: string;
}): string {
  const base = (
    params.siteUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://www.vaultzet.shop'
  ).replace(/\/+$/, '');
  return `${base}/api/orders/download?fileId=${encodeURIComponent(
    params.fileId
  )}&orderId=${encodeURIComponent(params.orderId)}&token=${encodeURIComponent(params.token)}`;
}

export interface OrderDeliveryFile {
  id?: string;
  name: string;
  file_url: string;
}

export interface ClassifiedOrderFiles {
  skillFiles: OrderDeliveryFile[];
  tutorialFiles: OrderDeliveryFile[];
  otherFiles: OrderDeliveryFile[];
  primarySkillFile: OrderDeliveryFile | null;
  primaryTutorialFile: OrderDeliveryFile | null;
  hasDirectSkillFile: boolean;
}

const VIDEO_TUTORIAL_HOST_REGEX =
  /(?:^https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com|youtu\.be|vimeo\.com|loom\.com|dailymotion\.com|tella\.tv|drive\.google\.com\/file\/)/i;
const VIDEO_FILE_EXT_REGEX = /\.(?:mp4|mov|webm|m4v)(?:[?#].*)?$/i;
const TUTORIAL_NAME_REGEX =
  /\b(?:tutorial|video|how\s*to|walkthrough|watch|setup\s*guide|install\s*guide|demo|training)\b/i;

export function isTutorialFileEntry(
  file: { name?: string; file_url?: string; url?: string },
  hasSiblingDirectSkillFile = false
): boolean {
  const url = String(file?.file_url || file?.url || '').trim();
  if (!url) return false;
  if (isDirectSkillDownloadUrl(url)) return false;

  const name = String(file?.name || '').trim();
  if (TUTORIAL_NAME_REGEX.test(name)) return true;
  if (VIDEO_FILE_EXT_REGEX.test(url)) return true;
  if (VIDEO_TUTORIAL_HOST_REGEX.test(url)) {
    // Google Drive /file/ is treated as a video tutorial when paired with a direct skill file or named like a tutorial/video
    if (/drive\.google\.com\/file\//i.test(url)) {
      return hasSiblingDirectSkillFile || TUTORIAL_NAME_REGEX.test(name);
    }
    return true;
  }

  // If this product already has a direct uploaded skill file, any accompanying external http(s) link
  // is a video tutorial / setup guide link rather than the downloadable skill archive.
  if (hasSiblingDirectSkillFile && /^https?:\/\//i.test(url)) {
    return true;
  }

  return false;
}

export function sortFilesDirectSkillFirst<T extends { file_url?: string; url?: string }>(
  files: T[]
): T[] {
  if (!Array.isArray(files) || files.length <= 1) return Array.isArray(files) ? [...files] : [];
  const direct: T[] = [];
  const rest: T[] = [];
  for (const f of files) {
    if (isDirectSkillDownloadUrl(f?.file_url || f?.url)) {
      direct.push(f);
    } else {
      rest.push(f);
    }
  }
  return [...direct, ...rest];
}

export function pickPrimaryDeliveryUrl(
  files: Array<{ file_url?: string; url?: string }>,
  fallbackUrl?: string | null
): string {
  const directInFiles = Array.isArray(files)
    ? files.find((f) => isDirectSkillDownloadUrl(f?.file_url || f?.url))
    : undefined;
  if (directInFiles) {
    return String(directInFiles.file_url || directInFiles.url || '').trim();
  }
  const cleanFallback = String(fallbackUrl || '').trim();
  if (isDirectSkillDownloadUrl(cleanFallback)) {
    return cleanFallback;
  }
  const firstFileUrl = String(files?.[0]?.file_url || files?.[0]?.url || '').trim();
  return firstFileUrl || cleanFallback;
}

export function classifyOrderItemFiles(item: {
  title?: string;
  name?: string;
  googleDriveLink?: string;
  driveLink?: string;
  files?: Array<{ id?: string; name?: string; file_url?: string; url?: string }>;
}): ClassifiedOrderFiles {
  const seen = new Set<string>();
  const collected: OrderDeliveryFile[] = [];

  const pushEntry = (raw: { id?: string; name?: string; file_url?: string; url?: string }, idx: number) => {
    const cleanUrl = String(raw?.file_url || raw?.url || '').trim();
    if (!cleanUrl || cleanUrl.includes('/my-order')) return;
    if (seen.has(cleanUrl)) return;
    seen.add(cleanUrl);
    collected.push({
      id: raw?.id || `file-${idx + 1}`,
      name: String(raw?.name || item?.title || item?.name || `File #${idx + 1}`).trim(),
      file_url: cleanUrl,
    });
  };

  if (Array.isArray(item?.files)) {
    item.files.forEach((f, idx) => pushEntry(f, idx));
  }

  const primaryFallback = String(item?.googleDriveLink || item?.driveLink || '').trim();
  if (primaryFallback) {
    pushEntry(
      {
        id: 'primary',
        name: String(item?.title || item?.name || 'Download File').trim(),
        file_url: primaryFallback,
      },
      collected.length
    );
  }

  const skillFiles: OrderDeliveryFile[] = [];
  const nonSkillFiles: OrderDeliveryFile[] = [];

  for (const entry of collected) {
    if (isDirectSkillDownloadUrl(entry.file_url)) {
      skillFiles.push(entry);
    } else {
      nonSkillFiles.push(entry);
    }
  }

  const hasDirectSkillFile = skillFiles.length > 0;
  const tutorialFiles: OrderDeliveryFile[] = [];
  const otherFiles: OrderDeliveryFile[] = [];

  for (const entry of nonSkillFiles) {
    if (isTutorialFileEntry(entry, hasDirectSkillFile)) {
      tutorialFiles.push(entry);
    } else {
      otherFiles.push(entry);
    }
  }

  return {
    skillFiles,
    tutorialFiles,
    otherFiles,
    primarySkillFile: skillFiles[0] || null,
    primaryTutorialFile: tutorialFiles[0] || null,
    hasDirectSkillFile,
  };
}
