import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Upload,
  Loader2,
  Video,
  X,
  Star,
  Images,
  HardDrive,
} from 'lucide-react';
import {
  checkHostingerStorageStatus,
  uploadImageToHostinger,
  uploadMultipleImagesToHostinger,
  type HostingerStorageStatus,
} from '../../lib/hostingerMedia';

interface ProductMediaFieldsProps {
  featuredImage: string;
  previewVideoUrl: string;
  galleryImagesText: string;
  requireFeaturedImage?: boolean;
  onChangeFeaturedImage: (nextUrl: string) => void;
  onChangePreviewVideoUrl: (nextUrl: string) => void;
  onChangeGalleryImagesText: (nextText: string) => void;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
}

export default function ProductMediaFields({
  featuredImage,
  previewVideoUrl,
  galleryImagesText,
  requireFeaturedImage = false,
  onChangeFeaturedImage,
  onChangePreviewVideoUrl,
  onChangeGalleryImagesText,
  onNotifySuccess,
  onNotifyError,
}: ProductMediaFieldsProps) {
  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [uploadingCover, setUploadingCover] = useState(false);
  const [galleryProgress, setGalleryProgress] = useState<{ done: number; total: number } | null>(null);
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const [storageStatus, setStorageStatus] = useState<HostingerStorageStatus | null>(null);

  useEffect(() => {
    let active = true;
    checkHostingerStorageStatus().then((st) => {
      if (active) setStorageStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  const galleryUrls = galleryImagesText
    .split(/[\n,]+/)
    .map((u) => u.trim())
    .filter(Boolean);

  const handleCoverUpload = async (file?: File | null) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const res = await uploadImageToHostinger(file, { folder: 'products' });
      onChangeFeaturedImage(res.url);
      onNotifySuccess('Cover preview image uploaded to Hostinger Storage!');
    } catch (err: any) {
      onNotifyError(err?.message || 'Failed to upload cover image.');
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleGalleryUpload = async (files?: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const total = files.length;
    setGalleryProgress({ done: 0, total });
    try {
      const uploaded = await uploadMultipleImagesToHostinger(
        files,
        (done, tot) => {
          setGalleryProgress({ done, total: tot });
        },
        { folder: 'products' }
      );
      const newUrls = uploaded.map((u) => u.url);
      const merged = Array.from(new Set([...galleryUrls, ...newUrls]));
      onChangeGalleryImagesText(merged.join('\n'));
      onNotifySuccess(`${newUrls.length} mockup image${newUrls.length > 1 ? 's' : ''} uploaded to Hostinger Storage!`);
    } catch (err: any) {
      onNotifyError(err?.message || 'Failed to upload mockup gallery images.');
    } finally {
      setGalleryProgress(null);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemoveGalleryImage = (urlToRemove: string) => {
    const next = galleryUrls.filter((u) => u !== urlToRemove);
    onChangeGalleryImagesText(next.join('\n'));
  };

  const handlePasteCover = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) await handleCoverUpload(file);
        return;
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Featured / Preview Image */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingCover(true);
        }}
        onDragLeave={() => setIsDraggingCover(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingCover(false);
          const file = e.dataTransfer?.files?.[0];
          if (file) handleCoverUpload(file);
        }}
        onPaste={handlePasteCover}
        className={`rounded-lg border p-3.5 transition-colors space-y-2.5 ${
          isDraggingCover
            ? 'border-red-200 bg-red-50'
            : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="block text-xs font-bold text-zinc-700">
            Cover / Preview Image {requireFeaturedImage ? '*' : ''}
          </label>
          <div className="flex items-center gap-2">
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleCoverUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => coverInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {uploadingCover ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload from Gallery</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 flex items-center rounded-md bg-zinc-50 border border-zinc-200 focus-within:border-red-200 px-3 py-2.5">
            <ImageIcon className="w-4 h-4 text-red-600 mr-2 shrink-0" />
            <input
              type="url"
              required={requireFeaturedImage}
              value={featuredImage}
              onChange={(e) => onChangeFeaturedImage(e.target.value)}
              placeholder="Upload from gallery or paste image URL (drag & drop / Ctrl+V supported)"
              className="w-full bg-transparent text-xs text-zinc-950 placeholder-zinc-400 focus:outline-none"
            />
          </div>
          {featuredImage && (
            <img
              src={featuredImage}
              alt="Cover Preview"
              className="w-12 h-12 rounded-md object-cover border border-zinc-300 shrink-0"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          )}
        </div>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-[10px] text-zinc-500">
            Stored permanently on Hostinger NVMe Fast Storage (never auto-deleted unless you delete the product).
          </p>
          {storageStatus && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                storageStatus.connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <HardDrive className="w-3 h-3" />
              <span>
                {storageStatus.connected
                  ? `Hostinger Connected (${storageStatus.host || 'NVMe'})`
                  : storageStatus.configured
                    ? 'Hostinger Endpoint Unreachable'
                    : 'Hostinger Storage Setup Pending'}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Preview Video URLs */}
      <div>
        <label className="block text-xs font-bold text-zinc-700 mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5 text-red-700" />
            <span>Video Preview URLs (Google Drive Link, YouTube Shorts, or MP4)</span>
          </span>
          <span className="text-[10px] text-red-600 font-semibold">Multiple URLs allowed (1 per line)</span>
        </label>
        <textarea
          rows={3}
          value={previewVideoUrl}
          onChange={(e) => onChangePreviewVideoUrl(e.target.value)}
          placeholder="Paste Google Drive share links (e.g. https://drive.google.com/file/d/.../view) or YouTube Shorts.&#10;For multiple clips, paste each URL on a new line."
          className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-mono text-zinc-900 focus:outline-none"
        />
        <p className="text-[10px] text-zinc-500 mt-1">
          💡 Tip: Google Drive links will automatically convert into an embedded high-speed interactive preview stream on the store!
        </p>
      </div>

      {/* 3. Product Mockup Gallery (Multi-image Upload + Preview Grid + URL list) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingGallery(true);
        }}
        onDragLeave={() => setIsDraggingGallery(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingGallery(false);
          if (e.dataTransfer?.files?.length) {
            handleGalleryUpload(e.dataTransfer.files);
          }
        }}
        className={`rounded-lg border p-3.5 transition-colors space-y-3 ${
          isDraggingGallery
            ? 'border-red-200 bg-red-50'
            : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="block text-xs font-bold text-zinc-700 flex items-center gap-1.5">
            <Images className="w-3.5 h-3.5 text-red-600" />
            <span>Product Mockup Gallery ({galleryUrls.length} images)</span>
          </label>
          <div>
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleGalleryUpload(e.target.files)}
            />
            <button
              type="button"
              disabled={Boolean(galleryProgress)}
              onClick={() => galleryInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-red-700 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 border border-zinc-800 transition-colors cursor-pointer"
            >
              {galleryProgress ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading {galleryProgress.done}/{galleryProgress.total}...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Mockup Gallery</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Visual Mockup Thumbnails Grid */}
        {galleryUrls.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {galleryUrls.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="group relative aspect-square rounded-md overflow-hidden bg-white border border-zinc-200"
              >
                <img
                  src={url}
                  alt={`Mockup ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-start justify-between p-1.5">
                  <button
                    type="button"
                    title="Set as Cover Image"
                    onClick={() => {
                      onChangeFeaturedImage(url);
                      onNotifySuccess('Cover image updated from mockup gallery!');
                    }}
                    className="p-1 rounded-md bg-zinc-50 hover:bg-amber-600 text-amber-700 hover:text-white transition-colors cursor-pointer"
                  >
                    <Star className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Remove mockup"
                    onClick={() => handleRemoveGalleryImage(url)}
                    className="p-1 rounded-md bg-zinc-50 hover:bg-red-600 text-zinc-900 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <textarea
          rows={3}
          value={galleryImagesText}
          onChange={(e) => onChangeGalleryImagesText(e.target.value)}
          placeholder="Uploaded Hostinger Storage mockup URLs appear here (one URL per line, or drag & drop images above)"
          className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 focus:border-red-600 text-xs font-mono text-zinc-900 focus:outline-none"
        />
      </div>
    </div>
  );
}
