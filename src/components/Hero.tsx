'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Play, ArrowRight, FolderKanban, Film, ShieldCheck } from 'lucide-react';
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

  // Dynamic rotation state for the 3 hero preview cards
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

  // Typewriter effect (starts after first user interaction to prevent initial-load reflows)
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

  // Continuous auto-rotation every 5.5 seconds after user interaction unless user hovers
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
    <section className="pt-2 pb-2 sm:pt-6 sm:pb-6">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Main Hero Card Container matching Competitor Screenshot Exactly */}
        <div
          className="relative rounded-[24px] sm:rounded-[36px] bg-gradient-to-br from-[#ffffff] via-[#fffafa] to-[#fef2f2] border border-red-200/80 shadow-[0_12px_40px_rgba(220,38,38,0.06)] p-4 sm:p-10 lg:px-12 lg:py-11 overflow-hidden"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(220, 38, 38, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(220, 38, 38, 0.03) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        >
          {/* Ambient Crimson & Rose Glow on the Right Side (Behind the 3 Phones) */}
          <div
            className="pointer-events-none absolute -right-16 top-0 bottom-0 w-full lg:w-[58%] z-0"
            style={{
              background:
                'radial-gradient(circle at 65% 48%, rgba(244, 63, 94, 0.25) 0%, rgba(239, 68, 68, 0.16) 38%, rgba(254, 226, 226, 0.25) 68%, transparent 100%)',
            }}
          />

          {/* Subtle bottom-left crimson wave shape */}
          <div className="pointer-events-none absolute -left-12 -bottom-24 w-80 h-60 rounded-full bg-red-200/25 blur-2xl z-0" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-6 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-3.5 sm:space-y-6">
              
              {/* Eyebrow SEO Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 border border-red-200/80 text-red-700 text-[11px] sm:text-xs font-bold tracking-wide uppercase shadow-xs">
                <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                <span>India&apos;s #1 Reel Bundle Store • Vaultzet</span>
              </div>

              {/* High-Impact Value-Driven H1 */}
              <div>
                <h1 className="text-[28px] sm:text-[44px] lg:text-[54px] font-black text-slate-950 tracking-[-0.03em] leading-[1.08]">
                  Download Viral Reels Bundles for <span className="text-red-600">Creators in India.</span>
                </h1>
                <div className="text-[24px] sm:text-[38px] lg:text-[46px] font-black tracking-[-0.03em] leading-[1.08] mt-1.5 flex items-center min-h-[34px] sm:min-h-[52px]">
                  <span className="bg-gradient-to-r from-red-600 via-rose-600 to-red-500 bg-clip-text text-transparent pb-1">
                    {displayText}
                  </span>
                  <span className="w-[2.5px] h-[0.88em] bg-red-400 ml-1.5 inline-block animate-pulse shrink-0" />
                </div>
              </div>

              {/* Subtitle */}
              <p className="text-[13px] sm:text-[15.5px] text-slate-600 font-medium max-w-xl leading-[1.5] sm:leading-[1.6]">
                Download polished reels bundles for Instagram, YouTube Shorts and Facebook. Pick your niche, preview the content and get instant secure access after purchase.
              </p>

              {/* Action Buttons matching Competitor Screenshot - Side by Side on Mobile */}
              <div className="flex flex-wrap sm:flex-nowrap items-stretch sm:items-center gap-2.5 sm:gap-3.5 pt-0.5 sm:pt-1">
                <Link
                  href="/shop"
                  prefetch={false}
                  className="flex-1 sm:flex-none min-w-[152px] px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-extrabold text-[13px] sm:text-[14px] flex items-center justify-center gap-2 sm:gap-2.5 shadow-[0_10px_24px_rgba(225,29,72,0.28)] hover:scale-[1.02] active:scale-95 transition-all"
                >
                  <span className="hidden sm:flex w-6 h-6 rounded-lg bg-white/20 items-center justify-center text-xs leading-none shrink-0">
                    ▣
                  </span>
                  <span className="whitespace-nowrap">Browse Bundles</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                </Link>

                <a
                  href="#rbui-preview"
                  className="flex-1 sm:flex-none min-w-[140px] px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white text-slate-900 border border-slate-200 font-extrabold text-[13px] sm:text-[14px] flex items-center justify-center gap-2 sm:gap-2.5 shadow-xs hover:shadow-md transition-all hover:bg-red-50/40 hover:border-red-200 active:scale-95"
                >
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-950 flex items-center justify-center text-white shrink-0">
                    <Play className="w-2 h-2 sm:w-2.5 sm:h-2.5 fill-white ml-0.5" />
                  </div>
                  <span className="whitespace-nowrap">View Previews</span>
                </a>
              </div>

              {/* 3 Glossy Color Stat Cards on Desktop */}
              <div className="hidden lg:grid grid-cols-3 gap-3.5 pt-3 max-w-xl">
                {/* Published Bundles (Imperial Red Gradient) */}
                <div className="relative overflow-hidden p-3.5 rounded-[20px] bg-gradient-to-br from-red-600 via-rose-600 to-red-700 text-white flex flex-col items-center text-center shadow-[0_10px_24px_rgba(225,29,72,0.25)]">
                  <div className="absolute -right-5 -bottom-6 w-20 h-20 rounded-full bg-white/12 pointer-events-none" />
                  <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0 mb-1">
                    <FolderKanban className="w-4 h-4 text-white" />
                  </div>
                  <div className="leading-tight relative z-10">
                    <div className="text-[20px] font-black tracking-tight">{metrics.bundleCount}</div>
                    <div className="text-[10px] font-bold text-white/90 mt-0.5">Published Bundles</div>
                  </div>
                </div>

                {/* Ready-to-Post Reels (Obsidian Slate Gradient) */}
                <div className="relative overflow-hidden p-3.5 rounded-[20px] bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 text-white flex flex-col items-center text-center shadow-[0_10px_24px_rgba(15,23,42,0.3)]">
                  <div className="absolute -right-5 -bottom-6 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />
                  <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 mb-1">
                    <Film className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="leading-tight relative z-10">
                    <div className="text-[20px] font-black tracking-tight">{metrics.totalReelsCompact}</div>
                    <div className="text-[10px] font-bold text-slate-300 mt-0.5">Ready-to-Post Reels</div>
                  </div>
                </div>

                {/* Up to 1080P Maximum Quality (Emerald Gradient) */}
                <div className="relative overflow-hidden p-3.5 rounded-[20px] bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex flex-col items-center text-center shadow-[0_10px_24px_rgba(16,185,129,0.22)]">
                  <div className="absolute -right-5 -bottom-6 w-20 h-20 rounded-full bg-white/12 pointer-events-none" />
                  <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0 mb-1">
                    <ShieldCheck className="w-4 h-4 text-white" />
                  </div>
                  <div className="leading-tight relative z-10">
                    <div className="text-[16px] font-black tracking-tight leading-none">Up to 1080P</div>
                    <div className="text-[10px] font-bold text-white/90 mt-1">Maximum Quality</div>
                  </div>
                </div>
              </div>

            </div>

            {/* Right: 3 Phone Stack with Pink/Lavender Aura matching Competitor Screenshot */}
            <div
              className="lg:col-span-5 flex flex-col items-center justify-center relative mt-1 sm:mt-0"
              onMouseEnter={() => setIsRotating(false)}
              onMouseLeave={() => setIsRotating(true)}
            >
              {/* Extra Concentrated Crimson/Rose Glow Directly Behind the 3 Phones */}
              <div
                className="pointer-events-none absolute inset-0 -m-6 rounded-full opacity-90 z-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(244, 63, 94, 0.35) 0%, rgba(239, 68, 68, 0.18) 45%, transparent 72%)',
                }}
              />

              {/* 3 Phone Cards Container - Tightly clustered and proportional on mobile */}
              <div className="relative z-10 w-full max-w-[340px] sm:max-w-[380px] h-[235px] sm:h-[310px] lg:h-[340px] flex items-center justify-center">
                
                {/* Left Card (-8deg tilt, tucked behind center card) */}
                {leftCard && (
                  <Link
                    href={`/product/${leftCard.slug}`}
                    prefetch={false}
                    key={`left-${leftCard.id}`}
                    className="absolute z-10 w-[104px] sm:w-[142px] lg:w-[162px] aspect-[9/16] rounded-[16px] sm:rounded-[24px] overflow-hidden shadow-[0_12px_28px_rgba(30,15,70,0.2)] sm:shadow-[0_20px_45px_rgba(30,15,70,0.22)] border-[3.5px] sm:border-[5px] border-white transform -rotate-[8deg] -translate-x-[52px] sm:-translate-x-[72px] lg:-translate-x-[82px] translate-y-1 sm:translate-y-2 transition-all hover:scale-95 duration-500 block bg-slate-900 group"
                  >
                    <img
                      src={optimizeImageUrl(leftCard.thumbnail, 384, 75)}
                      alt={leftCard.title}
                      width={384}
                      height={683}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent flex flex-col justify-between p-2 sm:p-3 text-white">
                      <div />
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-white/95 shadow-md flex items-center justify-center mx-auto text-red-600">
                        <Play className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 fill-red-600 ml-0.5" />
                      </div>
                      <div>
                        <span className="text-[7px] sm:text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-white/80 block mb-0.5">
                          HOT PREVIEW
                        </span>
                        <p className="text-[9px] sm:text-[11px] font-extrabold text-white line-clamp-2 leading-tight">
                          {leftCard.title}
                        </p>
                      </div>
                    </div>
                  </Link>
                )}

                {/* Right Card (+8deg tilt, tucked behind center card) */}
                {rightCard && (
                  <Link
                    href={`/product/${rightCard.slug}`}
                    prefetch={false}
                    key={`right-${rightCard.id}`}
                    className="absolute z-10 w-[104px] sm:w-[142px] lg:w-[162px] aspect-[9/16] rounded-[16px] sm:rounded-[24px] overflow-hidden shadow-[0_12px_28px_rgba(30,15,70,0.2)] sm:shadow-[0_20px_45px_rgba(30,15,70,0.22)] border-[3.5px] sm:border-[5px] border-white transform rotate-[8deg] translate-x-[52px] sm:translate-x-[72px] lg:translate-x-[82px] translate-y-1 sm:translate-y-2 transition-all hover:scale-95 duration-500 block bg-slate-900 group"
                  >
                    <img
                      src={optimizeImageUrl(rightCard.thumbnail, 384, 75)}
                      alt={rightCard.title}
                      width={384}
                      height={683}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent flex flex-col justify-between p-2 sm:p-3 text-white">
                      <div />
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-white/95 shadow-md flex items-center justify-center mx-auto text-red-600">
                        <Play className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 fill-red-600 ml-0.5" />
                      </div>
                      <div>
                        <span className="text-[7px] sm:text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-white/80 block mb-0.5">
                          PREVIEW
                        </span>
                        <p className="text-[9px] sm:text-[11px] font-extrabold text-white line-clamp-2 leading-tight">
                          {rightCard.title}
                        </p>
                      </div>
                    </div>
                  </Link>
                )}

                {/* Center Upright Card (Front, crimson border, proportional sizing) */}
                {centerCard && (
                  <Link
                    href={`/product/${centerCard.slug}`}
                    prefetch={false}
                    key={`center-${centerCard.id}`}
                    className="relative z-20 w-[126px] sm:w-[170px] lg:w-[195px] aspect-[9/16] rounded-[20px] sm:rounded-[26px] overflow-hidden shadow-[0_16px_36px_rgba(239,68,68,0.28)] sm:shadow-[0_26px_60px_rgba(239,68,68,0.32)] border-[4.5px] sm:border-[6px] border-red-500 -translate-y-1 sm:-translate-y-2 transition-all hover:scale-[1.03] duration-500 block bg-slate-900 group"
                  >
                    <img
                      src={optimizeImageUrl(centerCard.thumbnail, 384, 75)}
                      alt={centerCard.title}
                      width={384}
                      height={683}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/20 to-transparent flex flex-col justify-between p-2.5 sm:p-3.5 text-white">
                      <div />

                      <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-white/95 shadow-lg flex items-center justify-center mx-auto text-red-600">
                        <Play className="w-3 h-3 sm:w-4 sm:h-4 fill-red-600 ml-0.5" />
                      </div>

                      <div>
                        <span className="text-[7.5px] sm:text-[9px] font-extrabold uppercase tracking-[0.14em] text-white/85 block mb-0.5 sm:mb-1">
                          HOT PREVIEW
                        </span>
                        <p className="text-[10.5px] sm:text-[12.5px] font-black text-white line-clamp-2 leading-snug">
                          {centerCard.title}
                        </p>
                      </div>
                    </div>
                  </Link>
                )}

              </div>

              {/* Bottom Quality Badges matching Competitor Screenshot */}
              <div className="relative z-10 flex items-center justify-center gap-2 sm:gap-3 mt-2 sm:mt-3">
                <span className="px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-[11px] font-extrabold bg-white/95 text-slate-900 border border-slate-200 shadow-sm">
                  9:16 Vertical
                </span>
                <span className="px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-[11px] font-extrabold bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-sm">
                  1080P Available
                </span>
              </div>

              {/* 3 Glossy Color Stat Cards on Mobile */}
              <div className="grid lg:hidden grid-cols-3 gap-2 pt-2.5 sm:pt-3 w-full max-w-md relative z-10">
                {/* Published Bundles (Imperial Red Gradient) */}
                <div className="relative overflow-hidden p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-gradient-to-br from-red-600 via-rose-600 to-red-700 text-white flex flex-col items-center text-center shadow-[0_8px_20px_rgba(225,29,72,0.25)]">
                  <div className="absolute -right-5 -bottom-6 w-16 h-16 rounded-full bg-white/12 pointer-events-none" />
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0 mb-1">
                    <FolderKanban className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="leading-tight relative z-10">
                    <div className="text-[14px] sm:text-[16px] font-black tracking-tight">{metrics.bundleCount}</div>
                    <div className="text-[8.5px] sm:text-[9px] font-bold text-white/90 mt-0.5 line-clamp-1">Published Bundles</div>
                  </div>
                </div>

                {/* Ready-to-Post Reels (Obsidian Slate Gradient) */}
                <div className="relative overflow-hidden p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 text-white flex flex-col items-center text-center shadow-[0_8px_20px_rgba(15,23,42,0.3)]">
                  <div className="absolute -right-5 -bottom-6 w-16 h-16 rounded-full bg-white/10 pointer-events-none" />
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 mb-1">
                    <Film className="w-3.5 h-3.5 text-rose-400" />
                  </div>
                  <div className="leading-tight relative z-10">
                    <div className="text-[14px] sm:text-[16px] font-black tracking-tight">{metrics.totalReelsCompact}</div>
                    <div className="text-[8.5px] sm:text-[9px] font-bold text-slate-300 mt-0.5 line-clamp-1">Ready-to-Post Reels</div>
                  </div>
                </div>

                {/* Up to 1080P Maximum Quality (Emerald Gradient) */}
                <div className="relative overflow-hidden p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex flex-col items-center text-center shadow-[0_8px_20px_rgba(16,185,129,0.22)]">
                  <div className="absolute -right-5 -bottom-6 w-16 h-16 rounded-full bg-white/12 pointer-events-none" />
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0 mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="leading-tight relative z-10">
                    <div className="text-[12px] sm:text-[13px] font-black tracking-tight leading-none">Up to 1080P</div>
                    <div className="text-[8.5px] sm:text-[9px] font-bold text-white/90 mt-1 line-clamp-1">Maximum Quality</div>
                  </div>
                </div>
              </div>

            </div>

          </div>

        </div>

      </div>
    </section>
  );
}
