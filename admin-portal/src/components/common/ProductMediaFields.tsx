import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Upload,
  Loader2,
  Video,
  Film,
  X,
  Star,
  Images,
  HardDrive,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  checkHostingerStorageStatus,
  uploadImageToHostinger,
  uploadMultipleImagesToHostinger,
  uploadPreviewVideoToHostinger,
  type HostingerStorageStatus,
  type HostingerUploadProgress,
} from '../../lib/hostingerMedia';

interface ProductMediaFieldsProps {
  featuredImage: string;
  previewVideoUrl: string;
  previewVideoEnabled?: boolean;
  galleryImagesText: string;
  requireFeaturedImage?: boolean;
  onChangeFeaturedImage: (nextUrl: string) => void;
  onChangePreviewVideoUrl: (nextUrl: string) => void;
  onChangePreviewVideoEnabled?: (enabled: boolean) => void;
  onChangeGalleryImagesText: (nextText: string) => void;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
}

export default function ProductMediaFields({
  featuredImage,
  previewVideoUrl,
  previewVideoEnabled = true,
  galleryImagesText,
  requireFeaturedImage = false,
  onChangeFeaturedImage,
  onChangePreviewVideoUrl,
  onChangePreviewVideoEnabled,
  onChangeGalleryImagesText,
  onNotifySuccess,
  onNotifyError,
}: ProductMediaFieldsProps) {
  const coverInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [uploadingCover, setUploadingCover] = useState(false);
  const [videoUploadState, setVideoUploadState] = useState<{
    index: number;
    total: number;
    percent: number;
    loadedMb: string;
    totalMb: string;
    mbPerSec?: number;
    phase?: 'uploading' | 'finalizing';
  } | null>(null);
  const [galleryProgress, setGalleryProgress] = useState<{ done: number; total: number } | null>(null);
  const [isDraggingCover, setIsDraggingCover] = useState(false);
  const [isDraggingVideo, setIsDraggingVideo] = useState(false);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const [storageStatus, setStorageStatus] = useState<HostingerStorageStatus | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      checkHostingerStorageStatus().then((st) => {
        if (active) setStorageStatus(st);
      });
    };
    refresh();
    window.addEventListener('storage:updated', refresh);
    return () => {
      active = false;
      window.removeEventListener('storage:updated', refresh);
    };
  }, []);

  const previewVideoUrls = previewVideoUrl
    .split(/[\n,]+/)
    .map((u) => u.trim())
    .filter(Boolean);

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

  const handleVideoUpload = async (files?: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    const totalBytesAll = fileList.reduce((acc, f) => acc + (f.size || 0), 0);
    const perFileLoaded = new Array<number>(fileList.length).fill(0);
    const results = new Array<string>(fileList.length);
    let completedCount = 0;

    const updateAggregatedProgress = (info: HostingerUploadProgress, fileIdx: number) => {
      perFileLoaded[fileIdx] = Math.min(fileList[fileIdx].size, info.loadedBytes);
      const loadedAll = perFileLoaded.reduce((a, b) => a + b, 0);
      const overallPct =
        totalBytesAll > 0
          ? info.phase === 'finalizing' && completedCount === fileList.length - 1
            ? Math.max(98, info.percent)
            : Math.min(99, Math.max(1, Math.round((loadedAll / totalBytesAll) * 100)))
          : info.percent;
      setVideoUploadState({
        index: Math.min(fileList.length, completedCount + 1),
        total: fileList.length,
        percent: overallPct,
        loadedMb: (loadedAll / (1024 * 1024)).toFixed(1),
        totalMb: (totalBytesAll / (1024 * 1024)).toFixed(1),
        mbPerSec: info.mbPerSec,
        phase: info.phase,
      });
    };

    try {
      setVideoUploadState({
        index: 1,
        total: fileList.length,
        percent: 1,
        loadedMb: '0.0',
        totalMb: (totalBytesAll / (1024 * 1024)).toFixed(1),
        phase: 'uploading',
      });

      let cursor = 0;
      const concurrency = Math.min(2, fileList.length);
      const workers = Array.from({ length: concurrency }, async () => {
        while (true) {
          const i = cursor++;
          if (i >= fileList.length) break;
          const uploaded = await uploadPreviewVideoToHostinger(fileList[i], {
            folder: 'product-videos',
            onProgress: (info) => updateAggregatedProgress(info, i),
          });
          perFileLoaded[i] = fileList[i].size;
          completedCount += 1;
          results[i] = uploaded.url;
        }
      });

      await Promise.all(workers);

      const uploadedUrls = results.filter(Boolean);
      const merged = Array.from(new Set([...previewVideoUrls, ...uploadedUrls]));
      onChangePreviewVideoUrl(merged.join('\n'));
      onNotifySuccess(
        `${uploadedUrls.length} preview clip${uploadedUrls.length > 1 ? 's' : ''} uploaded to Hostinger Storage (saved permanently)!`
      );
    } catch (err: any) {
      onNotifyError(err?.message || 'Failed to upload preview video/GIF.');
    } finally {
      setVideoUploadState(null);
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const handleRemovePreviewVideo = (urlToRemove: string) => {
    const next = previewVideoUrls.filter((u) => u !== urlToRemove);
    onChangePreviewVideoUrl(next.join('\n'));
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
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border bg-zinc-100 text-zinc-700 border-zinc-200">
                {((storageStatus.usedBytes || 0) / (1024 * 1024)).toFixed(1)} MB / 5 GB used
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  storageStatus.authError
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : storageStatus.connected
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <HardDrive className="w-3 h-3" />
                <span>
                  {storageStatus.authError
                    ? 'Session Expired — Re-login Required'
                    : storageStatus.connected
                      ? `Hostinger Connected (${storageStatus.host || 'NVMe'})`
                      : storageStatus.configured
                        ? 'Hostinger Endpoint Unreachable'
                        : 'Hostinger Storage Setup Pending'}
                </span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. Product Page Video / GIF Preview (Hostinger Upload <= 100 MB + Enable/Disable Toggle) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingVideo(true);
        }}
        onDragLeave={() => setIsDraggingVideo(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingVideo(false);
          if (e.dataTransfer?.files?.length) {
            handleVideoUpload(e.dataTransfer.files);
          }
        }}
        className={`rounded-lg border p-3.5 transition-colors space-y-3 ${
          isDraggingVideo
            ? 'border-red-300 bg-red-50'
            : 'border-zinc-200 bg-zinc-50'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <p className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-red-700" />
              <span>Product Page Video / GIF Preview (Max 100 MB)</span>
            </p>
            <p className="text-[10px] text-zinc-500 mt-0.5">
              ONLY Video (MP4, WebM, MOV, M4V, OGV) or GIF • Max 10 MB image / 100 MB video • 5 GB store quota.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onChangePreviewVideoEnabled && (
              <button
                type="button"
                role="switch"
                aria-checked={previewVideoEnabled === true}
                onClick={() => onChangePreviewVideoEnabled(previewVideoEnabled !== true)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  previewVideoEnabled === true
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-zinc-200/80 text-zinc-700 border-zinc-300 hover:bg-zinc-200'
                }`}
              >
                {previewVideoEnabled === true ? (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview Enabled</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Preview Disabled</span>
                  </>
                )}
              </button>
            )}

            <input
              ref={videoInputRef}
              type="file"
              multiple
              accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg,image/gif,.mp4,.webm,.mov,.m4v,.ogv,.gif"
              className="hidden"
              onChange={(e) => handleVideoUpload(e.target.files)}
            />
            <button
              type="button"
              disabled={Boolean(videoUploadState)}
              onClick={() => videoInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {videoUploadState ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    Uploading {videoUploadState.index}/{videoUploadState.total} ({videoUploadState.percent}%)
                  </span>
                </>
              ) : (
                <>
                  <Film className="w-3.5 h-3.5" />
                  <span>Upload Video / GIF</span>
                </>
              )}
            </button>
          </div>
        </div>

        {videoUploadState && (
          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-zinc-200 overflow-hidden">
              <div
                className="h-full bg-red-600 transition-all duration-150"
                style={{ width: `${videoUploadState.percent}%` }}
              />
            </div>
            <p className="text-[10px] font-semibold text-zinc-600 flex items-center justify-between gap-2">
              <span>
                {videoUploadState.phase === 'finalizing'
                  ? `Saving clip ${videoUploadState.index}/${videoUploadState.total} on Hostinger NVMe...`
                  : `Uploading ${videoUploadState.index}/${videoUploadState.total}: ${videoUploadState.loadedMb} / ${videoUploadState.totalMb} MB (${videoUploadState.percent}%)`}
              </span>
              {typeof videoUploadState.mbPerSec === 'number' && videoUploadState.mbPerSec > 0 && (
                <span className="font-mono text-emerald-700 font-bold">
                  {videoUploadState.mbPerSec} MB/s
                </span>
              )}
            </p>
          </div>
        )}

        <textarea
          rows={3}
          value={previewVideoUrl}
          onChange={(e) => onChangePreviewVideoUrl(e.target.value)}
          placeholder="Upload Video/GIF above OR paste URLs (MP4, WebM, MOV, GIF, Google Drive File, or YouTube Shorts — 1 URL per line)"
          className="w-full px-3.5 py-2.5 rounded-md bg-white border border-zinc-200 focus:border-red-600 text-xs font-mono text-zinc-900 focus:outline-none"
        />

        {previewVideoUrls.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {previewVideoUrls.map((url, idx) => {
              const isGif = /\.gif(\?|#|$)/i.test(url);
              const isDirectVideo = /\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i.test(url);
              return (
                <div
                  key={`${url}-${idx}`}
                  className="relative group rounded-lg border border-zinc-200 bg-white overflow-hidden flex items-center gap-2.5 p-2"
                >
                  <div className="w-11 aspect-[9/16] rounded-md bg-zinc-950 overflow-hidden shrink-0 flex items-center justify-center border border-zinc-200">
                    {isGif ? (
                      <img src={url} alt={`GIF ${idx + 1}`} className="w-full h-full object-cover" />
                    ) : isDirectVideo ? (
                      <video
                        src={url}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Video className="w-5 h-5 text-white/80" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold text-zinc-800 uppercase">
                      {isGif ? 'GIF Clip' : isDirectVideo ? 'Video File' : 'Video Link'} #{idx + 1}
                    </p>
                    <p className="text-[10px] text-zinc-500 font-mono truncate">{url}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePreviewVideo(url)}
                    title="Remove preview clip"
                    className="w-6 h-6 rounded-full bg-red-50 hover:bg-red-600 text-red-600 hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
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
