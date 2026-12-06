'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Film, Volume2, VolumeX } from 'lucide-react';
import { extractProductVideoPreviews, ParsedVideoPreview } from '@/lib/videoEmbed';

interface ProductVideoPreviewCardProps {
  title: string;
  previewVideoUrl?: string | null;
  previewVideoUrls?: string[] | null;
  enabled?: boolean;
  posterImage?: string;
}

function getPreviewBadge(item: ParsedVideoPreview): string {
  if (item.type === 'gif') return 'GIF Preview';
  if (item.type === 'mp4') return 'Video Preview';
  if (item.type === 'google-drive') return 'Drive Preview';
  if (item.type === 'youtube') return 'YouTube Preview';
  return 'Video Preview';
}

export default function ProductVideoPreviewCard({
  title,
  previewVideoUrl,
  previewVideoUrls,
  enabled = true,
  posterImage,
}: ProductVideoPreviewCardProps) {
  const rawPreviews = useMemo(
    () => extractProductVideoPreviews(previewVideoUrl, previewVideoUrls),
    [previewVideoUrl, previewVideoUrls]
  );

  const previewSignature = rawPreviews.map((item) => item.originalUrl).join('|');
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setFailedUrls([]);
    setActiveIndex(0);
    setIsMuted(true);
  }, [previewSignature]);

  const previews = useMemo(
    () => rawPreviews.filter((item) => !failedUrls.includes(item.originalUrl)),
    [rawPreviews, failedUrls]
  );

  if (enabled === false || previews.length === 0) {
    return null;
  }

  const safeIndex = activeIndex < previews.length ? activeIndex : 0;
  const active = previews[safeIndex];

  const markFailed = (url: string) => {
    setFailedUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
    setActiveIndex(0);
  };

  const handleToggleMute = () => {
    const vid = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (vid) {
      vid.muted = nextMuted;
      if (!nextMuted && vid.paused) {
        vid.play().catch(() => {});
      }
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden shadow-[0_10px_30px_-14px_rgba(24,24,27,0.1)]">
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-md bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
            <Film className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-zinc-900 tracking-tight truncate">
              Product Video Preview
            </p>
            <p className="text-[10px] font-medium text-zinc-500 truncate">
              Sample clips from this bundle
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
            {getPreviewBadge(active)}
          </span>
          {previews.length > 1 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-700 border border-zinc-200 tabular-nums">
              {safeIndex + 1}/{previews.length}
            </span>
          )}
        </div>
      </div>

      {/* Media Viewport */}
      <div className="relative bg-zinc-950">
        {active.type === 'mp4' && (
          <div className="relative flex items-center justify-center bg-zinc-950">
            <video
              key={active.src}
              ref={videoRef}
              src={active.src}
              poster={posterImage || undefined}
              autoPlay
              loop
              muted={isMuted}
              playsInline
              preload="metadata"
              controls
              onError={() => markFailed(active.originalUrl)}
              className="w-full max-h-[420px] object-contain bg-zinc-950"
            />
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute preview video' : 'Mute preview video'}
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-950/85 hover:bg-zinc-900 text-white border border-white/20 text-[11px] font-bold backdrop-blur-sm shadow-sm cursor-pointer transition-colors"
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-red-400" />
                  <span>Tap for Sound</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          </div>
        )}

        {active.type === 'gif' && (
          <div className="flex items-center justify-center bg-zinc-950">
            <img
              key={active.src}
              src={active.src}
              alt={`${title} animated GIF preview`}
              loading="lazy"
              decoding="async"
              onError={() => markFailed(active.originalUrl)}
              className="w-full max-h-[420px] object-contain bg-zinc-950"
            />
          </div>
        )}

        {(active.type === 'google-drive' ||
          active.type === 'youtube' ||
          active.type === 'iframe') && (
          <div className="aspect-video w-full bg-zinc-950">
            <iframe
              key={active.embedUrl}
              src={active.embedUrl}
              title={`${title} video preview ${safeIndex + 1}`}
              loading="lazy"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full border-0"
            />
          </div>
        )}
      </div>

      {/* Multi-clip switcher */}
      {previews.length > 1 && (
        <div className="px-3 py-2.5 bg-zinc-50 border-t border-zinc-200 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {previews.map((item, idx) => {
            const activeTab = idx === safeIndex;
            return (
              <button
                key={`${item.originalUrl}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 border transition-all cursor-pointer ${
                  activeTab
                    ? 'bg-red-600 text-white border-red-600 shadow-xs'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                }`}
              >
                {item.type === 'gif' ? `GIF ${idx + 1}` : `Preview ${idx + 1}`}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
