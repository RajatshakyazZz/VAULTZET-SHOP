'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { setKidsMetaPixelIdInBrowser, track } from '@/lib/analytics';
import {
  cacheKidsSheetLandingConfig,
  resolveKidsSheetText,
  toKidsSheetBundleProduct,
  type KidsSheetLandingConfig,
  type WorksheetSampleItem,
} from '@/lib/kidsSheet';

interface KidsSheetLandingClientProps {
  config: KidsSheetLandingConfig;
}

export default function KidsSheetLandingClient({ config }: KidsSheetLandingClientProps) {
  const { buyNow } = useCart();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [previewSample, setPreviewSample] = useState<WorksheetSampleItem | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const liveProduct = useMemo(() => toKidsSheetBundleProduct(config), [config]);
  const currentPrice = Number(config.price || 199);
  const strikePrice = Number(config.regularPrice || 1999);
  const formattedPrice = currentPrice.toLocaleString('en-IN');
  const formattedStrike = strikePrice.toLocaleString('en-IN');
  const formatCta = (label: string) =>
    resolveKidsSheetText(label, currentPrice, strikePrice, true);
  const formatCopy = (text: string) =>
    resolveKidsSheetText(text, currentPrice, strikePrice, false);

  const hasTrackedViewRef = useRef(false);

  useEffect(() => {
    setKidsMetaPixelIdInBrowser(config.dedicatedMetaPixelId);
    cacheKidsSheetLandingConfig(config);

    if (!hasTrackedViewRef.current) {
      hasTrackedViewRef.current = true;
      track('view_item', {
        currency: 'INR',
        value: currentPrice,
        isKidsSheetOrder: true,
        metaPixelId: config.dedicatedMetaPixelId || undefined,
        items: [
          {
            item_id: liveProduct.id,
            item_name: liveProduct.title,
            item_category: liveProduct.category || 'Kids Learning & Printables',
            price: currentPrice,
            quantity: 1,
            item_variant: 'personal',
          },
        ],
      });
    }
  }, [config, currentPrice, liveProduct.id, liveProduct.title, liveProduct.category]);

  const handleBuyClick = () => {
    if (!config.enabled) return;
    setIsRedirecting(true);
    setKidsMetaPixelIdInBrowser(config.dedicatedMetaPixelId);
    cacheKidsSheetLandingConfig(config);
    buyNow(liveProduct, 'personal', false);
  };

  const scrollCarousel = (dir: -1 | 1) => {
    const nextIdx = Math.max(
      0,
      Math.min(config.carouselSamples.length - 1, activeSlide + dir)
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

  if (!config.enabled) {
    return (
      <div className="min-h-screen bg-[#fcfcfb] flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white border border-zinc-200 rounded-xl p-8 space-y-3 shadow-sm">
          <h1 className="font-display font-bold text-2xl text-zinc-950">{config.title}</h1>
          <p className="text-sm text-zinc-600">
            This offer is temporarily paused for maintenance. Please check back shortly or contact{' '}
            <a href={`mailto:${config.supportEmail}`} className="text-red-600 underline">
              {config.supportEmail}
            </a>
            .
          </p>
        </div>
      </div>
    );
  }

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
              {config.topBarText}
            </p>
          </div>
          <a
            href="#buy"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-display font-bold text-xs sm:text-sm tabular-nums shrink-0 transition-colors"
          >
            <span>{config.topBarBadge}</span>
            <span>₹{formattedPrice}</span>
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
                {config.heroEyebrow}
              </span>

              <h1 className="font-display font-bold text-[30px] sm:text-[42px] lg:text-[46px] text-zinc-950 leading-[1.12] tracking-tight">
                {config.heroHeadlinePrefix}{' '}
                {config.heroHeadlineHighlight && (
                  <span className="vz-highlight-word">{config.heroHeadlineHighlight}</span>
                )}
              </h1>

              <p className="text-base sm:text-[18px] text-zinc-600 leading-relaxed max-w-[54ch]">
                {config.heroLead}
              </p>

              {/* 4 Checkmark Chips */}
              <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5 pt-1 text-[14px] sm:text-[15px] font-semibold text-zinc-800">
                {config.heroChips.map((chip, idx) => (
                  <li key={`${chip}-${idx}`} className="flex items-center gap-2">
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
                  <span>{isRedirecting ? 'Opening Checkout...' : formatCta(config.ctaPrimaryLabel)}</span>
                </button>

                <div className="inline-flex items-baseline gap-2.5 px-4 py-2.5 rounded-lg bg-white border border-zinc-200 shadow-xs">
                  {strikePrice > currentPrice && (
                    <s className="text-[15px] text-zinc-400 font-medium tabular-nums">
                      ₹{formattedStrike}
                    </s>
                  )}
                  <strong className="font-display font-bold text-[28px] text-zinc-950 leading-none tabular-nums">
                    ₹{formattedPrice}
                  </strong>
                </div>
              </div>

              <div className="space-y-1 pt-0.5">
                <p className="text-[12px] font-semibold text-zinc-600">{config.heroDigitalNotice}</p>
                <p className="text-[13px] font-medium text-emerald-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{config.heroTrustLine}</span>
                </p>
              </div>
            </div>

            {/* Hero Artwork Frame */}
            <div className="flex justify-center">
              <div className="vz-card p-3 sm:p-4 max-w-[440px] w-full bg-white relative overflow-hidden">
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-zinc-100">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    {config.heroImageTopLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wide">
                    {config.heroImageTopBadge}
                  </span>
                </div>
                <div className="rounded-lg bg-zinc-50 border border-zinc-200/80 overflow-hidden">
                  <img
                    src={config.heroImageUrl}
                    alt={config.title}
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
                    <span>{config.heroImageFooterLeft}</span>
                  </span>
                  <span className="text-zinc-950 font-bold">
                    {formatCta(config.heroImageFooterRight)}
                  </span>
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
                {config.ticketLeftValue}
              </strong>
              <span className="block text-[13.5px] text-zinc-400">{config.ticketLeftLabel}</span>
            </div>
            <div className="py-5 px-6 text-center space-y-1">
              <strong className="block font-display text-[22px] sm:text-[26px] font-bold text-red-400 leading-tight">
                {config.ticketRightValue}
              </strong>
              <span className="block text-[13.5px] text-zinc-400">{config.ticketRightLabel}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Dark Showcase Carousel */}
      <section className="py-12 sm:py-16 bg-zinc-950 text-white border-y border-zinc-800">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[600px] mx-auto space-y-2 mb-7">
            <span className="inline-block text-[11px] font-bold uppercase tracking-[1.6px] text-red-400">
              {config.carouselEyebrow}
            </span>
            <h2 className="font-display font-bold text-[26px] sm:text-[34px] text-white leading-tight">
              {config.carouselHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-400">{config.carouselSubheading}</p>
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
                disabled={activeSlide === config.carouselSamples.length - 1}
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
              {config.carouselSamples.map((sample, idx) => (
                <figure
                  key={`${sample.imageUrl}-${idx}`}
                  onClick={() => setPreviewSample(sample)}
                  className="snap-center shrink-0 w-[82%] sm:w-[46%] lg:w-[32%] bg-white rounded-xl p-2.5 border border-zinc-800 shadow-md cursor-pointer group"
                >
                  <div className="relative rounded-lg overflow-hidden bg-zinc-50 border border-zinc-200 aspect-[4/4.6] flex items-center justify-center">
                    <img
                      src={sample.imageUrl}
                      alt={sample.alt || sample.title}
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
              {config.carouselSamples.map((sample, idx) => (
                <button
                  key={`${sample.title}-${idx}`}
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
              {formatCta(config.carouselCtaLabel)}
            </button>
          </div>
        </div>
      </section>

      {/* 5. 3-Step How It Works */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">{config.howItWorksEyebrow}</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              {config.howItWorksHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">{config.howItWorksSubheading}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
            {config.howItWorksSteps.map((step, idx) => (
              <div key={`${step.num}-${idx}`} className="vz-card p-6 sm:p-7 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-full bg-zinc-950 text-white border-2 border-red-500/40 font-display font-bold text-lg inline-flex items-center justify-center mx-auto">
                  {step.num}
                </div>
                <h3 className="font-display font-bold text-lg text-zinc-950">
                  {idx === 0 ? formatCta(step.title) : formatCopy(step.title)}
                </h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{formatCopy(step.description)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. 6-Card Gallery Grid */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[560px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">{config.galleryEyebrow}</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              {config.galleryHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">{config.gallerySubheading}</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
            {config.gallerySamples.map((sample, idx) => (
              <figure
                key={`${sample.imageUrl}-${idx}`}
                onClick={() => setPreviewSample(sample)}
                className="vz-card p-2 sm:p-2.5 overflow-hidden cursor-pointer group"
              >
                <div className="relative rounded-md overflow-hidden bg-zinc-50 border border-zinc-200 aspect-[4/4.6]">
                  <img
                    src={sample.imageUrl}
                    alt={sample.alt || sample.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  {sample.tag && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-zinc-950/80 text-white text-[10px] font-bold">
                      {sample.tag}
                    </span>
                  )}
                </div>
                <figcaption className="pt-2.5 pb-1 text-center font-display font-bold text-sm sm:text-[15px] text-zinc-900">
                  {sample.title}
                </figcaption>
              </figure>
            ))}
          </div>

          <p className="text-center text-sm font-medium text-zinc-600 mt-6">
            {config.galleryNotePrefix} <strong className="text-zinc-950">₹{formattedPrice}</strong>
          </p>
          <div className="text-center mt-4">
            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red px-7 py-3.5 text-base inline-flex items-center justify-center cursor-pointer disabled:opacity-75"
            >
              {formatCta(config.galleryCtaLabel)}
            </button>
          </div>
        </div>
      </section>

      {/* 7. Inside Checklist + 2 Free Bonuses */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[580px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">{config.insideEyebrow}</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              {config.insideHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">{config.insideSubheading}</p>
          </div>

          <div className="vz-card max-w-[660px] mx-auto p-5 sm:p-7">
            <ul className="divide-y divide-zinc-200">
              {config.insideItems.map((item, idx) => (
                <li
                  key={`${item}-${idx}`}
                  className="py-3 first:pt-1 flex items-center gap-3 text-[15px] sm:text-base font-medium text-zinc-800"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
              {config.insideBonuses.map((bonus, idx) => (
                <li
                  key={`${bonus.label}-${idx}`}
                  className="py-3 flex items-center justify-between gap-3 bg-emerald-50/70 -mx-2 px-2 rounded-lg my-1"
                >
                  <div className="flex items-center gap-3 text-[15px] sm:text-base font-semibold text-zinc-950">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span>{bonus.label}</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold tracking-wider shrink-0">
                    {bonus.badge || 'FREE'}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 pt-4 border-t-2 border-zinc-200 flex items-center justify-between gap-4 font-display">
              <span className="text-sm sm:text-base font-semibold text-zinc-600">
                {config.insideTotalLabel}
              </span>
              <strong className="text-lg sm:text-xl font-bold text-red-600 tabular-nums shrink-0">
                Total ₹{formattedPrice}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* 8. One Bundle for Every Class */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[560px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">{config.classesEyebrow}</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              {config.classesHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">{config.classesSubheading}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {config.classCards.map((card, idx) => (
              <div key={`${card.grade}-${idx}`} className="vz-card p-5 space-y-2">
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
              {formatCta(config.classesCtaLabel)}
            </button>
          </div>
        </div>
      </section>

      {/* 9. Simple Week Plan */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">{config.weekEyebrow}</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              {config.weekHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">{config.weekSubheading}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-w-[820px] mx-auto">
            {config.weekDays.map((item, idx) => (
              <div key={`${item.day}-${idx}`} className="vz-card p-4 text-center space-y-1">
                <strong className="block font-display text-sm font-bold text-red-600 uppercase tracking-wide">
                  {item.day}
                </strong>
                <span className="block text-[13.5px] font-medium text-zinc-800">{item.topic}</span>
              </div>
            ))}
          </div>

          <div className="max-w-[820px] mx-auto mt-4 rounded-xl bg-white border border-dashed border-zinc-300 px-5 py-3.5 text-center text-sm text-zinc-600">
            <strong className="text-zinc-950">{config.weekendTitle}</strong>
            <span>{config.weekendDescription}</span>
          </div>
        </div>
      </section>

      {/* 10. Why Parents Love This Bundle */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">{config.benefitsEyebrow}</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              {config.benefitsHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">{config.benefitsSubheading}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {config.parentBenefits.map((benefit, idx) => (
              <div key={`${benefit.title}-${idx}`} className="vz-card p-6 space-y-2">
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

            <p className="vz-eyebrow mb-2">{config.offerEyebrow}</p>
            <h2 className="font-display font-bold text-[24px] sm:text-[30px] text-zinc-950 leading-tight">
              {config.offerHeading}
            </h2>

            <div className="flex flex-wrap items-baseline justify-center gap-3 mt-5 mb-5">
              {strikePrice > currentPrice && (
                <span className="text-xl text-zinc-400 line-through tabular-nums">
                  ₹{formattedStrike}
                </span>
              )}
              <span className="font-display font-bold text-[52px] text-zinc-950 leading-none tabular-nums">
                ₹{formattedPrice}
              </span>
              {config.pageUnitBadge && (
                <span className="px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 font-display font-bold text-xs">
                  {config.pageUnitBadge}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs sm:text-[13px] mb-5">
              <span className="flex items-center gap-1.5 font-medium text-zinc-600">
                <FileArchive className="w-4 h-4 text-zinc-500 shrink-0" />
                <span>{config.offerDeliveryLabel}</span>
              </span>
              <strong className="text-zinc-950 shrink-0">{config.fileFormatBadge}</strong>
            </div>

            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red w-full py-4 px-6 text-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{isRedirecting ? 'Opening Checkout...' : formatCta(config.ctaOfferLabel)}</span>
            </button>

            <p className="text-[12.5px] font-medium text-zinc-500 mt-4">
              {config.offerPaymentMethods}
            </p>
            <p className="text-[13px] font-semibold text-emerald-700 mt-2 flex items-center justify-center gap-1.5">
              <Printer className="w-4 h-4 shrink-0" />
              <span>{config.offerGuaranteeText}</span>
            </p>
            <p className="text-[12px] text-zinc-500 leading-relaxed mt-3 pt-3 border-t border-zinc-100">
              {config.heroDigitalNotice}{' '}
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

      {/* 12. Accordion FAQ */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">{config.faqEyebrow}</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              {config.faqHeading}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">{config.faqSubheading}</p>
          </div>

          <div className="max-w-[700px] mx-auto space-y-2.5">
            {config.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={`${faq.q}-${idx}`}
                  className="bg-white rounded-xl border border-zinc-200 overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-bold text-[15px] sm:text-base text-zinc-950 hover:bg-zinc-50/80 transition-colors cursor-pointer"
                  >
                    <span>{formatCopy(faq.q)}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-red-600 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 text-sm text-zinc-600 leading-relaxed border-t border-zinc-100">
                      {formatCopy(faq.a)}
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
            {config.finalCtaHeading}
          </h2>
          <p className="text-base text-zinc-400">{formatCta(config.finalCtaSubheading)}</p>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleBuyClick}
              disabled={isRedirecting}
              className="vz-btn-red px-8 py-4 text-base sm:text-lg inline-flex items-center justify-center cursor-pointer disabled:opacity-75"
            >
              {formatCta(config.ctaFinalLabel)}
            </button>
          </div>
          <p className="text-xs text-zinc-400 pt-1">
            Instant link after payment ·{' '}
            <a href={`mailto:${config.supportEmail}`} className="text-zinc-200 underline">
              {config.supportEmail}
            </a>
          </p>
        </div>
      </section>

      {/* 14. Minimal Standalone Legal Footer */}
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
            {config.footerBrandText} ·{' '}
            <a href={`mailto:${config.supportEmail}`} className="text-red-600 hover:underline">
              {config.supportEmail}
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
              ₹{formattedPrice}
            </strong>
            {strikePrice > currentPrice && (
              <s className="text-xs text-zinc-400 tabular-nums">₹{formattedStrike}</s>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleBuyClick}
          disabled={isRedirecting}
          className="vz-btn-red px-5 py-2.5 text-sm font-bold flex-1 max-w-[200px] cursor-pointer disabled:opacity-75"
        >
          {isRedirecting ? 'Opening...' : formatCta(config.ctaStickyLabel)}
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
                alt={previewSample.alt || previewSample.title}
                className="max-h-[64vh] w-auto object-contain rounded-lg border border-zinc-200 bg-white"
              />
            </div>
            <div className="p-4 border-t border-zinc-200 flex items-center justify-between gap-3 bg-white">
              <span className="text-xs sm:text-sm font-medium text-zinc-600">
                Included inside the ₹{formattedPrice} bundle
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewSample(null);
                  handleBuyClick();
                }}
                className="vz-btn-red px-4 py-2 text-xs sm:text-sm cursor-pointer"
              >
                Buy All ₹{formattedPrice}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
