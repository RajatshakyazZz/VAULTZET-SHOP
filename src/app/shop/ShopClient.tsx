'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  ShoppingCart,
  Sparkles,
  IndianRupee,
  Film,
  HardDrive,
  X,
  Zap,
  ShieldCheck,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { useCart } from '@/context/CartContext';
import { fetchCustomProducts, getAllCatalogBundles, getLocalCustomProductsSync, didLastCustomProductsFetchFail } from '@/lib/customProducts';
import { filterBundlesByQuery } from '@/lib/search';
import { normalizeSearchQuery } from '@/lib/searchInsightsShared';
import {
  consumeExplicitShopSearch,
  consumeSearchHandoff,
  getLastShopTrackedSearch,
  markExplicitShopSearch,
  sendSearchClickNonBlocking,
  sendSearchEventNonBlocking,
  setLastShopTrackedSearch,
  setSearchHandoff,
} from '@/lib/searchInsightsClient';
import { track } from '@/lib/analytics';
import { optimizeImageUrl } from '@/lib/imageOptimized';
import { getCardResolutionBadge } from '@/lib/productResolution';
import { BundleProduct } from '@/types';
import FreeBundleOfferBanner from '@/components/FreeBundleOfferBanner';

const ITEMS_PER_PAGE = 12;

const POPULAR_SEARCH_TAGS = [
  { label: '🔥 Trending', query: 'trending' },
  { label: '🤖 AI Reels', query: 'ai' },
  { label: '👻 Horror', query: 'horror' },
  { label: '🙏 Spiritual', query: 'premanand' },
  { label: '💪 Fitness & Gym', query: 'gym' },
  { label: '🚘 Cars & Luxury', query: 'car' },
  { label: '🎨 Anime', query: 'anime' },
  { label: '🎭 Comedy', query: 'comedy' },
  { label: '👶 Kids & Cartoons', query: 'cartoon' },
];

function SearchParamSync({
  onParamsSync,
}: {
  onParamsSync: (params: {
    query: string;
    page: number;
    sort: 'popular' | 'price-low' | 'price-high' | 'reels';
  }) => void;
}) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const s = searchParams.get('s') || searchParams.get('q') || '';
    const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const rawSort = searchParams.get('sort') || 'popular';
    const sort =
      rawSort === 'price-low' || rawSort === 'price-high' || rawSort === 'reels'
        ? rawSort
        : 'popular';
    onParamsSync({ query: s, page, sort });
  }, [searchParams, onParamsSync]);
  return null;
}

interface ShopClientProps {
  initialBundles: BundleProduct[];
  initialPage?: number;
  initialSearchQuery?: string;
  initialSort?: 'popular' | 'price-low' | 'price-high' | 'reels';
}

export default function ShopClient({
  initialBundles,
  initialPage = 1,
  initialSearchQuery = '',
  initialSort = 'popular',
}: ShopClientProps) {
  const [allBundles, setAllBundles] = useState<BundleProduct[]>(initialBundles);
  const [searchTerm, setSearchTerm] = useState(initialSearchQuery);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'price-low' | 'price-high' | 'reels'>(initialSort);
  const [currentPage, setCurrentPage] = useState(Math.max(1, initialPage));

  const shopSearchRef = useRef<HTMLDivElement>(null);
  const searchTermRef = useRef(searchTerm);
  searchTermRef.current = searchTerm;
  const isTypingRef = useRef(false);
  const shopSeqRef = useRef(0);
  const settledTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeSearchEventRef = useRef<{ normQuery: string; eventId: string } | null>(null);
  const [catalogSyncState, setCatalogSyncState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const { addToCart, buyNow } = useCart();

  const handleParamsSync = React.useCallback(
    (next: {
      query: string;
      page: number;
      sort: 'popular' | 'price-low' | 'price-high' | 'reels';
    }) => {
      isTypingRef.current = false;
      setSearchTerm(next.query);
      setCurrentPage(next.page);
      setSortBy(next.sort);
    },
    []
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const s = params.get('s') || params.get('q') || '';
      const parsedPage = Number.parseInt(params.get('page') || '1', 10);
      const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
      if (s) setSearchTerm(s);
      if (page >= 1) setCurrentPage(page);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (shopSearchRef.current && !shopSearchRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const s = params.get('s') || params.get('q') || '';
      const parsedPage = Number.parseInt(params.get('page') || '1', 10);
      const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
      setSearchTerm(s);
      setCurrentPage(page);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Merge localStorage + live Firestore updates seamlessly on client mount
  useEffect(() => {
    const localCustom = getLocalCustomProductsSync();
    if (localCustom.length > 0) {
      setAllBundles(getAllCatalogBundles(localCustom, BUNDLE_PRODUCTS));
    }
    fetchCustomProducts()
      .then((res) => {
        if (didLastCustomProductsFetchFail()) {
          setCatalogSyncState('failed');
          return;
        }
        if (res && res.length > 0) {
          setAllBundles(getAllCatalogBundles(res, BUNDLE_PRODUCTS));
        }
        setCatalogSyncState('ready');
      })
      .catch(() => {
        setCatalogSyncState('failed');
      });
  }, []);

  const searchResults = useMemo(() => {
    if (!searchTerm.trim()) return [];
    return filterBundlesByQuery(allBundles, searchTerm);
  }, [allBundles, searchTerm]);

  const filteredBundles = useMemo(() => {
    const matched = filterBundlesByQuery(allBundles, searchTerm);
    return [...matched].sort((a, b) => {
      if (sortBy === 'price-low') return (a.personalPrice || 0) - (b.personalPrice || 0);
      if (sortBy === 'price-high') return (b.personalPrice || 0) - (a.personalPrice || 0);
      if (sortBy === 'reels') return (b.reelCount || 0) - (a.reelCount || 0);
      return (b.isHot ? 1 : 0) - (a.isHot ? 1 : 0);
    });
  }, [allBundles, searchTerm, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredBundles.length / ITEMS_PER_PAGE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedBundles = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredBundles.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredBundles, safePage]);

  useEffect(() => {
    if (paginatedBundles.length > 0) {
      track('view_item_list', {
        item_list_name: searchTerm ? `Search Results: ${searchTerm}` : 'Shop All Bundles',
        items: paginatedBundles.map((b, idx) => ({
          item_id: b.id,
          item_name: b.title,
          item_category: b.category,
          price: Number(b.personalPrice || 49),
          index: (safePage - 1) * ITEMS_PER_PAGE + idx + 1,
        })),
      });
    }
  }, [safePage, searchTerm, sortBy]);

  const recordActiveShopSearch = React.useCallback(
    (normQuery: string, resultCount: number, trigger: 'submit' | 'suggestion' | 'settled'): string | null => {
      const res = sendSearchEventNonBlocking({
        query: normQuery,
        resultCount,
        surface: 'shop',
        trigger,
      });
      if (res.sent && res.eventId) {
        activeSearchEventRef.current = { normQuery, eventId: res.eventId };
        setLastShopTrackedSearch({ normQuery, eventId: res.eventId, ts: Date.now() });
        return res.eventId;
      }
      return null;
    },
    []
  );

  useEffect(() => {
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }

    if (catalogSyncState === 'loading') return;
    if (
      catalogSyncState === 'failed' ||
      (typeof window !== 'undefined' && (window as any).__vzSimulateSearchFailure)
    ) {
      return;
    }

    const normQuery = normalizeSearchQuery(searchTerm);
    if (!normQuery) {
      activeSearchEventRef.current = null;
      return;
    }

    const totalEligible = filteredBundles.length;

    if (isTypingRef.current) {
      const seq = ++shopSeqRef.current;
      settledTimerRef.current = setTimeout(() => {
        if (shopSeqRef.current !== seq) return;
        if (normalizeSearchQuery(searchTermRef.current) !== normQuery) return;
        if (activeSearchEventRef.current?.normQuery === normQuery) return;
        recordActiveShopSearch(normQuery, totalEligible, 'settled');
      }, 1200);

      return () => {
        if (settledTimerRef.current) {
          clearTimeout(settledTimerRef.current);
          settledTimerRef.current = null;
        }
      };
    }

    // Pagination beyond page 1 reuses active eventId for click attribution without inflating search counts
    if (safePage > 1) {
      const prev = getLastShopTrackedSearch();
      if (prev && prev.normQuery === normQuery) {
        activeSearchEventRef.current = { normQuery, eventId: prev.eventId };
      }
      return;
    }

    const handoff = consumeSearchHandoff(normQuery);
    if (handoff) {
      if (handoff.alreadyLogged && handoff.eventId) {
        activeSearchEventRef.current = { normQuery, eventId: handoff.eventId };
        setLastShopTrackedSearch({ normQuery, eventId: handoff.eventId, ts: Date.now() });
        return;
      }
      if (handoff.explicitSubmit) {
        recordActiveShopSearch(normQuery, totalEligible, 'submit');
        return;
      }
    }

    if (consumeExplicitShopSearch(normQuery)) {
      recordActiveShopSearch(normQuery, totalEligible, 'submit');
      return;
    }

    const lastTracked = getLastShopTrackedSearch();
    if (lastTracked && lastTracked.normQuery === normQuery) {
      activeSearchEventRef.current = { normQuery, eventId: lastTracked.eventId };
      return;
    }

    recordActiveShopSearch(normQuery, totalEligible, 'submit');
  }, [searchTerm, safePage, filteredBundles.length, catalogSyncState, recordActiveShopSearch]);

  const handleShopResultClick = React.useCallback(
    (bundle: BundleProduct, triggerSource: 'suggestion' | 'grid') => {
      if (
        catalogSyncState === 'failed' ||
        (typeof window !== 'undefined' && (window as any).__vzSimulateSearchFailure)
      ) {
        return;
      }
      const normQuery = normalizeSearchQuery(searchTermRef.current);
      if (!normQuery) return;

      let eventId =
        activeSearchEventRef.current?.normQuery === normQuery
          ? activeSearchEventRef.current.eventId
          : null;

      if (!eventId) {
        const last = getLastShopTrackedSearch();
        if (last && last.normQuery === normQuery) {
          eventId = last.eventId;
          activeSearchEventRef.current = { normQuery, eventId };
        }
      }

      if (!eventId) {
        eventId = recordActiveShopSearch(
          normQuery,
          filteredBundles.length,
          triggerSource === 'suggestion' ? 'suggestion' : 'submit'
        );
      }

      if (eventId) {
        sendSearchClickNonBlocking({
          searchEventId: eventId,
          productId: bundle.id,
          productSlug: bundle.slug,
        });
      }
    },
    [catalogSyncState, filteredBundles.length, recordActiveShopSearch]
  );

  const handleSearchChange = (val: string) => {
    shopSeqRef.current += 1;
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }
    isTypingRef.current = true;
    const nextNorm = normalizeSearchQuery(val);
    if (activeSearchEventRef.current && activeSearchEventRef.current.normQuery !== nextNorm) {
      activeSearchEventRef.current = null;
    }
    setSearchTerm(val);
    setCurrentPage(1);
    setIsDropdownOpen(Boolean(val.trim()));
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }
    isTypingRef.current = false;
    setIsDropdownOpen(false);
    const q = searchTerm.trim();
    const normQuery = normalizeSearchQuery(q);
    if (q) {
      track('search', { search_term: q });
    }
    if (normQuery) {
      if (activeSearchEventRef.current?.normQuery === normQuery) {
        setSearchHandoff({
          normQuery,
          eventId: activeSearchEventRef.current.eventId,
          alreadyLogged: true,
          explicitSubmit: true,
          ts: Date.now(),
        });
      } else {
        markExplicitShopSearch(normQuery);
      }
    }
    if (typeof window !== 'undefined') {
      window.location.href = q ? `/shop?s=${encodeURIComponent(q)}` : '/shop';
    }
  };

  const handleClearSearch = () => {
    isTypingRef.current = false;
    activeSearchEventRef.current = null;
    setLastShopTrackedSearch(null);
    setSearchTerm('');
    setIsDropdownOpen(false);
    if (typeof window !== 'undefined') {
      window.location.href = '/shop';
    }
  };

  const handlePopularTagClick = (tagQuery: string) => {
    isTypingRef.current = false;
    setIsDropdownOpen(false);
    const normQuery = normalizeSearchQuery(tagQuery);
    if (normQuery) {
      markExplicitShopSearch(normQuery);
    }
    if (typeof window !== 'undefined') {
      window.location.href = `/shop?s=${encodeURIComponent(tagQuery)}`;
    }
  };

  const buildShopHref = (targetPage: number) => {
    const params = new URLSearchParams();
    const q = searchTerm.trim();
    if (q) params.set('s', q);
    if (sortBy !== 'popular') params.set('sort', sortBy);
    if (targetPage > 1) params.set('page', String(targetPage));
    const qs = params.toString();
    return qs ? `/shop?${qs}` : '/shop';
  };

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Vaultzet Store Reels Bundles',
    numberOfItems: filteredBundles.length,
    itemListElement: paginatedBundles.map((b, idx) => ({
      '@type': 'ListItem',
      position: (safePage - 1) * ITEMS_PER_PAGE + idx + 1,
      url: `${siteUrl}/product/${b.slug}`,
      name: b.title,
    })),
  };

  return (
    <div className="py-4 sm:py-8 pb-24 md:pb-12">
      <Suspense fallback={null}>
        <SearchParamSync onParamsSync={handleParamsSync} />
      </Suspense>

      {/* ItemList Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Top Header & 3 Stat Cards */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1">
          <div className="space-y-1.5">
            <span className="vz-eyebrow block">VAULTZET CATALOG</span>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-zinc-950 tracking-tight">
              All Reels Bundles
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 font-normal">
              Search and find high-quality viral reels bundles ready to download and publish.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="bg-white border border-zinc-200 rounded-lg p-2.5 sm:py-2.5 sm:px-4 shadow-[0_5px_20px_rgba(24,24,27,0.04)] flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-md bg-red-50 text-red-600 border border-red-200/70 flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-red-500/20" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-base font-bold text-zinc-950 leading-tight truncate">
                  {allBundles.length}
                </div>
                <div className="text-[9px] sm:text-[11px] font-medium text-zinc-500 truncate">
                  Total Bundles
                </div>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-lg p-2.5 sm:py-2.5 sm:px-4 shadow-[0_5px_20px_rgba(24,24,27,0.04)] flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-md bg-red-50 text-red-600 border border-red-200/70 flex items-center justify-center shrink-0">
                <HardDrive className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-base font-bold text-zinc-950 leading-tight truncate">
                  Google Drive
                </div>
                <div className="text-[9px] sm:text-[11px] font-medium text-zinc-500 truncate">
                  Instant Access
                </div>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-lg p-2.5 sm:py-2.5 sm:px-4 shadow-[0_5px_20px_rgba(24,24,27,0.04)] flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-md bg-red-50 text-red-600 border border-red-200/70 flex items-center justify-center shrink-0">
                <IndianRupee className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-base font-bold text-zinc-950 leading-tight truncate">
                  ₹49.00
                </div>
                <div className="text-[9px] sm:text-[11px] font-medium text-zinc-500 truncate">
                  Starting from
                </div>
              </div>
            </div>
          </div>
        </div>

        <FreeBundleOfferBanner variant="home" />

        {/* PROMINENT SEARCH BAR */}
        <div ref={shopSearchRef} className="relative rounded-xl bg-white border border-zinc-200 p-3.5 sm:p-5 shadow-[0_5px_20px_rgba(24,24,27,0.04)] space-y-3.5 z-30">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <div className="absolute inset-y-0 left-0 pl-3.5 sm:pl-4 flex items-center pointer-events-none text-red-600">
              <Search className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>

            <input
              type="text"
              autoComplete="off"
              spellCheck="false"
              placeholder={`Search ${allBundles.length} viral reels bundles (e.g. AI, Horror, Gym, Premanand)...`}
              value={searchTerm}
              onFocus={() => {
                if (searchTerm.trim()) setIsDropdownOpen(true);
              }}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-10 sm:pl-12 pr-28 sm:pr-36 py-3 rounded-lg bg-zinc-50 border border-zinc-200 focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-500/10 text-xs sm:text-sm font-semibold text-zinc-950 placeholder:text-zinc-400 focus:outline-none transition-all"
            />

            <div className="absolute inset-y-0 right-1.5 sm:right-2 flex items-center gap-1 sm:gap-1.5">
              {searchTerm ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="p-1.5 sm:p-2 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              ) : null}

              <button
                type="submit"
                className="vz-btn-red px-3.5 sm:px-5 py-2 text-xs sm:text-sm flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Search</span>
              </button>
            </div>
          </form>

          {isDropdownOpen && searchTerm.trim() && (
            <div className="absolute top-[68px] sm:top-[78px] left-3.5 sm:left-6 right-3.5 sm:right-6 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="p-2.5 sm:p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-[11px] sm:text-xs font-extrabold text-red-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-red-600" />
                  <span>{searchResults.length} Bundle{searchResults.length !== 1 ? 's' : ''} Found</span>
                </span>
                {searchResults.length > 0 && (
                  <span className="text-[10px] sm:text-[11px] text-slate-400 font-semibold">Click product to open</span>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 p-1 sm:p-1.5">
                {searchResults.slice(0, 5).map((bundle) => (
                  <Link
                    key={bundle.id}
                    href={`/product/${bundle.slug}`}
                    onClick={() => {
                      setIsDropdownOpen(false);
                      handleShopResultClick(bundle, 'suggestion');
                    }}
                    className="flex items-center gap-3 p-2 sm:p-2.5 rounded-xl hover:bg-red-50/70 transition-colors group"
                  >
                    <img
                      src={bundle.thumbnail}
                      alt={bundle.title}
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover shrink-0 bg-slate-900 border border-slate-200"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1 group-hover:text-red-600 transition-colors">
                        {bundle.title}
                      </h4>
                      <div className="flex items-center gap-2 mt-0.5 sm:mt-1">
                        <span className="text-[10px] font-bold text-red-800 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-md">
                          {bundle.unitLabel || `${bundle.reelCount}+ Reels`}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-slate-950">
                          ₹{bundle.personalPrice || 49}
                        </span>
                        {bundle.personalOriginalPrice && (
                          <span className="text-[10px] sm:text-[11px] text-slate-400 line-through">
                            ₹{bundle.personalOriginalPrice}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}

                {searchResults.length === 0 && (
                  <div className="py-6 sm:py-8 text-center text-xs text-slate-500 space-y-1">
                    <p className="font-bold text-slate-700">No matching bundles found</p>
                    <p className="text-[11px] text-slate-400">Try searching AI, Horror, Gym, Premanand, Cartoon, Car</p>
                  </div>
                )}
              </div>

              {searchResults.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleSearchSubmit()}
                  className="w-full py-2.5 sm:py-3 bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white text-xs sm:text-sm font-black text-center block transition-all cursor-pointer"
                >
                  View all {searchResults.length} results in Shop &rarr;
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-[11px] sm:text-xs font-bold text-zinc-600 shrink-0 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-red-600" />
              <span>Popular:</span>
            </span>
            {POPULAR_SEARCH_TAGS.map((tag) => {
              const isActive = searchTerm.toLowerCase().trim() === tag.query.toLowerCase();
              return (
                <button
                  key={tag.query}
                  type="button"
                  onClick={() => handlePopularTagClick(tag.query)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-red-600 text-white border border-red-600 shadow-xs'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-700 hover:bg-red-50/70 hover:border-red-300 hover:text-red-600'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-row items-center justify-between gap-2 bg-white p-3 sm:px-5 rounded-lg border border-zinc-200 shadow-2xs">
          <div className="flex items-center gap-2 truncate">
            <span className="text-[11px] sm:text-[13px] font-bold text-zinc-700 truncate">
              Showing {filteredBundles.length > 0 ? (safePage - 1) * ITEMS_PER_PAGE + 1 : 0}–
              {Math.min(safePage * ITEMS_PER_PAGE, filteredBundles.length)} of {filteredBundles.length} bundles
            </span>
            {searchTerm && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-red-50 text-red-800 border border-red-200">
                <span>&ldquo;{searchTerm}&rdquo;</span>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="hover:text-red-600"
                  aria-label="Remove search"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="text-[11px] sm:text-xs font-bold text-zinc-500 hidden sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-md border border-zinc-200 text-xs font-bold text-zinc-800 bg-white focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
            >
              <option value="popular">Popular</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="reels">Largest Reel Count</option>
            </select>
          </div>
        </div>

        {paginatedBundles.length === 0 && (
          <div className="py-16 text-center bg-white rounded-xl border border-zinc-200 p-8 space-y-3">
            <div className="w-12 h-12 rounded-lg bg-red-50 text-red-700 border border-red-200 flex items-center justify-center mx-auto text-xl">
              🔍
            </div>
            <h3 className="font-display text-lg font-bold text-zinc-950">
              {searchTerm ? `No bundles found for "${searchTerm}"` : 'No bundles found'}
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Try searching with another keyword like AI, Horror, Gym, Premanand, Cartoon, or Cars.
            </p>
            <button
              onClick={handleClearSearch}
              className="vz-btn-red px-5 py-2.5 text-xs cursor-pointer"
            >
              Show All Bundles
            </button>
          </div>
        )}

        {/* Product Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {paginatedBundles.map((bundle) => {
            const origPrice = bundle.personalOriginalPrice || 499;
            const currPrice = bundle.personalPrice || 99;
            const discount =
              origPrice > currPrice
                ? Math.round(((origPrice - currPrice) / origPrice) * 100)
                : 80;

            const isBestSelling =
              (Array.isArray(bundle.tags) && bundle.tags.includes('BEST SELLING')) ||
              bundle.id === 'rb-premanand-1000';
            const isTrending =
              (Array.isArray(bundle.tags) && bundle.tags.includes('TRENDING')) ||
              bundle.isTrending;

            return (
              <div
                key={bundle.id}
                className="vz-card flex flex-col overflow-hidden group"
              >
                <Link
                  href={`/product/${bundle.slug}`}
                  prefetch={false}
                  onClick={() => {
                    handleShopResultClick(bundle, 'grid');
                    track('select_item', {
                      item_list_name: searchTerm ? `Search: ${searchTerm}` : 'Shop All Bundles',
                      items: [
                        {
                          item_id: bundle.id,
                          item_name: bundle.title,
                          item_category: bundle.category,
                          price: Number(bundle.personalPrice || 49),
                        },
                      ],
                    });
                  }}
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
                      isBestSelling
                        ? 'bg-red-600 text-white'
                        : isTrending
                        ? 'bg-zinc-950 text-red-400 border border-red-500/40'
                        : 'bg-red-600 text-white'
                    }`}
                  >
                    {isBestSelling ? 'BEST SELLER' : isTrending ? 'TRENDING' : 'HOT'}
                  </span>

                  <span className="absolute bottom-1.5 right-1.5 sm:bottom-2.5 sm:right-2.5 px-1.5 py-0.5 sm:px-2 rounded text-[9px] sm:text-[10px] font-bold bg-zinc-950/90 text-white border border-white/15 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{bundle.specBadge || getCardResolutionBadge(bundle.resolution)}</span>
                  </span>
                </Link>

                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between space-y-2.5 sm:space-y-3.5">
                  <div className="space-y-1.5 sm:space-y-2">
                    <Link
                      href={`/product/${bundle.slug}`}
                      prefetch={false}
                      onClick={() => {
                        handleShopResultClick(bundle, 'grid');
                        track('select_item', {
                          item_list_name: searchTerm ? `Search: ${searchTerm}` : 'Shop All Bundles',
                          items: [
                            {
                              item_id: bundle.id,
                              item_name: bundle.title,
                              item_category: bundle.category,
                              price: Number(bundle.personalPrice || 49),
                            },
                          ],
                        });
                      }}
                    >
                      <h2 className="font-display font-bold text-xs sm:text-[14.5px] text-zinc-950 hover:text-red-600 transition-colors line-clamp-2 leading-snug min-h-[32px] sm:min-h-[40px]">
                        {bundle.title}
                      </h2>
                    </Link>

                    <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                      <span className="px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-bold bg-red-50 text-red-700 border border-red-200/70">
                        {bundle.unitLabel || `${bundle.reelCount}+ Reels`}
                      </span>
                      <span className="px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-semibold bg-zinc-100 text-zinc-600 flex items-center gap-0.5">
                        <Film className="w-2.5 h-2.5" />
                        <span>{bundle.formatLabel || 'MP4'}</span>
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-zinc-100 space-y-2 sm:space-y-2.5">
                    <div className="flex items-baseline justify-between gap-1 flex-wrap">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[10px] sm:text-xs text-zinc-400 line-through font-medium">
                          ₹{bundle.personalOriginalPrice}.00
                        </span>
                        <span className="font-display text-sm sm:text-lg font-bold text-zinc-950">
                          ₹{bundle.personalPrice}.00
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {discount}% OFF
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => addToCart(bundle, 'personal')}
                        className="vz-btn-outline p-2 sm:p-2.5 text-zinc-700 hover:text-red-600 shrink-0 flex items-center justify-center cursor-pointer"
                        aria-label="Add to cart"
                        title="Add to cart"
                      >
                        <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleShopResultClick(bundle, 'grid');
                          buyNow(bundle, 'personal');
                        }}
                        className="flex-1 vz-btn-red py-2 sm:py-2.5 px-2 sm:px-4 text-[11px] sm:text-xs flex items-center justify-center cursor-pointer"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Crawlable Server-Side Pagination */}
        {totalPages > 1 && (
          <nav aria-label="Shop pagination" className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-6">
            {safePage > 1 ? (
              <Link
                href={buildShopHref(safePage - 1)}
                scroll={true}
                rel="prev"
                onClick={() => setCurrentPage(safePage - 1)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 bg-white text-slate-700 flex items-center justify-center text-xs font-bold hover:bg-slate-50 transition-colors"
                aria-label="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 bg-white text-slate-300 flex items-center justify-center text-xs font-bold cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </span>
            )}

            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              const isVisible =
                pageNum === 1 ||
                pageNum === totalPages ||
                (pageNum >= safePage - 1 && pageNum <= safePage + 1);
              const isActive = pageNum === safePage;

              if (isVisible) {
                return (
                  <Link
                    key={pageNum}
                    href={buildShopHref(pageNum)}
                    scroll={true}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-xs font-black flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-red-600 text-white border border-red-500 shadow-sm'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pageNum}
                  </Link>
                );
              }

              if (pageNum === safePage - 2 || pageNum === safePage + 2) {
                return (
                  <span key={`ellipsis-${pageNum}`} className="text-slate-400 text-xs px-1">
                    ...
                  </span>
                );
              }

              // Keep sequential links crawlable without visual clutter
              return (
                <Link
                  key={pageNum}
                  href={buildShopHref(pageNum)}
                  className="sr-only"
                >
                  Page {pageNum}
                </Link>
              );
            })}

            {safePage < totalPages ? (
              <Link
                href={buildShopHref(safePage + 1)}
                scroll={true}
                rel="next"
                onClick={() => setCurrentPage(safePage + 1)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 bg-white text-slate-700 flex items-center justify-center text-xs font-bold hover:bg-slate-50 transition-colors"
                aria-label="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 bg-white text-slate-300 flex items-center justify-center text-xs font-bold cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </span>
            )}
          </nav>
        )}

        {/* 3 Trust / Value Cards */}
        <div className="rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-6 shadow-sm space-y-3.5 mt-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 border border-red-200/60 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 fill-red-500/20" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-950">Instant Access</h3>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Get Google Drive files immediately after payment</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-950">High Quality</h3>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Curated 1080P Full HD watermark-free digital content</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-950">Regular Updates</h3>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium">New bundles added regularly with lifetime access</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
