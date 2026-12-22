'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Flame,
  Play,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { BUNDLE_600K_ADDON_BUMPS } from '@/data/bundles';
import { BundleProduct } from '@/types';

interface Bundle600kLandingClientProps {
  product: BundleProduct;
  selectedBumps: string[];
  onToggleBump: (slugOrId: string) => void;
  finalTotalPrice: number;
  onBuyNow: () => void;
  onAddToCart: () => void;
}

const HERO_BANNER_URL = '/10-lakh-ai-reels-banner-vaultzet.jpg';

const GROWTH_PROOFS = [
  {
    id: 'proof-0',
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Pages%20Screenshot/PG%20SCRNSHT%20(1).webp',
    alt: 'Growth Proof 1',
    fallback: 'PROOF #1',
  },
  {
    id: 'proof-1',
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Pages%20Screenshot/PG%20SCRNSHT%20(1).jpg',
    alt: 'Growth Proof 2',
    fallback: 'PROOF #2',
  },
  {
    id: 'proof-2',
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Pages%20Screenshot/PG%20SCRNSHT%20(1).png',
    alt: 'Growth Proof 3',
    fallback: 'PROOF #3',
  },
  {
    id: 'proof-3',
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Pages%20Screenshot/PG%20SCRNSHT%20(2).png',
    alt: 'Growth Proof 4',
    fallback: 'PROOF #4',
  },
  {
    id: 'proof-4',
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Pages%20Screenshot/PG%20SCRNSHT%20(2).webp',
    alt: 'Growth Proof 5',
    fallback: 'PROOF #5',
  },
];

interface SampleCategory {
  title: string;
  dotColor: string;
  videos: string[];
}

const SAMPLE_CATEGORIES: SampleCategory[] = [
  {
    title: 'AI Influencers & Models',
    dotColor: 'bg-red-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/AI%20Influencer.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/ai%20influencer%202.mp4',
    ],
  },
  {
    title: 'Scary & Horror Stories',
    dotColor: 'bg-emerald-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/scary%202.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/scary%201.mp4',
    ],
  },
  {
    title: 'Cute Baby & Kids AI',
    dotColor: 'bg-blue-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/cute%20baby%20reel.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/cute%20baby%202.mp4',
    ],
  },
  {
    title: 'Baby Food Eating AI',
    dotColor: 'bg-rose-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/Baby%20Eating%20Food%201.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/Baby%20Eating%20Food%202.mp4',
    ],
  },
  {
    title: 'Celebrity & Pop Culture',
    dotColor: 'bg-red-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/ronaldo%20bhuka.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/ronaldo%202.mp4',
    ],
  },
  {
    title: 'AI Hulk Reels',
    dotColor: 'bg-red-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/Ai%20Halku.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/halku%202.mp4',
    ],
  },
  {
    title: 'Viral Fitness AI Skeleton',
    dotColor: 'bg-amber-500',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/AI%20Skeleton.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/skelton%202.mp4',
    ],
  },
  {
    title: 'Anime & Gen-Z Edits',
    dotColor: 'bg-amber-500',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/anime%201.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/anime%202.mp4',
    ],
  },
  {
    title: 'Motivation & Wisdom',
    dotColor: 'bg-cyan-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/Motivation%20AI.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/motivation%202.mp4',
    ],
  },
  {
    title: 'AI Dance Reels',
    dotColor: 'bg-pink-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/Ai%20Dance%20video.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/dance%20ai%202.mp4',
    ],
  },
  {
    title: '3D Character AI',
    dotColor: 'bg-indigo-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/Ai%20panipuri.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/aaloo%20cartoon%20vdo.mp4',
    ],
  },
  {
    title: 'AI Story & Mad Scientist',
    dotColor: 'bg-indigo-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/mad%20scientist%20AI.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/stroy%20ai%20video.mp4',
    ],
  },
  {
    title: 'Rio AI Reels',
    dotColor: 'bg-indigo-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/rio.mov',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/rio2.mov',
    ],
  },
  {
    title: 'Health & Fitness AI',
    dotColor: 'bg-emerald-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/health%201.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/health%202.mp4',
    ],
  },
  {
    title: 'Wellness & Nutri-Reels',
    dotColor: 'bg-emerald-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/gud%20AI.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/lehsun%20AI.mp4',
    ],
  },
  {
    title: 'AI Food & Cooking',
    dotColor: 'bg-amber-600',
    videos: [
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/food%20video%201.mp4',
      'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/Demo%20Videos/food%20video%202.mp4',
    ],
  },
];

const CREATOR_BONUSES = [
  {
    badge: 'BONUS #1 (VALUE ₹2,999)',
    title: '5,000+ Editable Canva Templates',
    description:
      'Customize post banners, stories, and carousel templates directly in free Canva within seconds.',
    borderClass: 'border-l-red-600',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  {
    badge: 'BONUS #2 (VALUE ₹1,499)',
    title: 'Viral Captions & Hashtag Bank',
    description:
      'Copy-paste viral captions and pre-tested hashtag sets for over 100 creator niches.',
    borderClass: 'border-l-blue-600',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    badge: 'BONUS #3 (VALUE ₹1,999)',
    title: 'Instagram Growth E-Book (2026 Edition)',
    description:
      'Step-by-step roadmap to scale a faceless theme page from 0 to 100K followers and monetize it.',
    borderClass: 'border-l-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    badge: 'BONUS #4 (VALUE ₹3,999)',
    title: 'Pro Video Editing Asset Vault',
    description:
      'Includes Cinematic LUTs, Sound Effects (SFX), Transition Overlays, and 4K Light Leaks.',
    borderClass: 'border-l-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
];

const WHATSAPP_REVIEWS = [
  {
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/WP%20Reviews/WP1%20(1).png',
    alt: 'Review 1',
    fallback: '💬 FEEDBACK #1',
  },
  {
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/WP%20Reviews/WP1%20(2).png',
    alt: 'Review 2',
    fallback: '💬 FEEDBACK #2',
  },
  {
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/WP%20Reviews/WP1%20(3).png',
    alt: 'Review 3',
    fallback: '💬 FEEDBACK #3',
  },
  {
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/WP%20Reviews/WP1%20(1).png',
    alt: 'Review 4',
    fallback: '💬 FEEDBACK #4',
  },
  {
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/WP%20Reviews/WP1%20(4).png',
    alt: 'Review 5',
    fallback: '💬 FEEDBACK #5',
  },
  {
    src: 'https://pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/WP%20Reviews/WP1%20(5).png',
    alt: 'Review 6',
    fallback: '💬 FEEDBACK #6',
  },
];

const FAQS = [
  {
    q: '❓ Content payment ke kitne time baad milega?',
    a: 'Payment complete hote hi screen par immediate Google Drive link show hoga + aapke Email par automatically download details bhej di jayegi.',
  },
  {
    q: '❓ Kya main in videos se Instagram Page Monetize kar sakta hu?',
    a: 'Haan bilkul! Ye content high-engagement virality ke liye designed hai. Aap sponsorship, affiliate marketing aur digital products sell karke earnings kar sakte hain.',
  },
  {
    q: '❓ Mobile app se edit karna hoga ya mobile me chalega?',
    a: 'Kisi editing ki zaroorat nahi hai! Pure files ready-to-post hain. Bus drive se download karke Instagram or YouTube par direct post karein.',
  },
];

type PolicyModalKey = 'privacy' | 'terms' | 'refund' | null;

function LazySampleVideo({ videoUrl, label }: { videoUrl: string; label: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [clickedToPlay, setClickedToPlay] = useState(false);

  useEffect(() => {
    if (shouldLoad) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLoad]);

  return (
    <div ref={containerRef} className="w-full">
      {shouldLoad ? (
        <video
          className="vz-protected-video w-full aspect-[9/16] rounded-lg bg-zinc-950 object-cover"
          controls
          playsInline
          autoPlay={clickedToPlay}
          preload="metadata"
          controlsList="nodownload nofullscreen noremoteplayback"
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          aria-label={label}
        >
          <source src={videoUrl} type="video/mp4" />
        </video>
      ) : (
        <button
          type="button"
          onClick={() => {
            setClickedToPlay(true);
            setShouldLoad(true);
          }}
          aria-label={`Load ${label}`}
          className="w-full aspect-[9/16] rounded-lg bg-zinc-950 flex flex-col items-center justify-center gap-2 text-white/80 hover:text-white transition-colors cursor-pointer"
        >
          <span className="w-12 h-12 rounded-full bg-white/15 border border-white/25 flex items-center justify-center">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
          <span className="text-[11px] font-semibold tracking-wide">Tap to load preview</span>
        </button>
      )}
    </div>
  );
}

export default function Bundle600kLandingClient({
  product,
  selectedBumps,
  onToggleBump,
  finalTotalPrice,
  onBuyNow,
  onAddToCart,
}: Bundle600kLandingClientProps) {
  const [timeInSeconds, setTimeInSeconds] = useState(15 * 60 - 1);
  const [activeTopIndex, setActiveTopIndex] = useState(0);
  const [activePolicyModal, setActivePolicyModal] = useState<PolicyModalKey>(null);
  const [failedProofs, setFailedProofs] = useState<Record<string, boolean>>({});
  const [failedReviews, setFailedReviews] = useState<Record<number, boolean>>({});

  const price = Number(product.personalPrice || 199);
  const originalPrice = Number(product.personalOriginalPrice || 2999);
  const effectiveTotal = Number(finalTotalPrice || price);
  const selectedBumpItems = BUNDLE_600K_ADDON_BUMPS.filter((b) =>
    selectedBumps.includes(b.slug || b.id)
  );
  const bumpsTotal = selectedBumpItems.reduce(
    (sum, b) => sum + Number(b.discountPrice || 0),
    0
  );
  const savePercent = Math.max(
    1,
    Math.round(((originalPrice - price) / Math.max(1, originalPrice)) * 100)
  );

  // Synced 15-minute countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeInSeconds((prev) => (prev <= 0 ? 15 * 60 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-rotating stacked growth proof cards
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTopIndex((prev) => (prev + 1) % GROWTH_PROOFS.length);
    }, 1600);
    return () => clearInterval(interval);
  }, []);

  const minutes = Math.floor(timeInSeconds / 60);
  const seconds = timeInSeconds % 60;
  const formattedTimer = `${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}`;

  const getProofCardStyle = (index: number): React.CSSProperties => {
    const total = GROWTH_PROOFS.length;
    const offset = (index - activeTopIndex + total) % total;
    if (offset === 0) {
      return {
        zIndex: 30,
        transform: 'translate(0px, 0px) scale(1) rotate(0deg)',
        opacity: 1,
        borderColor: '#dc2626',
      };
    }
    if (offset === 1) {
      return {
        zIndex: 20,
        transform: 'translate(22px, 12px) scale(0.92) rotate(4deg)',
        opacity: 0.78,
        borderColor: '#e4e4e7',
      };
    }
    if (offset === 2) {
      return {
        zIndex: 10,
        transform: 'translate(40px, 24px) scale(0.85) rotate(8deg)',
        opacity: 0.45,
        borderColor: '#e4e4e7',
      };
    }
    if (offset === total - 1) {
      return {
        zIndex: 20,
        transform: 'translate(-22px, 12px) scale(0.92) rotate(-4deg)',
        opacity: 0.78,
        borderColor: '#e4e4e7',
      };
    }
    return {
      zIndex: 10,
      transform: 'translate(-40px, 24px) scale(0.85) rotate(-8deg)',
      opacity: 0.45,
      borderColor: '#e4e4e7',
    };
  };

  return (
    <div className="bg-transparent text-zinc-900 antialiased pb-32 md:pb-12 select-none">
      {/* TOP FLASH-SALE ANNOUNCEMENT BAR (Vaultzet Store Editorial Palette) */}
      <div className="bg-zinc-950 text-white text-center py-2.5 px-4 text-xs md:text-sm font-semibold tracking-wide border-b border-zinc-800 flex items-center justify-center gap-2">
        <span className="animate-pulse flex h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
        <span>
          ⚡ FLASH SALE ENDING SOON — GET 10 LAKH+ REELS FOR JUST{' '}
          <span className="text-amber-300 font-extrabold">₹{price.toLocaleString('en-IN')}</span> (
          {savePercent}% OFF)
        </span>
      </div>

      {/* BREADCRUMB BAR (Matches Vaultzet Product Pages) */}
      <div className="max-w-5xl mx-auto px-4 pt-4">
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-zinc-500">
          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-2 min-w-0">
            <Link href="/" prefetch={false} className="hover:text-red-600 transition-colors shrink-0">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
            <Link href="/shop" prefetch={false} className="hover:text-red-600 transition-colors shrink-0">
              Shop
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
            <span className="text-zinc-900 font-bold truncate">
              10 Lakh+ Premium AI Reels Bundle
            </span>
          </nav>

          <Link
            href="/shop"
            prefetch={false}
            className="inline-flex sm:hidden items-center gap-1.5 py-1.5 px-3 rounded-full bg-white border border-zinc-200 text-zinc-700 text-xs font-bold shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Shop</span>
          </Link>
        </div>
      </div>

      {/* HERO SECTION */}
      <section className="relative pt-6 pb-12 px-4 max-w-5xl mx-auto text-center overflow-hidden">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-red-200 text-xs md:text-sm text-zinc-800 font-semibold shadow-xs mb-6">
          <span className="text-amber-500 tracking-tight">★★★★★</span>
          <span>Trusted by 7,800+ Indian Creators &amp; Marketers</span>
        </div>

        <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.12] text-zinc-950 mb-4">
          Stop Editing For Hours Start Going{' '}
          <span className="vz-highlight-word">Viral Instantly.</span>
        </h1>

        <p className="text-zinc-600 text-sm md:text-lg max-w-2xl mx-auto font-normal leading-relaxed mb-8">
          Get <span className="text-zinc-950 font-bold">10 Lakh+ HD Ready-to-Post AI Reels</span>.
          No Editing Needed • No Watermark • Instant Access.
        </p>

        {/* RESPONSIVE BANNER */}
        <div className="max-w-4xl mx-auto mb-10 rounded-2xl overflow-hidden border border-zinc-200 shadow-xl bg-white">
          <img
            src={HERO_BANNER_URL}
            alt="10 Lakh+ Mega Premium AI Reels Bundle Banner"
            className="w-full h-auto object-cover"
          />
        </div>

        {/* MAIN CHECKOUT BOX */}
        <div
          id="checkout"
          className="vz-card max-w-xl mx-auto p-6 md:p-8 rounded-2xl border-2 border-red-600/25 shadow-xl mb-6 relative bg-white"
        >
          <div className="absolute -top-3.5 right-6 bg-red-600 text-white text-[10px] md:text-xs font-extrabold px-3.5 py-1 rounded-full uppercase tracking-wider shadow-md">
            Limited Time Offer
          </div>

          <div className="flex items-center justify-center gap-3 mb-3">
            <span className="text-zinc-400 line-through text-lg font-semibold">
              ₹{originalPrice.toLocaleString('en-IN')}
            </span>
            <span className="font-display text-4xl md:text-5xl font-black text-zinc-950">
              ₹{price.toLocaleString('en-IN')}
            </span>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold px-2.5 py-1 rounded-md">
              SAVE {savePercent}%
            </span>
          </div>

          {/* TIMER */}
          <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 mb-5 flex items-center justify-center gap-2 text-red-700 font-extrabold text-xs md:text-sm tracking-wide">
            <Clock className="w-4 h-4 text-red-600 animate-spin" style={{ animationDuration: '6s' }} />
            <span>
              PRICE INCREASES TO ₹{originalPrice.toLocaleString('en-IN')} IN:{' '}
              <span className="text-red-600 text-base font-black font-mono">{formattedTimer}</span>
            </span>
          </div>

          {/* EXCLUSIVE ORDER BUMP ADD-ONS (GTA 6 + SNAKE REELS) */}
          <div className="mb-5 rounded-xl border border-zinc-200 bg-zinc-50/70 overflow-hidden text-left">
            <div className="px-3.5 py-2 bg-zinc-950 text-white flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide truncate">
                <Flame className="w-3.5 h-3.5 shrink-0 fill-current text-amber-400" />
                <span className="truncate">EXCLUSIVE ADD-ON OFFER</span>
              </span>
              <span className="px-2 py-0.5 rounded bg-red-600 text-[10px] font-black shrink-0 tracking-wider uppercase">
                Save Up To 90%
              </span>
            </div>

            <div className="px-3.5 py-2 flex items-center justify-between gap-2 text-[11px] text-zinc-600 font-semibold border-b border-zinc-200/80 bg-white">
              <span className="flex items-center gap-1.5 text-zinc-700">
                <Sparkles className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>Add viral bundles with instant Drive unlock:</span>
              </span>
              {selectedBumpItems.length > 0 && (
                <span className="text-red-700 font-black tabular-nums text-[10px] bg-red-50 border border-red-200 px-2 py-0.5 rounded shrink-0">
                  +{selectedBumpItems.length} Added (₹{bumpsTotal})
                </span>
              )}
            </div>

            <div className="p-2.5 space-y-2">
              {BUNDLE_600K_ADDON_BUMPS.map((bump) => {
                const key = bump.slug || bump.id;
                const isSelected = selectedBumps.includes(key);
                return (
                  <div
                    key={bump.id}
                    role="checkbox"
                    aria-checked={isSelected}
                    tabIndex={0}
                    onClick={() => onToggleBump(key)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        onToggleBump(key);
                      }
                    }}
                    className={`rounded-xl p-2.5 border transition-all cursor-pointer select-none flex items-start gap-2.5 ${
                      isSelected
                        ? 'border-red-600 bg-red-50/50 ring-1 ring-red-600/20'
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    <span
                      className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'bg-white border-zinc-300 text-zinc-400'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                    </span>

                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-200 shrink-0">
                      <img
                        src={bump.thumbnail}
                        alt={bump.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-1">
                        <h4 className="text-xs font-extrabold text-zinc-950 leading-snug">
                          {bump.title}
                        </h4>
                        <div className="flex items-baseline gap-1 shrink-0 tabular-nums">
                          <span className="text-xs sm:text-sm font-black text-emerald-700">
                            +₹{bump.discountPrice}
                          </span>
                          <span className="text-[10px] text-zinc-400 line-through font-semibold">
                            ₹{bump.originalPrice}
                          </span>
                          <span className="px-1 py-0.5 rounded text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                            -{bump.discountPercentage}%
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-600 mt-0.5 line-clamp-2 leading-snug">
                        {bump.subtitle}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MAIN BUY BUTTON — Vaultzet Native Checkout */}
          <button
            type="button"
            onClick={onBuyNow}
            className="vz-btn-red w-full py-4 px-8 rounded-xl font-display font-black text-lg md:text-xl tracking-wide uppercase shadow-lg shadow-red-600/25 hover:bg-red-700 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              🚀 BUY NOW FOR ₹{effectiveTotal.toLocaleString('en-IN')}
              {selectedBumpItems.length > 0 ? ` (${1 + selectedBumpItems.length} PACKS)` : ' ONLY'}
            </span>
          </button>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddToCart}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-700 hover:text-red-600 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Add to Cart</span>
            </button>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Secure UPI / Card Checkout • Instant Email Delivery</span>
            </span>
          </div>
        </div>
      </section>

      {/* INSTAGRAM SUCCESS PROOF */}
      <section className="py-12 px-4 max-w-5xl mx-auto border-t border-zinc-200 overflow-hidden">
        <div className="text-center mb-8">
          <span className="vz-eyebrow inline-block bg-red-50 border border-red-200 px-3 py-1 rounded-full">
            Real Growth Proof
          </span>
          <h2 className="font-display text-2xl md:text-4xl font-black text-zinc-950 mt-3">
            Pages Built With Our Content
          </h2>
          <p className="text-zinc-600 text-xs md:text-sm mt-1">
            These creators acquired our bundle, scaled to 100K+ followers, and monetize monthly.
          </p>
        </div>

        <div
          onClick={() => setActiveTopIndex((prev) => (prev + 1) % GROWTH_PROOFS.length)}
          title="Tap to view next proof"
          className="relative w-full max-w-xs md:max-w-md mx-auto h-[360px] md:h-[460px] flex items-center justify-center my-4 cursor-pointer"
        >
          {GROWTH_PROOFS.map((proof, idx) => (
            <div
              key={proof.id}
              style={{
                ...getProofCardStyle(idx),
                transition: 'all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
              }}
              className="absolute w-48 md:w-60 aspect-[9/16] rounded-2xl bg-white border-2 shadow-xl overflow-hidden"
            >
              {failedProofs[proof.id] ? (
                <div className="p-3 h-full flex flex-col justify-center text-center bg-zinc-100">
                  <p className="text-red-600 font-bold text-sm">{proof.fallback}</p>
                </div>
              ) : (
                <img
                  src={proof.src}
                  alt={proof.alt}
                  loading="lazy"
                  onError={() =>
                    setFailedProofs((prev) => ({ ...prev, [proof.id]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* SAMPLE PREVIEWS (ALL 16 CATEGORIES — 32 VERTICAL VIDEOS) */}
      <section className="py-12 px-4 max-w-5xl mx-auto border-t border-zinc-200">
        <div className="text-center mb-10">
          <span className="inline-block text-red-700 text-[11px] font-extrabold uppercase tracking-widest bg-red-50 border border-red-200 px-3 py-1 rounded-full">
            Sample Previews
          </span>
          <h2 className="font-display text-2xl md:text-4xl font-black text-zinc-950 mt-3">
            Explore High-Converting Reel Samples
          </h2>
          <p className="text-zinc-600 text-xs md:text-sm mt-1">
            Directly view and play full HD quality samples with sound.
          </p>
        </div>

        <div className="space-y-10 md:space-y-12">
          {SAMPLE_CATEGORIES.map((category) => (
            <div key={category.title}>
              <div className="flex items-center gap-2.5 mb-4 pb-2 border-b border-zinc-200">
                <span className={`w-2.5 h-2.5 rounded-full ${category.dotColor} shrink-0`} />
                <h3 className="font-display text-base md:text-xl font-extrabold text-zinc-950 uppercase tracking-wider">
                  {category.title}
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3 md:gap-6">
                {category.videos.map((videoUrl, vIdx) => (
                  <div
                    key={videoUrl}
                    className="vz-card p-1.5 sm:p-2 rounded-xl border border-zinc-200 bg-white"
                  >
                    <LazySampleVideo
                      videoUrl={videoUrl}
                      label={`${category.title} sample ${vIdx + 1}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* EXCLUSIVE CREATOR BONUSES SECTION */}
      <section className="py-12 px-4 max-w-5xl mx-auto border-t border-zinc-200">
        <div className="text-center mb-10">
          <span className="inline-block text-amber-800 text-[11px] font-extrabold uppercase tracking-widest bg-amber-50 border border-amber-300 px-3 py-1 rounded-full">
            FREE INCLUDED TODAY
          </span>
          <h2 className="font-display text-2xl sm:text-3xl md:text-5xl font-black text-zinc-950 mt-3 tracking-tight">
            Exclusive Creator Bonuses{' '}
            <span className="text-red-600 font-extrabold">(Worth ₹15,000)</span>
          </h2>
          <p className="text-zinc-600 text-xs md:text-sm mt-2">
            When you order today, you get these 4 premium assets completely FREE!
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
          {CREATOR_BONUSES.map((bonus) => (
            <div
              key={bonus.title}
              className={`vz-card p-6 rounded-2xl border-l-4 ${bonus.borderClass} bg-white`}
            >
              <span
                className={`inline-block border text-[10px] font-extrabold px-2.5 py-1 rounded-md mb-3 ${bonus.badgeClass}`}
              >
                {bonus.badge}
              </span>
              <h3 className="font-display text-lg md:text-xl font-extrabold text-zinc-950 mb-2">
                {bonus.title}
              </h3>
              <p className="text-zinc-600 text-xs md:text-sm leading-relaxed">
                {bonus.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* WHATSAPP CUSTOMER REVIEWS */}
      <section className="py-12 px-4 max-w-5xl mx-auto border-t border-zinc-200">
        <div className="text-center mb-10">
          <span className="inline-block text-emerald-700 text-[11px] font-extrabold uppercase tracking-widest bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            Recent Happy Buyers
          </span>
          <h2 className="font-display text-2xl md:text-4xl font-black text-zinc-950 mt-3">
            Customer Reviews
          </h2>
          <p className="text-zinc-600 text-xs md:text-sm mt-1">
            Direct feedback screenshots sent by creators after receiving drive access.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 md:gap-6">
          {WHATSAPP_REVIEWS.map((review, idx) => (
            <div
              key={`${review.alt}-${idx}`}
              className="vz-card p-2 md:p-3 rounded-2xl border border-emerald-200 bg-white flex flex-col"
            >
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] md:text-xs font-bold py-1 px-2 rounded-lg text-center mb-2 flex items-center justify-center gap-1">
                <span>Happy Customer 😊</span>
              </div>
              <div className="rounded-xl overflow-hidden aspect-[9/16] bg-zinc-100 border border-zinc-200 flex items-center justify-center">
                {failedReviews[idx] ? (
                  <div className="p-2 text-center">
                    <p className="text-emerald-700 font-bold text-[10px] md:text-xs">
                      {review.fallback}
                    </p>
                  </div>
                ) : (
                  <img
                    src={review.src}
                    alt={review.alt}
                    loading="lazy"
                    onError={() =>
                      setFailedReviews((prev) => ({ ...prev, [idx]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HIGH-TRUST VALUE SECTION + FAQS + FINAL CTA */}
      <section className="py-12 px-4 max-w-5xl mx-auto border-t border-zinc-200">
        {/* WHY CHOOSE US */}
        <div className="text-center mb-10">
          <span className="vz-eyebrow inline-block bg-red-50 border border-red-200 px-3 py-1 rounded-full">
            High Quality Guaranteed
          </span>
          <h2 className="font-display text-2xl md:text-4xl font-black text-zinc-950 mt-3">
            Why 7,800+ Creators Choose Us? 🚀
          </h2>
          <p className="text-zinc-600 text-xs md:text-sm mt-1">
            Everything you need to automate &amp; monetize your social media growth.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 mb-16">
          <div className="vz-card p-6 rounded-2xl bg-white">
            <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-2xl mb-4">
              ⚡
            </div>
            <h3 className="font-display text-lg font-extrabold text-zinc-950 mb-2">
              Instant Automated Delivery
            </h3>
            <p className="text-zinc-600 text-xs leading-relaxed">
              Payment ke turant baad aapko direct Google Drive access link aur email dashboard mil
              jayega. No waiting!
            </p>
          </div>

          <div className="vz-card p-6 rounded-2xl bg-white">
            <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-2xl mb-4">
              🎯
            </div>
            <h3 className="font-display text-lg font-extrabold text-zinc-950 mb-2">
              Zero Copyright &amp; Watermark
            </h3>
            <p className="text-zinc-600 text-xs leading-relaxed">
              Puri tarah se clean HD &amp; 4K quality videos. Bina kisi watermark ke directly
              Instagram, YouTube Shorts ya Moj par upload karein.
            </p>
          </div>

          <div className="vz-card p-6 rounded-2xl bg-white">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-2xl mb-4">
              ♾️
            </div>
            <h3 className="font-display text-lg font-extrabold text-zinc-950 mb-2">
              Lifetime Drive Access
            </h3>
            <p className="text-zinc-600 text-xs leading-relaxed">
              Ek baar ₹{price.toLocaleString('en-IN')} pay kijiye aur lifetime access paiye.
              Download endlessly anytime from any device without subscription fees.
            </p>
          </div>
        </div>

        {/* FREQUENTLY ASKED QUESTIONS */}
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <h3 className="font-display text-xl md:text-3xl font-black text-zinc-950">
              Frequently Asked Questions ❓
            </h3>
            <p className="text-zinc-600 text-xs md:text-sm mt-1">
              Aapke sabhi questions ke quick answers yahan hain.
            </p>
          </div>

          <div className="space-y-3.5">
            {FAQS.map((faq) => (
              <details
                key={faq.q}
                className="vz-card rounded-xl p-4 bg-white group [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex items-center justify-between cursor-pointer text-sm font-bold text-zinc-950 gap-3">
                  <span>{faq.q}</span>
                  <ChevronDown className="w-4 h-4 shrink-0 transition duration-300 group-open:-rotate-180 text-red-600" />
                </summary>
                <p className="mt-3 text-xs leading-relaxed text-zinc-600 border-t border-zinc-100 pt-3">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </div>

        {/* FINAL CTA CONTAINER */}
        <div className="mt-12 text-center bg-zinc-950 text-white p-6 md:p-10 rounded-2xl border border-zinc-800 shadow-xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-300 bg-white/10 px-3 py-1 rounded-full mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Limited Flash Deal</span>
          </div>
          <h3 className="font-display text-xl md:text-3xl font-black text-white mb-2">
            Ready To Start Your Content Journey? 🚀
          </h3>
          <p className="text-zinc-300 text-xs md:text-sm mb-6 max-w-lg mx-auto">
            Get instant access to 10 Lakh+ viral reels + 4 exclusive bonuses for just ₹
            {price.toLocaleString('en-IN')} before the timer ends!
          </p>
          <button
            type="button"
            onClick={onBuyNow}
            className="vz-btn-red inline-flex items-center justify-center gap-2 py-3.5 px-8 rounded-xl font-display font-extrabold text-sm md:text-base uppercase tracking-wider shadow-lg shadow-red-600/30 hover:bg-red-700 hover:scale-[1.02] transition cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            <span>GET INSTANT ACCESS FOR ₹{price.toLocaleString('en-IN')} NOW</span>
          </button>

          {/* Quick Policy Modal Triggers (Preserved from Reference) */}
          <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-center gap-3 md:gap-5 text-[11px] text-zinc-400">
            <button
              type="button"
              onClick={() => setActivePolicyModal('privacy')}
              className="hover:text-white transition cursor-pointer"
            >
              Privacy Policy
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setActivePolicyModal('terms')}
              className="hover:text-white transition cursor-pointer"
            >
              Terms of Service
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setActivePolicyModal('refund')}
              className="hover:text-white transition cursor-pointer"
            >
              Refund Policy
            </button>
          </div>
        </div>
      </section>

      {/* MOBILE STICKY BOTTOM BAR */}
      <div className="fixed bottom-0 left-0 right-0 p-2.5 bg-white/95 backdrop-blur-xl border-t border-zinc-200 md:hidden z-50 shadow-[0_-8px_24px_rgba(24,24,27,0.12)]">
        <div className="flex items-center justify-between px-1 mb-1.5 text-[10px] font-bold">
          <span className="text-red-600 animate-pulse flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600" /> Offer Expires In:
          </span>
          <span className="text-zinc-900 font-mono text-xs font-extrabold">{formattedTimer}</span>
        </div>
        <div className="flex items-center justify-between gap-2.5">
          <div className="pl-1">
            <div className="text-[9px] text-zinc-500 font-bold tracking-wider uppercase">
              Flash Price
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-xl font-black text-zinc-950">
                ₹{effectiveTotal.toLocaleString('en-IN')}
              </span>
              <span className="text-[10px] text-zinc-400 line-through">
                ₹{originalPrice.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onBuyNow}
            className="flex-1 py-3 px-3 bg-red-600 hover:bg-red-700 text-white font-display font-black text-xs tracking-wider uppercase text-center rounded-xl shadow-md shadow-red-600/25 cursor-pointer"
          >
            🚀 BUY NOW FOR ₹{effectiveTotal.toLocaleString('en-IN')}
          </button>
        </div>
      </div>

      {/* POLICY MODAL POPUP */}
      {activePolicyModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4"
          onClick={() => setActivePolicyModal(null)}
        >
          <div
            className="bg-white max-w-lg w-full p-6 rounded-2xl border border-zinc-200 shadow-2xl max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-bold text-zinc-950">
                {activePolicyModal === 'privacy' && 'Privacy Policy'}
                {activePolicyModal === 'terms' && 'Terms of Service'}
                {activePolicyModal === 'refund' && 'Refund Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed mb-5">
              {activePolicyModal === 'privacy' &&
                'We respect your privacy. All customer details collected via checkout are strictly used for instant digital asset delivery. We do not sell or share your data with third parties.'}
              {activePolicyModal === 'terms' &&
                'Upon purchasing digital assets, you receive a personal license to edit, post, and monetize content on social media channels. Re-selling raw drive folders directly is prohibited.'}
              {activePolicyModal === 'refund' &&
                'Due to the instant downloadable nature of digital media products (10 Lakh+ Reels Bundle), all sales are final once access links are generated.'}
            </p>
            <button
              type="button"
              onClick={() => setActivePolicyModal(null)}
              className="w-full py-2.5 bg-zinc-950 hover:bg-zinc-800 rounded-lg text-xs font-bold text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
