'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Languages,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { EBOOK_PRODUCT_ID, EbookLandingConfig } from '@/lib/ebookLanding';
import { track } from '@/lib/analytics';
import './ebook.css';

interface Props {
  config: EbookLandingConfig;
}

export default function EbookLandingClient({ config }: Props) {
  const router = useRouter();

  const initialSeconds = Math.max(300, (config.timerMinutes || 15) * 60);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isHeaderCondensed, setIsHeaderCondensed] = useState(false);

  const [peekLanguage, setPeekLanguage] = useState<'en' | 'hi'>('hi');
  const [activeRuleIndex, setActiveRuleIndex] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [isNavigating, setIsNavigating] = useState(false);

  const allMedia = useMemo(() => {
    const raw = [config.featuredImage, ...(config.galleryImages || [])]
      .map((u) => String(u || '').trim())
      .filter((u) => u.startsWith('http') || u.startsWith('/'));
    return Array.from(new Set(raw));
  }, [config.featuredImage, config.galleryImages]);

  const discountPercent = useMemo(() => {
    if (!config.regularPrice || config.regularPrice <= config.price) return 80;
    return Math.round(((config.regularPrice - config.price) / config.regularPrice) * 100);
  }, [config.price, config.regularPrice]);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? initialSeconds : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [initialSeconds]);

  useEffect(() => {
    const onScroll = () => {
      const top = window.scrollY || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(100, Math.round((top / maxScroll) * 100)));
      setIsHeaderCondensed(top > 28);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    track('view_item', {
      currency: 'INR',
      value: Number(config.price || 199),
      items: [
        {
          item_id: EBOOK_PRODUCT_ID,
          item_name: config.title,
          item_category: 'Ebooks',
          price: Number(config.price || 199),
          quantity: 1,
        },
      ],
    });
  }, [config.price, config.title]);

  const formatClock = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleCheckout = (sourceLabel: string) => {
    setIsNavigating(true);
    track('cta_click', { cta_text: sourceLabel, cta_url: '/ebook/checkout' });
    track('begin_checkout', {
      currency: 'INR',
      value: Number(config.price || 199),
      items: [
        {
          item_id: EBOOK_PRODUCT_ID,
          item_name: config.title,
          item_category: 'Ebooks',
          price: Number(config.price || 199),
          quantity: 1,
        },
      ],
    });
    router.push('/ebook/checkout');
  };

  const activeRule = config.sampleRules[activeRuleIndex] || config.sampleRules[0];

  if (!config.enabled) {
    return (
      <div className="ebook-canvas flex items-center justify-center p-6">
        <div className="ebook-sky-dots" aria-hidden="true" />
        <div className="ebook-sky-texture" aria-hidden="true" />
        <div className="ebook-paper-grain" aria-hidden="true" />
        <div className="relative z-10 max-w-md w-full bg-white border border-sky-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
          <BookOpen className="w-8 h-8 text-[#0284C7] mx-auto" />
          <h1 className="text-xl font-black text-[#0C2340]">Edition Temporarily Paused</h1>
          <p className="text-sm text-slate-600">Please check back shortly.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ebook-canvas pb-28 lg:pb-12">
      {/* Sky Blue Animated White Dots & Eye-Catching Micro-Texture */}
      <div className="ebook-sky-dots" aria-hidden="true" />
      <div className="ebook-sky-texture" aria-hidden="true" />
      <div className="ebook-paper-grain" aria-hidden="true" />

      {/* 1. ANIMATED TOP TICKER BAR */}
      <div className="relative z-40 bg-[#0369A1] text-white overflow-hidden border-b border-sky-700">
        <div className="ebook-ticker-track py-2 text-[11px] sm:text-xs font-bold tracking-wide uppercase whitespace-nowrap">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 px-4">
              <span className="inline-flex items-center gap-1.5 text-sky-100">
                <Clock className="w-3.5 h-3.5 text-white" />
                Offer Ends in {formatClock(secondsLeft)}
              </span>
              <span className="text-sky-300">•</span>
              <span>Hindi PDF + English PDF Included</span>
              <span className="text-sky-300">•</span>
              <span>Rule + Explanation + Example Format</span>
              <span className="text-sky-300">•</span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. ANIMATED BOLD HEADER WITH MAIN HEADLINE */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 border-b ${
          isHeaderCondensed
            ? 'bg-white/95 backdrop-blur-md border-sky-200 shadow-xs py-2.5'
            : 'bg-[#F0F9FF]/90 backdrop-blur-sm border-sky-200/80 py-3'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0284C7] text-white flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
              100
            </div>
            <div className="min-w-0">
              <div className="ebook-headline-anim text-sm sm:text-lg font-black text-[#0C2340] tracking-tight truncate">
                {config.heroHeadline}
              </div>
              <div className="text-[11px] font-bold text-[#0369A1] truncate">
                {config.hindiTitle} · Hindi &amp; English PDF
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-extrabold text-[#0369A1] bg-sky-100 border border-sky-200 px-2.5 py-1.5 rounded-lg tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{formatClock(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCheckout('header_cta')}
              disabled={isNavigating}
              className="ebook-solid-btn px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-70"
            >
              <span>Get PDFs · ₹{config.price}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Reading Progress Bar */}
        <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-sky-100">
          <div
            className="h-full bg-[#0284C7] transition-all duration-150"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      </header>

      <main className="relative z-10">
        {/* 3. CRISP HERO SECTION (ANIMATED BOLD HEADLINE + CLEAR-CUT TRANSCRIPT POINTS) */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-7 pb-10 sm:pt-10 sm:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            {/* Hero Left: Bold Animated Headline + Crisp Short Bullet List */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-sky-200 text-[#0369A1] text-[11px] font-extrabold uppercase tracking-wider shadow-2xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#0284C7]" />
                  {config.eyebrowBadge}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-[#0C2340] text-[11px] font-extrabold shadow-2xs">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{config.ratingValue}/5</span>
                  <span className="text-sky-300">·</span>
                  <span>{config.socialProofCount}</span>
                </span>
              </div>

              {/* Animated Bold Headline Block */}
              <div className="space-y-2.5">
                <p className="text-sm sm:text-base font-extrabold text-[#0284C7]">
                  {config.hindiTitle}
                </p>
                <h1 className="ebook-headline-anim text-3xl sm:text-4xl lg:text-[44px] font-black text-[#0C2340] leading-[1.1] tracking-tight">
                  {config.heroHeadline}
                </h1>
                <div className="ebook-underline-anim h-1.5 w-28 rounded-full bg-[#0284C7]" />
                <p className="text-sm sm:text-base font-semibold text-slate-700 pt-1">
                  {config.heroSubheadline}
                </p>
              </div>

              {/* Short Clear-Cut Points (No Large Paragraphs) */}
              <ul className="space-y-2 bg-white/95 border border-sky-200 rounded-2xl p-4 sm:p-5 shadow-xs">
                {config.heroBullets.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm font-semibold text-[#0C2340]"
                  >
                    <span className="mt-0.5 w-5 h-5 rounded-md bg-sky-100 border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {/* Hero CTA #1 */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleCheckout('hero_primary_cta')}
                    disabled={isNavigating}
                    className="ebook-solid-btn cta-button w-full sm:w-auto px-7 py-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-black text-base inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-70"
                  >
                    <span>
                      {config.ctaPrimaryLabel} — ₹{config.price}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <a
                    href="#inside-preview"
                    className="ebook-solid-btn w-full sm:w-auto px-5 py-4 rounded-xl bg-white hover:bg-sky-50 text-[#0C2340] border border-sky-300 font-bold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <BookOpen className="w-4 h-4 text-[#0284C7]" />
                    <span>See Sample Page</span>
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600">
                  <span className="text-slate-400 line-through">₹{config.regularPrice}</span>
                  <span className="text-sm font-black text-[#0369A1]">Only ₹{config.price} Today</span>
                  <span className="px-2 py-0.5 rounded bg-sky-100 border border-sky-200 text-[#0369A1] text-[10px] font-black">
                    {discountPercent}% OFF
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Lock className="w-3.5 h-3.5 text-[#0284C7]" />
                    Instant Drive PDF Link
                  </span>
                </div>
              </div>
            </div>

            {/* Hero Right: Clean Mockup / ImgBB Gallery Viewer (Zero Audio Clutter) */}
            <div className="lg:col-span-5">
              <div className="bg-white border border-sky-200 rounded-2xl p-4 shadow-sm space-y-3.5">
                {allMedia.length > 0 ? (
                  <>
                    <div className="relative aspect-[4/4.2] w-full rounded-xl overflow-hidden bg-sky-50 border border-sky-100 flex items-center justify-center">
                      <img
                        src={allMedia[activeImageIdx] || allMedia[0]}
                        alt={`${config.title} Preview ${activeImageIdx + 1}`}
                        className="w-full h-full object-contain"
                      />
                      {allMedia.length > 1 && (
                        <>
                          <button
                            type="button"
                            aria-label="Previous mockup"
                            onClick={() =>
                              setActiveImageIdx((prev) => (prev - 1 + allMedia.length) % allMedia.length)
                            }
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white border border-sky-200 text-[#0C2340] flex items-center justify-center shadow-xs cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next mockup"
                            onClick={() => setActiveImageIdx((prev) => (prev + 1) % allMedia.length)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white border border-sky-200 text-[#0C2340] flex items-center justify-center shadow-xs cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>

                    {allMedia.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                        {allMedia.map((url, idx) => (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setActiveImageIdx(idx)}
                            className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                              idx === activeImageIdx ? 'border-[#0284C7]' : 'border-sky-100 opacity-75'
                            }`}
                          >
                            <img src={url} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  /* Clean Sky-Blue Book Cover Fallback until Admin uploads ImgBB images */
                  <div className="rounded-xl bg-[#F0F9FF] border border-sky-200 p-6 flex flex-col items-center justify-center min-h-[340px]">
                    <div className="w-48 sm:w-52 aspect-[3/4.1] rounded-r-xl rounded-l-sm bg-[#0C2340] text-white p-5 shadow-xl border-l-[6px] border-[#0284C7] flex flex-col justify-between">
                      <div className="flex items-center justify-between text-[9px] font-bold tracking-widest uppercase text-sky-300">
                        <span>HINDI + ENGLISH</span>
                        <span>2 PDFs</span>
                      </div>
                      <div className="space-y-2 my-auto">
                        <div className="text-4xl font-black text-white leading-none">100</div>
                        <div className="text-xs font-extrabold uppercase tracking-wide text-white leading-snug">
                          NON-NEGOTIABLE RULES FOR MEN
                        </div>
                        <div className="h-[2px] w-10 bg-[#38BDF8]" />
                        <div className="text-[11px] font-bold text-sky-300">
                          {config.hindiTitle}
                        </div>
                      </div>
                      <div className="text-[9px] text-sky-200 font-bold border-t border-slate-700 pt-2 flex justify-between">
                        <span>EXPLANATION</span>
                        <span>+ EXAMPLE</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-sky-50 border border-sky-100">
                    <div className="text-xs font-extrabold text-[#0C2340]">Hindi PDF</div>
                    <div className="text-[10px] font-bold text-[#0369A1]">Easy Language</div>
                  </div>
                  <div className="p-2 rounded-xl bg-sky-50 border border-sky-100">
                    <div className="text-xs font-extrabold text-[#0C2340]">English PDF</div>
                    <div className="text-[10px] font-bold text-[#0369A1]">Full Edition</div>
                  </div>
                  <div className="p-2 rounded-xl bg-sky-50 border border-sky-100">
                    <div className="text-xs font-extrabold text-[#0C2340]">100 Rules</div>
                    <div className="text-[10px] font-bold text-[#0369A1]">With Examples</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. CLEAR-CUT TRANSCRIPT POINTS SECTION (ZERO BIG PARAGRAPHS) */}
        <section id="inside-topics" className="max-w-5xl mx-auto px-4 sm:px-6 pb-10 sm:pb-14">
          <div className="bg-white/95 border border-sky-200 rounded-2xl p-5 sm:p-8 shadow-xs space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0284C7]">
                BOOK MEIN KYA MILTA HAI
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#0C2340] tracking-tight">
                Sirf Clear Points — Jo Aapki Personality Badal Dein
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {config.pillars.map((pillar, idx) => (
                <div
                  key={idx}
                  className="bg-[#F0F9FF]/80 border border-sky-200 rounded-xl p-4 space-y-2 hover:bg-white transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-[#0284C7] text-white text-[11px] font-black tabular-nums">
                      #{pillar.number}
                    </span>
                    <span className="text-[11px] font-bold text-[#0369A1] bg-sky-100 px-2 py-0.5 rounded">
                      {pillar.hindiTag}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0C2340]">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 font-medium leading-snug">
                    {pillar.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. CLEAN INTERACTIVE LOOK INSIDE (RULE + EXPLANATION + EXAMPLE — ZERO AUDIO) */}
        <section id="inside-preview" className="max-w-4xl mx-auto px-4 sm:px-6 pb-10 sm:pb-14">
          <div className="bg-white border border-sky-200 rounded-2xl p-5 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                  <Languages className="w-3.5 h-3.5" />
                  LIVE BOOK PREVIEW
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-[#0C2340]">
                  Rule + Explanation + Real Example Format
                </h2>
              </div>

              <div className="inline-flex bg-sky-50 border border-sky-200 p-1 rounded-xl self-start">
                <button
                  type="button"
                  onClick={() => setPeekLanguage('hi')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    peekLanguage === 'hi'
                      ? 'bg-[#0284C7] text-white'
                      : 'text-slate-700 hover:text-[#0C2340]'
                  }`}
                >
                  हिंदी PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPeekLanguage('en')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    peekLanguage === 'en'
                      ? 'bg-[#0284C7] text-white'
                      : 'text-slate-700 hover:text-[#0C2340]'
                  }`}
                >
                  English PDF
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {config.sampleRules.map((rule, idx) => (
                <button
                  key={rule.ruleNumber}
                  type="button"
                  onClick={() => setActiveRuleIndex(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer transition-colors ${
                    idx === activeRuleIndex
                      ? 'bg-[#0284C7] border-[#0284C7] text-white'
                      : 'bg-sky-50 border-sky-200 text-[#0369A1] hover:bg-sky-100'
                  }`}
                >
                  Rule #{rule.ruleNumber}
                </button>
              ))}
            </div>

            {activeRule && (
              <div className="rounded-xl bg-[#F0F9FF] border border-sky-200 p-5 space-y-3.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#0369A1]">
                  <span>RULE #{String(activeRule.ruleNumber).padStart(2, '0')}</span>
                  <span>{peekLanguage === 'hi' ? 'Hindi Edition' : 'English Edition'}</span>
                </div>

                <h3 className="text-lg sm:text-xl font-black text-[#0C2340]">
                  {peekLanguage === 'hi' ? activeRule.titleHi : activeRule.titleEn}
                </h3>

                <div className="p-3.5 rounded-lg bg-white border border-sky-100 text-xs sm:text-sm font-semibold text-slate-700">
                  {peekLanguage === 'hi' ? activeRule.excerptHi : activeRule.excerptEn}
                </div>

                {(activeRule.exampleHi || activeRule.exampleEn) && (
                  <div className="p-3.5 rounded-lg bg-sky-100/70 border border-sky-200 text-xs sm:text-sm font-bold text-[#0C2340]">
                    {peekLanguage === 'hi' ? activeRule.exampleHi : activeRule.exampleEn}
                  </div>
                )}
              </div>
            )}

            {/* CTA #2 */}
            <button
              type="button"
              onClick={() => handleCheckout('sample_preview_cta')}
              disabled={isNavigating}
              className="ebook-solid-btn cta-button w-full py-3.5 px-5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              <span>Download Both Hindi &amp; English PDFs — ₹{config.price}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* 6. COMPACT OFFER CARD + CTA #3 */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-10 sm:pb-14">
          <div className="bg-white border-2 border-[#0284C7] rounded-2xl p-6 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 space-y-3">
              <span className="inline-block px-3 py-1 rounded-lg bg-sky-100 text-[#0369A1] text-xs font-extrabold uppercase">
                2-IN-1 PDF BUNDLE OFFER
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-[#0C2340]">
                {config.title}
              </h2>
              <ul className="space-y-2 text-xs sm:text-sm font-semibold text-slate-700">
                <li className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span>Easy Hindi Book PDF (Clear Explanation + Example)</span>
                </li>
                <li className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span>Full English Book PDF (Lifetime Mobile Read)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span>Instant Google Drive Download on Screen &amp; Gmail</span>
                </li>
              </ul>
            </div>

            <div className="md:col-span-5 bg-[#F0F9FF] border border-sky-200 rounded-xl p-5 text-center space-y-3">
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-4xl font-black text-[#0C2340] tabular-nums">
                  ₹{config.price}
                </span>
                <span className="text-base font-bold text-slate-400 line-through">
                  ₹{config.regularPrice}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCheckout('offer_box_cta')}
                disabled={isNavigating}
                className="ebook-solid-btn cta-button w-full py-3.5 px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
              >
                <Download className="w-4 h-4" />
                <span>{config.ctaStickyLabel}</span>
              </button>
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#0369A1]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>100% Safe UPI / Card Pay</span>
              </div>
            </div>
          </div>
        </section>

        {/* 7. READER REVIEWS + SHORT FAQs + FINAL CTA #4 */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-10 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {config.testimonials.map((t, idx) => (
              <div
                key={idx}
                className="bg-white border border-sky-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex gap-1 text-amber-400">
                    {[0, 1, 2, 3, 4].map((s) => (
                      <Star key={s} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 font-semibold leading-snug">
                    “{t.quote}”
                  </p>
                </div>
                <div className="text-xs font-bold text-[#0C2340] pt-2 border-t border-sky-100">
                  {t.name} · <span className="text-[#0369A1]">{t.city}</span>
                </div>
              </div>
            ))}
          </div>

          <div id="faq" className="max-w-3xl mx-auto space-y-3">
            <h2 className="text-xl sm:text-2xl font-black text-[#0C2340] text-center">
              Common Questions
            </h2>
            {config.faqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="bg-white border border-sky-200 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="text-xs sm:text-sm font-extrabold text-[#0C2340]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#0284C7] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-3.5 text-xs sm:text-sm text-slate-600 font-medium border-t border-sky-100 pt-2.5">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => handleCheckout('bottom_final_cta')}
              disabled={isNavigating}
              className="ebook-solid-btn cta-button px-8 py-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-black text-base inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-70"
            >
              <span>Get Hindi + English PDF Pack Now — ₹{config.price}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Minimal Legal Micro Strip (No Store Footer) */}
        <div className="max-w-5xl mx-auto px-4 pb-6 pt-3 border-t border-sky-200 text-center space-y-1.5">
          <p className="text-[11px] font-medium text-slate-600">
            Educational self-improvement digital edition delivered in PDF format.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 text-[11px] font-bold text-[#0369A1]">
            <Link href="/terms-and-conditions" target="_blank" className="hover:underline">
              Terms
            </Link>
            <span>·</span>
            <Link href="/privacy-policy" target="_blank" className="hover:underline">
              Privacy
            </Link>
            <span>·</span>
            <Link href="/refund-policy" target="_blank" className="hover:underline">
              Refund Policy
            </Link>
            <span>·</span>
            <Link href="/my-order" target="_blank" className="hover:underline">
              My Order
            </Link>
          </div>
        </div>
      </main>

      {/* LOCKED STICKY MOBILE BUY NOW BAR */}
      <aside
        aria-label="Locked mobile buy bar"
        className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-sky-200 shadow-[0_-8px_24px_rgba(3,105,161,0.14)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
      >
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-black text-[#0C2340] tabular-nums">
                ₹{config.price}
              </span>
              <span className="text-xs font-bold text-slate-400 line-through">
                ₹{config.regularPrice}
              </span>
            </div>
            <div className="text-[10px] font-extrabold text-[#0284C7]">
              Hindi PDF + English PDF
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCheckout('mobile_sticky_locked_cta')}
            disabled={isNavigating}
            className="ebook-solid-btn cta-button shrink-0 px-5 py-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-black text-sm inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-70"
          >
            <span>Buy Now</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </div>
  );
}
