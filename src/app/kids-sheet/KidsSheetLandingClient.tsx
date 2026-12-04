'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import {
  KIDS_SHEET_CAROUSEL_SAMPLES,
  KIDS_SHEET_GALLERY_SAMPLES,
  KIDS_SHEET_HERO_IMAGE,
  KIDS_SHEET_PRODUCT,
  type WorksheetSampleItem,
} from '@/lib/kidsSheet';

const HERO_CHIPS = [
  'Instant download',
  'Print at home',
  'Ages 2 to 7',
  'One-time payment',
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '1',
    title: 'Pay ₹199',
    description: 'Click any Buy button and finish your quick UPI or card payment.',
  },
  {
    num: '2',
    title: 'Download the files',
    description: 'Your download link opens right away and arrives by email too.',
  },
  {
    num: '3',
    title: 'Print and start',
    description: 'Print the pages your child needs today, as many times as you like.',
  },
];

const INSIDE_ITEMS = [
  'Playgroup worksheets (2–3 years)',
  'Nursery worksheets (3–4 years)',
  'LKG worksheets (4–5 years)',
  'UKG worksheets (5–6 years)',
  'Class 1 worksheets (6–7 years)',
  'English, Maths, Hindi & Drawing mixed activities',
];

const INSIDE_BONUSES = [
  { label: '2,500+ Cute Colouring Pages', badge: 'FREE' },
  { label: '4,000+ Early Learning Mega Pack', badge: 'FREE' },
];

const CLASS_CARDS = [
  {
    grade: 'Playgroup',
    age: '2 – 3 Years',
    topics: 'Lines, curves, colours and picture matching',
  },
  {
    grade: 'Nursery',
    age: '3 – 4 Years',
    topics: 'A–Z, numbers 1–20, tracing and shapes',
  },
  {
    grade: 'LKG',
    age: '4 – 5 Years',
    topics: 'Phonics, sight words, counting and colouring',
  },
  {
    grade: 'UKG',
    age: '5 – 6 Years',
    topics: 'Word building, picture addition and patterns',
  },
  {
    grade: 'Class 1',
    age: '6 – 7 Years',
    topics: 'Sentences, subtraction, time and brain games',
  },
];

const WEEK_DAYS = [
  { day: 'Mon', topic: 'Alphabet tracing' },
  { day: 'Tue', topic: 'Count & write' },
  { day: 'Wed', topic: 'Maze & match' },
  { day: 'Thu', topic: 'Shapes & drawing' },
  { day: 'Fri', topic: 'Mixed revision' },
];

const PARENT_BENEFITS = [
  {
    title: 'No screen time',
    description: 'Replaces phone and tablet hours with pencil, crayons and paper.',
  },
  {
    title: 'Ready for school',
    description: 'Covers the same early skills taught in Playgroup through Class 1.',
  },
  {
    title: 'Works on their own',
    description: 'Clear instructions on every page so children need minimal help.',
  },
  {
    title: 'Print anytime',
    description: 'Use it this year, next year and for younger siblings too.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is this a physical book or a digital download?',
    a: 'Digital download only. No courier or physical book will be shipped. Payment is one-time (₹199) and you are not enrolled in any subscription. You download the PDF files right after payment and print them when you want. Some bundles are delivered as compressed ZIP files to keep large multi-category collections organised.',
  },
  {
    q: 'What is included in ₹199?',
    a: 'All 15,000+ printable worksheets (Playgroup to Class 1, English, Maths, Hindi, Tracing, Phonics, Brain Games and Drawing) plus two free bonuses: 2,500+ Cute Colouring Pages and a 4,000+ Early Learning Pack. No subscription, no renewal.',
  },
  {
    q: 'How will I get the files after I pay?',
    a: 'Right after your payment succeeds, you land on the download confirmation page with your Google Drive link ready immediately, and the same link is sent to your checkout email address. Click once and save the PDFs on your phone, tablet or laptop.',
  },
  {
    q: 'Are there any hidden charges or extra renewals?',
    a: 'None. You pay ₹199 once through UPI, GPay, PhonePe, Paytm or Card. There is no recurring charge or monthly fee.',
  },
  {
    q: 'Do I need a colour printer at home?',
    a: 'No. Every page prints clearly in regular black-and-white too. You can also take a few PDFs on your phone or pen drive to any local print shop and get pages printed for ₹1–₹2 a sheet.',
  },
  {
    q: 'What age group is this meant for?',
    a: 'Children aged 2 to 7 years: Playgroup, Nursery, LKG, UKG and Class 1. You do not need to buy a fresh pack every new class as your child grows.',
  },
  {
    q: 'Can I use these for my preschool or tuition class?',
    a: 'Yes, within your own household or classroom for teaching children. Re-selling, sharing public download links or uploading our files online is not permitted.',
  },
  {
    q: 'Is my payment safe?',
    a: 'Yes. All payments run over encrypted 256-bit SSL via Cashfree Payments. UPI, GPay, PhonePe, Paytm, debit cards and netbanking are supported.',
  },
  {
    q: 'What if the email with my link does not arrive?',
    a: 'First check your Spam or Promotions folder. If it is not there, simply email us at support@vaultzet.shop with your Order ID or payment screenshot and we will send your access link right away.',
  },
  {
    q: 'Can I get a refund if I change my mind?',
    a: 'Since this is a digital download and you get instant access to all 15,000+ files as soon as payment completes, orders are generally non-refundable once downloaded. If you face any technical issue opening the files, write to support@vaultzet.shop and we will resolve it immediately. Full details are on our Refund Policy page.',
  },
  {
    q: 'How can I reach you for help?',
    a: 'Email us at support@vaultzet.shop or use our Contact Us page. We reply within 24 hours on working days.',
  },
];

export default function KidsSheetLandingClient() {
  const { buyNow } = useCart();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [previewSample, setPreviewSample] = useState<WorksheetSampleItem | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleBuyClick = () => {
    setIsRedirecting(true);
    buyNow(KIDS_SHEET_PRODUCT, 'personal', false);
  };

  const scrollCarousel = (dir: -1 | 1) => {
    const nextIdx = Math.max(
      0,
      Math.min(KIDS_SHEET_CAROUSEL_SAMPLES.length - 1, activeSlide + dir)
    );
    goToSlide(nextIdx);
  };

  const goToSlide = (idx: number) => {
    setActiveSlide(idx);
    const el = trackRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    if (child) {
      el.scrollTo({
        left: child.offsetLeft - el.offsetLeft,
        behavior: 'smooth',
      });
    }
  };

  const handleTrackScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const children = Array.from(el.children) as HTMLElement[];
    if (children.length === 0) return;
    const scrollCenter = el.scrollLeft + el.clientWidth / 2;
    let closest = 0;
    let minDiff = Infinity;
    children.forEach((child, i) => {
      const center = child.offsetLeft - el.offsetLeft + child.offsetWidth / 2;
      const diff = Math.abs(center - scrollCenter);
      if (diff < minDiff) {
        minDiff = diff;
        closest = i;
      }
    });
    setActiveSlide(closest);
  };

  return (
    <div className="min-h-screen bg-transparent text-zinc-900 font-sans pb-[74px] md:pb-0">
      {/* 1. Top Strip */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-zinc-950 text-white font-display font-bold text-xs shrink-0">
              V<span className="text-red-500">.</span>
            </span>
            <p className="text-xs sm:text-[13px] font-medium text-zinc-700 truncate">
              15,000+ Printable activity ideas for little learners
            </p>
          </div>
          <a
            href="#buy"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-display font-bold text-xs sm:text-sm tabular-nums shrink-0 transition-colors"
          >
            <span>Offer</span>
            <span>₹199</span>
          </a>
        </div>
      </header>

      {/* 2. Hero */}
      <section className="pt-8 pb-12 sm:pt-12 sm:pb-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] gap-8 lg:gap-11 items-center">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-display font-bold text-[12px] tracking-wide uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                Playgroup to Class 1 · Ages 2 to 7
              </span>

              <h1 className="font-display font-bold text-[30px] sm:text-[42px] lg:text-[46px] text-zinc-950 leading-[1.12] tracking-tight">
                15,000+ Printable Kids Worksheets to Make{' '}
                <span className="vz-highlight-word">Learning Fun</span>
              </h1>

              <p className="text-base sm:text-[18px] text-zinc-600 leading-relaxed max-w-[54ch]">
                A neat set of activity sheets for Playgroup, Nursery, LKG, UKG, and Class 1. Download
                in minutes, print at home, and keep your child happily busy without screens.
              </p>

              {/* 4 Checkmark Chips */}
              <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5 pt-1 text-[14px] sm:text-[15px] font-semibold text-zinc-800">
                {HERO_CHIPS.map((chip) => (
                  <li key={chip} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 inline-flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span>{chip}</span>
                  </li>
                ))}
              </ul>

              {/* Primary CTA + Pricebox */}
              <div className="flex flex-wrap items-center gap-4 sm:gap-5 pt-2">
                <button
                  type="button"
                  onClick={handleBuyClick}
                  disabled={isRedirecting}
                  className="vz-btn-red px-6 sm:px-7 py-4 text-base sm:text-[17px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
                >
                  <span>{isRedirecting ? 'Opening Checkout...' : 'Buy Now for ₹199'}</span>
                </button>

                <div className="inline-flex items-baseline gap-2.5 px-4 py-2.5 rounded-lg bg-white border border-zinc-200 shadow-xs">
                  <s className="text-[15px] text-zinc-400 font-medium tabular-nums">₹1,999</s>
                  <strong className="font-display font-bold text-[28px] text-zinc-950 leading-none tabular-nums">
                    ₹199
                  </strong>
                </div>
              </div>

              <div className="space-y-1 pt-0.5">
                <p className="text-[12px] font-semibold text-zinc-600">
                  Digital download only. No physical book will be shipped.
                </p>
                <p className="text-[13px] font-medium text-emerald-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Instant access after payment · UPI / GPay / PhonePe / Cards</span>
                </p>
              </div>
            </div>

            {/* Hero Artwork Frame */}
            <div className="flex justify-center">
              <div className="vz-card p-3 sm:p-4 max-w-[440px] w-full bg-white relative overflow-hidden">
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-zinc-100">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Vaultzet Printable Edition
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wide">
                    15,000+ Pages · A4
                  </span>
                </div>
                <div className="rounded-lg bg-zinc-50 border border-zinc-200/80 overflow-hidden">
                  <img
                    src={KIDS_SHEET_HERO_IMAGE}
                    alt="15,000+ Printable Kids Worksheets Bundle Preview"
                    width={460}
                    height={360}
                    loading="eager"
                    decoding="async"
                    className="w-full h-auto object-contain"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-zinc-600 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5 text-red-600" />
                    <span>1 PDF + 5 Organised ZIPs</span>
                  </span>
                  <span className="text-zinc-950 font-bold">₹199 One-time</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Two-Column Social Proof Ticket */}
      <section className="pb-10">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="rounded-xl bg-zinc-950 text-white border border-zinc-800 shadow-lg grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-zinc-800">
            <div className="py-5 px-6 text-center space-y-1">
              <strong className="block font-display text-[22px] sm:text-[26px] font-bold text-white leading-tight">
                3,000+ parents
              </strong>
              <span className="block text-[13.5px] text-zinc-400">have bought it</span>
            </div>
            <div className="py-5 px-6 text-center space-y-1">
              <strong className="block font-display text-[22px] sm:text-[26px] font-bold text-red-400 leading-tight">
                15,000+ worksheets
              </strong>
              <span className="block text-[13.5px] text-zinc-400">in one bundle</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Dark Showcase Carousel */}
      <section className="py-12 sm:py-16 bg-zinc-950 text-white border-y border-zinc-800">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[600px] mx-auto space-y-2 mb-7">
            <span className="inline-block text-[11px] font-bold uppercase tracking-[1.6px] text-red-400">
              REAL PAGE PREVIEWS
            </span>
            <h2 className="font-display font-bold text-[26px] sm:text-[34px] text-white leading-tight">
              Flip through real worksheet pages
            </h2>
            <p className="text-sm sm:text-base text-zinc-400">
              Swipe or click Next to see the exact printable worksheets inside your bundle.
            </p>
          </div>

          {/* Carousel Controls + Slides */}
          <div className="relative">
            <div className="hidden sm:flex items-center justify-between absolute inset-y-0 -left-3 -right-3 z-10 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                disabled={activeSlide === 0}
                aria-label="Previous slide"
                className="pointer-events-auto w-11 h-11 rounded-full bg-zinc-900/90 hover:bg-red-600 border border-zinc-700 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                disabled={activeSlide === KIDS_SHEET_CAROUSEL_SAMPLES.length - 1}
                aria-label="Next slide"
                className="pointer-events-auto w-11 h-11 rounded-full bg-zinc-900/90 hover:bg-red-600 border border-zinc-700 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div
              ref={trackRef}
              onScroll={handleTrackScroll}
              className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {KIDS_SHEET_CAROUSEL_SAMPLES.map((sample) => (
                <figure
                  key={sample.imageUrl}
                  onClick={() => setPreviewSample(sample)}
                  className="snap-center shrink-0 w-[82%] sm:w-[46%] lg:w-[32%] bg-white rounded-xl p-2.5 border border-zinc-800 shadow-md cursor-pointer group"
                >
                  <div className="relative rounded-lg overflow-hidden bg-zinc-50 border border-zinc-200 aspect-[4/4.6] flex items-center justify-center">
                    <img
                      src={sample.imageUrl}
                      alt={sample.alt}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-zinc-950/75 text-white inline-flex items-center justify-center opacity-80 group-hover:opacity-100">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <figcaption className="pt-2.5 pb-1 text-center font-display font-bold text-sm text-zinc-900">
                    {sample.title}
                  </figcaption>
                </figure>
              ))}
            </div>

            {/* Dots */}
            <div className="flex items-center justify-center gap-2 mt-4">
              {KIDS_SHEET_CAROUSEL_SAMPLES.map((sample, idx) => (
                <button
                  key={sample.title}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`View slide ${idx + 1}: ${sample.title}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    activeSlide === idx
                      ? 'w-7 bg-red-500'
                      : 'w-2.5 bg-zinc-700 hover:bg-zinc-500'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="text-center mt-7">
            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red px-7 py-3.5 text-base inline-flex items-center justify-center cursor-pointer disabled:opacity-75"
            >
              Get the Bundle ₹199
            </button>
          </div>
        </div>
      </section>

      {/* 5. 3-Step How It Works */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">QUICK START</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              How it works
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Simple from start to finish. Ready in two minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <div key={step.num} className="vz-card p-6 sm:p-7 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-full bg-zinc-950 text-white border-2 border-red-500/40 font-display font-bold text-lg inline-flex items-center justify-center mx-auto">
                  {step.num}
                </div>
                <h3 className="font-display font-bold text-lg text-zinc-950">{step.title}</h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. 6-Card Gallery Grid */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[560px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">SAMPLE SHEETS</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              Worksheets your child will enjoy
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Bright, clear pages made for tiny hands and growing minds.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
            {KIDS_SHEET_GALLERY_SAMPLES.map((sample) => (
              <figure
                key={sample.imageUrl}
                onClick={() => setPreviewSample(sample)}
                className="vz-card p-2 sm:p-2.5 overflow-hidden cursor-pointer group"
              >
                <div className="relative rounded-md overflow-hidden bg-zinc-50 border border-zinc-200 aspect-[4/4.6]">
                  <img
                    src={sample.imageUrl}
                    alt={sample.alt}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-zinc-950/80 text-white text-[10px] font-bold">
                    {sample.tag}
                  </span>
                </div>
                <figcaption className="pt-2.5 pb-1 text-center font-display font-bold text-sm sm:text-[15px] text-zinc-900">
                  {sample.title}
                </figcaption>
              </figure>
            ))}
          </div>

          <p className="text-center text-sm font-medium text-zinc-600 mt-6">
            + 15,000 more worksheets, all for <strong className="text-zinc-950">₹199</strong>
          </p>
          <div className="text-center mt-4">
            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red px-7 py-3.5 text-base inline-flex items-center justify-center cursor-pointer disabled:opacity-75"
            >
              Yes, I want all worksheets
            </button>
          </div>
        </div>
      </section>

      {/* 7. Inside Checklist + 2 Free Bonuses */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[580px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">COMPLETE BREAKDOWN</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              Everything inside your bundle
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Arranged class-wise and subject-wise, with two free bonus packs.
            </p>
          </div>

          <div className="vz-card max-w-[660px] mx-auto p-5 sm:p-7">
            <ul className="divide-y divide-zinc-200">
              {INSIDE_ITEMS.map((item) => (
                <li
                  key={item}
                  className="py-3 first:pt-1 flex items-center gap-3 text-[15px] sm:text-base font-medium text-zinc-800"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
              {INSIDE_BONUSES.map((bonus) => (
                <li
                  key={bonus.label}
                  className="py-3 flex items-center justify-between gap-3 bg-emerald-50/70 -mx-2 px-2 rounded-lg my-1"
                >
                  <div className="flex items-center gap-3 text-[15px] sm:text-base font-semibold text-zinc-950">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span>{bonus.label}</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold tracking-wider shrink-0">
                    {bonus.badge}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 pt-4 border-t-2 border-zinc-200 flex items-center justify-between gap-4 font-display">
              <span className="text-sm sm:text-base font-semibold text-zinc-600">
                All 15,000+ sheets + both bonuses
              </span>
              <strong className="text-lg sm:text-xl font-bold text-red-600 tabular-nums shrink-0">
                Total ₹199
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* 8. One Bundle for Every Class */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[560px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">AGES 2 TO 7 COVERED</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              One bundle for every class
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Grows with your child from first crayon grip to Class 1.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {CLASS_CARDS.map((card) => (
              <div key={card.grade} className="vz-card p-5 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
                  {card.age}
                </span>
                <h3 className="font-display font-bold text-lg text-zinc-950">{card.grade}</h3>
                <p className="text-[13.5px] text-zinc-600 leading-relaxed">{card.topics}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-7">
            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red px-7 py-3.5 text-base inline-flex items-center justify-center cursor-pointer disabled:opacity-75"
            >
              Get All Classes for ₹199
            </button>
          </div>
        </div>
      </section>

      {/* 9. Simple Week Plan */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">DAILY ROUTINE</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              A simple plan for one week
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Just fifteen minutes a day makes a steady, happy habit.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-w-[820px] mx-auto">
            {WEEK_DAYS.map((item) => (
              <div key={item.day} className="vz-card p-4 text-center space-y-1">
                <strong className="block font-display text-sm font-bold text-red-600 uppercase tracking-wide">
                  {item.day}
                </strong>
                <span className="block text-[13.5px] font-medium text-zinc-800">{item.topic}</span>
              </div>
            ))}
          </div>

          <div className="max-w-[820px] mx-auto mt-4 rounded-xl bg-white border border-dashed border-zinc-300 px-5 py-3.5 text-center text-sm text-zinc-600">
            <strong className="text-zinc-950">Sat &amp; Sun · Funday — </strong>
            <span>
              Pick your child&apos;s favourite colouring or craft sheet and sit together for ten easy
              minutes.
            </span>
          </div>
        </div>
      </section>

      {/* 10. Why Parents Love This Bundle */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">WHY IT WORKS</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              Why parents love this bundle
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Honest value without big claims.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PARENT_BENEFITS.map((benefit, idx) => (
              <div key={benefit.title} className="vz-card p-6 space-y-2">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-50 border border-red-200 text-red-600 font-display font-bold text-sm">
                  0{idx + 1}
                </span>
                <h3 className="font-display font-bold text-lg text-zinc-950">{benefit.title}</h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Central Offer Box (#buy) */}
      <section id="buy" className="vz-section-muted py-12 sm:py-16 scroll-mt-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="max-w-[500px] mx-auto bg-white rounded-xl border-2 border-zinc-950 shadow-xl p-6 sm:p-9 text-center relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-red-600" />

            <p className="vz-eyebrow mb-2">Complete Bundle Offer</p>
            <h2 className="font-display font-bold text-[24px] sm:text-[30px] text-zinc-950 leading-tight">
              Get all 15,000+ worksheets
            </h2>

            <div className="flex flex-wrap items-baseline justify-center gap-3 mt-5 mb-5">
              <span className="text-xl text-zinc-400 line-through tabular-nums">₹1,999</span>
              <span className="font-display font-bold text-[52px] text-zinc-950 leading-none tabular-nums">
                ₹199
              </span>
              <span className="px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 font-display font-bold text-xs">
                1.3 paise per worksheet
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs sm:text-[13px] mb-5">
              <span className="flex items-center gap-1.5 font-medium text-zinc-600">
                <FileArchive className="w-4 h-4 text-zinc-500 shrink-0" />
                <span>Digital download · Instant delivery</span>
              </span>
              <strong className="text-zinc-950 shrink-0">1 PDF, 5 ZIP</strong>
            </div>

            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red w-full py-4 px-6 text-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{isRedirecting ? 'Opening Checkout...' : 'Buy Now ₹199'}</span>
            </button>

            <p className="text-[12.5px] font-medium text-zinc-500 mt-4">
              UPI · GPay · PhonePe · Paytm · Cards
            </p>
            <p className="text-[13px] font-semibold text-emerald-700 mt-2 flex items-center justify-center gap-1.5">
              <Printer className="w-4 h-4 shrink-0" />
              <span>Trusted by 3,000+ happy parents</span>
            </p>
            <p className="text-[12px] text-zinc-500 leading-relaxed mt-3 pt-3 border-t border-zinc-100">
              Digital download only. No physical book shipped. One-time payment, not a subscription.{' '}
              <Link href="/terms-and-conditions" className="text-zinc-800 underline">
                Terms
              </Link>{' '}
              and{' '}
              <Link href="/refund-policy" className="text-zinc-800 underline">
                Refund Policy
              </Link>{' '}
              apply.
            </p>
          </div>
        </div>
      </section>

      {/* 12. 11-Item Accordion FAQ */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">CLEAR ANSWERS</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              Questions parents ask
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Short, honest answers before you decide.
            </p>
          </div>

          <div className="max-w-[700px] mx-auto space-y-2.5">
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={faq.q}
                  className="bg-white rounded-xl border border-zinc-200 overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-bold text-[15px] sm:text-base text-zinc-950 hover:bg-zinc-50/80 transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-red-600 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 text-sm text-zinc-600 leading-relaxed border-t border-zinc-100">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 13. Final Dark CTA Band */}
      <section className="bg-zinc-950 text-white py-12 sm:py-14 border-t border-zinc-800">
        <div className="max-w-[680px] mx-auto px-4 sm:px-6 text-center space-y-4">
          <h2 className="font-display font-bold text-[28px] sm:text-[38px] text-white leading-tight">
            Give your child a good daily habit.
          </h2>
          <p className="text-base text-zinc-400">
            15,000+ worksheets ready to print, for ₹199 once.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red px-8 py-4 text-base sm:text-lg inline-flex items-center justify-center cursor-pointer disabled:opacity-75"
            >
              Buy Now for ₹199
            </button>
          </div>
          <p className="text-xs text-zinc-400 pt-1">
            Instant link after payment ·{' '}
            <a href="mailto:support@vaultzet.shop" className="text-zinc-200 underline">
              support@vaultzet.shop
            </a>
          </p>
        </div>
      </section>

      {/* 14. Minimal Standalone Legal Footer (Store Footer hidden) */}
      <footer className="bg-white border-t border-zinc-200 py-8 px-4 sm:px-6 text-center">
        <div className="max-w-[780px] mx-auto space-y-3">
          <nav
            aria-label="Legal and support"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-medium text-zinc-600"
          >
            <Link href="/about-us" className="hover:text-zinc-950 transition-colors">
              About Us
            </Link>
            <Link href="/contact-us" className="hover:text-zinc-950 transition-colors">
              Contact Us
            </Link>
            <Link href="/terms-and-conditions" className="hover:text-zinc-950 transition-colors">
              Terms and Conditions
            </Link>
            <Link href="/refund-policy" className="hover:text-zinc-950 transition-colors">
              Refund Policy
            </Link>
            <Link href="/privacy-policy" className="hover:text-zinc-950 transition-colors">
              Privacy Policy
            </Link>
          </nav>

          <p className="text-xs font-semibold text-zinc-800">
            © 2026 Vaultzet Store · Digital Learning Library ·{' '}
            <a href="mailto:support@vaultzet.shop" className="text-red-600 hover:underline">
              support@vaultzet.shop
            </a>
          </p>

          <p className="text-[11px] text-zinc-400 max-w-[660px] mx-auto leading-relaxed">
            This site is not a part of the Facebook™ website or Facebook™ Inc. Additionally, this
            site is NOT endorsed by Facebook™ in any way. Facebook™ is a trademark of Facebook™, Inc.
          </p>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Bar */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-50 bg-white/95 backdrop-blur-md border-t border-zinc-200 px-4 py-2.5 pb-safe flex items-center justify-between gap-3 shadow-[0_-6px_20px_rgba(24,24,27,0.08)]">
        <div className="flex flex-col leading-tight">
          <span className="text-[11px] font-semibold text-zinc-500">15,000+ Worksheets</span>
          <div className="flex items-baseline gap-1.5">
            <strong className="font-display font-bold text-xl text-zinc-950 tabular-nums">
              ₹199
            </strong>
            <s className="text-xs text-zinc-400 tabular-nums">₹1,999</s>
          </div>
        </div>
        <button
          type="button"
          onClick={handleBuyClick}
          disabled={isRedirecting}
          className="vz-btn-red px-5 py-2.5 text-sm font-bold flex-1 max-w-[200px] cursor-pointer disabled:opacity-75"
        >
          {isRedirecting ? 'Opening...' : 'Buy Now'}
        </button>
      </div>

      {/* Lightbox Image Preview Modal */}
      {previewSample && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewSample.title}
          onClick={() => setPreviewSample(null)}
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-[540px] w-full overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
              <div>
                <h3 className="font-display font-bold text-base text-zinc-950">
                  {previewSample.title}
                </h3>
                <p className="text-xs text-zinc-500">{previewSample.tag}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSample(null)}
                aria-label="Close preview"
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-zinc-50 flex items-center justify-center max-h-[70vh]">
              <img
                src={previewSample.imageUrl}
                alt={previewSample.alt}
                className="max-h-[64vh] w-auto object-contain rounded-lg border border-zinc-200 bg-white"
              />
            </div>
            <div className="p-4 border-t border-zinc-200 flex items-center justify-between gap-3 bg-white">
              <span className="text-xs sm:text-sm font-medium text-zinc-600">
                Included inside the ₹199 bundle
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewSample(null);
                  handleBuyClick();
                }}
                className="vz-btn-red px-4 py-2 text-xs sm:text-sm cursor-pointer"
              >
                Buy All ₹199
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
