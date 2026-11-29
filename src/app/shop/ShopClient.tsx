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
import { fetchCustomProducts, getAllCatalogBundles, getLocalCustomProductsSync } from '@/lib/customProducts';
import { filterBundlesByQuery } from '@/lib/search';
import { track } from '@/lib/analytics';
import { optimizeImageUrl } from '@/lib/imageOptimized';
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
  const { addToCart, buyNow } = useCart();

  const handleParamsSync = React.useCallback(
    (next: {
      query: string;
      page: number;
      sort: 'popular' | 'price-low' | 'price-high' | 'reels';
    }) => {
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
        if (res && res.length > 0) {
          setAllBundles(getAllCatalogBundles(res, BUNDLE_PRODUCTS));
        }
      })
      .catch(() => {});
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

  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    setCurrentPage(1);
    setIsDropdownOpen(Boolean(val.trim()));
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsDropdownOpen(false);
    const q = searchTerm.trim();
    if (q) {
      track('search', { search_term: q });
    }
    if (typeof window !== 'undefined') {
      window.location.href = q ? `/shop?s=${encodeURIComponent(q)}` : '/shop';
    }
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setIsDropdownOpen(false);
    if (typeof window !== 'undefined') {
      window.location.href = '/shop';
    }
  };

  const handlePopularTagClick = (tagQuery: string) => {
    setIsDropdownOpen(false);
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
          <div>
            <h1 className="text-2xl sm:text-4xl font-black text-slate-950 tracking-tight">
              All Reels Bundles
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5 sm:mt-1">
              Search and find high-quality viral reels bundles ready to download and publish.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:py-2.5 sm:px-4 shadow-sm flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-red-50 text-red-600 border border-red-200/60 flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-red-500/20" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-base font-black text-slate-950 leading-tight truncate">
                  {allBundles.length}
                </div>
                <div className="text-[9px] sm:text-[11px] font-semibold text-slate-500 truncate">
                  Total Bundles
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:py-2.5 sm:px-4 shadow-sm flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-red-50 text-red-600 border border-red-200/60 flex items-center justify-center shrink-0">
                <HardDrive className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-base font-black text-slate-950 leading-tight truncate">
                  Google Drive
                </div>
                <div className="text-[9px] sm:text-[11px] font-semibold text-slate-500 truncate">
                  Instant Access
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:py-2.5 sm:px-4 shadow-sm flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-red-50 text-red-600 border border-red-200/60 flex items-center justify-center shrink-0">
                <IndianRupee className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-base font-black text-slate-950 leading-tight truncate">
                  ₹49.00
                </div>
                <div className="text-[9px] sm:text-[11px] font-semibold text-slate-500 truncate">
                  Starting from
                </div>
              </div>
            </div>
          </div>
        </div>

        <FreeBundleOfferBanner variant="home" />

        {/* PROMINENT SEARCH BAR */}
        <div ref={shopSearchRef} className="relative rounded-3xl bg-white border border-slate-200/90 p-3.5 sm:p-6 shadow-sm space-y-3.5 z-30">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <div className="absolute inset-y-0 left-0 pl-3.5 sm:pl-5 flex items-center pointer-events-none text-red-600">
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
              className="w-full pl-10 sm:pl-13 pr-28 sm:pr-36 py-3 sm:py-3.5 rounded-2xl bg-slate-50/70 border-2 border-slate-200 focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-500/10 text-xs sm:text-base font-bold text-slate-950 placeholder:text-slate-400 focus:outline-none shadow-sm transition-all"
            />

            <div className="absolute inset-y-0 right-1.5 sm:right-2 flex items-center gap-1 sm:gap-1.5">
              {searchTerm ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              ) : null}

              <button
                type="submit"
                className="px-3.5 sm:px-5 py-2 sm:py-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white text-xs sm:text-sm font-black shadow-md shadow-red-500/20 hover:shadow-lg transition-all flex items-center gap-1.5 shrink-0 active:scale-95 cursor-pointer"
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
                    onClick={() => setIsDropdownOpen(false)}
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
                          {bundle.reelCount}+ Reels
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
            <span className="text-[11px] sm:text-xs font-extrabold text-slate-600 shrink-0 flex items-center gap-1">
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
                  className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-red-600 text-white border border-red-500 shadow-xs font-black'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-red-50/70 hover:border-red-300 hover:text-red-600'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-row items-center justify-between gap-2 bg-white p-3 sm:px-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center gap-2 truncate">
            <span className="text-[11px] sm:text-[13px] font-bold text-slate-700 truncate">
              Showing {filteredBundles.length > 0 ? (safePage - 1) * ITEMS_PER_PAGE + 1 : 0}–
              {Math.min(safePage * ITEMS_PER_PAGE, filteredBundles.length)} of {filteredBundles.length} bundles
            </span>
            {searchTerm && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-red-50 text-red-800 border border-red-200">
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
            <span className="text-[11px] sm:text-xs font-bold text-slate-500 hidden sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-red-500 shadow-2xs cursor-pointer"
            >
              <option value="popular">Popular</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="reels">Largest Reel Count</option>
            </select>
          </div>
        </div>

        {paginatedBundles.length === 0 && (
          <div className="py-16 text-center bg-white rounded-3xl border border-slate-200/90 p-8 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-700 border border-red-200/60 flex items-center justify-center mx-auto text-2xl">
              🔍
            </div>
            <h3 className="text-lg font-bold text-slate-950">
              {searchTerm ? `No bundles found for "${searchTerm}"` : 'No bundles found'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Try searching with another keyword like AI, Horror, Gym, Premanand, Cartoon, or Cars.
            </p>
            <button
              onClick={handleClearSearch}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white text-xs font-black hover:from-red-700 hover:to-rose-700 transition-colors shadow-sm cursor-pointer"
            >
              Show All Bundles
            </button>
          </div>
        )}

        {/* Product Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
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
                className="bg-white rounded-2xl sm:rounded-[24px] border border-slate-200/90 shadow-[0_2px_12px_rgba(15,23,42,0.03)] hover:shadow-[0_12px_28px_rgba(239,68,68,0.14)] hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden group"
              >
                <Link
                  href={`/product/${bundle.slug}`}
                  onClick={() =>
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
                    })
                  }
                  className="relative aspect-[4/3] overflow-hidden bg-slate-900 block"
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

                  <div className="absolute top-0 right-0 overflow-hidden w-20 h-20 sm:w-24 sm:h-24 pointer-events-none">
                    {isBestSelling ? (
                      <div className="absolute transform rotate-45 bg-gradient-to-r from-red-600 via-rose-600 to-red-600 text-white font-black text-[7px] sm:text-[8px] py-0.5 sm:py-1 right-[-34px] sm:right-[-32px] top-[14px] sm:top-[18px] w-[110px] sm:w-[120px] text-center shadow-md flex items-center justify-center gap-0.5">
                        <span>★</span>
                        <span>BEST SELLER</span>
                      </div>
                    ) : isTrending ? (
                      <div className="absolute transform rotate-45 bg-gradient-to-r from-slate-950 to-slate-900 text-red-400 border border-red-500/30 font-black text-[7px] sm:text-[8px] py-0.5 sm:py-1 right-[-34px] sm:right-[-32px] top-[14px] sm:top-[18px] w-[110px] sm:w-[120px] text-center shadow-md flex items-center justify-center gap-0.5">
                        <span>↗</span>
                        <span>TRENDING</span>
                      </div>
                    ) : (
                      <div className="absolute transform rotate-45 bg-gradient-to-r from-red-600 to-rose-600 text-white font-black text-[7.5px] sm:text-[9px] py-0.5 sm:py-1 right-[-34px] sm:right-[-32px] top-[14px] sm:top-[18px] w-[110px] sm:w-[120px] text-center shadow-md flex items-center justify-center gap-0.5">
                        <span>🔥</span>
                        <span>HOT</span>
                      </div>
                    )}
                  </div>

                  <span className="absolute bottom-1.5 right-1.5 sm:bottom-2.5 sm:right-2.5 px-1.5 py-0.5 sm:px-2 rounded-md text-[9px] sm:text-[10px] font-black bg-black/80 text-white backdrop-blur-md border border-white/20 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{String(bundle.resolution || '').includes('1080') ? '1080P' : 'HD'}</span>
                  </span>
                </Link>

                <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2 sm:space-y-3.5">
                  <div className="space-y-1.5 sm:space-y-2">
                    <Link
                      href={`/product/${bundle.slug}`}
                      onClick={() =>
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
                        })
                      }
                    >
                      <h2 className="font-extrabold text-xs sm:text-[14px] text-slate-900 hover:text-red-600 transition-colors line-clamp-2 leading-snug min-h-[32px] sm:min-h-[40px]">
                        {bundle.title}
                      </h2>
                    </Link>

                    <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                      <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-extrabold bg-red-50 text-red-800 border border-red-200/50">
                        {bundle.reelCount}+ Reels
                      </span>
                      <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold bg-slate-100 text-slate-600 flex items-center gap-0.5">
                        <Film className="w-2.5 h-2.5" />
                        <span>MP4</span>
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2 sm:space-y-2.5">
                    <div className="flex items-baseline justify-between gap-1 flex-wrap">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[10px] sm:text-xs text-slate-400 line-through font-semibold">
                          ₹{bundle.personalOriginalPrice}.00
                        </span>
                        <span className="text-sm sm:text-lg font-black text-slate-950">
                          ₹{bundle.personalPrice}.00
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {discount}% OFF
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => addToCart(bundle, 'personal')}
                        className="p-2 sm:p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-300 text-slate-700 hover:text-red-700 transition-colors shadow-2xs shrink-0 flex items-center justify-center active:scale-95 cursor-pointer"
                        aria-label="Add to cart"
                        title="Add to cart"
                      >
                        <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => buyNow(bundle, 'personal')}
                        className="flex-1 py-2 sm:py-2.5 px-2 sm:px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-[11px] sm:text-xs flex items-center justify-center shadow-md shadow-red-500/20 transition-all active:scale-95 cursor-pointer"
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
