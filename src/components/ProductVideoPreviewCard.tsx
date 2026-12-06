'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Film,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { extractProductVideoPreviews, ParsedVideoPreview } from '@/lib/videoEmbed';

const PRODUCT_PREVIEW_PLAY_EVENT = 'vaultzet:product-preview-play';

interface ProductVideoPreviewCardProps {
  title: string;
  previewVideoUrl?: string | null;
  previewVideoUrls?: string[] | null;
  enabled?: boolean;
  posterImage?: string;
  price?: number;
  resolution?: string;
  onBuyClick?: () => void;
  variant?: 'light' | 'dark';
  ctaLabel?: string;
  heading?: string;
  subheading?: string;
}

function getPreviewBadge(item: ParsedVideoPreview, index: number): string {
  if (item.type === 'gif') return `GIF #${index + 1}`;
  if (item.type === 'mp4') return `Reel #${index + 1}`;
  if (item.type === 'google-drive') return `Drive #${index + 1}`;
  if (item.type === 'youtube') return `Short #${index + 1}`;
  return `Clip #${index + 1}`;
}

interface ReelPreviewItemProps {
  item: ParsedVideoPreview;
  index: number;
  title: string;
  posterImage?: string;
  autoPlayInitial?: boolean;
  sizeClass: string;
  darkSurface?: boolean;
  onError: (url: string) => void;
}

function ReelPreviewItem({
  item,
  index,
  title,
  posterImage,
  autoPlayInitial = false,
  sizeClass,
  darkSurface = false,
  onError,
}: ReelPreviewItemProps) {
  const cardId = `${index}:${item.originalUrl}`;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasInteracted, setHasInteracted] = useState(autoPlayInitial);
  const [isPlaying, setIsPlaying] = useState(autoPlayInitial);
  const [isMuted, setIsMuted] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);

  useEffect(() => {
    const onOtherPlay = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (detail !== cardId && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    };
    window.addEventListener(PRODUCT_PREVIEW_PLAY_EVENT, onOtherPlay);
    return () => window.removeEventListener(PRODUCT_PREVIEW_PLAY_EVENT, onOtherPlay);
  }, [cardId]);

  const handleStartOrUnmute = async () => {
    window.dispatchEvent(new CustomEvent(PRODUCT_PREVIEW_PLAY_EVENT, { detail: cardId }));
    const el = videoRef.current;

    if (!hasInteracted) {
      setHasInteracted(true);
      setIsBuffering(true);
    }

    if (!el) return;

    try {
      el.muted = false;
      setIsMuted(false);
      await el.play();
      setIsPlaying(true);
      setIsBuffering(false);
    } catch {
      try {
        el.muted = true;
        setIsMuted(true);
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      } finally {
        setIsBuffering(false);
      }
    }
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      window.dispatchEvent(new CustomEvent(PRODUCT_PREVIEW_PLAY_EVENT, { detail: cardId }));
    }
    if (el) {
      el.muted = nextMuted;
      if (!nextMuted && el.paused) {
        el.play().catch(() => {});
        setIsPlaying(true);
      }
    }
  };

  return (
    <div
      className={`group relative ${sizeClass} aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-950 border transition-all duration-300 select-none ${
        isPlaying && !isMuted
          ? 'border-red-600 ring-4 ring-red-500/20 shadow-xl'
          : darkSurface
          ? 'border-zinc-800 hover:border-red-500/70 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.65)]'
          : 'border-zinc-200 hover:border-red-400 shadow-[0_18px_40px_-18px_rgba(24,24,27,0.38)]'
      }`}
    >
      {/* 1. Direct Video (.mp4 / .webm / .mov / .m4v / .ogv) */}
      {item.type === 'mp4' && (
        <>
          <video
            ref={videoRef}
            src={item.src}
            poster={index === 0 ? posterImage || undefined : undefined}
            autoPlay={autoPlayInitial}
            loop
            muted={isMuted}
            playsInline
            preload={autoPlayInitial ? 'auto' : 'metadata'}
            controls={hasInteracted && isPlaying}
            controlsList="nodownload"
            onWaiting={() => setIsBuffering(true)}
            onCanPlay={() => setIsBuffering(false)}
            onPlaying={() => {
              setIsBuffering(false);
              setIsPlaying(true);
            }}
            onPause={() => {
              setIsPlaying(false);
              setIsBuffering(false);
            }}
            onError={() => onError(item.originalUrl)}
            className="w-full h-full object-cover bg-zinc-950"
          />

          {/* Top Floating Status & Sound Controls */}
          <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1.5 z-20">
            <span className="px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-sm border border-white/20 text-[10px] font-black text-white uppercase tracking-wider">
              {getPreviewBadge(item, index)}
            </span>

            {isPlaying ? (
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-950/85 hover:bg-zinc-900 text-white border border-white/25 text-[10px] font-bold backdrop-blur-sm shadow-sm cursor-pointer transition-colors"
              >
                {isBuffering ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-red-400" />
                    <span>Loading</span>
                  </>
                ) : isMuted ? (
                  <>
                    <VolumeX className="w-3 h-3 text-amber-300" />
                    <span>Tap for Sound</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3 h-3 text-emerald-400" />
                    <span>Sound On</span>
                  </>
                )}
              </button>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-red-600 text-[9px] font-black text-white uppercase tracking-wider shadow-sm">
                9:16 HD
              </span>
            )}
          </div>

          {/* Center Tap-to-Play Overlay when Paused */}
          {!isPlaying && (
            <button
              type="button"
              onClick={handleStartOrUnmute}
              aria-label={`Play ${title} preview ${index + 1}`}
              className="absolute inset-0 w-full h-full z-10 flex flex-col items-center justify-center cursor-pointer bg-gradient-to-t from-zinc-950/85 via-zinc-950/20 to-zinc-950/50 focus:outline-none"
            >
              <span className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-xl shadow-red-600/40 group-hover:scale-110 active:scale-95 transition-transform">
                <Play className="w-6 h-6 fill-white ml-0.5" />
              </span>
              <span className="mt-2.5 px-3 py-1 rounded-full bg-zinc-950/80 border border-white/20 text-[11px] font-extrabold text-white tracking-wide">
                Tap to Play Reel
              </span>
            </button>
          )}
        </>
      )}

      {/* 2. Animated GIF Preview */}
      {item.type === 'gif' && (
        <>
          <img
            src={item.src}
            alt={`${title} 9:16 preview ${index + 1}`}
            loading="lazy"
            decoding="async"
            onError={() => onError(item.originalUrl)}
            className="w-full h-full object-cover bg-zinc-950"
          />
          <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1.5 z-10">
            <span className="px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-sm border border-white/20 text-[10px] font-black text-white uppercase tracking-wider">
              {getPreviewBadge(item, index)}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-[9px] font-black text-white uppercase tracking-wider shadow-sm">
              9:16 GIF
            </span>
          </div>
        </>
      )}

      {/* 3. Google Drive / YouTube / Vimeo in True 9:16 Phone Ratio */}
      {(item.type === 'google-drive' ||
        item.type === 'youtube' ||
        item.type === 'iframe') && (
        <div className="relative w-full h-full bg-zinc-950">
          <iframe
            src={item.embedUrl}
            title={`${title} video preview ${index + 1}`}
            loading="lazy"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-full border-0"
          />
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-10">
            <span className="px-2 py-0.5 rounded-md bg-zinc-950/80 backdrop-blur-sm border border-white/20 text-[10px] font-black text-white uppercase tracking-wider">
              {getPreviewBadge(item, index)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductVideoPreviewCard({
  title,
  previewVideoUrl,
  previewVideoUrls,
  enabled = true,
  posterImage,
  price,
  resolution = '1080P Full HD',
  onBuyClick,
  variant = 'light',
  ctaLabel,
  heading = 'Watch Real Sample Reels (9:16 Preview)',
  subheading,
}: ProductVideoPreviewCardProps) {
  const isDark = variant === 'dark';
  const rawPreviews = useMemo(
    () => extractProductVideoPreviews(previewVideoUrl, previewVideoUrls),
    [previewVideoUrl, previewVideoUrls]
  );

  const previewSignature = rawPreviews.map((item) => item.originalUrl).join('|');
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFailedUrls([]);
  }, [previewSignature]);

  const previews = useMemo(
    () => rawPreviews.filter((item) => !failedUrls.includes(item.originalUrl)),
    [rawPreviews, failedUrls]
  );

  if (enabled === false || previews.length === 0) {
    return null;
  }

  const markFailed = (url: string) => {
    setFailedUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({
      left: dir === 'left' ? -290 : 290,
      behavior: 'smooth',
    });
  };

  const count = previews.length;

  return (
    <section
      id="product-video-previews"
      aria-label="Product 9:16 Video Previews"
      className={
        isDark
          ? 'py-10 sm:py-14 bg-zinc-950 text-white border-y border-zinc-800 scroll-mt-14'
          : 'rounded-2xl sm:rounded-3xl bg-white border border-zinc-200/90 p-3.5 sm:p-6 shadow-[0_14px_40px_-16px_rgba(24,24,27,0.08)] space-y-4 sm:space-y-5 text-zinc-950 scroll-mt-16'
      }
    >
      <div className={isDark ? 'max-w-[1060px] mx-auto px-4 sm:px-6 space-y-5 sm:space-y-6' : 'space-y-4 sm:space-y-5'}>
        {/* Pro Landing Page Header */}
        <div className="text-center max-w-xl mx-auto">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wider mb-2 ${
              isDark
                ? 'bg-red-500/15 border-red-500/30 text-red-400'
                : 'bg-red-50 border-red-200/80 text-red-700'
            }`}
          >
            <Film className={`w-3.5 h-3.5 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
            <span>
              Inside Bundle Previews • {count} {count === 1 ? 'Clip' : 'Clips'}
            </span>
          </div>

          <h2
            className={`font-display text-lg sm:text-[30px] font-bold tracking-tight leading-tight ${
              isDark ? 'text-white' : 'text-zinc-950'
            }`}
          >
            {heading}
          </h2>
          <p
            className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
              isDark ? 'text-zinc-400' : 'text-zinc-500'
            }`}
          >
            {subheading ||
              `Actual ${resolution} vertical clips from inside this bundle — preview before buying with instant Google Drive access.`}
          </p>

          <div
            className={`flex flex-wrap items-center justify-center gap-1.5 mt-2.5 text-[10px] sm:text-[11px] font-bold ${
              isDark ? 'text-zinc-300' : 'text-zinc-700'
            }`}
          >
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border ${
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200/80'
              }`}
            >
              <CheckCircle2 className={`w-3 h-3 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
              <span>9:16 Vertical Fit</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border ${
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200/80'
              }`}
            >
              <ShieldCheck className={`w-3 h-3 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
              <span>No Watermark</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border ${
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200/80'
              }`}
            >
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Ready to Post</span>
            </span>
          </div>
        </div>

        {/* Stage 1: Single Clip — Centered Crisp Phone Showcase */}
        {count === 1 && (
          <div
            className={`rounded-2xl border py-5 sm:py-7 px-3 flex justify-center ${
              isDark
                ? 'bg-zinc-900/60 border-zinc-800'
                : 'bg-gradient-to-b from-zinc-50 to-zinc-100/70 border-zinc-200/80'
            }`}
          >
            <ReelPreviewItem
              item={previews[0]}
              index={0}
              title={title}
              posterImage={posterImage}
              autoPlayInitial={previews[0].type === 'mp4'}
              sizeClass="w-[245px] sm:w-[280px] md:w-[300px]"
              darkSurface={isDark}
              onError={markFailed}
            />
          </div>
        )}

        {/* Stage 2: 2–3 Clips — Mobile Snap Carousel + Desktop Centered Pro Grid */}
        {(count === 2 || count === 3) && (
          <div
            className={`flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory pb-2 md:pb-0 scrollbar-none md:grid md:overflow-visible md:mx-auto ${
              count === 2
                ? 'md:grid-cols-2 md:max-w-[610px] md:gap-6'
                : 'md:grid-cols-3 md:max-w-[900px] md:gap-5'
            }`}
          >
            {previews.map((item, idx) => (
              <ReelPreviewItem
                key={`${item.originalUrl}-${idx}`}
                item={item}
                index={idx}
                title={title}
                posterImage={posterImage}
                autoPlayInitial={idx === 0 && item.type === 'mp4'}
                sizeClass="w-[225px] sm:w-[250px] shrink-0 snap-center md:w-full"
                darkSurface={isDark}
                onError={markFailed}
              />
            ))}
          </div>
        )}

        {/* Stage 3: 4+ Clips — Interactive Horizontal 9:16 Reel Carousel */}
        {count >= 4 && (
          <div className="space-y-3">
            <div
              className={`flex items-center justify-between border-t pt-3 ${
                isDark ? 'border-zinc-800' : 'border-zinc-100'
              }`}
            >
              <p className={`text-[11px] font-bold ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                Swipe or scroll to preview all {count} 9:16 reels
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollCarousel('left')}
                  aria-label="Scroll preview left"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer shadow-xs ${
                    isDark
                      ? 'border-zinc-700 bg-zinc-900 hover:bg-red-600 text-white'
                      : 'border-zinc-200 bg-white hover:bg-red-50 hover:text-red-700 text-zinc-600'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel('right')}
                  aria-label="Scroll preview right"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer shadow-xs ${
                    isDark
                      ? 'border-zinc-700 bg-zinc-900 hover:bg-red-600 text-white'
                      : 'border-zinc-200 bg-white hover:bg-red-50 hover:text-red-700 text-zinc-600'
                  }`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={carouselRef}
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              className="flex items-stretch gap-3.5 sm:gap-4 overflow-x-auto pb-2 pt-1 scroll-smooth snap-x snap-mandatory scrollbar-none [&::-webkit-scrollbar]:hidden"
            >
              {previews.map((item, idx) => (
                <ReelPreviewItem
                  key={`${item.originalUrl}-${idx}`}
                  item={item}
                  index={idx}
                  title={title}
                  posterImage={posterImage}
                  autoPlayInitial={idx === 0 && item.type === 'mp4'}
                  sizeClass="w-[220px] sm:w-[245px] md:w-[255px] shrink-0 snap-start"
                  darkSurface={isDark}
                  onError={markFailed}
                />
              ))}
            </div>
          </div>
        )}

        {/* Optional Direct Unlock CTA */}
        {onBuyClick && typeof price === 'number' && price > 0 && (
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={onBuyClick}
              className={
                isDark
                  ? 'vz-btn-red px-7 py-3.5 text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer'
                  : 'w-full sm:w-auto sm:min-w-[340px] px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-xs sm:text-sm shadow-md shadow-red-500/25 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer'
              }
            >
              <Zap className="w-4 h-4 fill-white" />
              <span>{ctaLabel || `Unlock Full Bundle — ₹${price} (Instant Drive Link)`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
