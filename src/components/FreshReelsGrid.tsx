'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, ShoppingCart, Film } from 'lucide-react';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { useCart } from '@/context/CartContext';
import { optimizeImageUrl } from '@/lib/imageOptimized';
import { getCardResolutionBadge } from '@/lib/productResolution';
import {
  fetchCustomProducts,
  getAllCatalogBundles,
  getLocalCustomProductsSync,
} from '@/lib/customProducts';
import { runOnFirstInteraction } from '@/lib/onUserInteraction';
import { BundleProduct } from '@/types';

export default function FreshReelsGrid() {
  const { addToCart, buyNow } = useCart();
  const [freshBundles, setFreshBundles] = useState<BundleProduct[]>(() => {
    const local = getLocalCustomProductsSync();
    const all = getAllCatalogBundles(local, BUNDLE_PRODUCTS);
    const valid = all.filter((b) => !b.isUpcoming);
    // Distinct items 6 to 14 so there are zero duplicate cards between TrendingMarquee and FreshReelsGrid
    return valid.length > 6 ? valid.slice(6, 14) : valid.slice(0, 8);
  });

  useEffect(() => {
    let isCancelled = false;
    return runOnFirstInteraction(() => {
      fetchCustomProducts().then((res) => {
        if (isCancelled) return;
        const all = getAllCatalogBundles(res, BUNDLE_PRODUCTS);
        const valid = all.filter((b) => !b.isUpcoming);
        setFreshBundles(valid.length > 6 ? valid.slice(6, 14) : valid.slice(0, 8));
      }).catch(() => {});
    });
  }, []);

  return (
    <section className="py-12 sm:py-14 [contain:layout_style]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Crisp Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="vz-eyebrow block">NEW DROPS • CURATED PACKS</span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight leading-tight">
              Fresh Reels, Ready to Post
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 font-normal">
              Freshly curated reels bundles to keep your posting schedule consistent and viral.
            </p>
          </div>

          <Link
            href="/shop"
            prefetch={false}
            className="vz-btn-outline px-4 py-2 text-xs inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
          >
            <span>View All Catalog</span>
            <ArrowRight className="w-3.5 h-3.5 text-red-600" />
          </Link>
        </div>

        {/* Product Cards Grid: 2 columns on mobile, 4 on desktop */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {freshBundles.map((bundle) => {
            const origPrice = bundle.personalOriginalPrice || 499;
            const currPrice = bundle.personalPrice || 99;
            const discount =
              origPrice > currPrice
                ? Math.round(((origPrice - currPrice) / origPrice) * 100)
                : 80;

            const isTrending =
              (Array.isArray(bundle.tags) && bundle.tags.includes('TRENDING')) ||
              bundle.isTrending;

            return (
              <div
                key={bundle.id}
                className="vz-card flex flex-col overflow-hidden group"
              >
                {/* Thumbnail */}
                <Link
                  href={`/product/${bundle.slug}`}
                  prefetch={false}
                  className="relative aspect-[4/3] overflow-hidden bg-zinc-950 block border-b border-zinc-200"
                >
                  <img
                    src={optimizeImageUrl(bundle.thumbnail, 384, 75)}
                    alt={bundle.title}
                    width={384}
                    height={288}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />

                  <span
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded font-bold text-[9px] sm:text-[10px] uppercase tracking-wider shadow-xs ${
                      isTrending ? 'bg-zinc-950 text-red-400 border border-red-500/40' : 'bg-red-600 text-white'
                    }`}
                  >
                    {isTrending ? 'TRENDING' : 'HOT'}
                  </span>

                  <span className="absolute bottom-1.5 right-1.5 sm:bottom-2.5 sm:right-2.5 px-1.5 py-0.5 sm:px-2 rounded text-[9px] sm:text-[10px] font-bold bg-zinc-950/90 text-white border border-white/15 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{getCardResolutionBadge(bundle.resolution)}</span>
                  </span>
                </Link>

                {/* Body */}
                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between space-y-2.5 sm:space-y-3.5">
                  <div className="space-y-1.5 sm:space-y-2">
                    <Link href={`/product/${bundle.slug}`} prefetch={false}>
                      <h3 className="font-display font-bold text-xs sm:text-[14.5px] text-zinc-950 hover:text-red-600 transition-colors line-clamp-2 leading-snug min-h-[32px] sm:min-h-[40px]">
                        {bundle.title}
                      </h3>
                    </Link>

                    <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                      <span className="px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10.5px] font-bold bg-red-50 text-red-700 border border-red-200/70">
                        {bundle.reelCount}+ Reels
                      </span>
                      <span className="px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10.5px] font-semibold bg-zinc-100 text-zinc-700 flex items-center gap-0.5">
                        <Film className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                        <span>MP4</span>
                      </span>
                    </div>
                  </div>

                  {/* Pricing & Buttons */}
                  <div className="pt-2 border-t border-zinc-100 space-y-2 sm:space-y-2.5">
                    <div className="flex items-baseline justify-between gap-1 flex-wrap">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[10px] sm:text-xs text-zinc-600 line-through font-medium">
                          ₹{bundle.personalOriginalPrice}.00
                        </span>
                        <span className="font-display text-sm sm:text-xl font-bold text-zinc-950">
                          ₹{bundle.personalPrice}.00
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {discount}% OFF
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => addToCart(bundle, 'personal')}
                        className="vz-btn-outline py-2 px-1.5 sm:px-2 text-[10px] sm:text-xs flex items-center justify-center gap-1"
                      >
                        <ShoppingCart className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                        <span className="truncate">Add Cart</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => buyNow(bundle, 'personal')}
                        className="vz-btn-red py-2 px-1.5 sm:px-2 text-[10px] sm:text-xs flex items-center justify-center gap-1"
                      >
                        <span className="truncate">Buy Now</span>
                        <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
