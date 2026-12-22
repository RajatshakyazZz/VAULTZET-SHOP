'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShoppingBag,
  Zap,
  ShieldCheck,
  CheckCircle2,
  Star,
  ArrowRight,
  FolderOpen,
  Sparkles,
} from 'lucide-react';
import type { BundleProduct, LicenseType } from '@/types';
import { useCart } from '@/context/CartContext';
import { captureBlogSourceAttribution } from '@/lib/analytics';
import { getSpecResolutionLabel } from '@/lib/productResolution';

export function BlogAttributionMount({ slug }: { slug: string }) {
  useEffect(() => {
    captureBlogSourceAttribution(slug);
  }, [slug]);

  return null;
}

interface BlogProductCtaProps {
  product: BundleProduct;
  blogSlug: string;
  variant?: 'hero' | 'inline' | 'bottom';
}

export function BlogProductCta({
  product,
  blogSlug,
  variant = 'hero',
}: BlogProductCtaProps) {
  const { buyNow, addToCart } = useCart();
  const [license, setLicense] = useState<LicenseType>('personal');
  const [addedToast, setAddedToast] = useState(false);

  const personalPrice = Number(product.personalPrice || 99);
  const personalOriginal = Number(product.personalOriginalPrice || 999);
  const resellerPrice = Number(product.resellerPrice || 199);
  const resellerOriginal = Number(product.resellerOriginalPrice || 1999);

  const activePrice = license === 'reseller' ? resellerPrice : personalPrice;
  const activeOriginal = license === 'reseller' ? resellerOriginal : personalOriginal;
  const discountPct =
    activeOriginal > activePrice
      ? Math.round(((activeOriginal - activePrice) / activeOriginal) * 100)
      : 90;

  const productHref = `/product/${product.slug}?utm_source=blog&utm_medium=blog_cta&utm_campaign=${encodeURIComponent(
    blogSlug
  )}`;

  const handleBuyNow = () => {
    captureBlogSourceAttribution(blogSlug);
    buyNow(product, license);
  };

  const handleAddToCart = () => {
    captureBlogSourceAttribution(blogSlug);
    addToCart(product, license);
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2000);
  };

  if (variant === 'inline') {
    return (
      <div className="my-6 rounded-2xl border-2 border-zinc-900 bg-zinc-50 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <img
              src={product.thumbnail}
              alt={product.title}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-zinc-200 bg-white shrink-0"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-red-600">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Direct Instant Access</span>
                </span>
                <span className="text-zinc-300">•</span>
                <span className="text-zinc-600">
                  {product.reelCount}+ {getSpecResolutionLabel(product.resolution)} Clips · Zero Watermark
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-zinc-950 leading-snug">
                {product.title.split('–')[0].trim()}
              </h3>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-lg font-black text-zinc-950">₹{activePrice}</span>
                <span className="text-xs text-zinc-400 line-through font-semibold">
                  ₹{activeOriginal}
                </span>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  Save {discountPct}% Today
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleBuyNow}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs sm:text-sm shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>Buy Now Instantly — ₹{activePrice}</span>
            </button>
            <Link
              href={productHref}
              onClick={() => captureBlogSourceAttribution(blogSlug)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 border border-zinc-300 font-bold text-xs transition-colors"
            >
              <span>View Previews</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label={`Get ${product.title}`}
      className="rounded-3xl bg-white border border-zinc-200 shadow-sm p-5 sm:p-7 space-y-5"
    >
      <div className="flex flex-col lg:flex-row gap-5 lg:items-center">
        <div className="flex items-start gap-4 flex-1">
          <img
            src={product.thumbnail}
            alt={product.title}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border border-zinc-200 bg-zinc-950 shrink-0"
          />
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded bg-red-600 text-white uppercase tracking-wider">
                {variant === 'bottom' ? 'Ready to Start?' : 'Featured Bundle'}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-600 font-extrabold">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                <span>
                  {Number(product.rating || 5).toFixed(1)} ({product.reviewCount || 443} buyers)
                </span>
              </span>
              <span className="text-zinc-500 font-semibold">
                · {product.reelCount}+ {getSpecResolutionLabel(product.resolution)} Clips · No Watermark
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-black text-zinc-950 leading-snug">
              {product.title}
            </h2>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 font-semibold pt-0.5">
              <span className="inline-flex items-center gap-1">
                <FolderOpen className="w-3.5 h-3.5 text-zinc-700" />
                <span>5 Categorized Google Drive Folders + 150 Bonus Tracks</span>
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Instant Email + Screen Delivery</span>
              </span>
            </div>
          </div>
        </div>

        {/* License Selector */}
        <div className="lg:w-72 shrink-0 space-y-2">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-100 border border-zinc-200">
            <button
              type="button"
              onClick={() => setLicense('personal')}
              className={`px-3 py-2 rounded-lg text-left transition-all cursor-pointer ${
                license === 'personal'
                  ? 'bg-white text-zinc-950 shadow-2xs border border-zinc-300'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Personal Use
              </span>
              <span className="text-sm font-black text-zinc-950">₹{personalPrice}</span>
              <span className="ml-1 text-[10px] text-zinc-400 line-through">
                ₹{personalOriginal}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLicense('reseller')}
              className={`px-3 py-2 rounded-lg text-left transition-all cursor-pointer ${
                license === 'reseller'
                  ? 'bg-white text-zinc-950 shadow-2xs border border-red-300'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-red-600">
                Commercial + MRR
              </span>
              <span className="text-sm font-black text-zinc-950">₹{resellerPrice}</span>
              <span className="ml-1 text-[10px] text-zinc-400 line-through">
                ₹{resellerOriginal}
              </span>
            </button>
          </div>
          <p className="text-[11px] text-zinc-500 font-medium px-0.5">
            {license === 'reseller'
              ? 'Includes Master Resell Rights (MRR): resell & keep 100% profit.'
              : 'Post unlimited reels on Instagram, YouTube Shorts & Facebook.'}
          </p>
        </div>
      </div>

      {/* Action Buttons Row */}
      <div className="pt-4 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs text-zinc-600 font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Instant UPI (GPay / PhonePe / Paytm) · Instant Google Drive Access · Lifetime Validity</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleBuyNow}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs sm:text-sm shadow-sm transition-all cursor-pointer active:scale-[0.98]"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>Buy Now Instantly — ₹{activePrice}</span>
          </button>

          <button
            type="button"
            onClick={handleAddToCart}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{addedToast ? 'Added ✓' : 'Add to Cart'}</span>
          </button>

          <Link
            href={productHref}
            onClick={() => captureBlogSourceAttribution(blogSlug)}
            className="inline-flex items-center justify-center gap-1 px-4 py-3 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-300 font-bold text-xs transition-colors"
          >
            <span>View Previews &amp; Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
