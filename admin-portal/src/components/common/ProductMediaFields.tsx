import React, { useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Upload,
  Loader2,
  Video,
  X,
  Star,
  Images,
} from 'lucide-react';
import { uploadImageToImgBB, uploadMultipleImagesToImgBB } from '../../lib/imgbb';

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

  const galleryUrls = galleryImagesText
    .split(/[\n,]+/)
    .map((u) => u.trim())
    .filter(Boolean);

  const handleCoverUpload = async (file?: File | null) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const res = await uploadImageToImgBB(file);
      onChangeFeaturedImage(res.url);
      onNotifySuccess('Cover preview image uploaded to ImgBB!');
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
      const uploaded = await uploadMultipleImagesToImgBB(files, (done, tot) => {
        setGalleryProgress({ done, total: tot });
      });
      const newUrls = uploaded.map((u) => u.url);
      const merged = Array.from(new Set([...galleryUrls, ...newUrls]));
      onChangeGalleryImagesText(merged.join('\n'));
      onNotifySuccess(`${newUrls.length} mockup image${newUrls.length > 1 ? 's' : ''} uploaded to ImgBB!`);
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
        className={`rounded-2xl border p-3.5 transition-colors space-y-2.5 ${
          isDraggingCover
            ? 'border-purple-500 bg-purple-950/20'
            : 'border-slate-800/90 bg-slate-950/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="block text-xs font-bold text-slate-300">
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
              className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
          <div className="flex-1 flex items-center rounded-xl bg-slate-950 border border-slate-800 focus-within:border-purple-500 px-3 py-2.5">
            <ImageIcon className="w-4 h-4 text-purple-400 mr-2 shrink-0" />
            <input
              type="url"
              required={requireFeaturedImage}
              value={featuredImage}
              onChange={(e) => onChangeFeaturedImage(e.target.value)}
              placeholder="Upload from gallery or paste image URL (drag & drop / Ctrl+V supported)"
              className="w-full bg-transparent text-xs text-white placeholder-slate-600 focus:outline-none"
            />
          </div>
          {featuredImage && (
            <img
              src={featuredImage}
              alt="Cover Preview"
              className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          )}
        </div>
        <p className="text-[10px] text-slate-500">
          Hosted automatically via ImgBB (supports gallery upload, drag &amp; drop, or clipboard image paste).
        </p>
      </div>

      {/* 2. Preview Video URLs */}
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5 text-rose-400" />
            <span>Video Preview URLs (Google Drive Link, YouTube Shorts, or MP4)</span>
          </span>
          <span className="text-[10px] text-purple-400 font-semibold">Multiple URLs allowed (1 per line)</span>
        </label>
        <textarea
          rows={3}
          value={previewVideoUrl}
          onChange={(e) => onChangePreviewVideoUrl(e.target.value)}
          placeholder="Paste Google Drive share links (e.g. https://drive.google.com/file/d/.../view) or YouTube Shorts.&#10;For multiple clips, paste each URL on a new line."
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-purple-500 text-xs font-mono text-slate-200 focus:outline-none"
        />
        <p className="text-[10px] text-slate-400 mt-1">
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
        className={`rounded-2xl border p-3.5 transition-colors space-y-3 ${
          isDraggingGallery
            ? 'border-purple-500 bg-purple-950/20'
            : 'border-slate-800/90 bg-slate-950/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="block text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Images className="w-3.5 h-3.5 text-purple-400" />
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
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-purple-600 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 border border-slate-700 transition-colors cursor-pointer"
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
                className="group relative aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-800"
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
                    className="p-1 rounded-md bg-slate-950/90 hover:bg-amber-500 text-amber-400 hover:text-slate-950 transition-colors cursor-pointer"
                  >
                    <Star className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Remove mockup"
                    onClick={() => handleRemoveGalleryImage(url)}
                    className="p-1 rounded-md bg-slate-950/90 hover:bg-red-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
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
          placeholder="Uploaded ImgBB mockup URLs appear here (one URL per line, or drag & drop images above)"
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-purple-500 text-xs font-mono text-slate-200 focus:outline-none"
        />
      </div>
    </div>
  );
}
