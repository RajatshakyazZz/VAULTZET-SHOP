'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Play,
  ArrowRight,
  FolderKanban,
  Film,
  ShieldCheck,
  Flame,
  Zap,
  Check,
  Sparkles,
  Video,
  Smartphone,
  Download,
  Layers,
  CheckCheck,
} from 'lucide-react';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { optimizeImageUrl } from '@/lib/imageOptimized';
import {
  STATIC_STORE_METRICS,
  type StoreMetrics,
} from '@/lib/storeMetrics';

interface HeroProps {
  initialMetrics?: StoreMetrics;
}

export default function Hero({ initialMetrics }: HeroProps) {
  const metrics = initialMetrics || STATIC_STORE_METRICS;
  const phrases = ['Ready to Post.', 'Built to Engage.', 'Made to Grow.'];
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [displayText, setDisplayText] = useState(phrases[0]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const [activeOffset, setActiveOffset] = useState(0);
  const [isRotating, setIsRotating] = useState(true);

  useEffect(() => {
    const onInteract = () => setHasInteracted(true);
    const events = ['scroll', 'pointerdown', 'touchstart', 'keydown'] as const;
    events.forEach((evt) =>
      window.addEventListener(evt, onInteract, { once: true, passive: true })
    );
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, onInteract));
    };
  }, []);

  useEffect(() => {
    if (!hasInteracted) return;
    const currentPhrase = phrases[phraseIndex];
    let timeout: NodeJS.Timeout;

    if (!isDeleting) {
      if (displayText.length < currentPhrase.length) {
        timeout = setTimeout(() => {
          setDisplayText(currentPhrase.slice(0, displayText.length + 1));
        }, 85);
      } else {
        timeout = setTimeout(() => {
          setIsDeleting(true);
        }, 2000);
      }
    } else {
      if (displayText.length > 0) {
        timeout = setTimeout(() => {
          setDisplayText(currentPhrase.slice(0, displayText.length - 1));
        }, 45);
      } else {
        setIsDeleting(false);
        setPhraseIndex((prev) => (prev + 1) % phrases.length);
      }
    }

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, phraseIndex, hasInteracted]);

  useEffect(() => {
    if (!hasInteracted || !isRotating) return;
    const interval = setInterval(() => {
      setActiveOffset((prev) => (prev + 1) % BUNDLE_PRODUCTS.length);
    }, 5500);
    return () => clearInterval(interval);
  }, [hasInteracted, isRotating]);

  const totalBundles = BUNDLE_PRODUCTS.length;
  const leftCard = BUNDLE_PRODUCTS[(activeOffset + totalBundles - 1) % totalBundles];
  const centerCard = BUNDLE_PRODUCTS[activeOffset % totalBundles];
  const rightCard = BUNDLE_PRODUCTS[(activeOffset + 1) % totalBundles];

  return (
    <>
      <section className="pt-6 pb-8 sm:pt-10 sm:pb-12 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-5">
              {/* Crisp Reference Hero Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-[5px] bg-white border border-zinc-200 shadow-[0_5px_20px_rgba(24,24,27,0.05)]">
                <Flame className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span className="vz-eyebrow text-zinc-900" style={{ color: '#18181b' }}>
                  INDIA&apos;S #1 VIRAL REELS BUNDLE STORE
                </span>
              </div>

              {/* Bold Space Grotesk Headline with Reference Highlight Underline */}
              <div>
                <h1 className="font-display text-[34px] sm:text-[48px] lg:text-[52px] font-bold text-zinc-950 tracking-[-0.025em] leading-[1.08]">
                  No Need Editing.
                  <br />
                  <span className="vz-highlight-word">Just Download,</span>
                  <br />
                  Upload &amp; Grow.
                </h1>
                <div className="font-display text-[20px] sm:text-[26px] font-bold tracking-tight leading-snug mt-3 flex items-center min-h-[30px] text-red-600">
                  <span>{displayText}</span>
                  <span className="w-[2.5px] h-[0.9em] bg-red-600 ml-1.5 inline-block animate-pulse shrink-0" />
                </div>
              </div>

              {/* Subtitle */}
              <p className="text-[14px] sm:text-[15.5px] text-zinc-500 font-normal max-w-[490px] leading-[1.75]">
                Stop wasting hours searching or editing reels from scratch. Unlock {metrics.totalReelsCompact} curated vertical HD videos across {metrics.bundleCount} bundles with instant Google Drive access.
              </p>

              {/* Action Buttons (Tactile Editorial Style) */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/shop"
                  prefetch={false}
                  className="vz-btn-red min-h-[52px] px-6 py-3 text-[13px] tracking-wide uppercase inline-flex items-center justify-center gap-2"
                >
                  <span>Browse Bundles</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>

                <a
                  href="#rbui-preview"
                  className="vz-btn-outline min-h-[52px] px-5 py-3 text-[13px] inline-flex items-center justify-center gap-2"
                >
                  <span className="w-5 h-5 rounded-full bg-zinc-950 flex items-center justify-center text-white shrink-0">
                    <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                  </span>
                  <span>View Previews</span>
                </a>
              </div>

              {/* Reference Micro-Copy Checkmarks */}
              <div className="flex flex-wrap items-center gap-4 text-[11.5px] font-medium text-zinc-500 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-emerald-600" />
                  Instant Drive Access
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  {metrics.totalReelsCompact} Reels
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  100% Watermark-Free
                </span>
              </div>

              {/* Clean Architectural Stat Strip (Desktop) */}
              <div className="hidden lg:grid grid-cols-3 gap-3 pt-2 max-w-xl">
                <div className="p-3.5 rounded-lg bg-white border border-zinc-200 shadow-[0_5px_20px_rgba(24,24,27,0.04)] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-red-50 border border-red-200/70 flex items-center justify-center text-red-600 shrink-0">
                    <FolderKanban className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-zinc-950 leading-none">{metrics.bundleCount}</div>
                    <div className="text-[10.5px] font-medium text-zinc-500 mt-1">Published Bundles</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-white border border-zinc-200 shadow-[0_5px_20px_rgba(24,24,27,0.04)] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-zinc-950 text-white flex items-center justify-center shrink-0">
                    <Film className="w-4 h-4 text-red-400" />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-zinc-950 leading-none">{metrics.totalReelsCompact}</div>
                    <div className="text-[10.5px] font-medium text-zinc-500 mt-1">Ready-to-Post Reels</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-white border border-zinc-200 shadow-[0_5px_20px_rgba(24,24,27,0.04)] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold text-zinc-950 leading-none">Up to 1080P</div>
                    <div className="text-[10.5px] font-medium text-zinc-500 mt-1">Maximum Quality</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Reference 3-Phone Showcase with Floating Tags & Circular Price Sticker */}
            <div
              className="lg:col-span-5 flex flex-col items-center justify-center relative mt-2 lg:mt-0"
              onMouseEnter={() => setIsRotating(false)}
              onMouseLeave={() => setIsRotating(true)}
            >
              <div className="relative w-full max-w-[440px] aspect-[460/420] flex items-center justify-center mx-auto">
                {/* Left Tilted Card */}
                {leftCard && (
                  <Link
                    href={`/product/${leftCard.slug}`}
                    prefetch={false}
                    key={`left-${leftCard.id}`}
                    className="absolute z-[1] w-[35%] h-[68%] top-[14%] left-[8%] rounded-[13px] border-[5px] border-white overflow-hidden shadow-[0_24px_50px_rgba(24,24,27,0.16)] -rotate-[14deg] bg-zinc-950 group block transition-transform duration-300 hover:scale-95"
                  >
                    <img
                      src={optimizeImageUrl(leftCard.thumbnail, 384, 75)}
                      alt={leftCard.title}
                      width={384}
                      height={683}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent flex flex-col justify-between p-2.5 text-white">
                      <div />
                      <div className="w-8 h-8 rounded-full bg-zinc-950/65 flex items-center justify-center mx-auto text-white border border-white/25">
                        <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                      </div>
                      <p className="text-[10px] font-bold text-white line-clamp-2 leading-tight">
                        {leftCard.title}
                      </p>
                    </div>
                  </Link>
                )}

                {/* Right Tilted Card */}
                {rightCard && (
                  <Link
                    href={`/product/${rightCard.slug}`}
                    prefetch={false}
                    key={`right-${rightCard.id}`}
                    className="absolute z-[1] w-[32%] h-[62%] top-[18%] left-[58%] rounded-[13px] border-[5px] border-white overflow-hidden shadow-[0_24px_50px_rgba(24,24,27,0.16)] rotate-[17deg] bg-zinc-950 group block transition-transform duration-300 hover:scale-95"
                  >
                    <img
                      src={optimizeImageUrl(rightCard.thumbnail, 384, 75)}
                      alt={rightCard.title}
                      width={384}
                      height={683}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent flex flex-col justify-between p-2.5 text-white">
                      <div />
                      <div className="w-8 h-8 rounded-full bg-zinc-950/65 flex items-center justify-center mx-auto text-white border border-white/25">
                        <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                      </div>
                      <p className="text-[10px] font-bold text-white line-clamp-2 leading-tight">
                        {rightCard.title}
                      </p>
                    </div>
                  </Link>
                )}

                {/* Center Jet-Black Smartphone Frame */}
                {centerCard && (
                  <Link
                    href={`/product/${centerCard.slug}`}
                    prefetch={false}
                    key={`center-${centerCard.id}`}
                    className="relative z-[3] w-[44%] h-[84%] rounded-[28px] border-[7px] border-zinc-950 bg-zinc-950 shadow-[0_25px_50px_rgba(24,24,27,0.2)] rotate-[4deg] overflow-hidden group block transition-transform duration-300 hover:scale-[1.02]"
                  >
                    {/* Top Phone Notch */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[78px] h-[16px] bg-zinc-950 rounded-b-[14px] z-20" />
                    <img
                      src={optimizeImageUrl(centerCard.thumbnail, 384, 75)}
                      alt={centerCard.title}
                      width={384}
                      height={683}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/95 via-black/15 to-transparent flex flex-col justify-between p-3 text-white z-10">
                      <div />
                      <div className="w-10 h-10 rounded-full bg-zinc-950/65 border border-white/30 flex items-center justify-center mx-auto text-white">
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      </div>
                      <div>
                        <span className="text-[8.5px] font-extrabold uppercase tracking-[0.14em] text-red-400 block mb-0.5">
                          HOT BUNDLE
                        </span>
                        <p className="font-display text-[12px] font-bold text-white line-clamp-2 leading-snug">
                          {centerCard.title}
                        </p>
                      </div>
                    </div>
                  </Link>
                )}

                {/* Floating Tag Top-Left */}
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-white border border-zinc-200 shadow-[0_5px_20px_rgba(24,24,27,0.06)] text-[11px] font-bold text-zinc-900 absolute top-[7%] left-[3%] -rotate-[6deg] z-[4]">
                  <Layers className="w-3.5 h-3.5 text-red-600" />
                  <span>{metrics.bundleCount}+ Packs</span>
                </div>

                {/* Floating Tag Right */}
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-white border border-zinc-200 shadow-[0_5px_20px_rgba(24,24,27,0.06)] text-[11px] font-bold text-zinc-900 absolute top-[38%] right-[0%] rotate-[5deg] z-[4]">
                  <Smartphone className="w-3.5 h-3.5 text-red-600" />
                  <span>9:16 Format</span>
                </div>

                {/* Floating Tag Bottom-Left */}
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-[7px] bg-white border border-zinc-200 shadow-[0_5px_20px_rgba(24,24,27,0.06)] text-[11px] font-bold text-zinc-900 absolute bottom-[9%] left-[5%] -rotate-[5deg] z-[4]">
                  <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Ready-to-Use</span>
                </div>

                {/* Iconic Sunshine Price Sticker */}
                <div
                  className="absolute bottom-[4%] right-[8%] z-[5] w-[86px] h-[86px] sm:w-[94px] sm:h-[94px] rounded-full bg-yellow-400 text-zinc-950 border-[4px] border-white shadow-[0_5px_20px_rgba(24,24,27,0.12)] flex flex-col items-center justify-center rotate-[10deg]"
                >
                  <small className="text-[8px] font-extrabold tracking-wider uppercase">STARTING</small>
                  <strong className="font-display text-[28px] sm:text-[32px] font-bold leading-none">₹49</strong>
                  <small className="text-[8px] font-extrabold tracking-wider uppercase">INSTANT</small>
                </div>
              </div>

              {/* Mobile Compact Stats */}
              <div className="grid lg:hidden grid-cols-3 gap-2 pt-3 w-full max-w-md">
                <div className="p-2.5 rounded-lg bg-white border border-zinc-200 text-center">
                  <div className="font-display text-sm font-bold text-zinc-950">{metrics.bundleCount}</div>
                  <div className="text-[9px] font-medium text-zinc-500">Bundles</div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-zinc-200 text-center">
                  <div className="font-display text-sm font-bold text-red-600">{metrics.totalReelsCompact}</div>
                  <div className="text-[9px] font-medium text-zinc-500">Total Reels</div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-zinc-200 text-center">
                  <div className="font-display text-sm font-bold text-zinc-950">1080P</div>
                  <div className="text-[9px] font-medium text-zinc-500">HD Quality</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Reference Benefit Strip */}
      <div className="border-y border-zinc-200 bg-white py-4 sm:py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3 sm:gap-5 text-xs font-semibold text-zinc-800">
          <span className="inline-flex items-center gap-2">
            <Video className="w-4 h-4 text-red-600 shrink-0" />
            {metrics.totalReelsCompact} ready-to-use reels
          </span>
          <span className="inline-flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-red-600 shrink-0" />
            Vertical 9:16 format
          </span>
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-red-600 shrink-0" />
            Zero watermarks &amp; commercial rights
          </span>
          <span className="inline-flex items-center gap-2">
            <Download className="w-4 h-4 text-red-600 shrink-0" />
            Bundles starting at just ₹49
          </span>
        </div>
      </div>
    </>
  );
}
