const MAX_IMAGE_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB max per image
const AUTO_OPTIMIZE_THRESHOLD_BYTES = 300 * 1024; // Compress images > 300 KB into fast WebP (~100 KB)
const MAX_VIDEO_PREVIEW_BYTES = 100 * 1024 * 1024; // 100 MB max per preview video or GIF
export const STORE_QUOTA_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB total store quota
const CHUNK_THRESHOLD_BYTES = 3 * 1024 * 1024; // Files > 3 MB use parallel chunked upload
const CHUNK_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB chunks saturate uplink and avoid CDN buffering stalls
const CHUNK_CONCURRENCY = 4;

const ALLOWED_VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg', 'gif']);
const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
  'application/ogg',
  'image/gif',
]);

export interface HostingerUploadProgress {
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  mbPerSec?: number;
  phase?: 'uploading' | 'finalizing';
}

export interface HostingerUploadResult {
  url: string;
  path?: string;
  size?: number;
  filename?: string;
  provider?: string;
}

export interface HostingerStorageStatus {
  configured: boolean;
  connected: boolean;
  authError?: boolean;
  host?: string;
  freeSpaceMb?: number | null;
  usedBytes?: number;
  quotaBytes?: number;
  remainingBytes?: number;
  usedPercent?: number;
  imageBytes?: number;
  imageCount?: number;
  videoBytes?: number;
  videoCount?: number;
  fileCount?: number;
  limitReached?: boolean;
  maxImageMb?: number;
  maxVideoMb?: number;
  message?: string;
  error?: string;
}

function emitStorageUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('storage:updated'));
  }
}

interface CachedUploadToken {
  endpoint: string;
  publicBaseUrl: string;
  uploadToken: string;
  uploadExp: number;
  folder: string;
  kind: 'image' | 'video';
}

const uploadTokenCache = new Map<string, CachedUploadToken>();

function getStoreApiBaseUrl(): string {
  const configured = (import.meta as any).env?.VITE_STORE_API_URL;
  if (configured && String(configured).trim()) {
    return String(configured).trim().replace(/\/+$/, '');
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return 'http://localhost:3000';
  }
  return 'https://www.vaultzet.shop';
}

function getAuthHeadersWithoutContentType(): Record<string, string> {
  const headers: Record<string, string> = {
    'x-vaultzet-portal': '1',
  };

  if (typeof window !== 'undefined') {
    const cached = (window.localStorage.getItem('vaultzet_admin_key_cache') || '').trim();
    const portalKey = (window.localStorage.getItem('rb_portal_api_key') || '').trim();

    const isUsable = (val: string) => {
      if (!val || !val.startsWith('vz_sess.')) return false;
      const expUnix = Number(val.split('.')[1]);
      return Number.isFinite(expUnix) && expUnix > Math.floor(Date.now() / 1000) + 30;
    };

    const resolved = isUsable(cached)
      ? cached
      : isUsable(portalKey)
        ? portalKey
        : '';
    if (resolved) {
      headers['x-admin-key'] = resolved;
    }
  }

  return headers;
}

function hasFreshSessionTokenInStorage(): boolean {
  if (typeof window === 'undefined') return false;
  const cached = (window.localStorage.getItem('vaultzet_admin_key_cache') || '').trim();
  const portalKey = (window.localStorage.getItem('rb_portal_api_key') || '').trim();
  const minValidUntil = Math.floor(Date.now() / 1000) + 120;

  for (const val of [cached, portalKey]) {
    if (val.startsWith('vz_sess.')) {
      const expUnix = Number(val.split('.')[1]);
      if (Number.isFinite(expUnix) && expUnix > minValidUntil) {
        return true;
      }
    }
  }
  return false;
}

async function ensureValidAuthHeaders(): Promise<Record<string, string>> {
  if (!hasFreshSessionTokenInStorage()) {
    const { portalApi } = await import('../api/client');
    await portalApi.ensureFreshAdminSession().catch(() => null);
  }
  return getAuthHeadersWithoutContentType();
}

function notifyUnauthorizedIfNeeded(status: number): void {
  if ((status === 401 || status === 403) && typeof window !== 'undefined') {
    uploadTokenCache.clear();
    window.dispatchEvent(new Event('portal:unauthorized'));
  }
}

async function optimizeOversizedImage(file: File): Promise<File> {
  if (
    typeof document === 'undefined' ||
    file.type === 'image/gif' ||
    file.size <= AUTO_OPTIMIZE_THRESHOLD_BYTES
  ) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    let sourceWidth = 1200;
    let sourceHeight = 1200;
    let drawSource: CanvasImageSource;

    if (typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(file);
      sourceWidth = bmp.width || 1200;
      sourceHeight = bmp.height || 1200;
      drawSource = bmp;
    } else {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not decode image for optimization.'));
        el.src = objectUrl;
      });
      sourceWidth = img.naturalWidth || 1200;
      sourceHeight = img.naturalHeight || 1200;
      drawSource = img;
    }

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(drawSource, 0, 0, width, height);

    if (typeof ImageBitmap !== 'undefined' && drawSource instanceof ImageBitmap) {
      drawSource.close();
    }

    const baseName = (file.name || 'bundle').replace(/\.[^/.]+$/, '');
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.84)
    );
    if (blob && blob.size > 0 && blob.size < file.size) {
      return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    }
    return file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function validatePreviewVideoFile(file: File): string | null {
  if (!file) return 'No video or GIF file selected.';
  if (file.size <= 0) return `"${file.name}" is empty.`;
  if (file.size > MAX_VIDEO_PREVIEW_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return `"${file.name}" is ${sizeMb} MB — maximum allowed video/GIF preview size is 100 MB.`;
  }

  const mime = (file.type || '').toLowerCase();
  const extMatch = (file.name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch?.[1] || '';

  const validMime =
    !mime ||
    mime === 'application/octet-stream' ||
    ALLOWED_VIDEO_MIME_TYPES.has(mime);
  const validExt = !ext || ALLOWED_VIDEO_EXTENSIONS.has(ext);

  if (!validMime || !validExt || (!mime && !ext)) {
    return `"${file.name}" is not allowed. Only Video (MP4, WebM, MOV, M4V, OGV) or GIF format is permitted.`;
  }

  return null;
}

function generateUploadIdHex(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(12);
    crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

function appendEndpointAction(endpoint: string, actionName: string): string {
  const sep = endpoint.includes('?') ? '&' : '?';
  return `${endpoint}${sep}action=${encodeURIComponent(actionName)}`;
}

function postFormDataWithProgress(params: {
  url: string;
  formData: FormData;
  headers?: Record<string, string>;
  timeoutMs?: number;
  onLoadedBytes?: (loaded: number) => void;
}): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', params.url, true);

    if (params.headers) {
      for (const [k, v] of Object.entries(params.headers)) {
        xhr.setRequestHeader(k, v);
      }
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        params.onLoadedBytes?.(ev.loaded);
      }
    };

    xhr.onload = () => {
      let parsed: any = null;
      try {
        parsed = JSON.parse(xhr.responseText || 'null');
      } catch {
        parsed = null;
      }
      resolve({ status: xhr.status, json: parsed });
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading to Hostinger storage.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Upload timed out. Please retry with a stable connection.'));
    };

    xhr.timeout = params.timeoutMs ?? 120_000;
    xhr.send(params.formData);
  });
}

async function getSignedUploadToken(
  kind: 'image' | 'video',
  folder: string,
  fileSize: number,
  authHeaders: Record<string, string>
): Promise<CachedUploadToken | null> {
  const apiBase = getStoreApiBaseUrl();
  const tokenRes = await fetch(
    `${apiBase}/api/admin/media?action=upload-token&kind=${encodeURIComponent(
      kind
    )}&folder=${encodeURIComponent(folder)}&fileSize=${encodeURIComponent(String(fileSize || 0))}`,
    {
      method: 'GET',
      headers: authHeaders,
    }
  );

  if (tokenRes.status === 401 || tokenRes.status === 403 || tokenRes.status === 413 || tokenRes.status === 507) {
    const errJson = await tokenRes.json().catch(() => null);
    if (tokenRes.status === 401 || tokenRes.status === 403) {
      notifyUnauthorizedIfNeeded(tokenRes.status);
    }
    throw new Error(
      errJson?.error || `Upload rejected by server quota/auth check (HTTP ${tokenRes.status}).`
    );
  }

  const tokenJson = await tokenRes.json().catch(() => null);
  if (tokenRes.ok && tokenJson?.uploadToken && tokenJson?.uploadExp && tokenJson?.endpoint) {
    const entry: CachedUploadToken = {
      endpoint: String(tokenJson.endpoint),
      publicBaseUrl: String(tokenJson.publicBaseUrl || '').trim().replace(/\/+$/, ''),
      uploadToken: String(tokenJson.uploadToken),
      uploadExp: Number(tokenJson.uploadExp),
      folder: String(tokenJson.folder || folder),
      kind: tokenJson.kind === 'video' ? 'video' : 'image',
    };
    uploadTokenCache.set(`${kind}:${folder}`, entry);
    return entry;
  }

  return null;
}

function resolveFinalMediaUrl(publicBaseUrl: string, rawJson: any): string {
  if (publicBaseUrl && rawJson?.path) {
    return `${publicBaseUrl}/${String(rawJson.path).replace(/^\/+/, '')}`;
  }
  return String(rawJson?.url || '');
}

async function uploadFileInParallelChunks(params: {
  file: File;
  token: CachedUploadToken;
  nameHint: string;
  onProgress?: (info: HostingerUploadProgress) => void;
}): Promise<HostingerUploadResult> {
  const totalBytes = params.file.size;
  const totalChunks = Math.ceil(totalBytes / CHUNK_SIZE_BYTES);
  const uploadId = generateUploadIdHex();
  const startedAt = performance.now();

  const loadedPerChunk = new Array<number>(totalChunks).fill(0);
  const chunkTargetBytes = new Array<number>(totalChunks).fill(0);
  for (let i = 0; i < totalChunks; i++) {
    const start = i * CHUNK_SIZE_BYTES;
    const end = Math.min(totalBytes, start + CHUNK_SIZE_BYTES);
    chunkTargetBytes[i] = end - start;
  }

  const emitProgress = (phase: 'uploading' | 'finalizing' = 'uploading') => {
    const totalLoaded = Math.min(
      totalBytes,
      loadedPerChunk.reduce((sum, n) => sum + n, 0)
    );
    const elapsedSec = Math.max(0.2, (performance.now() - startedAt) / 1000);
    const mbPerSec = Number(((totalLoaded / (1024 * 1024)) / elapsedSec).toFixed(1));
    const rawPct = totalBytes > 0 ? Math.round((totalLoaded / totalBytes) * 97) : 1;
    const percent = phase === 'finalizing' ? 99 : Math.min(98, Math.max(1, rawPct));
    params.onProgress?.({
      percent,
      loadedBytes: totalLoaded,
      totalBytes,
      mbPerSec,
      phase,
    });
  };

  let cursor = 0;
  const chunkUploadUrl = appendEndpointAction(params.token.endpoint, 'chunk-upload');

  const uploadOneChunk = async (chunkIndex: number): Promise<void> => {
    const start = chunkIndex * CHUNK_SIZE_BYTES;
    const end = Math.min(totalBytes, start + CHUNK_SIZE_BYTES);
    const slice = params.file.slice(start, end);

    let lastErr: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const fd = new FormData();
        fd.append('chunk', slice, `${params.file.name || 'clip'}.part${chunkIndex}`);
        fd.append('uploadId', uploadId);
        fd.append('chunkIndex', String(chunkIndex));
        fd.append('totalChunks', String(totalChunks));
        fd.append('totalSize', String(totalBytes));
        fd.append('folder', params.token.folder);
        fd.append('kind', params.token.kind);
        fd.append('upload_token', params.token.uploadToken);
        fd.append('upload_exp', String(params.token.uploadExp));

        const res = await postFormDataWithProgress({
          url: chunkUploadUrl,
          formData: fd,
          timeoutMs: 60_000,
          onLoadedBytes: (loaded) => {
            loadedPerChunk[chunkIndex] = Math.min(chunkTargetBytes[chunkIndex], loaded);
            emitProgress('uploading');
          },
        });

        if (res.status >= 200 && res.status < 300 && res.json?.ok) {
          loadedPerChunk[chunkIndex] = chunkTargetBytes[chunkIndex];
          emitProgress('uploading');
          return;
        }

        if (res.status === 401 || res.status === 400 || res.status === 413 || res.status === 415) {
          throw new Error(String(res.json?.error || `Chunk #${chunkIndex + 1} rejected (HTTP ${res.status}).`));
        }
        lastErr = new Error(String(res.json?.error || `Chunk HTTP ${res.status}`));
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || '');
        if (!msg.includes('Network error') && !msg.includes('timed out') && !msg.includes('Chunk HTTP 5')) {
          throw err;
        }
      }
    }
    throw lastErr || new Error(`Failed uploading chunk ${chunkIndex + 1}/${totalChunks}`);
  };

  const workers = Array.from({ length: Math.min(CHUNK_CONCURRENCY, totalChunks) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= totalChunks) break;
      await uploadOneChunk(idx);
    }
  });

  await Promise.all(workers);
  emitProgress('finalizing');

  // Finalize and validate assembled file on Hostinger NVMe
  const finalizeFd = new FormData();
  finalizeFd.append('uploadId', uploadId);
  finalizeFd.append('totalChunks', String(totalChunks));
  finalizeFd.append('origName', params.file.name || 'preview.mp4');
  finalizeFd.append('folder', params.token.folder);
  finalizeFd.append('kind', params.token.kind);
  finalizeFd.append('nameHint', params.nameHint);
  finalizeFd.append('upload_token', params.token.uploadToken);
  finalizeFd.append('upload_exp', String(params.token.uploadExp));

  const finalizeRes = await postFormDataWithProgress({
    url: appendEndpointAction(params.token.endpoint, 'chunk-finalize'),
    formData: finalizeFd,
    timeoutMs: 45_000,
  });

  if (finalizeRes.status < 200 || finalizeRes.status >= 300 || !finalizeRes.json?.ok || !finalizeRes.json?.url) {
    throw new Error(
      String(finalizeRes.json?.error || `Failed finalizing upload on Hostinger (HTTP ${finalizeRes.status}).`)
    );
  }

  params.onProgress?.({
    percent: 100,
    loadedBytes: totalBytes,
    totalBytes,
    phase: 'finalizing',
  });

  return {
    url: resolveFinalMediaUrl(params.token.publicBaseUrl, finalizeRes.json),
    path: finalizeRes.json.path ? String(finalizeRes.json.path) : undefined,
    size: typeof finalizeRes.json.size === 'number' ? finalizeRes.json.size : totalBytes,
    filename: finalizeRes.json.filename ? String(finalizeRes.json.filename) : params.file.name,
    provider: 'hostinger',
  };
}

async function uploadMediaWithSignedDirectOrProxy(params: {
  file: File;
  kind: 'image' | 'video';
  folder: string;
  nameHint: string;
  onProgress?: (info: HostingerUploadProgress) => void;
}): Promise<HostingerUploadResult> {
  const apiBase = getStoreApiBaseUrl();
  const authHeaders = await ensureValidAuthHeaders();
  const totalBytes = params.file.size;
  const startedAt = performance.now();

  const emitSingleProgress = (loaded: number) => {
    const elapsedSec = Math.max(0.15, (performance.now() - startedAt) / 1000);
    const mbPerSec = Number(((loaded / (1024 * 1024)) / elapsedSec).toFixed(1));
    const percent = totalBytes > 0 ? Math.min(99, Math.max(1, Math.round((loaded / totalBytes) * 100))) : 50;
    params.onProgress?.({
      percent,
      loadedBytes: loaded,
      totalBytes,
      mbPerSec,
      phase: 'uploading',
    });
  };

  // 1. Direct upload to Hostinger PHP NVMe (chunked in parallel when > 3 MB)
  try {
    const token = await getSignedUploadToken(params.kind, params.folder, totalBytes, authHeaders);
    if (token) {
      if (params.kind === 'video' && totalBytes > CHUNK_THRESHOLD_BYTES) {
        try {
          return await uploadFileInParallelChunks({
            file: params.file,
            token,
            nameHint: params.nameHint,
            onProgress: params.onProgress,
          });
        } catch (chunkErr: any) {
          const msg = String(chunkErr?.message || '');
          // If PHP endpoint doesn't have chunk actions yet (405/missing), gracefully fall through to single POST
          if (!msg.includes('Network error') && !msg.includes('Missing uploaded media file')) {
            throw chunkErr;
          }
        }
      }

      const directForm = new FormData();
      directForm.append(
        'file',
        params.file,
        params.file.name || (params.kind === 'video' ? 'preview.mp4' : 'bundle-image.webp')
      );
      directForm.append('folder', token.folder);
      directForm.append('kind', token.kind);
      directForm.append('nameHint', params.nameHint);
      directForm.append('upload_token', token.uploadToken);
      directForm.append('upload_exp', String(token.uploadExp));

      try {
        const directRes = await postFormDataWithProgress({
          url: token.endpoint,
          formData: directForm,
          timeoutMs: 120_000,
          onLoadedBytes: emitSingleProgress,
        });

        if (directRes.status >= 200 && directRes.status < 300 && directRes.json?.ok && directRes.json?.url) {
          params.onProgress?.({
            percent: 100,
            loadedBytes: totalBytes,
            totalBytes,
            phase: 'finalizing',
          });
          return {
            url: resolveFinalMediaUrl(token.publicBaseUrl, directRes.json),
            path: directRes.json.path ? String(directRes.json.path) : undefined,
            size: typeof directRes.json.size === 'number' ? directRes.json.size : totalBytes,
            filename: directRes.json.filename ? String(directRes.json.filename) : params.file.name,
            provider: 'hostinger',
          };
        }

        if (directRes.status >= 400 && directRes.json?.error) {
          throw new Error(String(directRes.json.error));
        }
      } catch (directErr: any) {
        const msg = String(directErr?.message || '');
        if (!msg.includes('Network error while uploading')) {
          throw directErr;
        }
      }
    }
  } catch (preErr: any) {
    const msg = String(preErr?.message || '');
    if (
      msg.includes('Unauthorized') ||
      msg.includes('100 MB') ||
      msg.includes('10 MB') ||
      msg.includes('5 GB') ||
      msg.includes('quota') ||
      msg.includes('exceeds') ||
      msg.includes('Only Video') ||
      msg.includes('failed binary') ||
      msg.includes('php')
    ) {
      throw preErr;
    }
  }

  // 2. Fallback: Upload via Storefront /api/admin/media proxy
  const proxyForm = new FormData();
  proxyForm.append(
    'file',
    params.file,
    params.file.name || (params.kind === 'video' ? 'preview.mp4' : 'bundle-image.webp')
  );
  proxyForm.append('folder', params.folder);
  proxyForm.append('kind', params.kind);
  proxyForm.append('nameHint', params.nameHint);

  const proxyRes = await postFormDataWithProgress({
    url: `${apiBase}/api/admin/media`,
    formData: proxyForm,
    headers: authHeaders,
    timeoutMs: 180_000,
    onLoadedBytes: emitSingleProgress,
  });

  if (proxyRes.status === 401 || proxyRes.status === 403) {
    notifyUnauthorizedIfNeeded(proxyRes.status);
  }

  if (
    proxyRes.status < 200 ||
    proxyRes.status >= 300 ||
    !proxyRes.json?.success ||
    !proxyRes.json?.url
  ) {
    throw new Error(
      proxyRes.json?.error || `Hostinger upload failed (HTTP ${proxyRes.status}).`
    );
  }

  params.onProgress?.({
    percent: 100,
    loadedBytes: totalBytes,
    totalBytes,
    phase: 'finalizing',
  });
  return {
    url: String(proxyRes.json.url),
    path: proxyRes.json.path ? String(proxyRes.json.path) : undefined,
    size: typeof proxyRes.json.size === 'number' ? proxyRes.json.size : totalBytes,
    filename: proxyRes.json.filename ? String(proxyRes.json.filename) : params.file.name,
    provider: 'hostinger',
  };
}

export async function checkHostingerStorageStatus(): Promise<HostingerStorageStatus> {
  try {
    const authHeaders = await ensureValidAuthHeaders();
    const res = await fetch(`${getStoreApiBaseUrl()}/api/admin/media?check=1`, {
      method: 'GET',
      headers: authHeaders,
    });
    const json = await res.json().catch(() => null);
    if (res.status === 401 || res.status === 403) {
      notifyUnauthorizedIfNeeded(res.status);
      return {
        configured: false,
        connected: false,
        authError: true,
        error:
          json?.error ||
          'Unauthorized admin session. Please log out and sign in again with Storefront ADMIN_PASSWORD.',
      };
    }
    if (!res.ok || !json) {
      return {
        configured: false,
        connected: false,
        error: json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      configured: Boolean(json.configured),
      connected: Boolean(json.connected),
      host: json.host,
      freeSpaceMb: json.freeSpaceMb ?? null,
      usedBytes: json.usedBytes ?? 0,
      quotaBytes: json.quotaBytes ?? STORE_QUOTA_BYTES,
      remainingBytes: json.remainingBytes ?? STORE_QUOTA_BYTES,
      usedPercent: json.usedPercent ?? 0,
      imageBytes: json.imageBytes ?? 0,
      imageCount: json.imageCount ?? 0,
      videoBytes: json.videoBytes ?? 0,
      videoCount: json.videoCount ?? 0,
      fileCount: json.fileCount ?? 0,
      limitReached: Boolean(json.limitReached),
      maxImageMb: json.maxImageMb ?? 10,
      maxVideoMb: json.maxVideoMb ?? 100,
      message: json.message,
      error: json.error,
    };
  } catch (err: any) {
    return {
      configured: false,
      connected: false,
      error: err?.message || 'Unable to verify Hostinger storage status.',
    };
  }
}

/**
 * Uploads a single image file to Hostinger NVMe Storage (auto-optimized to crisp WebP).
 * Files persist permanently on Hostinger and are never auto-deleted.
 */
export async function uploadImageToHostinger(
  file: File,
  options?: {
    folder?: string;
    nameHint?: string;
    onProgress?: (percent: number) => void;
  }
): Promise<HostingerUploadResult> {
  if (!file) {
    throw new Error('No image file selected.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error(`"${file.name}" exceeds 10 MB maximum upload limit.`);
  }

  const preparedFile = await optimizeOversizedImage(file);
  if (preparedFile.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error(
      `"${file.name}" is ${(preparedFile.size / (1024 * 1024)).toFixed(1)} MB (max 10 MB per image).`
    );
  }

  const uploaded = await uploadMediaWithSignedDirectOrProxy({
    file: preparedFile,
    kind: 'image',
    folder: options?.folder || 'products',
    nameHint: options?.nameHint || (file.name || 'bundle').replace(/\.[^/.]+$/, ''),
    onProgress: options?.onProgress ? (info) => options.onProgress?.(info.percent) : undefined,
  });
  emitStorageUpdated();
  return uploaded;
}

/**
 * Uploads a Product Video Preview (MP4, WebM, MOV, M4V, OGV, or GIF — max 50 MB)
 * using fast parallel chunking for files > 3 MB.
 */
export async function uploadPreviewVideoToHostinger(
  file: File,
  options?: {
    folder?: string;
    nameHint?: string;
    onProgress?: (info: HostingerUploadProgress) => void;
  }
): Promise<HostingerUploadResult> {
  const validationError = validatePreviewVideoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const uploaded = await uploadMediaWithSignedDirectOrProxy({
    file,
    kind: 'video',
    folder: options?.folder || 'product-videos',
    nameHint: options?.nameHint || (file.name || 'preview').replace(/\.[^/.]+$/, ''),
    onProgress: options?.onProgress,
  });
  emitStorageUpdated();
  return uploaded;
}

/**
 * Uploads multiple product mockup images concurrently (3x speed) with live progress tracking.
 */
export async function uploadMultipleImagesToHostinger(
  files: FileList | File[],
  onProgress?: (completed: number, total: number) => void,
  options?: { folder?: string; nameHint?: string }
): Promise<HostingerUploadResult[]> {
  const fileArray = Array.from(files || []);
  if (fileArray.length === 0) return [];

  const results = new Array<HostingerUploadResult>(fileArray.length);
  let nextIdx = 0;
  let completed = 0;

  const workers = Array.from({ length: Math.min(3, fileArray.length) }, async () => {
    while (true) {
      const i = nextIdx++;
      if (i >= fileArray.length) break;
      results[i] = await uploadImageToHostinger(fileArray[i], options);
      completed += 1;
      onProgress?.(completed, fileArray.length);
    }
  });

  await Promise.all(workers);
  return results;
}

/**
 * Explicitly deletes a deleted product's Hostinger-stored media when deleted from Admin Panel.
 */
export async function deleteProductMediaFromHostinger(params: {
  productId: string;
  slug?: string;
  urls: string[];
}): Promise<void> {
  const uniqueUrls = Array.from(
    new Set((params.urls || []).map((u) => String(u || '').trim()).filter(Boolean))
  );
  if (!params.productId || uniqueUrls.length === 0) return;

  try {
    const authHeaders = await ensureValidAuthHeaders();
    await fetch(`${getStoreApiBaseUrl()}/api/admin/media`, {
      method: 'DELETE',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        explicitProductDelete: true,
        productId: params.productId,
        slug: params.slug || '',
        urls: uniqueUrls,
      }),
    });
    emitStorageUpdated();
  } catch (err) {
    console.warn('[HostingerMedia] Cleanup after product deletion skipped:', err);
  }
}

export interface UploadedSkillFileResult {
  fileId: string;
  fileName: string;
  sizeBytes: number;
  contentType: string;
  uploadedAt: string;
  internalUrl: string;
}

export function extractSkillFileIdFromUrl(rawUrl?: string | null): string | null {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;
  if (clean.toLowerCase().startsWith('vaultzet-skill://')) {
    const id = clean.slice('vaultzet-skill://'.length).split(/[/?#]/)[0]?.trim() || '';
    return /^sf_[a-f0-9]{16,32}$/i.test(id) ? id : null;
  }
  return null;
}

/**
 * Uploads a private downloadable Skill File (.zip, .skill, .pdf, .md, etc. up to 50 MB)
 * directly to Vaultzet's secure server storage (no Google Drive link needed).
 */
export async function uploadSkillFileToServer(
  file: File,
  options?: {
    productId?: string;
    productSlug?: string;
    onProgress?: (percent: number) => void;
  }
): Promise<UploadedSkillFileResult> {
  if (!file || file.size <= 0) {
    throw new Error('Please choose a non-empty skill file.');
  }
  const maxBytes = 50 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`File is ${(file.size / (1024 * 1024)).toFixed(1)} MB — max allowed is 50 MB.`);
  }

  const authHeaders = await ensureValidAuthHeaders();
  const url = `${getStoreApiBaseUrl()}/api/admin/skill-files`;

  const formData = new FormData();
  formData.append('file', file, file.name);
  if (options?.productId) formData.append('productId', options.productId);
  if (options?.productSlug) formData.append('productSlug', options.productSlug);

  return new Promise<UploadedSkillFileResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    for (const [k, v] of Object.entries(authHeaders)) {
      xhr.setRequestHeader(k, v);
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        options?.onProgress?.(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onerror = () => reject(new Error('Network error uploading skill file. Please retry.'));
    xhr.onabort = () => reject(new Error('Skill file upload was cancelled.'));
    xhr.onload = () => {
      let json: any = null;
      try {
        json = JSON.parse(xhr.responseText || '{}');
      } catch {}

      if (xhr.status === 401 || xhr.status === 403) {
        notifyUnauthorizedIfNeeded(xhr.status);
        reject(new Error(json?.error || 'Admin session expired. Please sign in again.'));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300 || !json?.success || !json?.internalUrl) {
        reject(new Error(json?.error || `Skill file upload failed (HTTP ${xhr.status}).`));
        return;
      }

      options?.onProgress?.(100);
      resolve({
        fileId: String(json.fileId),
        fileName: String(json.fileName || file.name),
        sizeBytes: Number(json.sizeBytes || file.size),
        contentType: String(json.contentType || file.type || 'application/octet-stream'),
        uploadedAt: String(json.uploadedAt || new Date().toISOString()),
        internalUrl: String(json.internalUrl),
      });
    };

    xhr.send(formData);
  });
}

/**
 * Triggers an authenticated admin test download of an uploaded private Skill File.
 */
export async function downloadAdminSkillFile(fileId: string, fallbackName?: string): Promise<void> {
  const authHeaders = await ensureValidAuthHeaders();
  const res = await fetch(
    `${getStoreApiBaseUrl()}/api/admin/skill-files?fileId=${encodeURIComponent(fileId)}`,
    {
      method: 'GET',
      headers: authHeaders,
    }
  );
  if (res.status === 401 || res.status === 403) {
    notifyUnauthorizedIfNeeded(res.status);
    throw new Error('Admin session expired. Please log in again.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `Download test failed (HTTP ${res.status}).`);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fallbackName || `${fileId}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

/**
 * Deletes an uploaded private Skill File from the server.
 */
export async function deleteAdminSkillFile(fileId: string): Promise<void> {
  const authHeaders = await ensureValidAuthHeaders();
  await fetch(
    `${getStoreApiBaseUrl()}/api/admin/skill-files?fileId=${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: authHeaders,
    }
  ).catch(() => {});
}
