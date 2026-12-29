'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Sparkles, ShieldCheck, Zap, Download, Video, CheckCircle2, Award } from 'lucide-react';
import {
  STATIC_STORE_METRICS,
  type StoreMetrics,
} from '@/lib/storeMetrics';

function buildFaqs(metrics: StoreMetrics) {
  return [
    {
      q: 'What is Vaultzet Reel Bundle Store?',
      a: `Vaultzet is India’s #1 dedicated reel bundle store offering ${metrics.totalReelsFormatted} curated, ready-to-post vertical video reels across ${metrics.bundleCount} bundles for Instagram Reels, YouTube Shorts, and Facebook. Every bundle is professionally edited in full 1080p HD, 100% watermark-free, and organized niche-wise inside instant Google Drive folders.`,
    },
    {
      q: 'How do I download reels from Vaultzet Reel Bundle Store?',
      a: 'Downloading from Vaultzet is completely instant. Once you select your bundle and complete payment via UPI, Google Pay, PhonePe, Paytm, or Card, the direct Google Drive download link appears instantly on your screen and is delivered to your email. You get permanent lifetime access with zero waiting time.',
    },
    {
      q: 'Are Vaultzet reel bundles 100% watermark-free with commercial rights?',
      a: 'Yes! Every single video reel in the Vaultzet Reel Bundle Store is 100% free of watermarks, logos, and creator handles. You receive full commercial rights with the Personal license to grow your pages, or Master Resell Rights with the Reseller license to resell the bundles and keep 100% of your profits.',
    },
    {
      q: 'Which video niches are available in the Vaultzet Reel Bundle Store?',
      a: `Vaultzet covers ${metrics.categoryCount} high-engagement niches including AI Avatars & Sci-Fi, Motivational & Mindset, Premanand Ji Maharaj & Devotional, Gym & Fitness, Anime, Luxury Cars & Billionaire Lifestyle, 3D Animation, Comedy, Horror & Mystery, and Business Growth.`,
    },
    {
      q: 'Why is Vaultzet ranked as the best reel bundle store in India?',
      a: 'Vaultzet stands out as India’s top reel bundle store due to our rigorous video quality checks (crisp 1080x1920 HD), trending audio synchronization, genuine instant Google Drive cloud delivery, transparent pricing starting at just ₹49, and dedicated 24/7 WhatsApp customer support.',
    },
    {
      q: 'Can I edit the reels or add my own captions and music?',
      a: 'Absolutely! All Vaultzet reels are delivered in standard MP4 vertical format compatible with Canva, CapCut, VN Editor, Adobe Premiere, and InShot. You can effortlessly overlay your own logo, subtitles, captions, or custom background audio before posting.',
    },
  ];
}

const POPULAR_NICHES = [
  { label: 'AI Reels Bundles', href: '/category/ai-reels' },
  { label: 'Gaming & GTA 6 Reels', href: '/category/gaming-reels' },
  { label: 'Hindi Story Reels', href: '/category/story-reels' },
  { label: 'Motivational Reels', href: '/category/motivation-reels' },
  { label: 'Spiritual & Devotional', href: '/category/spiritual-and-devotional' },
  { label: 'ASMR & Satisfying', href: '/category/asmr-reels' },
  { label: 'Gym & Fitness Reels', href: '/category/fitness-reels' },
  { label: 'Luxury & Billionaire', href: '/category/luxury-reels' },
  { label: 'Supercars & F1 Reels', href: '/category/cars-reels' },
  { label: 'Anime & Ghibli Edits', href: '/category/anime-reels' },
  { label: '3D Animation & Stickman', href: '/category/animation-reels' },
  { label: 'Comedy & Meme Packs', href: '/category/comedy-reels' },
  { label: 'Aesthetic B-Roll', href: '/category/aesthetic-reels' },
  { label: 'Business & Startups', href: '/category/business-reels' },
  { label: 'Finance & Stock Market', href: '/category/finance-reels' },
  { label: 'Horror & Patal Lok', href: '/category/horror-reels' },
  { label: 'Cute Baby & Kids', href: '/category/baby-reels' },
  { label: 'Trending 2026 Drops', href: '/category/trending-reels' },
];

export default function ReelBundleStoreSEOSection({
  initialMetrics,
}: {
  initialMetrics?: StoreMetrics;
}) {
  const metrics = initialMetrics || STATIC_STORE_METRICS;
  const faqs = buildFaqs(metrics);
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleAccordion = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  return (
    <section aria-labelledby="vaultzet-seo-heading" className="py-12 sm:py-16 border-t border-zinc-200 bg-white">
      {/* FAQ Schema Markup */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* SEO Editorial Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-red-50 border border-red-200/70 vz-eyebrow">
            <Award className="w-3.5 h-3.5 text-red-600" />
            <span>INDIA&apos;S PREMIER REEL BUNDLE STORE</span>
          </div>
          <h2
            id="vaultzet-seo-heading"
            className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight leading-tight"
          >
            Why Creators Choose <span className="text-red-600">Vaultzet Store</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
            Vaultzet is India&apos;s leading reel bundle store, empowering over {metrics.creatorsCount} content creators, social media agencies, and digital entrepreneurs with {metrics.totalReelsFormatted} high-retention viral reels.
          </p>
        </div>

        {/* 4 Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12 sm:mb-16">
          <div className="vz-card p-5">
            <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200/70 text-red-600 flex items-center justify-center mb-3">
              <Video className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-zinc-950 text-base mb-1">{metrics.totalReelsFormatted} Ready Reels</h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Curated across {metrics.categoryCount} viral categories. Save hundreds of hours on video production every month.
            </p>
          </div>

          <div className="vz-card p-5">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-zinc-950 text-base mb-1">100% Watermark-Free</h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Zero logos, handles, or branding. Clean HD vertical video ready for your brand overlay.
            </p>
          </div>

          <div className="vz-card p-5">
            <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mb-3">
              <Download className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-zinc-950 text-base mb-1">Instant Cloud Access</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Immediate Google Drive folders unlocked on screen upon payment with lifetime storage.
            </p>
          </div>

          <div className="vz-card p-5">
            <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200/70 text-red-600 flex items-center justify-center mb-3">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-zinc-950 text-base mb-1">Resell &amp; Commercial Rights</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Monetize your audience or resell complete reel packs to keep 100% profit with Master Resell Rights.
            </p>
          </div>
        </div>

        {/* FAQ Accordion Section (Reference Minimalist Underline List) */}
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8 space-y-1.5">
            <span className="vz-eyebrow block">GOOD QUESTIONS. STRAIGHT ANSWERS.</span>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
              Before You Hit Download.
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500">
              Everything you need to know about purchasing, downloading, and licensing reels from Vaultzet.
            </p>
          </div>

          <div className="divide-y divide-zinc-200 border-y border-zinc-200">
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={faq.q} className="bg-white">
                  <button
                    type="button"
                    onClick={() => toggleAccordion(idx)}
                    className="w-full py-5 text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-[15px] text-zinc-900 hover:text-red-600 transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-red-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 text-xs sm:text-[13.5px] text-zinc-500 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Popular Categories Links */}
          <div className="mt-8 pt-6 text-center">
            <span className="text-[11px] font-bold text-zinc-600 block mb-3 uppercase tracking-wider">
              Explore Popular Niches in Vaultzet Store:
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {POPULAR_NICHES.map((niche) => (
                <Link
                  key={niche.label}
                  href={niche.href}
                  prefetch={false}
                  className="px-3 py-1.5 rounded-md bg-white border border-zinc-200 hover:border-red-400 text-xs font-semibold text-zinc-700 hover:text-red-600 transition-all"
                >
                  {niche.label}
                </Link>
              ))}
              <Link
                href="/shop"
                prefetch={false}
                className="vz-btn-red px-4 py-1.5 text-xs flex items-center gap-1.5"
              >
                <Sparkles className="w-3 h-3" />
                <span>Browse All {metrics.bundleCount} Bundles</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
