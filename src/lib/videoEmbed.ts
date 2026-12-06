export type ParsedVideoPreview =
  | {
      type: 'google-drive';
      embedUrl: string;
      fileId: string;
      originalUrl: string;
    }
  | {
      type: 'youtube';
      embedUrl: string;
      videoId: string;
      originalUrl: string;
    }
  | {
      type: 'mp4';
      src: string;
      originalUrl: string;
    }
  | {
      type: 'gif';
      src: string;
      originalUrl: string;
    }
  | {
      type: 'iframe';
      embedUrl: string;
      originalUrl: string;
    };

/**
 * Robustly parses any video preview URL (specifically tailored for uploaded MP4/WebM/MOV/M4V/OGV videos,
 * animated GIFs, Google Drive file links, YouTube Shorts, and Vimeo embeds).
 */
export function parseVideoPreviewUrl(rawUrl?: string | null): ParsedVideoPreview | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const clean = rawUrl.trim();
  if (!clean) return null;

  // 1. Google Drive File Detection & Conversion
  // Ignore Google Drive folders (`/drive/folders/...`) since they cannot render as inline video players.
  if (
    (clean.includes('drive.google.com') || clean.includes('docs.google.com')) &&
    !/\/folders?\//i.test(clean)
  ) {
    const fileIdMatch =
      clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
      clean.match(/[?&]id=([a-zA-Z0-9_-]+)/i);

    if (fileIdMatch && fileIdMatch[1]) {
      const fileId = fileIdMatch[1];
      return {
        type: 'google-drive',
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        fileId,
        originalUrl: clean,
      };
    }
  }

  // 2. YouTube Shorts or Standard YouTube
  if (clean.includes('youtube.com') || clean.includes('youtu.be')) {
    const shortsMatch = clean.match(/\/shorts\/([a-zA-Z0-9_-]+)/i);
    const standardMatch = clean.match(/(?:watch\?v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]+)/i);
    const ytId = shortsMatch?.[1] || standardMatch?.[1];

    if (ytId) {
      return {
        type: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=0&rel=0&loop=1`,
        videoId: ytId,
        originalUrl: clean,
      };
    }
  }

  // 3. Direct Animated GIF Preview
  if (/\.gif(\?|#|$)/i.test(clean)) {
    return {
      type: 'gif',
      src: clean,
      originalUrl: clean,
    };
  }

  // 4. Direct Video Stream (Hostinger NVMe / CDN MP4, WebM, MOV, M4V, OGV, OGG)
  if (/\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i.test(clean)) {
    return {
      type: 'mp4',
      src: clean,
      originalUrl: clean,
    };
  }

  // 5. Vimeo embed support
  const vimeoMatch = clean.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch?.[1]) {
    return {
      type: 'iframe',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      originalUrl: clean,
    };
  }

  return null;
}

/**
 * Extracts multiple video preview items from a product (supports array or newline-separated strings).
 */
export function extractProductVideoPreviews(
  previewVideoUrl?: string | null,
  previewVideoUrls?: string[] | null
): ParsedVideoPreview[] {
  const candidates: string[] = [];

  if (Array.isArray(previewVideoUrls)) {
    candidates.push(...previewVideoUrls);
  }

  if (previewVideoUrl && typeof previewVideoUrl === 'string') {
    const split = previewVideoUrl.split(/[\n,]+/);
    candidates.push(...split);
  }

  const results: ParsedVideoPreview[] = [];
  const seenUrls = new Set<string>();

  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (!trimmed || seenUrls.has(trimmed)) continue;
    seenUrls.add(trimmed);
    const parsed = parseVideoPreviewUrl(trimmed);
    if (parsed) {
      results.push(parsed);
    }
  }

  return results;
}
