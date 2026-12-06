const MAX_IMAGE_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB max per image
const AUTO_OPTIMIZE_THRESHOLD_BYTES = 2 * 1024 * 1024; // Optimize large photos > 2 MB into WebP
const MAX_VIDEO_PREVIEW_BYTES = 50 * 1024 * 1024; // 50 MB max per preview video or GIF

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
  maxImageMb?: number;
  maxVideoMb?: number;
  message?: string;
  error?: string;
}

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
    const envPass = String((import.meta as any).env?.VITE_ADMIN_PASSWORD || '').trim();

    const isUsable = (val: string) => {
      if (!val || val === 'vaultzet_local_session' || val === 'vaultzet_admin_token') return false;
      if (val.startsWith('vz_sess.')) {
        const expUnix = Number(val.split('.')[1]);
        return Number.isFinite(expUnix) && expUnix > Math.floor(Date.now() / 1000) + 30;
      }
      return true;
    };

    const resolved = isUsable(cached)
      ? cached
      : isUsable(portalKey)
        ? portalKey
        : portalKey && envPass
          ? envPass
          : '';
    if (resolved) {
      headers['x-admin-key'] = resolved;
    }
  }

  return headers;
}

function notifyUnauthorizedIfNeeded(status: number): void {
  if ((status === 401 || status === 403) && typeof window !== 'undefined') {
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
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image for optimization.'));
      el.src = objectUrl;
    });

    const maxDim = 2000;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1200) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1200) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const baseName = (file.name || 'bundle').replace(/\.[^/.]+$/, '');
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.9)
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
    return `"${file.name}" is ${sizeMb} MB — maximum allowed video/GIF preview size is 50 MB.`;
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

function postFormDataWithProgress(params: {
  url: string;
  formData: FormData;
  headers?: Record<string, string>;
  onProgress?: (percent: number) => void;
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
        const pct = Math.min(99, Math.max(1, Math.round((ev.loaded / ev.total) * 100)));
        params.onProgress?.(pct);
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

    xhr.timeout = 180_000;
    xhr.send(params.formData);
  });
}

async function uploadMediaWithSignedDirectOrProxy(params: {
  file: File;
  kind: 'image' | 'video';
  folder: string;
  nameHint: string;
  onProgress?: (percent: number) => void;
}): Promise<HostingerUploadResult> {
  const { portalApi } = await import('../api/client');
  await portalApi.ensureFreshAdminSession().catch(() => null);

  const apiBase = getStoreApiBaseUrl();
  const authHeaders = getAuthHeadersWithoutContentType();

  // 1. Try direct signed upload to Hostinger PHP endpoint (supports 50 MB videos directly without Node proxy timeout)
  try {
    const tokenRes = await fetch(
      `${apiBase}/api/admin/media?action=upload-token&kind=${encodeURIComponent(
        params.kind
      )}&folder=${encodeURIComponent(params.folder)}`,
      {
        method: 'GET',
        headers: authHeaders,
      }
    );

    if (tokenRes.status === 401 || tokenRes.status === 403) {
      const errJson = await tokenRes.json().catch(() => null);
      notifyUnauthorizedIfNeeded(tokenRes.status);
      throw new Error(
        errJson?.error || 'Unauthorized admin request. Please re-login to the admin portal.'
      );
    }

    const tokenJson = await tokenRes.json().catch(() => null);
    if (tokenRes.ok && tokenJson?.uploadToken && tokenJson?.uploadExp && tokenJson?.endpoint) {
      const directForm = new FormData();
      directForm.append(
        'file',
        params.file,
        params.file.name || (params.kind === 'video' ? 'preview.mp4' : 'bundle-image.webp')
      );
      directForm.append('folder', String(tokenJson.folder || params.folder));
      directForm.append('kind', String(tokenJson.kind || params.kind));
      directForm.append('nameHint', params.nameHint);
      directForm.append('upload_token', String(tokenJson.uploadToken));
      directForm.append('upload_exp', String(tokenJson.uploadExp));

      try {
        const directRes = await postFormDataWithProgress({
          url: String(tokenJson.endpoint),
          formData: directForm,
          onProgress: params.onProgress,
        });

        if (directRes.status >= 200 && directRes.status < 300 && directRes.json?.ok && directRes.json?.url) {
          params.onProgress?.(100);
          const publicBase = String(tokenJson.publicBaseUrl || '').trim().replace(/\/+$/, '');
          const finalUrl =
            publicBase && directRes.json.path
              ? `${publicBase}/${String(directRes.json.path).replace(/^\/+/, '')}`
              : String(directRes.json.url);

          return {
            url: finalUrl,
            path: directRes.json.path ? String(directRes.json.path) : undefined,
            size: typeof directRes.json.size === 'number' ? directRes.json.size : params.file.size,
            filename: directRes.json.filename ? String(directRes.json.filename) : params.file.name,
            provider: 'hostinger',
          };
        }

        // If PHP rejected cleanly (413/415/400/500), surface its exact message rather than masking it
        if (directRes.status >= 400 && directRes.json?.error) {
          throw new Error(String(directRes.json.error));
        }
      } catch (directErr: any) {
        // Fall through to Storefront /api/admin/media proxy only on transport/CORS failure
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
      msg.includes('50 MB') ||
      msg.includes('Only Video') ||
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
    onProgress: params.onProgress,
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

  params.onProgress?.(100);
  return {
    url: String(proxyRes.json.url),
    path: proxyRes.json.path ? String(proxyRes.json.path) : undefined,
    size: typeof proxyRes.json.size === 'number' ? proxyRes.json.size : params.file.size,
    filename: proxyRes.json.filename ? String(proxyRes.json.filename) : params.file.name,
    provider: 'hostinger',
  };
}

export async function checkHostingerStorageStatus(): Promise<HostingerStorageStatus> {
  try {
    const { portalApi } = await import('../api/client');
    await portalApi.ensureFreshAdminSession().catch(() => null);
    const res = await fetch(`${getStoreApiBaseUrl()}/api/admin/media?check=1`, {
      method: 'GET',
      headers: getAuthHeadersWithoutContentType(),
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
      maxImageMb: json.maxImageMb ?? 25,
      maxVideoMb: json.maxVideoMb ?? 50,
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
 * Uploads a single image file to Hostinger NVMe Storage.
 * Files persist permanently on Hostinger and are never auto-deleted.
 */
export async function uploadImageToHostinger(
  file: File,
  options?: { folder?: string; nameHint?: string; onProgress?: (percent: number) => void }
): Promise<HostingerUploadResult> {
  if (!file) {
    throw new Error('No image file selected.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error(`"${file.name}" exceeds 25 MB maximum upload limit.`);
  }

  const preparedFile = await optimizeOversizedImage(file);
  if (preparedFile.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error(
      `"${file.name}" is ${(preparedFile.size / (1024 * 1024)).toFixed(1)} MB (max 25 MB per image).`
    );
  }

  return uploadMediaWithSignedDirectOrProxy({
    file: preparedFile,
    kind: 'image',
    folder: options?.folder || 'products',
    nameHint: options?.nameHint || (file.name || 'bundle').replace(/\.[^/.]+$/, ''),
    onProgress: options?.onProgress,
  });
}

/**
 * Uploads a Product Video Preview (MP4, WebM, MOV, M4V, OGV, or GIF — max 50 MB)
 * to Hostinger NVMe Storage. Stored permanently until product deletion.
 */
export async function uploadPreviewVideoToHostinger(
  file: File,
  options?: { folder?: string; nameHint?: string; onProgress?: (percent: number) => void }
): Promise<HostingerUploadResult> {
  const validationError = validatePreviewVideoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  return uploadMediaWithSignedDirectOrProxy({
    file,
    kind: 'video',
    folder: options?.folder || 'product-videos',
    nameHint: options?.nameHint || (file.name || 'preview').replace(/\.[^/.]+$/, ''),
    onProgress: options?.onProgress,
  });
}

/**
 * Uploads multiple product mockup images sequentially with live progress tracking.
 */
export async function uploadMultipleImagesToHostinger(
  files: FileList | File[],
  onProgress?: (completed: number, total: number) => void,
  options?: { folder?: string; nameHint?: string }
): Promise<HostingerUploadResult[]> {
  const fileArray = Array.from(files || []);
  const results: HostingerUploadResult[] = [];
  for (let i = 0; i < fileArray.length; i++) {
    const uploaded = await uploadImageToHostinger(fileArray[i], options);
    results.push(uploaded);
    onProgress?.(i + 1, fileArray.length);
  }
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
    const { portalApi } = await import('../api/client');
    await portalApi.ensureFreshAdminSession().catch(() => null);

    await fetch(`${getStoreApiBaseUrl()}/api/admin/media`, {
      method: 'DELETE',
      headers: {
        ...getAuthHeadersWithoutContentType(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        explicitProductDelete: true,
        productId: params.productId,
        slug: params.slug || '',
        urls: uniqueUrls,
      }),
    });
  } catch (err) {
    console.warn('[HostingerMedia] Cleanup after product deletion skipped:', err);
  }
}
