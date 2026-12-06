'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Check, ArrowRight, ArrowUpRight, Play, RotateCw } from 'lucide-react';
import { ALL_ACCESS_PLANS } from '@/data/bundles';
import { fetchCustomProductBySlug } from '@/lib/customProducts';
import { runOnFirstInteraction } from '@/lib/onUserInteraction';
import {
  STATIC_STORE_METRICS,
  getLiveStoreMetrics,
  type StoreMetrics,
} from '@/lib/storeMetrics';

interface MembershipPlansProps {
  initialMetrics?: StoreMetrics;
}

export default function MembershipPlans({ initialMetrics }: MembershipPlansProps) {
  const [selectedTab, setSelectedTab] = useState<'personal' | 'reseller'>('personal');
  const [plans, setPlans] = useState(ALL_ACCESS_PLANS);
  const [metrics, setMetrics] = useState<StoreMetrics>(initialMetrics || STATIC_STORE_METRICS);

  useEffect(() => {
    let isMounted = true;
    const cancelInteraction = runOnFirstInteraction(() => {
      if (!initialMetrics) {
        getLiveStoreMetrics()
          .then((m) => {
            if (isMounted) setMetrics(m);
          })
          .catch(() => {});
      }

      Promise.all([
        fetchCustomProductBySlug('all-bundles-personal-use', true),
        fetchCustomProductBySlug('all-bundles-reseller-rights', true),
      ])
        .then(([personalLive, resellerLive]) => {
          if (!isMounted) return;
          setPlans((prev) => {
            const updated = [...prev];
            if (personalLive) {
              const pPrice = Number(personalLive.personalPrice ?? (personalLive as any).price ?? updated[0].price);
              const pOrig = Number(personalLive.personalOriginalPrice ?? (personalLive as any).regular_price ?? updated[0].originalPrice);
              const pDisc = Math.round(((pOrig - pPrice) / Math.max(1, pOrig)) * 100);
              updated[0] = {
                ...updated[0],
                name: personalLive.title || updated[0].name,
                price: pPrice,
                originalPrice: pOrig,
                discountPercentage: pDisc > 0 ? pDisc : updated[0].discountPercentage,
              };
            }
            if (resellerLive) {
              const rPrice = Number(resellerLive.personalPrice ?? (resellerLive as any).price ?? updated[1].price);
              const rOrig = Number(resellerLive.personalOriginalPrice ?? (resellerLive as any).regular_price ?? updated[1].originalPrice);
              const rDisc = Math.round(((rOrig - rPrice) / Math.max(1, rOrig)) * 100);
              updated[1] = {
                ...updated[1],
                name: resellerLive.title || updated[1].name,
                price: rPrice,
                originalPrice: rOrig,
                discountPercentage: rDisc > 0 ? rDisc : updated[1].discountPercentage,
              };
            }
            return updated;
          });
        })
        .catch(() => {});
    });

    return () => {
      isMounted = false;
      cancelInteraction();
    };
  }, [initialMetrics]);

  const isReseller = selectedTab === 'reseller';
  const currentPlan = isReseller ? plans[1] : plans[0];
  const targetProductSlug = isReseller ? 'all-bundles-reseller-rights' : 'all-bundles-personal-use';

  return (
    <section id="vaultzet-plans" className="vz-section-muted py-12 sm:py-16 [contain:layout_style]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Centered Editorial Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <span className="vz-eyebrow block">MEET YOUR ALL-ACCESS SHORTCUT</span>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight leading-tight">
            Unlock Every Reels Bundle in One Plan
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 font-normal leading-relaxed">
            Choose Personal or Reseller access, pay once, and unlock every bundle included with your plan.
          </p>
        </div>

        {/* Segmented Tab Switcher (Personal vs Reseller) */}
        <div className="max-w-[530px] mx-auto bg-zinc-200/70 p-1 rounded-lg grid grid-cols-2 gap-1 border border-zinc-200">
          <button
            type="button"
            onClick={() => setSelectedTab('personal')}
            className={`py-2.5 px-4 rounded-md text-left transition-all ${
              !isReseller
                ? 'bg-white shadow-xs border border-zinc-200'
                : 'hover:bg-white/50 border border-transparent'
            }`}
          >
            <div className={`text-xs sm:text-[13.5px] font-bold ${!isReseller ? 'text-red-600' : 'text-zinc-600'}`}>
              Personal
            </div>
            <div className="text-[11px] text-zinc-700 font-medium mt-0.5">
              For your own pages
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedTab('reseller')}
            className={`py-2.5 px-4 rounded-md text-left transition-all flex items-start justify-between gap-2 ${
              isReseller
                ? 'bg-white shadow-xs border border-zinc-200'
                : 'hover:bg-white/50 border border-transparent'
            }`}
          >
            <div>
              <div className={`text-xs sm:text-[13.5px] font-bold ${isReseller ? 'text-red-600' : 'text-zinc-600'}`}>
                Reseller
              </div>
              <div className="text-[11px] text-zinc-700 font-medium mt-0.5">
                For resale &amp; clients
              </div>
            </div>
            <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded shrink-0">
              POPULAR
            </span>
          </button>
        </div>

        {/* Main Crisp Plan Card */}
        <div className="relative rounded-xl bg-white border border-zinc-200 p-5 sm:p-8 space-y-6 shadow-[0_8px_30px_rgba(24,24,27,0.05)]">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            {/* Left Column: Plan Header + Price Box */}
            <div className="md:col-span-6 flex flex-col justify-between space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
                  {isReseller ? (
                    <ArrowUpRight className="w-5 h-5 text-white stroke-[2.5]" />
                  ) : (
                    <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                  )}
                </div>

                <div className="space-y-1">
                  <span className="vz-eyebrow block">
                    {isReseller ? 'RESELLER ACCESS' : 'PERSONAL ACCESS'}
                  </span>
                  <h3 className="font-display text-xl sm:text-[22px] font-bold text-zinc-950 leading-snug">
                    <Link href={`/product/${targetProductSlug}`} prefetch={false} className="hover:text-red-600 transition-colors">
                      {currentPlan.name}
                    </Link>
                  </h3>
                  <p className="text-xs sm:text-[13px] text-zinc-600 leading-relaxed">
                    {currentPlan.subtitle}
                  </p>
                </div>
              </div>

              <div className="rounded-lg p-5 space-y-2 bg-zinc-50 border border-zinc-200">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold tracking-wider text-zinc-600 uppercase">
                    ONE-TIME PRICE
                  </span>
                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] px-2.5 py-0.5 rounded">
                    {currentPlan.discountPercentage}% OFF
                  </span>
                </div>

                <div className="flex items-baseline gap-2.5">
                  <span className="font-display text-4xl font-bold leading-none tracking-tight text-red-600">
                    ₹{currentPlan.price}
                  </span>
                  <span className="text-zinc-600 text-base line-through decoration-red-500/75 decoration-2 font-semibold">
                    ₹{currentPlan.originalPrice}
                  </span>
                </div>

                <div className="text-[11.5px] text-zinc-600 font-semibold">
                  Pay once • Instant Google Drive access
                </div>
              </div>
            </div>

            {/* Right Column: Checklist */}
            <div className="md:col-span-6 relative rounded-lg bg-zinc-50/70 px-5 py-4 flex flex-col justify-center border border-zinc-200 divide-y divide-zinc-200/70">
              {isReseller && (
                <span className="absolute -top-3 right-4 bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded shadow-xs">
                  BEST VALUE
                </span>
              )}

              {currentPlan.features.map((item, index) => {
                const isImportRow = isReseller && index === 1;
                const resolvedItem = /Access to \d+\+? published reels bundles/i.test(item)
                  ? `Access to ${metrics.bundleCount} published reels bundles`
                  : item;
                return (
                  <div key={index} className="py-2.5 flex items-center gap-3 first:pt-1 last:pb-1">
                    <div className="w-5 h-5 rounded flex items-center justify-center shrink-0 bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {isImportRow ? (
                        <RotateCw className="w-3 h-3 stroke-[2.75]" />
                      ) : (
                        <Check className="w-3 h-3 stroke-[3]" />
                      )}
                    </div>
                    <span className={`text-xs sm:text-[13px] ${isImportRow ? 'font-bold text-red-600' : 'font-semibold text-zinc-800'}`}>
                      {resolvedItem}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <Link
            href={`/product/${targetProductSlug}`}
            prefetch={false}
            className="w-full py-3.5 sm:py-4 px-6 vz-btn-red text-sm uppercase tracking-wide flex items-center justify-center gap-2"
          >
            <span>{isReseller ? 'Get Reseller Access' : 'Get Personal Access'}</span>
            <ArrowRight className="w-4 h-4 text-white stroke-[2.5]" />
          </Link>
        </div>
      </div>
    </section>
  );
}

