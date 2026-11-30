const DEFAULT_IMGBB_KEYS = [
  '627b4fa214ebcfd45c3329f18377967e',
  'a1ccf114412c5226c57239cd85b0b54d',
  '499616b2b1c49492429c5ea38e11a5dc',
];

const MAX_IMGBB_BYTES = 32 * 1024 * 1024;

export interface ImgBBUploadResult {
  url: string;
  thumbUrl?: string;
  deleteUrl?: string;
  filename?: string;
}

function getApiKeys(): string[] {
  const envKey =
    typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_IMGBB_API_KEY
      ? String((import.meta as any).env.VITE_IMGBB_API_KEY).trim()
      : '';
  return Array.from(new Set([envKey, ...DEFAULT_IMGBB_KEYS].filter(Boolean)));
}

/**
 * Uploads a single image file to ImgBB using POST multipart/form-data.
 * Falls back across configured API keys if one hits rate or quota limits.
 */
export async function uploadImageToImgBB(file: File): Promise<ImgBBUploadResult> {
  if (!file) {
    throw new Error('No image file selected.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file.`);
  }
  if (file.size > MAX_IMGBB_BYTES) {
    throw new Error(`"${file.name}" exceeds ImgBB's 32 MB size limit.`);
  }

  const keys = getApiKeys();
  let lastError = 'ImgBB upload failed.';

  for (const key of keys) {
    const formData = new FormData();
    formData.append('image', file);
    if (file.name) {
      formData.append('name', file.name.replace(/\.[^/.]+$/, ''));
    }

    try {
      const response = await fetch(
        `https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const json = await response.json().catch(() => null);
      if (response.ok && json?.success && json?.data) {
        const directUrl = String(
          json.data.url || json.data.image?.url || json.data.display_url || ''
        ).trim();
        if (directUrl) {
          return {
            url: directUrl,
            thumbUrl: json.data.thumb?.url || json.data.display_url || directUrl,
            deleteUrl: json.data.delete_url,
            filename: json.data.image?.filename || file.name,
          };
        }
      }

      lastError =
        json?.error?.message ||
        json?.status_txt ||
        `ImgBB returned HTTP ${response.status}`;
    } catch (err: any) {
      lastError = err?.message || 'Network error while uploading to ImgBB.';
    }
  }

  throw new Error(lastError);
}

/**
 * Uploads one or more image files to ImgBB and returns uploaded URLs in order.
 */
export async function uploadMultipleImagesToImgBB(
  files: FileList | File[],
  onProgress?: (completed: number, total: number) => void
): Promise<ImgBBUploadResult[]> {
  const fileArray = Array.from(files || []);
  const results: ImgBBUploadResult[] = [];
  for (let i = 0; i < fileArray.length; i++) {
    const uploaded = await uploadImageToImgBB(fileArray[i]);
    results.push(uploaded);
    onProgress?.(i + 1, fileArray.length);
  }
  return results;
}
