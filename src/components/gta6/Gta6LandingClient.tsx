'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  Film,
  Lock,
  MessageCircle,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { GTA_ADDON_BUMPS } from '@/data/bundles';
import { BundleProduct } from '@/types';
import { optimizeImageUrl } from '@/lib/imageOptimized';
import { getBundleContentDetails } from '@/lib/bundleContent';
import { getCardResolutionBadge, getSpecResolutionLabel } from '@/lib/productResolution';
import { extractProductVideoPreviews } from '@/lib/videoEmbed';
import ProductVideoPreviewCard from '@/components/ProductVideoPreviewCard';

interface DriveProofItem {
  id: string;
  image: string;
  title: string;
  tag: string;
  caption: string;
}

const DRIVE_PROOF_ITEMS: DriveProofItem[] = [
  {
    id: 'overview',
    image: '/gta-drive-samples/gta-drive-overview.webp?v=2000',
    title: 'Master Drive Folder + MRR License',
    tag: '2,000+ Files',
    caption: 'Organized root folders + official Master Resell Rights PDF inside.',
  },
  {
    id: '1000clips',
    image: '/gta-drive-samples/gta-drive-1000clips.webp?v=2000',
    title: '1000 Clips Main Vice City Pack',
    tag: '1080P HD',
    caption: 'Vice City cinematics, supercars, neon nights & high-retention cuts.',
  },
  {
    id: 'npc-moments',
    image: '/gta-drive-samples/gta-drive-npc-moments.webp',
    title: 'Unreal NPC Street Reactions',
    tag: 'Viral Series',
    caption: 'Shareable AI NPC moments engineered for high comments & saves.',
  },
  {
    id: 'rtx5090-movie-1',
    image: '/gta-drive-samples/gta-drive-rtx5090-movie-1.webp',
    title: 'Jason & Lucia Storyline Cuts',
    tag: '60FPS',
    caption: 'Crisp storyline sequences with pre-synced sound design.',
  },
  {
    id: 'car-heist',
    image: '/gta-drive-samples/gta-drive-car-heist.webp',
    title: 'Supercar Heist & Highway Chases',
    tag: 'High Retention',
    caption: 'Exotic drifting, turbo escapes and hypercar pulls.',
  },
  {
    id: 'police-system',
    image: '/gta-drive-samples/gta-drive-police-system.webp',
    title: '5-Star Wanted Police Chases',
    tag: 'Pure Action',
    caption: 'SWAT blockades, helicopter pursuits & intense action scenes.',
  },
];

const GTA6_CHECKLIST_FOLDERS = [
  'Folder 01: Vice City Supercars, Neon Drifts & Hypercars (450+ Reels)',
  'Folder 02: Lucia & Jason Storylines, Heists & Cinematics (400+ Reels)',
  'Folder 03: 5-Star Police Chases & High-Adrenaline Stunts (400+ Reels)',
  'Folder 04: 1080P Vice City Aesthetic & Luxury Lifestyle B-Roll (400+ Reels)',
  'Folder 05: Viral Memes, Savage Cuts & Pre-Synced Trap Audio (350+ Reels)',
];

const CREATOR_BENEFITS = [
  {
    title: '100% Watermark-Free',
    description:
      'Every reel is clean without third-party logos. Add your own handle, CTA hook, or watermark freely.',
  },
  {
    title: 'True 9:16 Vertical Fit',
    description:
      'Exported in crisp 1080P vertical MP4 for Instagram Reels, YouTube Shorts & Facebook pages.',
  },
  {
    title: '100% Master Resell Rights',
    description:
      'Resell this Google Drive bundle on Instagram, WhatsApp, or your store and keep 100% of every sale.',
  },
  {
    title: 'Upload in 60 Seconds',
    description:
      'Pre-synced music and sound effects included — download directly on phone and post immediately.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '1',
    title: 'Pay Once Securely',
    description:
      'Checkout with PhonePe, Google Pay, Paytm, or Card via Cashfree with zero recurring fees.',
  },
  {
    num: '2',
    title: 'Open Drive Link Instantly',
    description:
      'Your master Google Drive link unlocks immediately on screen and arrives in your email inbox.',
  },
  {
    num: '3',
    title: 'Post Daily or Resell',
    description:
      'Publish ready reels to grow your gaming page, or resell the full pack keeping 100% profit.',
  },
];

interface Gta6LandingClientProps {
  product: BundleProduct;
  selectedBumps: string[];
  onToggleBump: (slugOrId: string) => void;
  onBuyNow: () => void;
  onAddToCart: () => void;
  onOpenResell: () => void;
}

export default function Gta6LandingClient({
  product,
  selectedBumps,
  onToggleBump,
  onBuyNow,
  onAddToCart,
  onOpenResell,
}: Gta6LandingClientProps) {
  const driveTrackRef = useRef<HTMLDivElement>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [previewProof, setPreviewProof] = useState<DriveProofItem | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const p = product;
  const activePrice = Number(p.personalPrice || 99);
  const originalPrice = Number(p.personalOriginalPrice || 999);
  const discountPercent =
    originalPrice > activePrice
      ? Math.round(((originalPrice - activePrice) / Math.max(1, originalPrice)) * 100)
      : 0;

  const selectedBumpItems = useMemo(
    () => GTA_ADDON_BUMPS.filter((b) => selectedBumps.includes(b.slug || b.id)),
    [selectedBumps]
  );
  const bumpTotal = selectedBumpItems.reduce((sum, b) => sum + (b.discountPrice || 99), 0);
  const bumpStrikeTotal = selectedBumpItems.reduce((sum, b) => sum + (b.originalPrice || 299), 0);
  const hasBumps = selectedBumpItems.length > 0;
  const finalTotalPrice = hasBumps ? activePrice + bumpTotal : activePrice;
  const finalStrikePrice = hasBumps ? originalPrice + bumpStrikeTotal : originalPrice;

  const formattedBasePrice = activePrice.toLocaleString('en-IN');
  const formattedFinalPrice = finalTotalPrice.toLocaleString('en-IN');
  const formattedFinalStrike = finalStrikePrice.toLocaleString('en-IN');

  const currentImage = selectedImage || p.thumbnail || '/gta-vi-neon-reels-bundle.webp';
  const cleanGallery = useMemo(
    () =>
      (p.galleryImages || []).filter(
        (img) =>
          Boolean(img) &&
          !img.includes('gta6-bundle-cover') &&
          !img.includes('gta6-mockup-1')
      ),
    [p.galleryImages]
  );

  const resBadge = getCardResolutionBadge(p.resolution);
  const resSpec = getSpecResolutionLabel(p.resolution);
  const reelCountLabel = (p.reelCount || 2000).toLocaleString('en-IN');
  const details = useMemo(() => getBundleContentDetails(p), [p]);
  const videoPreviewCount = useMemo(
    () => extractProductVideoPreviews(p.previewVideoUrl, p.previewVideoUrls).length,
    [p.previewVideoUrl, p.previewVideoUrls]
  );
  const hasVideoPreviews = p.previewVideoEnabled !== false && videoPreviewCount > 0;

  const handleShare = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? window.location.href
        : `https://www.vaultzet.shop/product/${p.slug}`;
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({ title: p.title, url: shareUrl });
        return;
      } catch {}
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    }
  };

  const goToSlide = (idx: number) => {
    setActiveSlide(idx);
    const el = driveTrackRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    if (child) {
      el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: 'smooth' });
    }
  };

  const scrollProofCarousel = (dir: -1 | 1) => {
    const nextIdx = Math.max(0, Math.min(DRIVE_PROOF_ITEMS.length - 1, activeSlide + dir));
    goToSlide(nextIdx);
  };

  const handleTrackScroll = () => {
    const el = driveTrackRef.current;
    if (!el) return;
    const children = Array.from(el.children) as HTMLElement[];
    if (children.length === 0) return;
    const centerPoint = el.scrollLeft + el.clientWidth / 2;
    let closest = 0;
    let minDiff = Infinity;
    children.forEach((child, i) => {
      const childCenter = child.offsetLeft - el.offsetLeft + child.offsetWidth / 2;
      const diff = Math.abs(childCenter - centerPoint);
      if (diff < minDiff) {
        minDiff = diff;
        closest = i;
      }
    });
    setActiveSlide(closest);
  };

  return (
    <div className="min-h-screen bg-transparent text-zinc-900 font-sans pb-[74px] md:pb-0">
      {/* 1. Slim Sticky Top Strip (matching /kids-sheet) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              prefetch={false}
              aria-label="Vaultzet Home"
              className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-zinc-950 text-white font-display font-bold text-xs shrink-0 hover:bg-red-600 transition-colors"
            >
              V<span className="text-red-500">.</span>
            </Link>
            <p className="text-xs sm:text-[13px] font-medium text-zinc-700 truncate">
              {reelCountLabel}+ GTA 6 {resBadge} Reels · Instant Google Drive Access
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasVideoPreviews && (
              <a
                href="#product-video-previews"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold transition-colors"
              >
                <Film className="w-3 h-3 text-red-600" />
                <span>Previews</span>
              </a>
            )}
            <a
              href="#buy"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-display font-bold text-xs sm:text-sm tabular-nums transition-colors"
            >
              <span>{discountPercent > 0 ? `${discountPercent}% OFF` : 'OFFER'}</span>
              <span>₹{formattedFinalPrice}</span>
            </a>
          </div>
        </div>
      </header>

      {/* 2. Clean Hero (Copy + Main Cover Image Frame) */}
      <section className="pt-7 pb-8 sm:pt-11 sm:pb-11">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] gap-7 lg:gap-11 items-center">
            {/* Hero Copy & CTA */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-display font-bold text-[12px] tracking-wide uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>#1 Trending Gaming Pack · {reelCountLabel}+ Clips</span>
                </span>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-600 text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <Share2 className="w-3 h-3" />
                  <span>{copiedShare ? 'Copied!' : 'Share'}</span>
                </button>
              </div>

              <h1 className="font-display font-bold text-[28px] sm:text-[40px] lg:text-[44px] text-zinc-950 leading-[1.12] tracking-tight">
                {reelCountLabel}+ GTA 6 Video &amp; Viral{' '}
                <span className="vz-highlight-word">Reels Bundle</span>
              </h1>

              <p className="text-[15px] sm:text-[17px] text-zinc-600 leading-relaxed max-w-[54ch]">
                Genuine {resSpec} 9:16 Vice City supercars, Lucia &amp; Jason scenes, and high-retention edits ready to upload on Reels &amp; Shorts — with Master Resell Rights.
              </p>

              {/* 4 Clean Checkmark Chips */}
              <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5 pt-1 text-[13.5px] sm:text-[15px] font-semibold text-zinc-800">
                {[
                  `${reelCountLabel}+ 9:16 ${resBadge}`,
                  '100% Watermark-Free',
                  'Pre-Synced Viral Audio',
                  'Master Resell Rights (MRR)',
                ].map((chip) => (
                  <li key={chip} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 inline-flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span>{chip}</span>
                  </li>
                ))}
              </ul>

              {/* Primary CTA + Crisp Price Box */}
              <div className="flex flex-wrap items-center gap-4 sm:gap-5 pt-2">
                <button
                  type="button"
                  onClick={onBuyNow}
                  className="vz-btn-red px-6 sm:px-7 py-4 text-base sm:text-[17px] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Get Instant Access — ₹{formattedFinalPrice}</span>
                </button>

                <div className="inline-flex items-baseline gap-2.5 px-4 py-2.5 rounded-lg bg-white border border-zinc-200 shadow-xs">
                  {finalStrikePrice > finalTotalPrice && (
                    <s className="text-[15px] text-zinc-400 font-medium tabular-nums">
                      ₹{formattedFinalStrike}
                    </s>
                  )}
                  <strong className="font-display font-bold text-[28px] text-zinc-950 leading-none tabular-nums">
                    ₹{formattedFinalPrice}
                  </strong>
                </div>
              </div>

              <div className="space-y-1 pt-0.5">
                <p className="text-[12px] font-semibold text-zinc-600">
                  Instant Google Drive link opens on screen &amp; arrives on email immediately after UPI payment.
                </p>
                <p className="text-[13px] font-medium text-emerald-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Verified {resSpec} Master Files · Safe Cashfree UPI / Card Pay</span>
                </p>
              </div>
            </div>

            {/* Hero Cover Artwork Frame (Main Image) */}
            <div className="flex justify-center">
              <div className="vz-card p-3 sm:p-4 max-w-[440px] w-full bg-white relative overflow-hidden">
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-zinc-100">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    OFFICIAL MASTER BUNDLE
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wide">
                    {resBadge} · 9:16 MP4
                  </span>
                </div>

                <div className="rounded-lg bg-zinc-950 border border-zinc-200/80 overflow-hidden aspect-[4/3]">
                  <img
                    src={optimizeImageUrl(currentImage, 1024)}
                    alt={`2000+ GTA 6 Viral Reels Bundle ${resSpec} No Watermark Preview`}
                    width={640}
                    height={480}
                    fetchPriority="high"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>

                {cleanGallery.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pt-2.5 scrollbar-none">
                    {cleanGallery.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onClick={() => setSelectedImage(img)}
                        className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                          currentImage === img
                            ? 'border-red-600 ring-2 ring-red-200'
                            : 'border-zinc-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={optimizeImageUrl(img, 120)}
                          alt={`GTA 6 thumbnail ${idx + 1}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between text-xs text-zinc-600 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5 text-red-600" />
                    <span>Instant Google Drive Pack</span>
                  </span>
                  <span className="text-zinc-950 font-bold tabular-nums">
                    {discountPercent > 0 ? `Save ${discountPercent}% · ₹${formattedBasePrice}` : `₹${formattedBasePrice}`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. EXACTLY RIGHT BELOW MAIN IMAGE: 9:16 Sample Video Previews Showcase */}
      <ProductVideoPreviewCard
        variant="dark"
        title={p.title}
        previewVideoUrl={p.previewVideoUrl}
        previewVideoUrls={p.previewVideoUrls}
        enabled={p.previewVideoEnabled !== false}
        posterImage={optimizeImageUrl(currentImage, 768)}
        price={finalTotalPrice}
        resolution={resSpec}
        heading="Watch Real Sample Reels Inside (9:16)"
        subheading={`Preview real ${resSpec} clips directly before buying — 100% watermark-free with pre-synced sound.`}
        ctaLabel={`Unlock All ${reelCountLabel}+ Reels — ₹${formattedFinalPrice}`}
        onBuyClick={onBuyNow}
      />

      {/* 4. Two-Column Social Proof Ticket (matching /kids-sheet) */}
      <section className="py-9 sm:py-11">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="rounded-xl bg-zinc-950 text-white border border-zinc-800 shadow-lg grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-zinc-800">
            <div className="py-5 px-6 text-center space-y-1">
              <strong className="block font-display text-[22px] sm:text-[26px] font-bold text-white leading-tight tabular-nums">
                {reelCountLabel}+ Verified Clips
              </strong>
              <span className="block text-[13.5px] text-zinc-400">
                {resSpec} 9:16 MP4 · Pre-synced audio · Zero watermark
              </span>
            </div>
            <div className="py-5 px-6 text-center space-y-1">
              <strong className="block font-display text-[22px] sm:text-[26px] font-bold text-red-400 leading-tight">
                4,200+ Creators &amp; Resellers
              </strong>
              <span className="block text-[13.5px] text-zinc-400">
                Trusted across India · Rated 4.9★ with lifetime Drive access
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Clean Google Drive Folder Proof Carousel */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[580px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">INSIDE GOOGLE DRIVE</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              Organized Folders Ready on Any Phone
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              See exact folder screenshots inside your Drive link before paying — zero broken zip clutter.
            </p>
          </div>

          <div className="relative">
            <div className="hidden sm:flex items-center justify-between absolute inset-y-0 -left-3 -right-3 z-10 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollProofCarousel(-1)}
                disabled={activeSlide === 0}
                aria-label="Previous Drive screenshot"
                className="pointer-events-auto w-10 h-10 rounded-full bg-white hover:bg-red-600 hover:text-white border border-zinc-200 text-zinc-800 flex items-center justify-center shadow-md transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollProofCarousel(1)}
                disabled={activeSlide === DRIVE_PROOF_ITEMS.length - 1}
                aria-label="Next Drive screenshot"
                className="pointer-events-auto w-10 h-10 rounded-full bg-white hover:bg-red-600 hover:text-white border border-zinc-200 text-zinc-800 flex items-center justify-center shadow-md transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div
              ref={driveTrackRef}
              onScroll={handleTrackScroll}
              className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {DRIVE_PROOF_ITEMS.map((item) => (
                <figure
                  key={item.id}
                  onClick={() => setPreviewProof(item)}
                  className="snap-center shrink-0 w-[82%] sm:w-[46%] lg:w-[32%] vz-card p-2.5 cursor-pointer group"
                >
                  <div className="relative rounded-md overflow-hidden bg-zinc-950 border border-zinc-200 aspect-[16/10] flex items-center justify-center">
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-zinc-950/80 text-white text-[10px] font-bold">
                      {item.tag}
                    </span>
                    <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-zinc-950/75 text-white inline-flex items-center justify-center opacity-85 group-hover:opacity-100">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <figcaption className="pt-2.5 px-1 pb-1 space-y-0.5">
                    <strong className="block font-display font-bold text-sm text-zinc-950">
                      {item.title}
                    </strong>
                    <span className="block text-xs text-zinc-500 line-clamp-1">{item.caption}</span>
                  </figcaption>
                </figure>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 mt-4">
              {DRIVE_PROOF_ITEMS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`View screenshot ${idx + 1}: ${item.title}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    activeSlide === idx ? 'w-7 bg-red-600' : 'w-2.5 bg-zinc-300 hover:bg-zinc-400'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. 3-Step Flow + What's Included Checklist Card */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 space-y-12">
          <div>
            <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
              <span className="vz-eyebrow block">HOW IT WORKS</span>
              <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
                Download &amp; Post in 3 Easy Steps
              </h2>
              <p className="text-sm sm:text-base text-zinc-600">
                Zero complex editing apps needed — save clips on your phone and upload daily.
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

          {/* Inside Checklist Card (exact /kids-sheet style) */}
          <div>
            <div className="text-center max-w-[580px] mx-auto space-y-1.5 mb-7">
              <span className="vz-eyebrow block">COMPLETE PACK BREAKDOWN</span>
              <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
                Everything Inside Your ₹{formattedBasePrice} Bundle
              </h2>
            </div>

            <div className="vz-card max-w-[660px] mx-auto p-5 sm:p-7">
              <ul className="divide-y divide-zinc-200">
                {GTA6_CHECKLIST_FOLDERS.map((item) => (
                  <li
                    key={item}
                    className="py-3 first:pt-1 flex items-center gap-3 text-[14.5px] sm:text-base font-medium text-zinc-800"
                  >
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
                <li className="py-3 flex items-center justify-between gap-3 bg-emerald-50/70 -mx-2 px-2 rounded-lg my-1">
                  <div className="flex items-center gap-3 text-[14.5px] sm:text-base font-semibold text-zinc-950">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span>Master Resell Rights (MRR) Commercial License PDF</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold tracking-wider shrink-0">
                    INCLUDED
                  </span>
                </li>
                <li className="py-3 flex items-center justify-between gap-3 bg-emerald-50/70 -mx-2 px-2 rounded-lg my-1">
                  <div className="flex items-center gap-3 text-[14.5px] sm:text-base font-semibold text-zinc-950">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span>Lifetime Google Drive Access &amp; Free Replacement</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold tracking-wider shrink-0">
                    FREE
                  </span>
                </li>
              </ul>

              <div className="mt-5 pt-4 border-t-2 border-zinc-200 flex items-center justify-between gap-4 font-display">
                <span className="text-sm sm:text-base font-semibold text-zinc-600">
                  One-time payment · Zero monthly subscription
                </span>
                <strong className="text-lg sm:text-xl font-bold text-red-600 tabular-nums shrink-0">
                  Total ₹{formattedBasePrice}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Why Creators & Resellers Love This Pack */}
      <section className="vz-section-muted py-12 sm:py-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">CREATORS &amp; RESELLERS</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              Built for Fast Growth &amp; 100% Resell Profit
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Launch a faceless gaming page or sell digital packs directly on your store.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CREATOR_BENEFITS.map((benefit, idx) => (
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

      {/* 8. Central Offer Box (#buy — matching /kids-sheet) */}
      <section id="buy" className="py-12 sm:py-16 scroll-mt-14">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="max-w-[520px] mx-auto bg-white rounded-xl border-2 border-zinc-950 shadow-xl p-6 sm:p-8 text-center relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-red-600" />

            <p className="vz-eyebrow mb-2">ONE-TIME PAYMENT · LIFETIME ACCESS</p>
            <h2 className="font-display font-bold text-[24px] sm:text-[30px] text-zinc-950 leading-tight">
              {reelCountLabel}+ GTA 6 Reels + MRR
            </h2>

            <div className="flex flex-wrap items-baseline justify-center gap-3 mt-5 mb-5">
              {finalStrikePrice > finalTotalPrice && (
                <span className="text-xl text-zinc-400 line-through tabular-nums">
                  ₹{formattedFinalStrike}
                </span>
              )}
              <span className="font-display font-bold text-[52px] text-zinc-950 leading-none tabular-nums">
                ₹{formattedFinalPrice}
              </span>
              <span className="px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 font-display font-bold text-xs">
                9:16 {resBadge} · MRR
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs sm:text-[13px] mb-4">
              <span className="flex items-center gap-1.5 font-medium text-zinc-600">
                <FileArchive className="w-4 h-4 text-zinc-500 shrink-0" />
                <span>Instant Screen + Email Delivery</span>
              </span>
              <strong className="text-zinc-950 shrink-0">{reelCountLabel}+ MP4 Clips</strong>
            </div>

            {/* Clean Optional Add-On Checkboxes */}
            {GTA_ADDON_BUMPS.length > 0 && (
              <div className="space-y-2 mb-5 text-left">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Optional Add-On Packs (Save Extra):
                </span>
                {GTA_ADDON_BUMPS.map((bump) => {
                  const key = bump.slug || bump.id;
                  const checked = selectedBumps.includes(key);
                  return (
                    <button
                      key={bump.id}
                      type="button"
                      onClick={() => onToggleBump(key)}
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                        checked
                          ? 'bg-red-50/70 border-red-600'
                          : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded border inline-flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-red-600 border-red-600 text-white'
                              : 'bg-white border-zinc-300 text-zinc-400'
                          }`}
                        >
                          {checked ? <Check className="w-3 h-3 stroke-[3]" /> : <Plus className="w-3 h-3" />}
                        </span>
                        <span className="text-xs font-bold text-zinc-900 truncate">{bump.title}</span>
                      </span>
                      <span className="text-xs font-black text-emerald-700 shrink-0 tabular-nums">
                        +₹{bump.discountPrice}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onBuyNow}
              className="vz-btn-red w-full py-4 px-6 text-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>Unlock Full Pack — ₹{formattedFinalPrice}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5 mt-3">
              <button
                type="button"
                onClick={onAddToCart}
                className="py-2.5 px-3 rounded-md border border-zinc-200 hover:border-zinc-300 bg-white text-xs font-bold text-zinc-700 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShoppingCart className="w-3.5 h-3.5 text-red-600" />
                <span>Add to Cart</span>
              </button>
              <button
                type="button"
                onClick={onOpenResell}
                className="py-2.5 px-3 rounded-md border border-zinc-200 hover:border-zinc-300 bg-white text-xs font-bold text-zinc-700 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Briefcase className="w-3.5 h-3.5 text-red-600" />
                <span>Resell &amp; Earn</span>
              </button>
            </div>

            <p className="text-[12.5px] font-medium text-zinc-500 mt-4">
              PhonePe · Google Pay · Paytm · Cards via Cashfree
            </p>
            <p className="text-[12.5px] font-semibold text-emerald-700 mt-2 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>100% Genuine {resSpec} Clips · Lifetime Replacement</span>
            </p>
            <div className="mt-3 pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] text-zinc-500">
              <span>
                <Link href="/terms-and-conditions" className="text-zinc-800 underline">
                  Terms
                </Link>{' '}
                &amp;{' '}
                <Link href="/refund-policy" className="text-zinc-800 underline">
                  Refund Policy
                </Link>{' '}
                apply
              </span>
              <span>·</span>
              <a
                href={`https://wa.me/917895317940?text=${encodeURIComponent(
                  `Hi VaultZet! Outside India buyer looking for GTA 6 ${resBadge} Reels Bundle ($10 USD PayPal/Card).`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Outside India? $10 PayPal</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Clean Accordion FAQ */}
      <section className="vz-section-muted py-12 sm:py-16">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6">
          <div className="text-center max-w-[540px] mx-auto space-y-1.5 mb-8">
            <span className="vz-eyebrow block">GOT QUESTIONS?</span>
            <h2 className="font-display font-bold text-[26px] sm:text-[32px] text-zinc-950 leading-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-sm sm:text-base text-zinc-600">
              Quick answers about download delivery, video quality, and resell rights.
            </p>
          </div>

          <div className="max-w-[700px] mx-auto space-y-2.5">
            {details.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={`${faq.question}-${idx}`}
                  className="bg-white rounded-xl border border-zinc-200 overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-bold text-[15px] sm:text-base text-zinc-950 hover:bg-zinc-50/80 transition-colors cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-red-600 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 text-sm text-zinc-600 leading-relaxed border-t border-zinc-100">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Final Dark CTA Band (exact /kids-sheet closer) */}
      <section className="bg-zinc-950 text-white py-12 sm:py-14 border-t border-zinc-800">
        <div className="max-w-[680px] mx-auto px-4 sm:px-6 text-center space-y-4">
          <h2 className="font-display font-bold text-[28px] sm:text-[38px] text-white leading-tight">
            Ready to Grow With 2,000+ GTA 6 Reels?
          </h2>
          <p className="text-base text-zinc-400">
            Unlock instant Google Drive access + Master Resell Rights for ₹{formattedFinalPrice} today.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onBuyNow}
              className="vz-btn-red px-8 py-4 text-base sm:text-lg inline-flex items-center justify-center cursor-pointer"
            >
              Get Instant Access — ₹{formattedFinalPrice}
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

      {/* Minimal Standalone Legal Footer */}
      <footer className="bg-white border-t border-zinc-200 py-8 px-4 sm:px-6 text-center">
        <div className="max-w-[780px] mx-auto space-y-3">
          <nav
            aria-label="Legal and support"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-medium text-zinc-600"
          >
            <Link href="/shop" className="hover:text-zinc-950 transition-colors">
              All Bundles
            </Link>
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
            Vaultzet Store (Proprietor: RAJAT SHAKYA) ·{' '}
            <a href="mailto:support@vaultzet.shop" className="text-red-600 hover:underline">
              support@vaultzet.shop
            </a>
          </p>

          <p className="text-[11px] text-zinc-400 max-w-[660px] mx-auto leading-relaxed">
            This site is not a part of Facebook™, Meta™, or Rockstar Games™. Digital bundle with commercial Master Resell Rights provided as a ready-to-post video archive.
          </p>
        </div>
      </footer>

      {/* Single Clean Mobile Sticky Bottom Bar (exact /kids-sheet style) */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-50 bg-white/95 backdrop-blur-md border-t border-zinc-200 px-4 py-2.5 pb-safe flex items-center justify-between gap-3 shadow-[0_-6px_20px_rgba(24,24,27,0.08)]">
        <div className="flex flex-col leading-tight">
          <span className="text-[11px] font-semibold text-zinc-500">
            {reelCountLabel}+ GTA 6 Reels
          </span>
          <div className="flex items-baseline gap-1.5">
            <strong className="font-display font-bold text-xl text-zinc-950 tabular-nums">
              ₹{formattedFinalPrice}
            </strong>
            {finalStrikePrice > finalTotalPrice && (
              <s className="text-xs text-zinc-400 tabular-nums">₹{formattedFinalStrike}</s>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onBuyNow}
          className="vz-btn-red px-5 py-2.5 text-sm font-bold flex-1 max-w-[205px] cursor-pointer"
        >
          Buy Now — ₹{formattedFinalPrice}
        </button>
      </div>

      {/* Lightbox Image Modal for Drive Screenshots */}
      {previewProof && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewProof.title}
          onClick={() => setPreviewProof(null)}
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-[640px] w-full overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
              <div>
                <h3 className="font-display font-bold text-base text-zinc-950">
                  {previewProof.title}
                </h3>
                <p className="text-xs text-zinc-500">{previewProof.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                aria-label="Close preview"
                className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-zinc-50 flex items-center justify-center max-h-[70vh]">
              <img
                src={previewProof.image}
                alt={previewProof.title}
                className="max-h-[62vh] w-auto object-contain rounded-lg border border-zinc-200 bg-white"
              />
            </div>
            <div className="p-4 border-t border-zinc-200 flex items-center justify-between gap-3 bg-white">
              <span className="text-xs sm:text-sm font-medium text-zinc-600">
                Included inside the ₹{formattedFinalPrice} master pack
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewProof(null);
                  onBuyNow();
                }}
                className="vz-btn-red px-4 py-2 text-xs sm:text-sm cursor-pointer"
              >
                Unlock All ₹{formattedFinalPrice}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
