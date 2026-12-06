const MAX_RAW_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB input before browser optimization
const AUTO_OPTIMIZE_THRESHOLD_BYTES = 2 * 1024 * 1024; // Optimize files > 2 MB into crisp WebP
const MAX_UPLOAD_PAYLOAD_BYTES = 4_200_000; // Fits safely under Vercel 4.5 MB payload limit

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
  host?: string;
  freeSpaceMb?: number | null;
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

export async function checkHostingerStorageStatus(): Promise<HostingerStorageStatus> {
  try {
    const { portalApi } = await import('../api/client');
    await portalApi.ensureFreshAdminSession().catch(() => null);
    const res = await fetch(`${getStoreApiBaseUrl()}/api/admin/media?check=1`, {
      method: 'GET',
      headers: getAuthHeadersWithoutContentType(),
    });
    const json = await res.json().catch(() => null);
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
 * Uploads a single image file to Hostinger NVMe Storage via Storefront /api/admin/media.
 * Files persist permanently on Hostinger and are never auto-deleted.
 */
export async function uploadImageToHostinger(
  file: File,
  options?: { folder?: string; nameHint?: string }
): Promise<HostingerUploadResult> {
  if (!file) {
    throw new Error('No image file selected.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }
  if (file.size > MAX_RAW_INPUT_BYTES) {
    throw new Error(`"${file.name}" exceeds 25 MB maximum upload limit.`);
  }

  const preparedFile = await optimizeOversizedImage(file);
  if (preparedFile.size > MAX_UPLOAD_PAYLOAD_BYTES) {
    throw new Error(
      `"${file.name}" is still ${(preparedFile.size / (1024 * 1024)).toFixed(1)} MB after optimization (max 4 MB per upload).`
    );
  }

  const { portalApi } = await import('../api/client');
  await portalApi.ensureFreshAdminSession().catch(() => null);

  const formData = new FormData();
  formData.append('file', preparedFile, preparedFile.name || 'bundle-image.webp');
  formData.append('folder', options?.folder || 'products');
  formData.append(
    'nameHint',
    options?.nameHint || (file.name || 'bundle').replace(/\.[^/.]+$/, '')
  );

  const res = await fetch(`${getStoreApiBaseUrl()}/api/admin/media`, {
    method: 'POST',
    headers: getAuthHeadersWithoutContentType(),
    body: formData,
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !json?.url) {
    throw new Error(
      json?.error || `Hostinger upload failed (HTTP ${res.status}).`
    );
  }

  return {
    url: String(json.url),
    path: json.path ? String(json.path) : undefined,
    size: typeof json.size === 'number' ? json.size : preparedFile.size,
    filename: json.filename ? String(json.filename) : preparedFile.name,
    provider: 'hostinger',
  };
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
 * Explicitly deletes a deleted product's Hostinger-stored images when deleted from Admin Panel.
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
