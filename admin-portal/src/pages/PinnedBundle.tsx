import React, { useEffect, useMemo, useState } from 'react';
import {
  Pin,
  Search,
  Save,
  Monitor,
  Smartphone,
  ArrowRight,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';

interface PinnedBundleConfig {
  enabled: boolean;
  productSlug: string;
  badgeLabel: string;
  headlineTitle: string;
  headlineSubtitle: string;
  displayPrice: number;
  ctaText: string;
  customHref: string;
}

interface CatalogProductOption {
  id: string;
  slug: string;
  title: string;
  category: string;
  price: number;
  originalPrice: number;
  thumbnail: string;
  reelCount: number;
  resolution: string;
}

const BADGE_PRESETS = ['VIP DROP', 'HOT DEAL', 'BESTSELLER', 'LIMITED', 'NEW DROP', 'TRENDING'];

const EMPTY_PIN: PinnedBundleConfig = {
  enabled: true,
  productSlug: '',
  badgeLabel: 'VIP DROP',
  headlineTitle: '',
  headlineSubtitle: 'Ready to Upload 1080P Full HD Pack',
  displayPrice: 99,
  ctaText: 'Get Now',
  customHref: '',
};

export default function PinnedBundle() {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [searchQuery, setSearchQuery] = useState('');

  const [products, setProducts] = useState<CatalogProductOption[]>([]);
  const [savedConfig, setSavedConfig] = useState<PinnedBundleConfig>(EMPTY_PIN);
  const [draft, setDraft] = useState<PinnedBundleConfig>(EMPTY_PIN);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/growth-suite/pinned-bundle`, {
          headers: portalApi.getAdminHeaders(),
          cache: 'no-store',
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || 'Could not load pinned banner settings.');
        }
        setProducts(Array.isArray(data.products) ? data.products : []);
        if (data.pinnedBundle) {
          const loaded: PinnedBundleConfig = { ...EMPTY_PIN, ...data.pinnedBundle };
          setSavedConfig(loaded);
          setDraft(loaded);
        }
      } catch (err: any) {
        if (active) error('Load Failed', err?.message || 'Unable to fetch pinned banner.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [error]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedConfig),
    [draft, savedConfig]
  );

  const selectedProduct = useMemo(
    () => products.find((p) => p.slug === draft.productSlug) || null,
    [products, draft.productSlug]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 30);
    return products
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [products, searchQuery]);

  const handleSelectProduct = (prod: CatalogProductOption) => {
    setDraft((prev) => ({
      ...prev,
      enabled: true,
      productSlug: prod.slug,
      headlineTitle: prod.title,
      headlineSubtitle:
        prod.reelCount > 0
          ? `${prod.reelCount}+ Ready-to-Post ${prod.resolution || '1080P'} Pack`
          : prod.resolution || 'Instant Google Drive Access',
      displayPrice: Number(prod.price || 99),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/growth-suite/pinned-bundle`, {
        method: 'POST',
        headers: portalApi.getAdminHeaders(),
        body: JSON.stringify({ pinnedBundle: draft }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to save pinned VIP banner.');
      }
      const next = { ...EMPTY_PIN, ...(data.pinnedBundle || draft) };
      setSavedConfig(next);
      setDraft(next);
      success('Pinned VIP Banner Published', 'Live homepage banner updated & cache revalidated.');
    } catch (err: any) {
      error('Save Failed', err?.message || 'Could not publish pinned banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpin = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/growth-suite/pinned-bundle`, {
        method: 'POST',
        headers: portalApi.getAdminHeaders(),
        body: JSON.stringify({ unpin: true }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to unpin banner.');
      }
      const next: PinnedBundleConfig = { ...EMPTY_PIN, enabled: false, productSlug: '', headlineTitle: '' };
      setSavedConfig(next);
      setDraft(next);
      success('Banner Unpinned', 'Homepage VIP announcement bar is now disabled.');
    } catch (err: any) {
      error('Unpin Failed', err?.message || 'Could not unpin banner.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-7 h-7 text-red-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-zinc-950 tracking-tight flex items-center gap-2">
            <Pin className="w-6 h-6 text-red-600" />
            Pinned VIP Banner Manager
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Strictly <strong>1 featured bundle</strong> pinned at the top of the Vaultzet homepage at a time.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
              isDirty
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            {isDirty ? (
              <>
                <AlertCircle className="w-3.5 h-3.5" />
                Unsaved draft preview
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Matching live homepage
              </>
            )}
          </span>
          <button
            type="button"
            onClick={handleUnpin}
            disabled={saving}
            className="px-3.5 py-2 rounded-md border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Unpin
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save & Publish Live
          </button>
        </div>
      </div>

      {/* Live Replica Preview */}
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-black text-zinc-800">
            <Sparkles className="w-4 h-4 text-red-600" />
            Live Homepage Replica Preview
          </div>
          <div className="inline-flex rounded-md border border-zinc-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setPreviewMode('desktop')}
              className={`px-3 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
                previewMode === 'desktop' ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('mobile')}
              className={`px-3 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
                previewMode === 'mobile' ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile
            </button>
          </div>
        </div>

        <div
          className={`mx-auto rounded-lg border border-zinc-200 bg-white shadow-sm overflow-hidden transition-all ${
            previewMode === 'mobile' ? 'max-w-[390px]' : 'w-full'
          }`}
        >
          {/* Replica Vaultzet Navbar */}
          <div className="px-4 py-2.5 border-b border-zinc-200 flex items-center justify-between gap-2 bg-white">
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="Vaultzet" className="w-6 h-6 rounded object-cover border border-zinc-200" />
              <span className="text-xs font-black text-zinc-950">Vaultzet Store<span className="text-red-600">.</span></span>
            </div>
            {previewMode === 'desktop' && (
              <div className="flex items-center gap-4 text-[11px] font-semibold text-zinc-500">
                <span className="text-zinc-950 border-b-2 border-red-600 pb-0.5">Home</span>
                <span>Shop</span>
                <span>Reels Feed</span>
                <span>Blog</span>
                <span>My Orders</span>
              </div>
            )}
            <span className="px-2.5 py-1 rounded border border-zinc-200 text-[10px] font-bold text-zinc-700">Cart</span>
          </div>

          {/* Replica Pinned VIP Banner */}
          <div className="p-3 bg-white">
            {draft.enabled && (draft.headlineTitle || draft.productSlug) ? (
              <div className="w-full flex items-center justify-between gap-2 p-2.5 sm:px-4 rounded-lg bg-zinc-950 text-white border border-zinc-800 overflow-hidden">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wider shrink-0 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse inline-block" />
                    {draft.badgeLabel || 'HOT'}
                  </span>
                  <span className="text-xs font-bold truncate">
                    <strong className="text-amber-300">{draft.headlineTitle || 'Pinned Bundle'}</strong>
                    {draft.headlineSubtitle ? ` — ${draft.headlineSubtitle}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs sm:text-sm font-black text-amber-300">
                    ₹{Number(draft.displayPrice || 0)}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-red-600 text-white font-bold text-[11px] inline-flex items-center gap-1">
                    <span>{draft.ctaText || 'Get Now'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-dashed border-zinc-300 text-center text-xs font-medium text-zinc-500">
                Banner is currently hidden on the live homepage. Enable toggle & select a bundle below.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Fields */}
        <div className="lg:col-span-7 p-5 sm:p-6 rounded-xl bg-white border border-zinc-200 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
            <div>
              <h2 className="text-sm font-black text-zinc-950">Banner Content & State</h2>
              <p className="text-[11px] text-zinc-500">Changes update the live preview immediately.</p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="w-4 h-4 accent-red-600"
              />
              <span className="text-xs font-bold text-zinc-900">
                {draft.enabled ? 'Banner ON' : 'Banner OFF'}
              </span>
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-700 block">Badge Label (Quick Presets)</label>
            <div className="flex flex-wrap gap-1.5 mb-1.5">
              {BADGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDraft({ ...draft, badgeLabel: preset })}
                  className={`px-2.5 py-1 rounded text-[10px] font-extrabold uppercase tracking-wider border transition-colors ${
                    draft.badgeLabel === preset
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-red-400'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={draft.badgeLabel}
              onChange={(e) => setDraft({ ...draft, badgeLabel: e.target.value })}
              placeholder="VIP DROP"
              className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Main Title</label>
            <input
              type="text"
              value={draft.headlineTitle}
              onChange={(e) => setDraft({ ...draft, headlineTitle: e.target.value })}
              placeholder="e.g. GTA 6 Viral Reels Bundle (2000+)"
              className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Subtitle</label>
            <input
              type="text"
              value={draft.headlineSubtitle}
              onChange={(e) => setDraft({ ...draft, headlineSubtitle: e.target.value })}
              placeholder="e.g. Ready to Upload 1080P Full HD Pack"
              className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-zinc-700">Display Price (₹)</label>
                {selectedProduct && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, displayPrice: selectedProduct.price })}
                    className="text-[10px] font-bold text-red-600 hover:underline"
                  >
                    Use product price (₹{selectedProduct.price})
                  </button>
                )}
              </div>
              <input
                type="number"
                min={0}
                value={draft.displayPrice}
                onChange={(e) => setDraft({ ...draft, displayPrice: Number(e.target.value || 0) })}
                className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-red-600/20"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700 block">CTA Button Label</label>
              <input
                type="text"
                value={draft.ctaText}
                onChange={(e) => setDraft({ ...draft, ctaText: e.target.value })}
                placeholder="Get Now"
                className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-600/20"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Custom Link Override (Optional)</label>
            <input
              type="text"
              value={draft.customHref}
              onChange={(e) => setDraft({ ...draft, customHref: e.target.value })}
              placeholder={draft.productSlug ? `/product/${draft.productSlug}` : '/shop'}
              className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>
        </div>

        {/* Searchable Product Picker */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-white border border-zinc-200 space-y-3">
          <div>
            <h2 className="text-sm font-black text-zinc-950">Pick Bundle to Pin</h2>
            <p className="text-[11px] text-zinc-500">Selecting a new bundle automatically replaces the previous pin.</p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, category, or slug..."
              className="w-full pl-9 pr-3 py-2 rounded-md border border-zinc-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>
          <div className="max-h-[380px] overflow-y-auto space-y-1.5 pr-1">
            {filteredProducts.map((prod) => {
              const isSelected = draft.productSlug === prod.slug;
              return (
                <button
                  key={prod.slug}
                  type="button"
                  onClick={() => handleSelectProduct(prod)}
                  className={`w-full text-left p-2.5 rounded-lg border flex items-center gap-3 transition-all ${
                    isSelected
                      ? 'bg-red-50 border-red-400'
                      : 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200'
                  }`}
                >
                  <img
                    src={prod.thumbnail || '/logo.png'}
                    alt={prod.title}
                    className="w-11 h-11 rounded object-cover border border-zinc-200 shrink-0 bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-zinc-900 truncate">{prod.title}</div>
                    <div className="text-[10px] text-zinc-500 truncate">
                      {prod.category} · <span className="font-mono">{prod.slug}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-red-600">₹{prod.price}</div>
                    {isSelected && <span className="text-[9px] font-extrabold text-red-700 uppercase">Pinned</span>}
                  </div>
                </button>
              );
            })}
            {filteredProducts.length === 0 && (
              <p className="text-xs text-zinc-500 text-center py-6">No matching bundles found.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
