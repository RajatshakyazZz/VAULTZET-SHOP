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
  isDummyProduct,
} from '@/lib/customProducts';
import { runOnFirstInteraction } from '@/lib/onUserInteraction';
import { BundleProduct } from '@/types';

function getCleanTrendingItems(bundles: BundleProduct[]): BundleProduct[] {
  const filtered = bundles.filter((b) => !b.isUpcoming && !isDummyProduct(b));

  // Pin GTA 6 (the #1 flagship trending bundle) to index 0
  const gtaIndex = filtered.findIndex(
    (b) =>
      b.slug === '2000-gta-6-viral-reels-bundle' ||
      b.id === 'rb-2000-gta-6-viral-reels' ||
      (b.aliases && b.aliases.includes('gta-6-video-bundle'))
  );
  if (gtaIndex > 0) {
    const [gtaProd] = filtered.splice(gtaIndex, 1);
    filtered.unshift(gtaProd);
  }

  // Pin Sheru Bhai to index 1
  const sheruIndex = filtered.findIndex(
    (b) =>
      b.slug === '3000-sheru-bhai-mega-reel-bundle-pack' ||
      b.id === 'rb-sheru-bhai-3000'
  );
  if (sheruIndex > 1) {
    const [sheruProd] = filtered.splice(sheruIndex, 1);
    filtered.splice(1, 0, sheruProd);
  }

  return filtered.slice(0, 6);
}

export default function TrendingMarquee() {
  const { addToCart, buyNow } = useCart();
  const [items, setItems] = useState<BundleProduct[]>(() => {
    const local = getLocalCustomProductsSync();
    const all = getAllCatalogBundles(local, BUNDLE_PRODUCTS);
    return getCleanTrendingItems(all);
  });

  useEffect(() => {
    let isCancelled = false;
    return runOnFirstInteraction(() => {
      fetchCustomProducts().then((res) => {
        if (isCancelled) return;
        const all = getAllCatalogBundles(res, BUNDLE_PRODUCTS);
        setItems(getCleanTrendingItems(all));
      }).catch(() => {});
    });
  }, []);

  return (
    <section className="py-10 sm:py-12 overflow-hidden [contain:layout_style]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Crisp Editorial Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="vz-eyebrow block">MOST POPULAR • VIRAL PACKS</span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight leading-tight">
              Trending Bundles Creators Love
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 font-normal">
              Popular ready-to-post packs creators are choosing right now.
            </p>
          </div>

          <Link
            href="/shop"
            prefetch={false}
            className="vz-btn-outline px-4 py-2 text-xs inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5 text-red-600" />
          </Link>
        </div>

        {/* Horizontal Scrollable Shelf (Single Non-Duplicated Set of Trending Cards) */}
        <div className="relative w-full overflow-hidden">
          <div className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory [scrollbar-width:thin]">
            {items.map((bundle) => {
              const origPrice = bundle.personalOriginalPrice || 499;
              const currPrice = bundle.personalPrice || 99;
              const discount =
                origPrice > currPrice
                  ? Math.round(((origPrice - currPrice) / origPrice) * 100)
                  : 80;

              return (
                <div
                  key={bundle.id}
                  className="w-[265px] sm:w-[300px] snap-start vz-card flex flex-col overflow-hidden group shrink-0"
                >
                  {/* 4:3 Thumbnail */}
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

                    {/* Crisp Hot Tag */}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-red-600 text-white font-bold text-[10px] uppercase tracking-wider shadow-xs">
                      HOT
                    </span>

                    {/* Resolution Badge from Product Field */}
                    <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-950/90 text-white border border-white/15">
                      {getCardResolutionBadge(bundle.resolution)}
                    </span>
                  </Link>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3.5">
                    <div className="space-y-2">
                      <Link href={`/product/${bundle.slug}`} prefetch={false}>
                        <h3 className="font-display font-bold text-[15px] text-zinc-950 hover:text-red-600 transition-colors line-clamp-2 leading-snug">
                          {bundle.title}
                        </h3>
                      </Link>

                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-50 text-red-700 border border-red-200/70">
                          {bundle.reelCount}+ Reels
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-zinc-100 text-zinc-700 flex items-center gap-1">
                          <Film className="w-3 h-3" />
                          <span>MP4</span>
                        </span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-zinc-100 space-y-2.5">
                      <div className="flex items-baseline justify-between">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs text-zinc-600 line-through font-medium">
                            ₹{bundle.personalOriginalPrice}.00
                          </span>
                          <span className="font-display text-xl font-bold text-zinc-950">
                            ₹{bundle.personalPrice}.00
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {discount}% OFF
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => addToCart(bundle, 'personal')}
                          className="vz-btn-outline py-2 px-2 text-xs flex items-center justify-center gap-1.5"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>Add Cart</span>
                        </button>

                        <button
                          onClick={() => buyNow(bundle, 'personal')}
                          className="vz-btn-red py-2 px-2 text-xs flex items-center justify-center gap-1"
                        >
                          <span>Buy Now</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
