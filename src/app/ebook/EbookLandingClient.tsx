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
  Headphones,
  Languages,
  Lock,
  Play,
  Pause,
  ShieldCheck,
  Sparkles,
  Star,
  Volume2,
  Zap,
} from 'lucide-react';
import { EBOOK_PRODUCT_ID, EbookLandingConfig } from '@/lib/ebookLanding';
import { track } from '@/lib/analytics';
import './ebook.css';

interface Props {
  config: EbookLandingConfig;
}

export default function EbookLandingClient({ config }: Props) {
  const router = useRouter();

  // Live countdown timer & scroll progress for animated header
  const initialSeconds = Math.max(300, (config.timerMinutes || 15) * 60);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isHeaderCondensed, setIsHeaderCondensed] = useState(false);

  // Interactive Sneak-Peek & Mockup Viewer state
  const [peekLanguage, setPeekLanguage] = useState<'en' | 'hi'>('hi');
  const [activeRuleIndex, setActiveRuleIndex] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState<'1.0x' | '1.25x' | '1.5x'>('1.0x');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [isNavigating, setIsNavigating] = useState(false);

  // Build ordered gallery list (featured cover first, followed by unique preview gallery URLs)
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

  // Countdown tick
  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? initialSeconds : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [initialSeconds]);

  // Animated sticky header progress tracker
  useEffect(() => {
    const onScroll = () => {
      const top = window.scrollY || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(100, Math.round((top / maxScroll) * 100)));
      setIsHeaderCondensed(top > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Meta Pixel + GA4 ViewContent on initial land
  useEffect(() => {
    track('view_item', {
      currency: 'INR',
      value: Number(config.price || 199),
      items: [
        {
          item_id: EBOOK_PRODUCT_ID,
          item_name: config.title,
          item_category: 'Ebooks & Audiobooks',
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
    track('cta_click', {
      cta_text: sourceLabel,
      cta_url: '/ebook/checkout',
    });
    track('begin_checkout', {
      currency: 'INR',
      value: Number(config.price || 199),
      items: [
        {
          item_id: EBOOK_PRODUCT_ID,
          item_name: config.title,
          item_category: 'Ebooks & Audiobooks',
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
        <div className="ebook-animated-grid" />
        <div className="ebook-paper-grain" />
        <div className="ebook-cool-wash" />
        <div className="relative z-10 max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Edition Temporarily Paused</h1>
          <p className="text-sm text-slate-600">
            We are updating the files for this 3-in-1 bundle. Please check back shortly.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="ebook-canvas pb-28 lg:pb-12">
      {/* Animated Architectural Editorial Grid & Paper Texture */}
      <div className="ebook-animated-grid" aria-hidden="true" />
      <div className="ebook-paper-grain" aria-hidden="true" />
      <div className="ebook-cool-wash" aria-hidden="true" />

      {/* =========================================================
          1. ANIMATED MICRO-HEADER + TICKER STRIP (COOL EDITORIAL)
          ========================================================= */}
      <div className="relative z-40 bg-[#0F172A] text-white overflow-hidden border-b border-slate-800">
        <div className="ebook-ticker-track py-2 text-[11px] sm:text-xs font-semibold tracking-wide uppercase whitespace-nowrap">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 px-4">
              <span className="inline-flex items-center gap-1.5 text-sky-200">
                <Clock className="w-3.5 h-3.5 text-teal-300" />
                Launch Offer Ends in {formatClock(secondsLeft)}
              </span>
              <span className="text-slate-500">•</span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                3-in-1 Pack: Hindi PDF + English PDF + MP3 Audiobook
              </span>
              <span className="text-slate-500">•</span>
              <span className="inline-flex items-center gap-1.5 text-sky-200">
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                Instant Google Drive Delivery ({discountPercent}% OFF Today)
              </span>
              <span className="text-slate-500">•</span>
            </div>
          ))}
        </div>
      </div>

      <header
        className={`sticky top-0 z-40 transition-all duration-300 border-b ${
          isHeaderCondensed
            ? 'bg-white/95 backdrop-blur-md border-slate-200 shadow-xs py-2.5'
            : 'bg-[#F8FAFC]/90 backdrop-blur-sm border-slate-200/70 py-3.5'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Editorial Brand Mark */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-white flex items-center justify-center font-black text-sm tracking-tight shrink-0 shadow-xs">
              100
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-[#0F172A] tracking-tight truncate">
                {config.hindiTitle}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 truncate flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse" />
                <span>3-in-1 Edition · Instant Access</span>
              </div>
            </div>
          </div>

          {/* Center Quick Navigation Pills (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-600">
            <a href="#inside-preview" className="hover:text-[#1D4ED8] transition-colors">
              Look Inside
            </a>
            <a href="#pillars" className="hover:text-[#1D4ED8] transition-colors">
              What You Learn
            </a>
            <a href="#formats" className="hover:text-[#1D4ED8] transition-colors">
              3-in-1 Formats
            </a>
            <a href="#faq" className="hover:text-[#1D4ED8] transition-colors">
              FAQs
            </a>
          </nav>

          {/* Header CTA (Hard Solid Cobalt Blue — No Gradient) */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1.5 rounded-lg">
              <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span className="tabular-nums">{formatClock(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCheckout('header_cta')}
              disabled={isNavigating}
              className="ebook-solid-btn px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-70"
            >
              <span>Get Access · ₹{config.price}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Live Animated Reading Progress Hairline */}
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-200/70">
          <div
            className="h-full bg-[#1D4ED8] transition-all duration-150"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      </header>

      <main className="relative z-10">
        {/* =========================================================
            2. HERO SECTION (US MINIMAL EDITORIAL + INTERACTIVE MOCKUP)
            ========================================================= */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Hero Copy Column */}
            <div className="lg:col-span-7 space-y-6 ebook-reveal">
              {/* Eyebrow Tag + Rating */}
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-[11px] font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {config.eyebrowBadge}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold shadow-2xs">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{config.ratingValue}/5</span>
                  <span className="text-slate-400">·</span>
                  <span>{config.socialProofCount}</span>
                </span>
              </div>

              {/* Headline */}
              <div className="space-y-3">
                <p className="text-sm sm:text-base font-bold text-[#0F766E] tracking-tight">
                  {config.title} — {config.hindiTitle}
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold text-[#0F172A] tracking-tight leading-[1.12]">
                  {config.heroHeadline}
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                  {config.heroSubheadline}
                </p>
              </div>

              {/* Crisp Checklist */}
              <ul className="space-y-2.5 bg-white/95 border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
                {config.heroBullets.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm sm:text-[15px] text-slate-700 font-medium">
                    <span className="mt-0.5 w-5 h-5 rounded-md bg-[#CCFBF1] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {/* Hero Price + CTA #1 */}
              <div className="pt-1 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleCheckout('hero_primary_cta')}
                    disabled={isNavigating}
                    className="ebook-solid-btn cta-button w-full sm:w-auto px-7 py-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-base flex items-center justify-center gap-2.5 shadow-[0_10px_24px_rgba(29,78,216,0.25)] cursor-pointer disabled:opacity-70"
                  >
                    <span>
                      {config.ctaPrimaryLabel} — ₹{config.price}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <a
                    href="#inside-preview"
                    className="ebook-solid-btn w-full sm:w-auto px-5 py-4 rounded-xl bg-white hover:bg-slate-50 text-[#0F172A] border border-slate-300 font-bold text-sm flex items-center justify-center gap-2 shadow-2xs"
                  >
                    <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
                    <span>Read Sample Rules Free</span>
                  </a>
                </div>

                {/* Price Anchor & Instant Delivery Note */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400 line-through">₹{config.regularPrice}</span>
                    <span className="text-sm font-extrabold text-[#047857]">Only ₹{config.price}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                      SAVE {discountPercent}%
                    </span>
                  </div>
                  <span className="text-slate-300">|</span>
                  <span className="inline-flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-[#0F766E]" />
                    Cashfree UPI / Card · Instant Drive Link
                  </span>
                </div>
              </div>
            </div>

            {/* Product Mockup & ImgBB Gallery Viewer Column */}
            <div className="lg:col-span-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-[0_18px_42px_-16px_rgba(15,23,42,0.12)] space-y-4">
                {allMedia.length > 0 ? (
                  <>
                    <div className="relative aspect-[4/4.3] w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center group">
                      <img
                        src={allMedia[activeImageIdx] || allMedia[0]}
                        alt={`${config.title} Mockup Preview ${activeImageIdx + 1}`}
                        className="w-full h-full object-contain bg-slate-50 transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      {allMedia.length > 1 && (
                        <>
                          <button
                            type="button"
                            aria-label="Previous mockup image"
                            onClick={() =>
                              setActiveImageIdx((prev) => (prev - 1 + allMedia.length) % allMedia.length)
                            }
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-white/95 border border-slate-200 text-slate-800 flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next mockup image"
                            onClick={() => setActiveImageIdx((prev) => (prev + 1) % allMedia.length)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-white/95 border border-slate-200 text-slate-800 flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#0F172A]/90 text-white text-[10px] font-bold uppercase tracking-wider">
                        3-in-1 Instant Bundle
                      </span>
                    </div>

                    {allMedia.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {allMedia.map((url, idx) => (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setActiveImageIdx(idx)}
                            className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                              idx === activeImageIdx
                                ? 'border-[#1D4ED8] shadow-xs scale-[1.02]'
                                : 'border-slate-200 opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={url}
                              alt={`Preview ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  /* Crisp Editorial Hardcover + Tablet + Phone Mockup fallback until Admin uploads ImgBB images */
                  <div className="relative rounded-xl bg-[#F1F5F9] border border-slate-200 p-6 sm:p-8 flex flex-col items-center justify-center min-h-[380px] overflow-hidden">
                    <div className="relative flex items-end justify-center gap-3 my-2">
                      {/* Hardcover Physical Style Book */}
                      <div className="w-44 sm:w-52 aspect-[3/4.2] rounded-r-xl rounded-l-sm bg-[#0F172A] text-white p-5 shadow-[12px_18px_30px_rgba(15,23,42,0.28)] border-l-[6px] border-[#1D4ED8] flex flex-col justify-between relative">
                        <div className="flex items-center justify-between text-[9px] font-bold tracking-widest uppercase text-sky-300">
                          <span>BILINGUAL EDITION</span>
                          <span>PDF + MP3</span>
                        </div>
                        <div className="space-y-2 my-auto">
                          <div className="text-4xl font-black tracking-tight text-white leading-none">100</div>
                          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-100 leading-snug">
                            NON-NEGOTIABLE RULES FOR MEN
                          </div>
                          <div className="h-[2px] w-10 bg-teal-400" />
                          <div className="text-[11px] font-bold text-teal-300">
                            {config.hindiTitle}
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[9px] text-slate-400 font-semibold border-t border-slate-800 pt-2">
                          <span>HINDI &amp; ENGLISH</span>
                          <span>100 RULES</span>
                        </div>
                      </div>

                      {/* Mini Audiobook Smartphone Card */}
                      <div className="w-24 sm:w-28 bg-white border border-slate-300 rounded-2xl p-2.5 shadow-lg -ml-8 mb-1 space-y-2">
                        <div className="w-full aspect-square rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex flex-col items-center justify-center text-[#1D4ED8]">
                          <Headphones className="w-7 h-7" />
                          <span className="text-[9px] font-extrabold mt-1">MP3 AUDIO</span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full w-2/3 bg-[#1D4ED8]" />
                          </div>
                          <div className="flex justify-between text-[8px] font-bold text-slate-500">
                            <span>04:12</span>
                            <span>12:40</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] font-bold text-slate-500 mt-4 text-center">
                      Included: Hindi PDF + English PDF + Full MP3 Audiobook
                    </p>
                  </div>
                )}

                {/* Meta Stats Strip */}
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-xs font-extrabold text-[#0F172A]">3 Formats</div>
                    <div className="text-[10px] font-semibold text-slate-500">PDF + MP3</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-xs font-extrabold text-[#0F172A]">2 Languages</div>
                    <div className="text-[10px] font-semibold text-slate-500">Hindi &amp; English</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-xs font-extrabold text-[#047857]">Instant</div>
                    <div className="text-[10px] font-semibold text-slate-500">Google Drive</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================
            3. WHY THIS RULEBOOK + 7 CORE PILLARS
            ========================================================= */}
        <section id="pillars" className="border-y border-slate-200 bg-white/95 py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-3xl space-y-2.5">
              <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#1D4ED8]">
                IS BOOK SE AAP KYA SEEKH SAKTE HAIN?
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Sirf Paison Se Nahi — Strong Personality Banati Hai Yeh 7 Core Foundations
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Ek successful man ki pehchan uske mindset, discipline, self-respect, aur emotional control se hoti hai. Har chapter aapko direct actionable rule deta hai.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {config.pillars.map((pillar, idx) => (
                <div
                  key={idx}
                  className="bg-[#F8FAFC] hover:bg-white border border-slate-200 hover:border-[#93C5FD] rounded-2xl p-5 transition-all duration-200 shadow-2xs space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-xs font-extrabold tabular-nums">
                      Pillar {pillar.number}
                    </span>
                    <span className="text-[11px] font-bold text-[#0F766E] bg-[#CCFBF1]/70 border border-[#99F6E4] px-2.5 py-0.5 rounded-md">
                      {pillar.hindiTag}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =========================================================
            4. INTERACTIVE "LOOK INSIDE" BILINGUAL READER & AUDIOBOOK
            ========================================================= */}
        <section id="inside-preview" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#0F766E]">
                <Languages className="w-3.5 h-3.5" />
                INTERACTIVE SAMPLE PREVIEW
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Padhne Se Pehle Khud Test Karein (Hindi &amp; English Switch)
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Ek click mein language switch karke dekhein ki book ki writing kitni crisp, practical aur seedhi dil par lagne wali hai.
              </p>
            </div>

            {/* Bilingual Toggle */}
            <div className="inline-flex items-center bg-white border border-slate-200 p-1 rounded-xl shadow-2xs self-start">
              <button
                type="button"
                onClick={() => setPeekLanguage('hi')}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  peekLanguage === 'hi'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                हिंदी Edition
              </button>
              <button
                type="button"
                onClick={() => setPeekLanguage('en')}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  peekLanguage === 'en'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                English Edition
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Rule Selector Pills + Sample Page */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                {config.sampleRules.map((rule, idx) => (
                  <button
                    key={rule.ruleNumber}
                    type="button"
                    onClick={() => setActiveRuleIndex(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      idx === activeRuleIndex
                        ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Rule #{rule.ruleNumber}
                  </button>
                ))}
              </div>

              {activeRule && (
                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                      RULE #{String(activeRule.ruleNumber).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {peekLanguage === 'hi' ? 'Hindi Edition PDF' : 'English Edition PDF'}
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] leading-snug">
                    {peekLanguage === 'hi' ? activeRule.titleHi : activeRule.titleEn}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed font-medium">
                    “{peekLanguage === 'hi' ? activeRule.excerptHi : activeRule.excerptEn}”
                  </p>
                  <div className="pt-2 flex items-center justify-between text-xs text-slate-500 font-semibold border-t border-slate-200/80">
                    <span>Total 100 Full Rules inside</span>
                    <span className="text-[#0F766E]">96 More Rules Await →</span>
                  </div>
                </div>
              )}
            </div>

            {/* Right: MP3 Audiobook Experience Box + CTA #2 */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center">
                      <Headphones className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-[#0F172A]">Full MP3 Audiobook</div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        Included FREE inside ₹{config.price} Pack
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAudioSpeed((prev) =>
                        prev === '1.0x' ? '1.25x' : prev === '1.25x' ? '1.5x' : '1.0x'
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    {audioSpeed}
                  </button>
                </div>

                {/* Interactive Animated Waveform Player */}
                <div className="rounded-xl bg-[#0F172A] text-white p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-sky-200 truncate">
                      Rule #{activeRule?.ruleNumber || 1}: Daily Audio Brief
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-300">
                      <Volume2 className="w-3 h-3" /> HD MP3
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIsAudioPlaying((p) => !p)}
                      aria-label={isAudioPlaying ? 'Pause visual preview' : 'Play visual preview'}
                      className="w-10 h-10 rounded-full bg-[#1D4ED8] hover:bg-[#2563EB] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      {isAudioPlaying ? (
                        <Pause className="w-4 h-4 fill-white" />
                      ) : (
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      )}
                    </button>

                    <div className="flex-1 h-8 flex items-end gap-[3px] px-1">
                      {[35, 65, 90, 48, 80, 55, 95, 70, 42, 88, 60, 76, 40, 85, 62, 50, 74, 44].map(
                        (h, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-full ${
                              isAudioPlaying ? 'bg-teal-300 ebook-wave-bar' : 'bg-slate-600'
                            }`}
                            style={{
                              height: `${h}%`,
                              animationDelay: `${(i % 6) * 0.14}s`,
                            }}
                          />
                        )
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-300">
                    {isAudioPlaying
                      ? `Previewing waveform at ${audioSpeed} — Full MP3 downloads instantly via Google Drive after checkout.`
                      : 'Jab padhne ka time na ho (gym, drive, walk) tab headphones lagake sunte hue seekhein.'}
                  </p>
                </div>

                {/* CTA #2 (Hard Slate Navy Button) */}
                <button
                  type="button"
                  onClick={() => handleCheckout('inside_preview_cta')}
                  disabled={isNavigating}
                  className="ebook-solid-btn cta-button w-full py-3.5 px-5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  <span>Unlock All 100 Rules (PDF + Audio) — ₹{config.price}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================
            5. 3-IN-1 FORMATS + TARGET AUDIENCE + OFFER COMPARISON
            ========================================================= */}
        <section id="formats" className="border-y border-slate-200 bg-white/95 py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
            {/* 3 Formats Grid */}
            <div className="space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#1D4ED8]">
                  3-IN-1 LEARNING EXPERIENCE
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                  Ek Baar Payment — Teeno Formats Lifetime Aapke
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0F172A]">1. Hindi Book (PDF)</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Apni bhasha mein 100 non-negotiable niyam. Mobile aur tablet screen par aasani se padhne ke liye clean formatting.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[#CCFBF1] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0F172A]">2. English Book (PDF)</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Sharp modern English edition for deep mindset clarity, note-taking, and quick morning rule review.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0F172A]">3. Audiobook (MP3)</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Padhne ka waqt na mile toh gym, walk ya safar karte hue headphones mein listen karein aur mindset reinforce karein.
                  </p>
                </div>
              </div>
            </div>

            {/* Who Is This For + Master Value Offer Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Who This Book Is For */}
              <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8 space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0F766E]">
                    YEH BOOK KIN LOGON KE LIYE HAI?
                  </span>
                  <h3 className="text-2xl font-extrabold text-[#0F172A]">
                    Agar Aap Average Habits Chhod Kar Level-Up Karna Chahte Hain:
                  </h3>
                  <ul className="space-y-3 pt-1">
                    {config.audienceList.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm sm:text-[15px] text-slate-700 font-medium">
                        <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
                  “Aapki life tab improve hona shuru hoti hai jab aap excuses chhod kar apni 100% responsibility lena shuru karte hain.”
                </div>
              </div>

              {/* Offer Card + CTA #3 */}
              <div className="lg:col-span-6 rounded-2xl border-2 border-[#1D4ED8] bg-white p-6 sm:p-8 shadow-[0_20px_48px_-16px_rgba(29,78,216,0.18)] flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-extrabold uppercase">
                      Instant 3-in-1 Bundle
                    </span>
                    <span className="text-xs font-bold text-[#047857]">
                      {config.totalSizeLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                      {config.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1">
                      Hindi Book PDF + English Book PDF + MP3 Audiobook + Lifetime Google Drive Access
                    </p>
                  </div>

                  <div className="flex items-baseline gap-3 py-2 border-y border-slate-100">
                    <span className="text-4xl sm:text-5xl font-black text-[#0F172A] tabular-nums">
                      ₹{config.price}
                    </span>
                    <span className="text-lg font-bold text-slate-400 line-through tabular-nums">
                      ₹{config.regularPrice}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#CCFBF1] text-[#0F766E] text-xs font-extrabold">
                      One-Time Payment
                    </span>
                  </div>

                  {config.bumpEnabled && (
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-700 space-y-1">
                      <div className="font-extrabold text-[#0F172A] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>Optional VIP Upgrade Available at Checkout:</span>
                      </div>
                      <p className="text-slate-600">
                        Unlock 3,000+ extra Self-Improvement &amp; Business eBooks on the next step if needed!
                      </p>
                    </div>
                  )}
                </div>

                {/* CTA #3 (Hard Solid Cobalt Blue Button) */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => handleCheckout('offer_box_cta')}
                    disabled={isNavigating}
                    className="ebook-solid-btn cta-button w-full py-4 px-6 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-70"
                  >
                    <Download className="w-4 h-4" />
                    <span>{config.ctaStickyLabel} · ₹{config.price}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <div className="flex items-center justify-center gap-2 text-[11px] font-semibold text-slate-500">
                    <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                    <span>100% Safe Cashfree Payment · No Hidden Charges</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================
            6. READER TESTIMONIALS & FAQs + CTA #4
            ========================================================= */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-14">
          {/* Reader Feedback */}
          <div className="space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0F766E]">
                VERIFIED BUYERS
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                What Readers Say After Starting The 100 Rules
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {config.testimonials.map((t, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1 text-amber-500">
                      {[0, 1, 2, 3, 4].map((s) => (
                        <Star key={s} className="w-4 h-4 fill-amber-500" />
                      ))}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed font-medium">
                      “{t.quote}”
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-extrabold text-[#0F172A]">{t.name}</div>
                      <div className="text-slate-500 font-medium">
                        {t.role} · {t.city}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                      Verified Buyer
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ Accordion */}
          <div id="faq" className="max-w-3xl mx-auto space-y-5">
            <div className="text-center space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Frequently Asked Questions
              </h2>
              <p className="text-sm text-slate-600">
                Everything you need to know about instant download &amp; languages
              </p>
            </div>

            <div className="space-y-2.5">
              {config.faqs.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-bold text-[#0F172A]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#1D4ED8]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Final CTA #4 Box */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 text-center max-w-4xl mx-auto shadow-sm space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#CCFBF1] border border-[#99F6E4] text-[#0F766E] text-xs font-extrabold uppercase">
              Stop Making Excuses · Start Today
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight max-w-2xl mx-auto">
              Aaj Hi Apne Mindset Aur Discipline Ko Upgrade Karein — Instant 3-in-1 Access
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
              Hindi PDF + English PDF + MP3 Audiobook sirf ₹{config.price} mein. Payment ke turant baad Google Drive link unlock ho jayega.
            </p>
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => handleCheckout('bottom_final_cta')}
                disabled={isNavigating}
                className="ebook-solid-btn cta-button w-full sm:w-auto px-8 py-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-base inline-flex items-center justify-center gap-2.5 shadow-sm cursor-pointer disabled:opacity-70"
              >
                <span>Buy 3-in-1 Bundle Now — ₹{config.price}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Minimal Standalone Legal Micro-Strip (NO Store Footer!) */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 pt-4 border-t border-slate-200/80 text-center space-y-2">
          <p className="text-[11px] text-slate-500 max-w-2xl mx-auto">
            Note: Yeh digital edition educational aur personal self-improvement purpose ke liye hai. Instant Google Drive download access PDF &amp; MP3 format mein deliver kiya jata hai.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500">
            <Link href="/terms-and-conditions" className="hover:text-[#0F172A]" target="_blank">
              Terms
            </Link>
            <span>·</span>
            <Link href="/privacy-policy" className="hover:text-[#0F172A]" target="_blank">
              Privacy
            </Link>
            <span>·</span>
            <Link href="/refund-policy" className="hover:text-[#0F172A]" target="_blank">
              Refund Policy
            </Link>
            <span>·</span>
            <Link href="/my-order" className="hover:text-[#0F172A]" target="_blank">
              Retrieve Order
            </Link>
          </div>
        </div>
      </main>

      {/* =========================================================
          LOCKED STICKY MOBILE BUY NOW BAR (BOTTOM FIXED)
          ========================================================= */}
      <aside
        aria-label="Locked mobile quick purchase bar"
        className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-10px_28px_rgba(15,23,42,0.12)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
      >
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-black text-[#0F172A] tabular-nums">
                ₹{config.price}
              </span>
              <span className="text-xs font-bold text-slate-400 line-through tabular-nums">
                ₹{config.regularPrice}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[9px] font-extrabold">
                {discountPercent}% OFF
              </span>
            </div>
            <div className="text-[10px] font-bold text-[#0F766E] truncate">
              Hindi PDF + English PDF + MP3 Audio
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCheckout('mobile_sticky_locked_cta')}
            disabled={isNavigating}
            className="ebook-solid-btn cta-button shrink-0 px-5 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-sm inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-70"
          >
            <span>Buy Now</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </div>
  );
}
