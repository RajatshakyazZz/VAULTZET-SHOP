'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShoppingCart, Search, Menu, X, Play, ArrowRight, Sparkles } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { getAllCatalogBundles, getLocalCustomProductsSync, fetchCustomProducts } from '@/lib/customProducts';
import { filterBundlesByQuery } from '@/lib/search';
import { didLastCustomProductsFetchFail } from '@/lib/customProducts';
import { normalizeSearchQuery } from '@/lib/searchInsightsShared';
import {
  sendSearchClickNonBlocking,
  sendSearchEventNonBlocking,
  setSearchHandoff,
} from '@/lib/searchInsightsClient';
import { BundleProduct } from '@/types';

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { cartCount, setIsCartOpen } = useCart();
  const { settings } = useStoreSettings();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isResellerRoute, setIsResellerRoute] = useState(false);

  // Completely hide store header on reseller landing pages (/r/[slug])
  // or on reseller checkout/order-success flows
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isR = pathname?.startsWith('/r/') || pathname === '/r';
      const params = new URLSearchParams(window.location.search);
      const hasResellerParam = Boolean(
        params.get('r') ||
        params.get('reseller_slug') ||
        sessionStorage.getItem('vaultzet_reseller_slug')
      );
      const isResellerCheckoutOrSuccess =
        (pathname === '/checkout' || pathname === '/order-success') && hasResellerParam;
      const isKidsSheetCheckoutOrSuccess =
        (pathname === '/checkout' || pathname === '/order-success') &&
        (params.get('funnel') === 'kids-sheet' || params.get('product') === 'kids-sheet');
      setIsResellerRoute(isR || isResellerCheckoutOrSuccess || isKidsSheetCheckoutOrSuccess);
    }
  }, [pathname]);

  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;
  const searchSeqRef = useRef(0);
  const settledTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeHeaderSearchRef = useRef<{ normQuery: string; eventId: string } | null>(null);
  const [catalogStatus, setCatalogStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');

  // Catalog bundles for instant header autocomplete
  const [catalogBundles, setCatalogBundles] = useState<BundleProduct[]>(() => {
    return getAllCatalogBundles(getLocalCustomProductsSync(), BUNDLE_PRODUCTS);
  });

  // Load custom products from Firestore lazily on first search interaction instead of blocking initial page hydration
  const catalogLoadedRef = useRef(false);
  const ensureLiveCatalog = () => {
    if (catalogLoadedRef.current) return;
    catalogLoadedRef.current = true;
    setCatalogStatus('loading');
    fetchCustomProducts()
      .then((res) => {
        if (didLastCustomProductsFetchFail()) {
          setCatalogStatus('failed');
          return;
        }
        if (res && res.length > 0) {
          setCatalogBundles(getAllCatalogBundles(res, BUNDLE_PRODUCTS));
        }
        setCatalogStatus('ready');
      })
      .catch(() => {
        setCatalogStatus('failed');
      });
  };

  // Instant matching results for live autocomplete dropdown
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return filterBundlesByQuery(catalogBundles, searchQuery);
  }, [catalogBundles, searchQuery]);

  // Close desktop dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (desktopSearchRef.current && !desktopSearchRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync header search box with URL query when on /shop or when pathname changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const s = params.get('s') || params.get('q') || '';
      if (pathname === '/shop') {
        setSearchQuery(s);
      } else if (!s) {
        setSearchQuery('');
      }
    }
  }, [pathname]);

  // Listen to custom cross-component search sync event (e.g. from /shop page search bar)
  useEffect(() => {
    const handleVaultzetSearch = (e: Event) => {
      const customEvt = e as CustomEvent<string>;
      if (typeof customEvt.detail === 'string' && customEvt.detail !== searchQueryRef.current) {
        setSearchQuery(customEvt.detail);
      }
    };
    window.addEventListener('vaultzet:search', handleVaultzetSearch);
    return () => window.removeEventListener('vaultzet:search', handleVaultzetSearch);
  }, []);

  // Record settled live header search only after idle pause once catalog sync is ready
  useEffect(() => {
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }

    const isSearchOpen = isDropdownOpen || isMobileSearchOpen;
    const normQuery = normalizeSearchQuery(searchQuery);
    if (!isSearchOpen || !normQuery) return;
    if (catalogStatus !== 'ready') return;
    if (typeof window !== 'undefined' && (window as any).__vzSimulateSearchFailure) return;

    const seq = ++searchSeqRef.current;
    const count = searchResults.length;

    settledTimerRef.current = setTimeout(() => {
      if (searchSeqRef.current !== seq) return;
      if (normalizeSearchQuery(searchQueryRef.current) !== normQuery) return;
      if (activeHeaderSearchRef.current?.normQuery === normQuery) return;

      const res = sendSearchEventNonBlocking({
        query: normQuery,
        resultCount: count,
        surface: 'header',
        trigger: 'settled',
      });
      if (res.sent && res.eventId) {
        activeHeaderSearchRef.current = { normQuery, eventId: res.eventId };
      }
    }, 1200);

    return () => {
      if (settledTimerRef.current) {
        clearTimeout(settledTimerRef.current);
        settledTimerRef.current = null;
      }
    };
  }, [isDropdownOpen, isMobileSearchOpen, searchQuery, searchResults.length, catalogStatus]);

  // Real-time live search on every keystroke to power instant dropdown
  const handleSearchChange = (val: string) => {
    searchSeqRef.current += 1;
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }
    const nextNorm = normalizeSearchQuery(val);
    if (activeHeaderSearchRef.current && activeHeaderSearchRef.current.normQuery !== nextNorm) {
      activeHeaderSearchRef.current = null;
    }
    ensureLiveCatalog();
    setSearchQuery(val);
    setIsDropdownOpen(Boolean(val.trim()));
  };

  const handleClearSearch = () => {
    searchSeqRef.current += 1;
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }
    activeHeaderSearchRef.current = null;
    setSearchQuery('');
    setIsDropdownOpen(false);
  };

  const handleHeaderSuggestionClick = (bundle: BundleProduct) => {
    setIsDropdownOpen(false);
    setIsMobileSearchOpen(false);
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }
    if (catalogStatus === 'failed') return;
    if (typeof window !== 'undefined' && (window as any).__vzSimulateSearchFailure) return;

    const normQuery = normalizeSearchQuery(searchQueryRef.current);
    if (!normQuery) return;

    let eventId =
      activeHeaderSearchRef.current?.normQuery === normQuery
        ? activeHeaderSearchRef.current.eventId
        : null;

    if (!eventId) {
      const res = sendSearchEventNonBlocking({
        query: normQuery,
        resultCount: searchResults.length,
        surface: 'header',
        trigger: 'suggestion',
      });
      if (res.sent && res.eventId) {
        eventId = res.eventId;
        activeHeaderSearchRef.current = { normQuery, eventId };
      }
    }

    if (eventId) {
      sendSearchClickNonBlocking({
        searchEventId: eventId,
        productId: bundle.id,
        productSlug: bundle.slug,
      });
    }
  };

  const handleViewAllResults = () => {
    if (settledTimerRef.current) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = null;
    }
    setIsDropdownOpen(false);
    setIsMobileSearchOpen(false);
    setIsMobileMenuOpen(false);
    const q = searchQuery.trim();
    const normQuery = normalizeSearchQuery(q);
    if (normQuery) {
      const activeMatch = activeHeaderSearchRef.current?.normQuery === normQuery;
      setSearchHandoff({
        normQuery,
        eventId: activeMatch ? activeHeaderSearchRef.current!.eventId : null,
        alreadyLogged: activeMatch,
        explicitSubmit: true,
        ts: Date.now(),
      });
    }
    if (typeof window !== 'undefined') {
      window.location.href = q ? `/shop?s=${encodeURIComponent(q)}` : '/shop';
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleViewAllResults();
  };

  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Shop', href: '/shop' },
    { name: 'Reels Feed', href: '/reels' },
    { name: 'Blog', href: '/blog' },
    { name: 'Resell & Earn', href: '/earn' },
    { name: 'My Orders', href: '/my-order' },
    { name: 'About Us', href: '/about-us' },
  ];

  // Hide header on full-screen reels page, standalone funnels (/ebook, /kids-sheet, /store-build), or reseller pages
  if (
    pathname?.startsWith('/reels') ||
    pathname?.startsWith('/ebook') ||
    pathname?.startsWith('/100-non-negotiable-rules-for-men') ||
    pathname?.startsWith('/kids-sheet') ||
    pathname?.startsWith('/store-build') ||
    pathname?.startsWith('/3d-tech-explainer') ||
    pathname?.includes('/product/3d-tech-explainer') ||
    pathname?.startsWith('/r/') ||
    pathname === '/r' ||
    isResellerRoute
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[68px] sm:h-[78px] gap-2 sm:gap-3">
          
          {/* Dynamic Brand Logo synced with Admin Panel */}
          <Link href="/" prefetch={false} className="flex items-center gap-2 sm:gap-2.5 group min-w-0 flex-1 md:flex-none md:shrink-0">
            <div className="w-9 h-9 rounded-[8px] bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <img
                src="/logo.webp"
                alt="Vaultzet Store Logo"
                width={40}
                height={36}
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-display font-bold text-[15px] sm:text-[18px] text-zinc-950 tracking-tight leading-tight whitespace-nowrap">
                {settings.storeName}
                <span className="text-red-600">.</span>
              </span>
              <span className="text-[9px] sm:text-[11px] font-medium text-zinc-500 tracking-tight whitespace-nowrap">
                {settings.tagline}
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-7">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  prefetch={false}
                  className={`text-[13.5px] transition-colors relative py-1 ${
                    isActive ? 'text-zinc-950 font-bold' : 'text-zinc-500 font-semibold hover:text-red-600'
                  }`}
                >
                  {link.name}
                  {isActive && (
                    <span className="absolute -bottom-1 left-0 right-0 h-[2.5px] bg-red-600 rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Tools */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Desktop Search Box */}
            <div ref={desktopSearchRef} className="relative hidden sm:block">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center bg-zinc-50 hover:bg-white focus-within:bg-white border border-zinc-200 rounded-md pl-3 pr-2 py-0.5 focus-within:ring-2 focus-within:ring-red-500/15 focus-within:border-red-500 transition-all"
              >
                <Search className="w-4 h-4 text-red-600 shrink-0" />
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck="false"
                  aria-label="Search bundles"
                  placeholder="Search bundles..."
                  value={searchQuery}
                  onFocus={() => {
                    ensureLiveCatalog();
                    if (searchQuery.trim()) setIsDropdownOpen(true);
                  }}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="w-44 lg:w-52 py-1.5 px-2 bg-transparent text-[13px] font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </form>

              {/* Instant Dropdown Results for Desktop */}
              {isDropdownOpen && searchQuery.trim() && (
                <div className="absolute top-full right-0 mt-2 w-80 lg:w-96 bg-white rounded-lg shadow-2xl border border-zinc-200 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="p-2.5 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-red-600 uppercase tracking-wider flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-red-600" />
                      <span>{searchResults.length} Bundle{searchResults.length !== 1 ? 's' : ''} Found</span>
                    </span>
                    {searchResults.length > 0 && (
                      <span className="text-[10px] text-zinc-400 font-medium">Click to open</span>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 p-1">
                    {searchResults.slice(0, 5).map((bundle) => (
                      <Link
                        key={bundle.id}
                        href={`/product/${bundle.slug}`}
                        prefetch={false}
                        onClick={() => handleHeaderSuggestionClick(bundle)}
                        className="flex items-center gap-3 p-2 rounded-md hover:bg-red-50/70 transition-colors group"
                      >
                        <img
                          src={bundle.thumbnail}
                          alt={bundle.title}
                          className="w-11 h-11 rounded-md object-cover shrink-0 bg-zinc-900 border border-zinc-200"
                        />
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-zinc-950 line-clamp-1 group-hover:text-red-600 transition-colors">
                            {bundle.title}
                          </h4>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200/70 px-1.5 py-0.5 rounded">
                              {bundle.unitLabel || `${bundle.reelCount}+ Reels`}
                            </span>
                            <span className="text-xs font-black text-zinc-950">
                              ₹{bundle.personalPrice || 49}
                            </span>
                            {bundle.personalOriginalPrice && (
                              <span className="text-[10px] text-zinc-400 line-through">
                                ₹{bundle.personalOriginalPrice}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))}

                    {searchResults.length === 0 && (
                      <div className="py-6 text-center text-xs text-zinc-500 space-y-1">
                        <p className="font-semibold text-zinc-700">No matching bundles</p>
                        <p className="text-[11px] text-zinc-400">Try AI, Horror, Gym, Premanand, Car</p>
                      </div>
                    )}
                  </div>

                  {searchResults.length > 0 && (
                    <button
                      type="button"
                      onClick={handleViewAllResults}
                      className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold text-center block transition-colors"
                    >
                      View all {searchResults.length} results in Shop &rarr;
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Search Button */}
            <button
              type="button"
              onClick={() => {
                setIsMobileSearchOpen(!isMobileSearchOpen);
                if (isMobileMenuOpen) setIsMobileMenuOpen(false);
              }}
              aria-label="Search"
              className="sm:hidden w-9 h-9 rounded-md bg-white text-zinc-900 border border-zinc-200 flex items-center justify-center hover:border-red-400 transition-colors shrink-0"
            >
              <Search className="w-4 h-4 text-red-600" />
            </button>

            {/* Mobile Cart Button */}
            <Link
              href="/cart"
              prefetch={false}
              className="sm:hidden px-2.5 h-9 rounded-md bg-zinc-950 text-white border border-zinc-900 flex items-center gap-1.5 hover:bg-zinc-800 transition-colors text-xs font-bold relative shrink-0"
              aria-label="Cart"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-red-400" />
              <span>Cart</span>
              {cartCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-red-600 text-[9px] font-black text-white flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Desktop Cart Button (Tactile Editorial Style) */}
            <Link
              href="/cart"
              prefetch={false}
              className="hidden sm:flex items-center gap-2 px-4 py-2 vz-btn-outline text-xs group"
              aria-label="Cart"
            >
              <div className="relative">
                <ShoppingCart className="w-4 h-4 text-red-600 group-hover:scale-110 transition-transform" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2.5 w-4 h-4 rounded-full bg-red-600 text-[10px] font-black text-white flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </div>
              <span>Cart</span>
            </Link>

            {/* Mobile menu toggle */}
            <button
              onClick={() => {
                setIsMobileMenuOpen(!isMobileMenuOpen);
                if (isMobileSearchOpen) setIsMobileSearchOpen(false);
              }}
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
              className="md:hidden px-2.5 h-9 rounded-md border border-zinc-200 bg-white text-zinc-900 flex items-center gap-1.5 hover:border-zinc-300 text-xs font-bold shrink-0"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Mobile Search Dropdown Bar */}
        {isMobileSearchOpen && (
          <div className="sm:hidden border-t border-zinc-100 bg-white py-2.5 px-1 animate-in fade-in duration-150">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center bg-zinc-50 border border-zinc-200 rounded-md pl-3 pr-2 py-0.5 focus-within:bg-white focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-500/15"
            >
              <Search className="w-4 h-4 text-red-600 shrink-0" />
              <input
                type="text"
                autoFocus
                autoComplete="off"
                spellCheck="false"
                onFocus={ensureLiveCatalog}
                placeholder="Type to search bundles instantly..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full py-1.5 px-2 bg-transparent text-xs font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="p-1 rounded-md text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <div className="w-7 h-7 rounded-md bg-red-600 text-white flex items-center justify-center shrink-0">
                  <Search className="w-3 h-3" />
                </div>
              )}
            </form>

            {searchQuery.trim() && (
              <div className="mt-2.5 bg-white rounded-lg border border-zinc-200 shadow-lg overflow-hidden animate-in fade-in duration-150">
                <div className="p-2 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between text-[11px] font-bold text-red-600">
                  <span>
                    {searchResults.length} Bundle{searchResults.length !== 1 ? 's' : ''} Found
                  </span>
                  {searchResults.length > 0 && (
                    <button
                      type="button"
                      onClick={handleViewAllResults}
                      className="text-[10px] text-red-600 underline font-extrabold"
                    >
                      See All in Shop &rarr;
                    </button>
                  )}
                </div>

                <div className="max-h-64 overflow-y-auto divide-y divide-zinc-100 p-1">
                  {searchResults.slice(0, 5).map((bundle) => (
                    <Link
                      key={bundle.id}
                      href={`/product/${bundle.slug}`}
                      prefetch={false}
                      onClick={() => handleHeaderSuggestionClick(bundle)}
                      className="flex items-center gap-2.5 p-2 rounded-md active:bg-red-50 transition-colors"
                    >
                      <img
                        src={bundle.thumbnail}
                        alt={bundle.title}
                        className="w-10 h-10 rounded-md object-cover shrink-0 bg-zinc-900 border border-zinc-200"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-zinc-950 line-clamp-1">
                          {bundle.title}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[9px] font-bold text-red-700 bg-red-50 px-1 py-0.5 rounded">
                            {bundle.unitLabel || `${bundle.reelCount}+ Reels`}
                          </span>
                          <span className="text-xs font-black text-zinc-950">
                            ₹{bundle.personalPrice || 49}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}

                  {searchResults.length === 0 && (
                    <div className="py-4 text-center text-xs text-zinc-500">
                      No bundles found. Try AI, Horror, Gym, Premanand...
                    </div>
                  )}
                </div>

                {searchResults.length > 0 && (
                  <button
                    type="button"
                    onClick={handleViewAllResults}
                    className="w-full py-2 bg-red-600 text-white text-xs font-bold text-center block"
                  >
                    View all {searchResults.length} results in Shop &rarr;
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Mobile menu dropdown */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-zinc-100 bg-white px-4 py-4 space-y-3">
            <div className="space-y-1">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  prefetch={false}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block px-3.5 py-2.5 rounded-md text-[15px] font-bold text-zinc-900 hover:bg-red-50 active:bg-red-100"
                >
                  {link.name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
