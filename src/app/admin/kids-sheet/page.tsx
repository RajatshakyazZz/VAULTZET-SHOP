'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileArchive,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import AdminAccessGate, {
  getStorefrontAdminHeaders,
} from '@/components/admin/AdminAccessGate';
import {
  DEFAULT_KIDS_SHEET_CONFIG,
  syncKidsSheetPriceInCopy,
  type KidsSheetLandingConfig,
} from '@/lib/kidsSheet';

type TabId = 'basics' | 'bump' | 'media' | 'sections' | 'routine' | 'faqs';

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-bold text-zinc-700">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-zinc-500">{hint}</p>}
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200 text-sm text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-500/25 focus:border-red-500';

function KidsSheetAdminEditorInner() {
  const [tab, setTab] = useState<TabId>('basics');
  const [form, setForm] = useState<KidsSheetLandingConfig>(DEFAULT_KIDS_SHEET_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [capiStatus, setCapiStatus] = useState<{ kidsTokenConfigured: boolean; storeTokenConfigured: boolean } | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/kids-sheet', {
        headers: getStorefrontAdminHeaders(),
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data?.config) {
        setForm(data.config);
        if (data.capiStatus) setCapiStatus(data.capiStatus);
      } else {
        setBanner({ type: 'err', text: data?.error || 'Could not load saved configuration.' });
      }
    } catch {
      setBanner({ type: 'err', text: 'Network error loading configuration.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/kids-sheet', {
        method: 'PUT',
        headers: getStorefrontAdminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ config: form }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        if (data.config) setForm(data.config);
        setBanner({
          type: 'ok',
          text: 'Saved live! Changes are now active on /kids-sheet and Cashfree checkout.',
        });
      } else {
        setBanner({ type: 'err', text: data?.error || 'Failed to save configuration.' });
      }
    } catch (err: any) {
      setBanner({ type: 'err', text: err?.message || 'Network error while saving.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm('Reset all fields back to original defaults? (Click Save after resetting to apply live.)')
    ) {
      return;
    }
    setForm(DEFAULT_KIDS_SHEET_CONFIG);
    setBanner({ type: 'ok', text: 'Loaded default template into form. Click Save Live to apply.' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-3 text-zinc-600">
        <Loader2 className="w-5 h-5 animate-spin text-red-600" />
        <span className="text-sm font-semibold">Loading Kids Sheet Editor...</span>
      </div>
    );
  }

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<any> }> = [
    { id: 'basics', label: 'Pricing, Drive & Pixel', icon: FileArchive },
    { id: 'bump', label: 'Checkout Bump Offer', icon: Zap },
    { id: 'media', label: 'Hero & Screenshots', icon: ImageIcon },
    { id: 'sections', label: 'Steps, Inside & Classes', icon: Layers },
    { id: 'routine', label: 'Week, Benefits & Offer', icon: Sparkles },
    { id: 'faqs', label: 'FAQs & Footer', icon: HelpCircle },
  ];

  return (
    <form onSubmit={handleSave} className="min-h-screen bg-transparent text-zinc-900 p-4 sm:p-8 pb-24">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-200">
          <div className="space-y-1">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500 hover:text-zinc-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Admin Hub</span>
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
              /kids-sheet Landing Editor<span className="text-red-600">.</span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500">
              Edit every text, price, worksheet screenshot, bonus pack, FAQ, Google Drive link &amp; optional Pixel live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Defaults</span>
            </button>
            <a
              href="/kids-sheet"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900 inline-flex items-center gap-1.5"
            >
              <span>View /kids-sheet</span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
            </a>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving...' : 'Save Live'}</span>
            </button>
          </div>
        </div>

        {banner && (
          <div
            className={`px-4 py-3 rounded-lg border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
              banner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{banner.text}</span>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-950 text-white border-zinc-950'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-red-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: PRICING, DRIVE LINKS & PIXEL */}
        {tab === 'basics' && (
          <div className="space-y-5">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-zinc-100">
                <div>
                  <h2 className="font-display font-bold text-base text-zinc-950">
                    Page Status &amp; Pricing
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Sale price automatically syncs with Cashfree server checkout validation.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.enabled}
                    onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                    className="rounded text-red-600 focus:ring-red-500"
                  />
                  <span className="text-xs font-bold text-zinc-800">
                    {form.enabled ? 'Page LIVE' : 'Page PAUSED'}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Product Title (SEO & Checkout Name)">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field
                    label="Sale Price (₹)"
                    hint="Auto-updates all CTA buttons, offer box & Cashfree checkout"
                  >
                    <input
                      type="number"
                      min={1}
                      className={inputCls}
                      value={form.price}
                      onChange={(e) => {
                        const prev = Number(form.price || 199);
                        const next = Number(e.target.value || 1);
                        setForm((cur) => syncKidsSheetPriceInCopy(cur, prev, next));
                      }}
                    />
                  </Field>
                  <Field label="Regular Cut Price (₹)">
                    <input
                      type="number"
                      min={1}
                      className={inputCls}
                      value={form.regularPrice}
                      onChange={(e) =>
                        setForm({ ...form, regularPrice: Number(e.target.value || 1) })
                      }
                    />
                  </Field>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Unit Price Pill" hint='e.g. "1.3 paise per worksheet"'>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.pageUnitBadge}
                    onChange={(e) => setForm({ ...form, pageUnitBadge: e.target.value })}
                  />
                </Field>
                <Field label="File Format Badge" hint='e.g. "1 PDF, 5 ZIP"'>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.fileFormatBadge}
                    onChange={(e) => setForm({ ...form, fileFormatBadge: e.target.value })}
                  />
                </Field>
              </div>
            </div>

            {/* Google Drive Delivery */}
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="pb-3 border-b border-zinc-100">
                <h2 className="font-display font-bold text-base text-zinc-950">
                  Google Drive Delivery Links
                </h2>
                <p className="text-xs text-zinc-500">
                  Delivered automatically after Cashfree payment on /order-success and via email.
                </p>
              </div>

              <Field label="Primary Google Drive Folder / File Link">
                <input
                  type="url"
                  placeholder="https://drive.google.com/drive/folders/..."
                  className={`${inputCls} font-mono text-xs`}
                  value={form.primaryDriveUrl}
                  onChange={(e) => setForm({ ...form, primaryDriveUrl: e.target.value })}
                />
              </Field>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-700">
                    Extra Download Links (Bonuses / ZIP Parts)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        extraDriveFiles: [
                          ...form.extraDriveFiles,
                          { name: 'Bonus Pack', file_url: '' },
                        ],
                      })
                    }
                    className="px-2.5 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Link</span>
                  </button>
                </div>

                {form.extraDriveFiles.map((file, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
                    <input
                      type="text"
                      placeholder="Label (e.g. Colouring Bonus)"
                      className={inputCls}
                      value={file.name}
                      onChange={(e) => {
                        const next = [...form.extraDriveFiles];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setForm({ ...form, extraDriveFiles: next });
                      }}
                    />
                    <input
                      type="url"
                      placeholder="https://drive.google.com/..."
                      className={`${inputCls} font-mono text-xs`}
                      value={file.file_url}
                      onChange={(e) => {
                        const next = [...form.extraDriveFiles];
                        next[idx] = { ...next[idx], file_url: e.target.value };
                        setForm({ ...form, extraDriveFiles: next });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          extraDriveFiles: form.extraDriveFiles.filter((_, i) => i !== idx),
                        })
                      }
                      className="px-2.5 py-2 rounded bg-red-50 hover:bg-red-100 text-red-600 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Dedicated Pixel & SEO */}
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Dedicated Meta Pixel &amp; SEO Metadata
              </h2>
              <Field
                label="Dedicated /kids-sheet Meta Pixel ID (Optional)"
                hint="Leave empty for ZERO Meta Pixel on /kids-sheet. When you create your separate Pixel later, paste its numeric ID here."
              >
                <input
                  type="text"
                  placeholder="Leave blank (no pixel active)"
                  className={`${inputCls} font-mono`}
                  value={form.dedicatedMetaPixelId}
                  onChange={(e) =>
                    setForm({ ...form, dedicatedMetaPixelId: e.target.value.replace(/\D/g, '') })
                  }
                />
              </Field>
              {form.dedicatedMetaPixelId && capiStatus && (
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                    capiStatus.kidsTokenConfigured
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="font-bold">
                    {capiStatus.kidsTokenConfigured
                      ? '✅ Dedicated Server CAPI Token (KIDS_SHEET_META_CAPI_TOKEN) Configured in Vercel'
                      : '⚠️ Missing KIDS_SHEET_META_CAPI_TOKEN in Vercel Environment Variables'}
                  </div>
                  {!capiStatus.kidsTokenConfigured && (
                    <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                      Without <code className="font-mono font-semibold">KIDS_SHEET_META_CAPI_TOKEN</code>, UPI app switches can miss browser Purchase pixels. Generate a Conversion API token inside Events Manager → Pixel <span className="font-mono font-semibold">{form.dedicatedMetaPixelId}</span> → Settings → Generate Access Token, add it in Vercel, and confirm <span className="font-semibold">vaultzet.shop</span> under Domains.
                    </p>
                  )}
                </div>
              )}
              <Field label="SEO Title">
                <input
                  type="text"
                  className={inputCls}
                  value={form.seoTitle}
                  onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                />
              </Field>
              <Field label="SEO Description">
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.seoDescription}
                  onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                />
              </Field>
            </div>
          </div>
        )}

        {/* TAB 2: HERO & SCREENSHOTS */}
        {tab === 'media' && (
          <div className="space-y-5">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Top Bar, Hero Copy &amp; CTA Labels
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Top Bar Left Text">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.topBarText}
                    onChange={(e) => setForm({ ...form, topBarText: e.target.value })}
                  />
                </Field>
                <Field label="Top Bar Offer Label">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.topBarBadge}
                    onChange={(e) => setForm({ ...form, topBarBadge: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Hero Eyebrow Pill">
                <input
                  type="text"
                  className={inputCls}
                  value={form.heroEyebrow}
                  onChange={(e) => setForm({ ...form, heroEyebrow: e.target.value })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Headline Prefix">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.heroHeadlinePrefix}
                    onChange={(e) => setForm({ ...form, heroHeadlinePrefix: e.target.value })}
                  />
                </Field>
                <Field label="Highlighted Word (Red Underline)">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.heroHeadlineHighlight}
                    onChange={(e) => setForm({ ...form, heroHeadlineHighlight: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Hero Lead Paragraph">
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.heroLead}
                  onChange={(e) => setForm({ ...form, heroLead: e.target.value })}
                />
              </Field>
              <Field label="4 Hero Checkmark Chips (one per line)">
                <textarea
                  rows={4}
                  className={inputCls}
                  value={form.heroChips.join('\n')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      heroChips: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                />
              </Field>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Field label="Hero CTA">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ctaPrimaryLabel}
                    onChange={(e) => setForm({ ...form, ctaPrimaryLabel: e.target.value })}
                  />
                </Field>
                <Field label="Offer Box CTA">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ctaOfferLabel}
                    onChange={(e) => setForm({ ...form, ctaOfferLabel: e.target.value })}
                  />
                </Field>
                <Field label="Final Band CTA">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ctaFinalLabel}
                    onChange={(e) => setForm({ ...form, ctaFinalLabel: e.target.value })}
                  />
                </Field>
                <Field label="Mobile Sticky CTA">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ctaStickyLabel}
                    onChange={(e) => setForm({ ...form, ctaStickyLabel: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Digital-Only Notice">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.heroDigitalNotice}
                    onChange={(e) => setForm({ ...form, heroDigitalNotice: e.target.value })}
                  />
                </Field>
                <Field label="Hero Trust Line">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.heroTrustLine}
                    onChange={(e) => setForm({ ...form, heroTrustLine: e.target.value })}
                  />
                </Field>
              </div>
            </div>

            {/* Hero Box + Ticket */}
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Hero Image &amp; 2-Column Ticket Strip
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-4 items-center">
                <div className="w-28 h-28 rounded-lg border border-zinc-200 bg-zinc-50 overflow-hidden flex items-center justify-center">
                  {form.heroImageUrl && (
                    <img
                      src={form.heroImageUrl}
                      alt="Hero"
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
                <Field label="Hero Box Image URL">
                  <input
                    type="url"
                    className={`${inputCls} font-mono text-xs`}
                    value={form.heroImageUrl}
                    onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Field label="Hero Frame Left">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.heroImageTopLabel}
                    onChange={(e) => setForm({ ...form, heroImageTopLabel: e.target.value })}
                  />
                </Field>
                <Field label="Hero Frame Badge">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.heroImageTopBadge}
                    onChange={(e) => setForm({ ...form, heroImageTopBadge: e.target.value })}
                  />
                </Field>
                <Field label="Ticket Left Value">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ticketLeftValue}
                    onChange={(e) => setForm({ ...form, ticketLeftValue: e.target.value })}
                  />
                </Field>
                <Field label="Ticket Left Subtext">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ticketLeftLabel}
                    onChange={(e) => setForm({ ...form, ticketLeftLabel: e.target.value })}
                  />
                </Field>
                <Field label="Ticket Right Value">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ticketRightValue}
                    onChange={(e) => setForm({ ...form, ticketRightValue: e.target.value })}
                  />
                </Field>
                <Field label="Ticket Right Subtext">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.ticketRightLabel}
                    onChange={(e) => setForm({ ...form, ticketRightLabel: e.target.value })}
                  />
                </Field>
              </div>
            </div>

            {/* Carousel Slides Editor */}
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-zinc-950">
                    Dark Carousel Slides ({form.carouselSamples.length})
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Controls the swipeable worksheet preview band.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      carouselSamples: [
                        ...form.carouselSamples,
                        { title: 'New Worksheet', tag: 'Activity', imageUrl: '', alt: '' },
                      ],
                    })
                  }
                  className="px-3 py-1.5 rounded bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Slide</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Carousel Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.carouselHeading}
                    onChange={(e) => setForm({ ...form, carouselHeading: e.target.value })}
                  />
                </Field>
                <Field label="Carousel Subheading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.carouselSubheading}
                    onChange={(e) => setForm({ ...form, carouselSubheading: e.target.value })}
                  />
                </Field>
                <Field label="Carousel Button Text">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.carouselCtaLabel}
                    onChange={(e) => setForm({ ...form, carouselCtaLabel: e.target.value })}
                  />
                </Field>
              </div>

              <div className="space-y-3">
                {form.carouselSamples.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 grid grid-cols-1 sm:grid-cols-[56px_1fr_1fr_auto] gap-3 items-center"
                  >
                    <div className="w-14 h-16 rounded bg-white border border-zinc-200 overflow-hidden flex items-center justify-center">
                      {s.imageUrl && (
                        <img src={s.imageUrl} alt={s.title} className="w-full h-full object-contain" />
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Slide Title"
                      className={inputCls}
                      value={s.title}
                      onChange={(e) => {
                        const next = [...form.carouselSamples];
                        next[idx] = { ...next[idx], title: e.target.value, alt: e.target.value };
                        setForm({ ...form, carouselSamples: next });
                      }}
                    />
                    <input
                      type="url"
                      placeholder="Image URL"
                      className={`${inputCls} font-mono text-xs`}
                      value={s.imageUrl}
                      onChange={(e) => {
                        const next = [...form.carouselSamples];
                        next[idx] = { ...next[idx], imageUrl: e.target.value };
                        setForm({ ...form, carouselSamples: next });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          carouselSamples: form.carouselSamples.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-2 rounded bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Gallery Grid Editor */}
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-zinc-950">
                    Sample Gallery Grid ({form.gallerySamples.length})
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Controls the 6-card &ldquo;Worksheets your child will enjoy&rdquo; section.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      gallerySamples: [
                        ...form.gallerySamples,
                        { title: 'New Sheet', tag: 'Practice', imageUrl: '', alt: '' },
                      ],
                    })
                  }
                  className="px-3 py-1.5 rounded bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Card</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Gallery Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.galleryHeading}
                    onChange={(e) => setForm({ ...form, galleryHeading: e.target.value })}
                  />
                </Field>
                <Field label="Gallery Subheading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.gallerySubheading}
                    onChange={(e) => setForm({ ...form, gallerySubheading: e.target.value })}
                  />
                </Field>
                <Field label="Gallery CTA Button">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.galleryCtaLabel}
                    onChange={(e) => setForm({ ...form, galleryCtaLabel: e.target.value })}
                  />
                </Field>
              </div>

              <div className="space-y-3">
                {form.gallerySamples.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 grid grid-cols-1 sm:grid-cols-[56px_1fr_1fr_1.4fr_auto] gap-2.5 items-center"
                  >
                    <div className="w-14 h-16 rounded bg-white border border-zinc-200 overflow-hidden flex items-center justify-center">
                      {s.imageUrl && (
                        <img src={s.imageUrl} alt={s.title} className="w-full h-full object-contain" />
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Card Title"
                      className={inputCls}
                      value={s.title}
                      onChange={(e) => {
                        const next = [...form.gallerySamples];
                        next[idx] = { ...next[idx], title: e.target.value, alt: e.target.value };
                        setForm({ ...form, gallerySamples: next });
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Corner Tag"
                      className={inputCls}
                      value={s.tag}
                      onChange={(e) => {
                        const next = [...form.gallerySamples];
                        next[idx] = { ...next[idx], tag: e.target.value };
                        setForm({ ...form, gallerySamples: next });
                      }}
                    />
                    <input
                      type="url"
                      placeholder="Image URL"
                      className={`${inputCls} font-mono text-xs`}
                      value={s.imageUrl}
                      onChange={(e) => {
                        const next = [...form.gallerySamples];
                        next[idx] = { ...next[idx], imageUrl: e.target.value };
                        setForm({ ...form, gallerySamples: next });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          gallerySamples: form.gallerySamples.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-2 rounded bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: HOW IT WORKS, INSIDE CHECKLIST & CLASSES */}
        {tab === 'sections' && (
          <div className="space-y-5">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                3-Step How It Works
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.howItWorksHeading}
                    onChange={(e) => setForm({ ...form, howItWorksHeading: e.target.value })}
                  />
                </Field>
                <Field label="Subheading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.howItWorksSubheading}
                    onChange={(e) => setForm({ ...form, howItWorksSubheading: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {form.howItWorksSteps.map((step, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                    <input
                      type="text"
                      placeholder="Step Title"
                      className={inputCls}
                      value={step.title}
                      onChange={(e) => {
                        const next = [...form.howItWorksSteps];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, howItWorksSteps: next });
                      }}
                    />
                    <textarea
                      rows={3}
                      placeholder="Description"
                      className={inputCls}
                      value={step.description}
                      onChange={(e) => {
                        const next = [...form.howItWorksSteps];
                        next[idx] = { ...next[idx], description: e.target.value };
                        setForm({ ...form, howItWorksSteps: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Everything Inside Checklist &amp; Free Bonuses
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Section Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.insideHeading}
                    onChange={(e) => setForm({ ...form, insideHeading: e.target.value })}
                  />
                </Field>
                <Field label="Section Subheading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.insideSubheading}
                    onChange={(e) => setForm({ ...form, insideSubheading: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Checklist Items (one per line)">
                <textarea
                  rows={6}
                  className={inputCls}
                  value={form.insideItems.join('\n')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      insideItems: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                />
              </Field>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-700 block">Free Bonus Rows</label>
                {form.insideBonuses.map((b, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_100px_auto] gap-2">
                    <input
                      type="text"
                      className={inputCls}
                      value={b.label}
                      onChange={(e) => {
                        const next = [...form.insideBonuses];
                        next[idx] = { ...next[idx], label: e.target.value };
                        setForm({ ...form, insideBonuses: next });
                      }}
                    />
                    <input
                      type="text"
                      className={inputCls}
                      value={b.badge}
                      onChange={(e) => {
                        const next = [...form.insideBonuses];
                        next[idx] = { ...next[idx], badge: e.target.value };
                        setForm({ ...form, insideBonuses: next });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          insideBonuses: form.insideBonuses.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-2 rounded bg-red-50 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <Field label="Summary Left Text">
                <input
                  type="text"
                  className={inputCls}
                  value={form.insideTotalLabel}
                  onChange={(e) => setForm({ ...form, insideTotalLabel: e.target.value })}
                />
              </Field>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                One Bundle for Every Class (5 Cards)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Classes Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.classesHeading}
                    onChange={(e) => setForm({ ...form, classesHeading: e.target.value })}
                  />
                </Field>
                <Field label="Classes Subheading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.classesSubheading}
                    onChange={(e) => setForm({ ...form, classesSubheading: e.target.value })}
                  />
                </Field>
                <Field label="Classes CTA Button">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.classesCtaLabel}
                    onChange={(e) => setForm({ ...form, classesCtaLabel: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {form.classCards.map((c, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                    <input
                      type="text"
                      placeholder="Age"
                      className={inputCls}
                      value={c.age}
                      onChange={(e) => {
                        const next = [...form.classCards];
                        next[idx] = { ...next[idx], age: e.target.value };
                        setForm({ ...form, classCards: next });
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Class"
                      className={inputCls}
                      value={c.grade}
                      onChange={(e) => {
                        const next = [...form.classCards];
                        next[idx] = { ...next[idx], grade: e.target.value };
                        setForm({ ...form, classCards: next });
                      }}
                    />
                    <textarea
                      rows={3}
                      placeholder="Topics"
                      className={inputCls}
                      value={c.topics}
                      onChange={(e) => {
                        const next = [...form.classCards];
                        next[idx] = { ...next[idx], topics: e.target.value };
                        setForm({ ...form, classCards: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: WEEK PLAN, BENEFITS & OFFER BOX */}
        {tab === 'routine' && (
          <div className="space-y-5">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Simple Week Plan
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Week Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.weekHeading}
                    onChange={(e) => setForm({ ...form, weekHeading: e.target.value })}
                  />
                </Field>
                <Field label="Week Subheading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.weekSubheading}
                    onChange={(e) => setForm({ ...form, weekSubheading: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {form.weekDays.map((w, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                    <input
                      type="text"
                      className={inputCls}
                      value={w.day}
                      onChange={(e) => {
                        const next = [...form.weekDays];
                        next[idx] = { ...next[idx], day: e.target.value };
                        setForm({ ...form, weekDays: next });
                      }}
                    />
                    <input
                      type="text"
                      className={inputCls}
                      value={w.topic}
                      onChange={(e) => {
                        const next = [...form.weekDays];
                        next[idx] = { ...next[idx], topic: e.target.value };
                        setForm({ ...form, weekDays: next });
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Weekend Banner Prefix">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.weekendTitle}
                    onChange={(e) => setForm({ ...form, weekendTitle: e.target.value })}
                  />
                </Field>
                <Field label="Weekend Description">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.weekendDescription}
                    onChange={(e) => setForm({ ...form, weekendDescription: e.target.value })}
                  />
                </Field>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Why Parents Love It (4 Cards)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {form.parentBenefits.map((b, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                    <input
                      type="text"
                      className={inputCls}
                      value={b.title}
                      onChange={(e) => {
                        const next = [...form.parentBenefits];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, parentBenefits: next });
                      }}
                    />
                    <textarea
                      rows={2}
                      className={inputCls}
                      value={b.description}
                      onChange={(e) => {
                        const next = [...form.parentBenefits];
                        next[idx] = { ...next[idx], description: e.target.value };
                        setForm({ ...form, parentBenefits: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Central #buy Offer Card Copy
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Offer Eyebrow">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.offerEyebrow}
                    onChange={(e) => setForm({ ...form, offerEyebrow: e.target.value })}
                  />
                </Field>
                <Field label="Offer Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.offerHeading}
                    onChange={(e) => setForm({ ...form, offerHeading: e.target.value })}
                  />
                </Field>
                <Field label="Delivery Strip Text">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.offerDeliveryLabel}
                    onChange={(e) => setForm({ ...form, offerDeliveryLabel: e.target.value })}
                  />
                </Field>
                <Field label="Payment Methods Line">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.offerPaymentMethods}
                    onChange={(e) => setForm({ ...form, offerPaymentMethods: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Trust Guarantee Line">
                <input
                  type="text"
                  className={inputCls}
                  value={form.offerGuaranteeText}
                  onChange={(e) => setForm({ ...form, offerGuaranteeText: e.target.value })}
                />
              </Field>
            </div>
          </div>
        )}

        {/* TAB 5: FAQs & FOOTER */}
        {tab === 'faqs' && (
          <div className="space-y-5">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-zinc-950">
                    FAQ Accordion ({form.faqs.length} Questions)
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Add, edit, or delete parent Q&amp;As shown above the footer.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      faqs: [...form.faqs, { q: 'New question?', a: 'Answer here.' }],
                    })
                  }
                  className="px-3 py-1.5 rounded bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add FAQ</span>
                </button>
              </div>

              <div className="space-y-3">
                {form.faqs.map((faq, idx) => (
                  <div key={idx} className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Question"
                        className={`${inputCls} font-semibold`}
                        value={faq.q}
                        onChange={(e) => {
                          const next = [...form.faqs];
                          next[idx] = { ...next[idx], q: e.target.value };
                          setForm({ ...form, faqs: next });
                        }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            faqs: form.faqs.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-2 rounded bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Answer"
                      className={inputCls}
                      value={faq.a}
                      onChange={(e) => {
                        const next = [...form.faqs];
                        next[idx] = { ...next[idx], a: e.target.value };
                        setForm({ ...form, faqs: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-zinc-950">
                Final CTA Band &amp; Minimal Legal Footer
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Dark CTA Heading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.finalCtaHeading}
                    onChange={(e) => setForm({ ...form, finalCtaHeading: e.target.value })}
                  />
                </Field>
                <Field label="Dark CTA Subheading">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.finalCtaSubheading}
                    onChange={(e) => setForm({ ...form, finalCtaSubheading: e.target.value })}
                  />
                </Field>
                <Field label="Support Email">
                  <input
                    type="email"
                    className={inputCls}
                    value={form.supportEmail}
                    onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                  />
                </Field>
                <Field label="Footer Brand Line">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.footerBrandText}
                    onChange={(e) => setForm({ ...form, footerBrandText: e.target.value })}
                  />
                </Field>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CHECKOUT BUMP OFFER */}
        {tab === 'bump' && (
          <div className="space-y-5">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                <div>
                  <h2 className="font-display font-bold text-base text-zinc-950">
                    One-Click Checkout Order Bump
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Shows as a high-converting 1-time upsell box directly on /checkout before payment.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 cursor-pointer select-none self-start sm:self-auto">
                  <input
                    type="checkbox"
                    checked={Boolean(form.bumpEnabled)}
                    onChange={(e) => setForm({ ...form, bumpEnabled: e.target.checked })}
                    className="rounded text-red-600 focus:ring-red-500"
                  />
                  <span className="text-xs font-bold text-zinc-900">
                    {form.bumpEnabled ? 'Bump Offer: ACTIVE' : 'Bump Offer: OFF'}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Top Ribbon Badge" hint='e.g. "★ SPECIAL 1-TIME OFFER"'>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.bumpBadge}
                    onChange={(e) => setForm({ ...form, bumpBadge: e.target.value })}
                  />
                </Field>
                <Field label="Bump Offer Product Title">
                  <input
                    type="text"
                    className={inputCls}
                    value={form.bumpTitle}
                    onChange={(e) => setForm({ ...form, bumpTitle: e.target.value })}
                  />
                </Field>
              </div>

              <Field label="Short Persuasive Pitch / Subtitle">
                <textarea
                  rows={2}
                  className={inputCls}
                  value={form.bumpSubtitle}
                  onChange={(e) => setForm({ ...form, bumpSubtitle: e.target.value })}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Bump Add-On Price (₹)">
                  <input
                    type="number"
                    min={1}
                    className={inputCls}
                    value={form.bumpPrice}
                    onChange={(e) =>
                      setForm({ ...form, bumpPrice: Math.max(1, Number(e.target.value || 1)) })
                    }
                  />
                </Field>
                <Field label="Original / Cut Price (₹)">
                  <input
                    type="number"
                    min={1}
                    className={inputCls}
                    value={form.bumpOriginalPrice}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        bumpOriginalPrice: Math.max(1, Number(e.target.value || 1)),
                      })
                    }
                  />
                </Field>
                <Field label="Computed Discount">
                  <div className="px-3 py-2 rounded-md bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800">
                    {form.bumpOriginalPrice > form.bumpPrice
                      ? `${Math.round(
                          ((form.bumpOriginalPrice - form.bumpPrice) / form.bumpOriginalPrice) * 100
                        )}% OFF`
                      : '0% OFF'}
                  </div>
                </Field>
              </div>

              <Field label="Bump Thumbnail Image URL">
                <input
                  type="url"
                  className={`${inputCls} font-mono text-xs`}
                  value={form.bumpImage}
                  onChange={(e) => setForm({ ...form, bumpImage: e.target.value })}
                />
              </Field>

              <Field
                label="Checkbox Callout Label"
                hint="Use {bumpPrice} to insert the live ₹ add-on price automatically."
              >
                <input
                  type="text"
                  className={inputCls}
                  value={form.bumpCheckboxLabel}
                  onChange={(e) => setForm({ ...form, bumpCheckboxLabel: e.target.value })}
                />
              </Field>

              <Field
                label="Bump Offer Google Drive Link"
                hint="Delivered automatically on /order-success & Gmail ONLY when the buyer checks & pays for this bump."
              >
                <input
                  type="url"
                  placeholder="https://drive.google.com/drive/folders/..."
                  className={`${inputCls} font-mono text-xs`}
                  value={form.bumpDriveUrl}
                  onChange={(e) => setForm({ ...form, bumpDriveUrl: e.target.value })}
                />
              </Field>
            </div>

            {/* Live Checkout Card Preview */}
            <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Live Checkout Bump Preview
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    form.bumpEnabled
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {form.bumpEnabled ? 'Visible on Checkout' : 'Hidden on Checkout'}
                </span>
              </div>

              <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-red-50/60 via-white to-red-100/30 border-2 border-red-400/60 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-zinc-950 text-red-400 border border-red-500/30">
                    {form.bumpBadge || '★ SPECIAL 1-TIME OFFER'}
                  </span>
                  <span className="text-xs font-black text-red-600 bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
                    Offer ends in 09:59
                  </span>
                </div>
                <div className="flex gap-4 items-start">
                  <img
                    src={form.bumpImage || form.heroImageUrl}
                    alt={form.bumpTitle}
                    className="w-20 aspect-[4/3] rounded-xl object-cover shrink-0 border border-red-200 bg-white"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-extrabold text-sm text-zinc-950 leading-snug">
                      {form.bumpTitle}
                    </h4>
                    <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{form.bumpSubtitle}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="font-black text-sm text-red-700">₹{form.bumpPrice}.00</span>
                      <span className="text-xs text-zinc-400 line-through">
                        ₹{form.bumpOriginalPrice}.00
                      </span>
                      {form.bumpOriginalPrice > form.bumpPrice && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-red-100 text-red-800 border border-red-200">
                          {Math.round(
                            ((form.bumpOriginalPrice - form.bumpPrice) / form.bumpOriginalPrice) *
                              100
                          )}
                          % OFF
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-red-200/80 flex items-center gap-3">
                  <input type="checkbox" readOnly checked className="w-4 h-4 rounded text-red-600" />
                  <span className="text-xs font-extrabold text-zinc-950">
                    {(form.bumpCheckboxLabel || '').replace(
                      /\{bumpPrice\}|\{price\}/gi,
                      String(form.bumpPrice)
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}

export default function AdminKidsSheetPage() {
  return (
    <AdminAccessGate>
      <KidsSheetAdminEditorInner />
    </AdminAccessGate>
  );
}
