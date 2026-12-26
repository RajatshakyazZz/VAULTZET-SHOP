import React, { useEffect, useMemo, useState } from 'react';
import {
  Zap,
  Plus,
  Edit2,
  Trash2,
  Save,
  Lock,
  Globe,
  FileText,
  Package,
  Loader2,
  X,
  Search,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';

interface AdminBumpRule {
  id: string;
  enabled: boolean;
  scope: 'universal' | 'page' | 'product';
  targetPath: string;
  sourceType: 'product' | 'custom';
  linkedProductSlug?: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  originalPrice: number;
  offerPrice: number;
  badge?: string;
  hasPrivateLink?: boolean;
  driveUrl?: string;
}

interface CatalogPickerItem {
  id: string;
  slug: string;
  title: string;
  thumbnail: string;
  originalPrice: number;
  offerPrice: number;
  category: string;
}

function createEmptyRule(): AdminBumpRule {
  return {
    id: `bump_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    enabled: true,
    scope: 'universal',
    targetPath: 'universal',
    sourceType: 'product',
    linkedProductSlug: '',
    title: '',
    subtitle: 'One-time exclusive checkout add-on!',
    thumbnail: '',
    originalPrice: 499,
    offerPrice: 69,
    badge: 'LIMITED',
    driveUrl: '',
  };
}

export default function OrderBumps() {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'universal' | 'perpage'>('all');

  const [rules, setRules] = useState<AdminBumpRule[]>([]);
  const [serverSnapshot, setServerSnapshot] = useState<string>('[]');
  const [products, setProducts] = useState<CatalogPickerItem[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AdminBumpRule | null>(null);
  const [productSearch, setProductSearch] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/growth-suite/order-bumps`, {
          headers: portalApi.getAdminHeaders(),
          cache: 'no-store',
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || 'Could not load order bump rules.');
        }
        const loaded = Array.isArray(data.bumpRules) ? data.bumpRules : [];
        setRules(loaded);
        setServerSnapshot(JSON.stringify(loaded));
        setProducts(Array.isArray(data.products) ? data.products : []);
      } catch (err: any) {
        if (active) error('Load Failed', err?.message || 'Unable to fetch order bump offers.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [error]);

  const isDirty = useMemo(() => JSON.stringify(rules) !== serverSnapshot, [rules, serverSnapshot]);

  const filteredRules = useMemo(() => {
    if (filterTab === 'universal') return rules.filter((r) => r.scope === 'universal');
    if (filterTab === 'perpage') return rules.filter((r) => r.scope !== 'universal');
    return rules;
  }, [rules, filterTab]);

  const kpis = useMemo(() => {
    return {
      total: rules.length,
      active: rules.filter((r) => r.enabled).length,
      universal: rules.filter((r) => r.scope === 'universal').length,
      perPage: rules.filter((r) => r.scope !== 'universal').length,
    };
  }, [rules]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 25);
    return products
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [products, productSearch]);

  const persistRules = async (nextRules: AdminBumpRule[], toastMsg: string) => {
    setSaving(true);
    try {
      const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/growth-suite/order-bumps`, {
        method: 'POST',
        headers: portalApi.getAdminHeaders(),
        body: JSON.stringify({ bumpRules: nextRules }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to save order bump rules.');
      }
      const saved = Array.isArray(data.bumpRules) ? data.bumpRules : nextRules;
      setRules(saved);
      setServerSnapshot(JSON.stringify(saved));
      success('Saved', toastMsg);
    } catch (err: any) {
      error('Save Failed', err?.message || 'Could not save order bump rules.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRule = (id: string) => {
    const next = rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    setRules(next);
  };

  const handleInlinePrice = (id: string, field: 'offerPrice' | 'originalPrice', val: number) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: Math.max(0, Number(val || 0)) } : r))
    );
  };

  const handleDeleteRule = async (id: string) => {
    const next = rules.filter((r) => r.id !== id);
    await persistRules(next, 'Order bump rule removed.');
  };

  const handleOpenAdd = () => {
    setEditingRule(createEmptyRule());
    setProductSearch('');
    setModalOpen(true);
  };

  const handleOpenEdit = (rule: AdminBumpRule) => {
    setEditingRule({ ...rule });
    setProductSearch('');
    setModalOpen(true);
  };

  const handleModalSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    if (!editingRule.title.trim()) {
      error('Validation Error', 'Offer title is required.');
      return;
    }
    const normalized = { ...editingRule };
    if (normalized.scope === 'universal') normalized.targetPath = 'universal';
    if (normalized.scope === 'product' && !normalized.targetPath.startsWith('product:')) {
      normalized.targetPath = `product:${normalized.targetPath.trim().toLowerCase()}`;
    }

    const exists = rules.some((r) => r.id === normalized.id);
    const next = exists
      ? rules.map((r) => (r.id === normalized.id ? normalized : r))
      : [normalized, ...rules];

    await persistRules(next, exists ? 'Order bump updated.' : 'New order bump created.');
    setModalOpen(false);
    setEditingRule(null);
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
            <Zap className="w-6 h-6 text-red-600" />
            Order Bump Offers Manager
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Priority: Exact Product (<span className="font-mono">product:slug</span>) → Exact Path (<span className="font-mono">/checkout</span>) → Universal fallback.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isDirty && (
            <button
              type="button"
              onClick={() => persistRules(rules, 'Inline price & status changes saved live.')}
              disabled={saving}
              className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Inline Price Changes
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenAdd}
            className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Bump Rule
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Rules', value: kpis.total, color: 'text-zinc-950' },
          { label: 'Active Live', value: kpis.active, color: 'text-emerald-600' },
          { label: 'Universal', value: kpis.universal, color: 'text-blue-600' },
          { label: 'Per-Page / Product', value: kpis.perPage, color: 'text-red-600' },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-xl bg-white border border-zinc-200">
            <div className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">{k.label}</div>
            <div className={`text-2xl font-black mt-1 ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200 pb-3">
        {[
          { id: 'all', label: `All (${kpis.total})` },
          { id: 'universal', label: `Universal (${kpis.universal})` },
          { id: 'perpage', label: `Per-Page (${kpis.perPage})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilterTab(t.id as any)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
              filterTab === t.id
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Rules List */}
      <div className="space-y-3">
        {filteredRules.map((rule) => (
          <div
            key={rule.id}
            className="p-4 rounded-xl bg-white border border-zinc-200 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={() => handleToggleRule(rule.id)}
                  className="w-4 h-4 accent-red-600"
                />
              </label>
              <img
                src={rule.thumbnail || '/logo.png'}
                alt={rule.title}
                className="w-12 h-12 rounded-lg object-cover border border-zinc-200 shrink-0 bg-zinc-50"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase inline-flex items-center gap-1 ${
                      rule.scope === 'universal'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : rule.scope === 'product'
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {rule.scope === 'universal' ? (
                      <Globe className="w-3 h-3" />
                    ) : rule.scope === 'product' ? (
                      <Package className="w-3 h-3" />
                    ) : (
                      <FileText className="w-3 h-3" />
                    )}
                    {rule.targetPath}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                      rule.sourceType === 'custom'
                        ? 'bg-zinc-900 text-amber-300'
                        : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                    }`}
                  >
                    {rule.sourceType === 'custom' && <Lock className="w-2.5 h-2.5" />}
                    {rule.sourceType === 'custom' ? 'Custom Private' : 'Store Product'}
                  </span>
                </div>
                <div className="text-sm font-bold text-zinc-950 truncate">{rule.title}</div>
                <div className="text-[11px] text-zinc-500 truncate">{rule.subtitle}</div>
              </div>
            </div>

            {/* Inline Offer & MRP Quick Edit */}
            <div className="flex items-center gap-3 flex-wrap shrink-0">
              <div className="space-y-0.5">
                <label className="text-[10px] font-bold text-zinc-500 block">Offer (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={rule.offerPrice}
                  onChange={(e) => handleInlinePrice(rule.id, 'offerPrice', Number(e.target.value))}
                  className="w-20 px-2 py-1.5 rounded border border-zinc-300 text-xs font-black text-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] font-bold text-zinc-500 block">MRP (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={rule.originalPrice}
                  onChange={(e) => handleInlinePrice(rule.id, 'originalPrice', Number(e.target.value))}
                  className="w-20 px-2 py-1.5 rounded border border-zinc-300 text-xs font-semibold text-zinc-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
                />
              </div>
              <div className="flex items-center gap-1 pt-4">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(rule)}
                  className="p-2 rounded-md border border-zinc-200 hover:bg-zinc-100 text-zinc-700"
                  title="Edit rule"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteRule(rule.id)}
                  className="p-2 rounded-md border border-red-200 hover:bg-red-50 text-red-600"
                  title="Delete rule"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredRules.length === 0 && (
          <div className="p-10 rounded-xl border border-dashed border-zinc-300 bg-white text-center space-y-2">
            <p className="text-sm font-bold text-zinc-700">No order bump rules in this view yet.</p>
            <p className="text-xs text-zinc-500">Click "Add Bump Rule" to create a universal, path, or product-specific checkout bump.</p>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && editingRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleModalSave}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white border border-zinc-200 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h2 className="text-base font-black text-zinc-950">
                {rules.some((r) => r.id === editingRule.id) ? 'Edit Order Bump Rule' : 'New Order Bump Rule'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded hover:bg-zinc-100 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scope Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700 block">Targeting Scope</label>
                <select
                  value={editingRule.scope}
                  onChange={(e) => {
                    const scope = e.target.value as AdminBumpRule['scope'];
                    setEditingRule({
                      ...editingRule,
                      scope,
                      targetPath: scope === 'universal' ? 'universal' : scope === 'page' ? '/checkout' : 'product:',
                    });
                  }}
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs font-semibold"
                >
                  <option value="universal">Universal Fallback</option>
                  <option value="page">Exact Page Path (/checkout, /cart, /shop)</option>
                  <option value="product">Specific Product Page (product:slug)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700 block">Target Path / Slug</label>
                <input
                  type="text"
                  disabled={editingRule.scope === 'universal'}
                  value={editingRule.targetPath}
                  onChange={(e) => setEditingRule({ ...editingRule, targetPath: e.target.value })}
                  placeholder={editingRule.scope === 'page' ? '/checkout' : 'product:2000-gta-6-viral-reels-bundle'}
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs font-mono disabled:bg-zinc-100"
                />
              </div>
            </div>

            {/* Source Type Toggle */}
            <div className="flex gap-2">
              {(['product', 'custom'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setEditingRule({ ...editingRule, sourceType: src })}
                  className={`flex-1 py-2 rounded-md border text-xs font-bold transition-colors ${
                    editingRule.sourceType === src
                      ? 'bg-zinc-950 text-white border-zinc-950'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                  }`}
                >
                  {src === 'product' ? 'Existing Store Product' : 'New Custom Product (Private Link)'}
                </button>
              ))}
            </div>

            {editingRule.sourceType === 'product' && (
              <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search store product to auto-fill..."
                    className="w-full pl-8 pr-3 py-1.5 rounded bg-white border border-zinc-300 text-xs"
                  />
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {filteredProducts.map((p) => (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() =>
                        setEditingRule({
                          ...editingRule,
                          linkedProductSlug: p.slug,
                          title: p.title,
                          thumbnail: p.thumbnail,
                          originalPrice: p.originalPrice,
                          offerPrice: p.offerPrice,
                        })
                      }
                      className={`w-full text-left px-2.5 py-1.5 rounded text-[11px] flex items-center justify-between ${
                        editingRule.linkedProductSlug === p.slug
                          ? 'bg-red-100 text-red-900 font-bold'
                          : 'hover:bg-white'
                      }`}
                    >
                      <span className="truncate pr-2">{p.title}</span>
                      <span className="font-bold shrink-0">₹{p.offerPrice}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-bold text-zinc-700 block">Offer Title</label>
                <input
                  type="text"
                  required
                  value={editingRule.title}
                  onChange={(e) => setEditingRule({ ...editingRule, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-bold text-zinc-700 block">Subtitle / Hook</label>
                <input
                  type="text"
                  value={editingRule.subtitle}
                  onChange={(e) => setEditingRule({ ...editingRule, subtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700 block">Thumbnail URL</label>
                <input
                  type="text"
                  value={editingRule.thumbnail}
                  onChange={(e) => setEditingRule({ ...editingRule, thumbnail: e.target.value })}
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700 block">Badge</label>
                <input
                  type="text"
                  value={editingRule.badge || ''}
                  onChange={(e) => setEditingRule({ ...editingRule, badge: e.target.value })}
                  placeholder="90% OFF"
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700 block">Offer Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingRule.offerPrice}
                  onChange={(e) => setEditingRule({ ...editingRule, offerPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs font-bold text-red-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700 block">Original MRP (₹)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingRule.originalPrice}
                  onChange={(e) => setEditingRule({ ...editingRule, originalPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-md border border-zinc-300 text-xs"
                />
              </div>
            </div>

            {editingRule.sourceType === 'custom' && (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5">
                <label className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Private Google Drive / Download URL (Server-Only)
                </label>
                <input
                  type="url"
                  value={editingRule.driveUrl || ''}
                  onChange={(e) => setEditingRule({ ...editingRule, driveUrl: e.target.value })}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full px-3 py-2 rounded-md bg-white border border-amber-300 text-xs font-mono"
                />
                <p className="text-[10px] text-amber-800">
                  Stored strictly inside private server vault (<span className="font-mono">growth_private/order_bumps_links</span>). Never exposed in public config or client JS.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-md border border-zinc-300 text-xs font-bold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Rule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
