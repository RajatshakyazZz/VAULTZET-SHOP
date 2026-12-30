'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface Gta6StripClip {
  id: string;
  src: string;
  poster: string;
  label: string;
}

const DEFAULT_GTA6_STRIP_CLIPS: Gta6StripClip[] = [
  {
    id: 'clip-1',
    src: '/gta6-strip/clip-1.mp4',
    poster: '/gta6-strip/clip-1.webp',
    label: 'Vice City Gameplay Cut',
  },
  {
    id: 'clip-2',
    src: '/gta6-strip/clip-2.mp4',
    poster: '/gta6-strip/clip-2.webp',
    label: 'Neon Highway Supercars',
  },
  {
    id: 'clip-3',
    src: '/gta6-strip/clip-3.mp4',
    poster: '/gta6-strip/clip-3.webp',
    label: '5-Star Action Chase',
  },
  {
    id: 'clip-4',
    src: '/gta6-strip/clip-4.mp4',
    poster: '/gta6-strip/clip-4.webp',
    label: 'Lucia & Jason Storyline',
  },
  {
    id: 'clip-5',
    src: '/gta6-strip/clip-5.mp4',
    poster: '/gta6-strip/clip-5.webp',
    label: 'Cinematic Vice City Night',
  },
];

const COUNTDOWN_STORAGE_KEY = 'vz_gta6_launch_timer_v1';
const INITIAL_WINDOW_MS = ((6 * 24 + 18) * 3600 + 36 * 60 + 49) * 1000;

interface CountdownParts {
  days: string;
  hrs: string;
  min: string;
  sec: string;
}

function formatCountdown(remainingMs: number): CountdownParts {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const min = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  return {
    days: String(days).padStart(2, '0'),
    hrs: String(hrs).padStart(2, '0'),
    min: String(min).padStart(2, '0'),
    sec: String(sec).padStart(2, '0'),
  };
}

interface Gta6CinematicPreviewSectionProps {
  price: number;
  originalPrice: number;
  reelCountLabel: string;
  resolutionLabel: string;
  onBuyNow: () => void;
}

export default function Gta6CinematicPreviewSection({
  price,
  originalPrice,
  reelCountLabel,
  resolutionLabel,
  onBuyNow,
}: Gta6CinematicPreviewSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    formatCountdown(INITIAL_WINDOW_MS)
  );
  const [modalIndex, setModalIndex] = useState<number | null>(null);

  // Rolling launch countdown persisted in localStorage
  useEffect(() => {
    let targetTs = Date.now() + INITIAL_WINDOW_MS;
    try {
      const saved = Number(localStorage.getItem(COUNTDOWN_STORAGE_KEY) || 0);
      if (saved > Date.now() + 60_000) {
        targetTs = saved;
      } else {
        localStorage.setItem(COUNTDOWN_STORAGE_KEY, String(targetTs));
      }
    } catch {
      // ignore storage errors
    }

    const tick = () => {
      let diff = targetTs - Date.now();
      if (diff <= 0) {
        targetTs = Date.now() + INITIAL_WINDOW_MS;
        try {
          localStorage.setItem(COUNTDOWN_STORAGE_KEY, String(targetTs));
        } catch {}
        diff = INITIAL_WINDOW_MS;
      }
      setCountdown(formatCountdown(diff));
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Ensure all 5 strip videos stay strictly muted and play cleanly only while near viewport
  useEffect(() => {
    const node = sectionRef.current;
    const syncPlayback = (shouldPlay: boolean) => {
      videoRefs.current.forEach((vid) => {
        if (!vid) return;
        vid.muted = true;
        vid.defaultMuted = true;
        if (shouldPlay) {
          vid.play().catch(() => {});
        } else if (!vid.paused) {
          vid.pause();
        }
      });
    };

    if (!node || typeof IntersectionObserver === 'undefined') {
      syncPlayback(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        syncPlayback(visible);
      },
      { rootMargin: '200px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Escape key closes modal
  useEffect(() => {
    if (modalIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalIndex(null);
      if (e.key === 'ArrowRight') {
        setModalIndex((prev) =>
          prev === null ? null : (prev + 1) % DEFAULT_GTA6_STRIP_CLIPS.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setModalIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + DEFAULT_GTA6_STRIP_CLIPS.length) % DEFAULT_GTA6_STRIP_CLIPS.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalIndex]);

  const formattedPrice = Number(price || 99).toLocaleString('en-IN');
  const formattedOriginal = Number(originalPrice || 999).toLocaleString('en-IN');

  const timerBlocks: Array<{ value: string; unit: string }> = [
    { value: countdown.days, unit: 'days' },
    { value: countdown.hrs, unit: 'hrs' },
    { value: countdown.min, unit: 'min' },
    { value: countdown.sec, unit: 'sec' },
  ];

  const activeModalClip =
    modalIndex !== null ? DEFAULT_GTA6_STRIP_CLIPS[modalIndex] : null;

  return (
    <>
      <section
        ref={sectionRef}
        id="product-video-previews"
        aria-label="GTA 6 Silent 5-Column Video Previews"
        className="relative w-full overflow-hidden bg-[#070709] text-white border-y border-white/10 min-h-[540px] sm:min-h-[600px] lg:min-h-[660px] flex flex-col justify-end select-none scroll-mt-14"
      >
        {/* 5-Column Full-Bleed Silent Auto-Playing Video Strip */}
        <div
          aria-hidden="true"
          className="absolute inset-0 grid grid-cols-3 sm:grid-cols-5 gap-[1px] bg-black"
        >
          {DEFAULT_GTA6_STRIP_CLIPS.map((clip, idx) => (
            <div
              key={clip.id}
              onClick={() => setModalIndex(idx)}
              className={`relative w-full h-full overflow-hidden bg-zinc-950 cursor-pointer group ${
                idx >= 3 ? 'hidden sm:block' : 'block'
              }`}
            >
              <video
                ref={(el) => {
                  videoRefs.current[idx] = el;
                }}
                src={clip.src}
                poster={clip.poster}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                className="w-full h-full object-cover scale-[1.01] group-hover:scale-[1.04] transition-transform duration-700"
              />
            </div>
          ))}
        </div>

        {/* Smooth Bottom Cinematic Dark Vignette (zero hard seam, vibrant top half & crisp bottom text) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070709] via-[#070709]/65 via-[32%] to-transparent to-[68%]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(7,7,9,0.78)_0%,rgba(7,7,9,0.28)_42%,transparent_70%)]"
        />

        {/* Foreground Content Overlay: Bottom-Left Headline & Pills + Bottom-Right Countdown */}
        <div className="relative z-10 w-full max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-12 pb-8 sm:pb-11 lg:pb-12 pt-36 sm:pt-48">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-7 lg:gap-10">
            {/* Bottom-Left Editorial Copy & Pill CTAs */}
            <div className="max-w-[650px]">
              <h2 className="font-display font-bold text-white text-[34px] sm:text-[48px] lg:text-[56px] leading-[1.03] tracking-[-0.03em] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
                Viral GTA 6 Reels, straight
                <br />
                out of Vice City.
              </h2>

              <p className="mt-3.5 text-[14px] sm:text-[16px] text-white/80 leading-[1.55] max-w-[46ch] font-normal drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
                {reelCountLabel}+ clean {resolutionLabel} vertical clips ready for Reels &amp;
                Shorts. No editing, no gaming PC, no watermark — instant Drive access.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBuyNow}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-zinc-100 active:scale-[0.98] text-zinc-950 px-6 py-3 text-[14px] sm:text-[15px] font-semibold shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
                >
                  <span>Get the bundle</span>
                  <span className="text-zinc-500 font-medium tabular-nums">
                    ₹{formattedPrice}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setModalIndex(0)}
                  className="inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/18 active:scale-[0.98] backdrop-blur-md text-white border border-white/20 px-6 py-3 text-[14px] sm:text-[15px] font-medium transition-all cursor-pointer"
                >
                  Watch the reels
                </button>
              </div>
            </div>

            {/* Bottom-Right Launch Price + 4-Box Countdown */}
            <div className="shrink-0 flex flex-col items-start lg:items-end">
              <p className="text-[13px] sm:text-[14px] text-white/80 font-medium mb-2.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                Launch price. It is ₹{formattedOriginal} afterwards.
              </p>
              <div className="flex items-center gap-2">
                {timerBlocks.map((block) => (
                  <div
                    key={block.unit}
                    className="w-[58px] sm:w-[66px] py-2.5 sm:py-3 rounded-xl bg-black/55 backdrop-blur-md border border-white/15 text-center shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                  >
                    <span className="block font-display text-[20px] sm:text-[24px] font-bold text-white leading-none tabular-nums">
                      {block.value}
                    </span>
                    <span className="block text-[10.5px] sm:text-[11px] text-white/55 font-medium mt-1.5 leading-none">
                      {block.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Silent Full-Size 9:16 Reel Viewer Modal (when clicking "Watch the reels" or any strip) */}
      {activeModalClip && modalIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="GTA 6 Silent Reel Preview"
          onClick={() => setModalIndex(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[340px] sm:max-w-[370px] flex flex-col items-center gap-3.5"
          >
            <div className="w-full flex items-center justify-between text-white px-1">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-white/55 font-semibold">
                  Silent Preview {modalIndex + 1} / {DEFAULT_GTA6_STRIP_CLIPS.length}
                </p>
                <p className="text-sm font-bold text-white truncate">{activeModalClip.label}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalIndex(null)}
                aria-label="Close reel preview"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative w-full aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-950 border border-white/15 shadow-2xl">
              <video
                key={activeModalClip.id}
                src={activeModalClip.src}
                poster={activeModalClip.poster}
                autoPlay
                muted
                loop
                playsInline
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                className="w-full h-full object-cover"
              />

              <button
                type="button"
                onClick={() =>
                  setModalIndex(
                    (modalIndex - 1 + DEFAULT_GTA6_STRIP_CLIPS.length) %
                      DEFAULT_GTA6_STRIP_CLIPS.length
                  )
                }
                aria-label="Previous clip"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setModalIndex((modalIndex + 1) % DEFAULT_GTA6_STRIP_CLIPS.length)
                }
                aria-label="Next clip"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {DEFAULT_GTA6_STRIP_CLIPS.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setModalIndex(i)}
                  aria-label={`View clip ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === modalIndex ? 'w-6 bg-white' : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setModalIndex(null);
                onBuyNow();
              }}
              className="w-full py-3 px-6 rounded-full bg-white hover:bg-zinc-100 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all"
            >
              <span>Get the bundle</span>
              <span className="text-zinc-500 font-medium tabular-nums">₹{formattedPrice}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
