import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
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
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  DEFAULT_KIDS_SHEET_CONFIG,
  syncKidsSheetPriceInCopy,
  type KidsSheetLandingConfig,
} from '../lib/kidsSheetLanding';

type EditorTab = 'basics' | 'bump' | 'media' | 'sections' | 'routine' | 'faqs';

const inputCls =
  'w-full px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200 text-sm text-zinc-950 focus:outline-none focus:ring-2 focus:ring-red-500/25 focus:border-red-500';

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

export default function KidsSheetLanding() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const [tab, setTab] = useState<EditorTab>('basics');
  const [form, setForm] = useState<KidsSheetLandingConfig>(DEFAULT_KIDS_SHEET_CONFIG);

  const { data: liveConfig, isLoading } = useQuery({
    queryKey: ['kids-sheet-landing-config'],
    queryFn: () => portalApi.getKidsSheetLandingConfig(),
  });

  useEffect(() => {
    if (liveConfig) {
      setForm(liveConfig);
    }
  }, [liveConfig]);

  const saveMutation = useMutation({
    mutationFn: (nextConfig: KidsSheetLandingConfig) =>
      portalApi.saveKidsSheetLandingConfig(nextConfig),
    onSuccess: (saved) => {
      queryClient.setQueryData(['kids-sheet-landing-config'], saved);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      success('/kids-sheet landing configuration saved live to Firestore!');
    },
    onError: (err: any) => {
      error(err?.message || 'Failed to save /kids-sheet configuration.');
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      price: Math.max(1, Number(form.price || 199)),
      regularPrice: Math.max(1, Number(form.regularPrice || 1999)),
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center gap-3 text-zinc-500">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-700" />
        <span className="text-sm font-medium">Loading Kids Sheet Landing Controller...</span>
      </div>
    );
  }

  const tabs: Array<{ id: EditorTab; label: string; icon: React.ComponentType<any> }> = [
    { id: 'basics', label: 'Pricing, Drive & Pixel', icon: FileArchive },
    { id: 'bump', label: 'Checkout Bump Offer', icon: Zap },
    { id: 'media', label: 'Hero & Screenshots', icon: ImageIcon },
    { id: 'sections', label: 'Steps, Inside & Classes', icon: Layers },
    { id: 'routine', label: 'Week, Benefits & Offer', icon: Sparkles },
    { id: 'faqs', label: 'FAQs & Footer', icon: HelpCircle },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-red-600">
            Standalone Funnel Editor · /kids-sheet
          </span>
          <h1 className="text-2xl font-extrabold text-zinc-950 mt-0.5">
            Kids Worksheets Landing Page
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Edit copy, prices, screenshots, Drive links, classes, FAQs &amp; optional Meta Pixel live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setForm(DEFAULT_KIDS_SHEET_CONFIG)}
            className="px-3 py-2 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-700 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Form</span>
          </button>
          <a
            href="https://www.vaultzet.shop/kids-sheet"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900 inline-flex items-center gap-1.5"
          >
            <span>Open /kids-sheet</span>
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
          </a>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="px-4 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{saveMutation.isPending ? 'Saving...' : 'Save Live'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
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

      {tab === 'basics' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-zinc-100">
              <div>
                <h2 className="text-base font-bold text-zinc-950">Status &amp; Pricing</h2>
                <p className="text-xs text-zinc-500">
                  Changes sync straight to /kids-sheet and Cashfree checkout server validation.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                />
                <span className="text-xs font-bold text-zinc-800">
                  {form.enabled ? 'Page LIVE' : 'Page PAUSED'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Product Title">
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
              <Field label="Unit Price Pill">
                <input
                  type="text"
                  className={inputCls}
                  value={form.pageUnitBadge}
                  onChange={(e) => setForm({ ...form, pageUnitBadge: e.target.value })}
                />
              </Field>
              <Field label="File Format Badge">
                <input
                  type="text"
                  className={inputCls}
                  value={form.fileFormatBadge}
                  onChange={(e) => setForm({ ...form, fileFormatBadge: e.target.value })}
                />
              </Field>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">Google Drive Delivery Links</h2>
            <Field label="Primary Google Drive Link">
              <input
                type="url"
                placeholder="https://drive.google.com/drive/folders/..."
                className={`${inputCls} font-mono text-xs`}
                value={form.primaryDriveUrl}
                onChange={(e) => setForm({ ...form, primaryDriveUrl: e.target.value })}
              />
            </Field>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-700">Extra Bonus Links</span>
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
                  className="px-2.5 py-1 rounded bg-zinc-100 text-xs font-bold text-zinc-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Link</span>
                </button>
              </div>
              {form.extraDriveFiles.map((file, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
                  <input
                    type="text"
                    placeholder="Pack Name"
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
                    className="p-2 rounded bg-red-50 text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">Dedicated Meta Pixel &amp; SEO</h2>
            <Field
              label="Dedicated /kids-sheet Meta Pixel ID (Optional)"
              hint="Leave empty for NO Meta Pixel. Paste your future kids-only Pixel ID here when ready."
            >
              <input
                type="text"
                placeholder="Leave blank (no pixel)"
                className={`${inputCls} font-mono`}
                value={form.dedicatedMetaPixelId}
                onChange={(e) =>
                  setForm({ ...form, dedicatedMetaPixelId: e.target.value.replace(/\D/g, '') })
                }
              />
            </Field>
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

      {tab === 'media' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">Hero Copy, Buttons &amp; Ticket</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Top Bar Text">
                <input
                  type="text"
                  className={inputCls}
                  value={form.topBarText}
                  onChange={(e) => setForm({ ...form, topBarText: e.target.value })}
                />
              </Field>
              <Field label="Hero Eyebrow">
                <input
                  type="text"
                  className={inputCls}
                  value={form.heroEyebrow}
                  onChange={(e) => setForm({ ...form, heroEyebrow: e.target.value })}
                />
              </Field>
              <Field label="Headline Prefix">
                <input
                  type="text"
                  className={inputCls}
                  value={form.heroHeadlinePrefix}
                  onChange={(e) => setForm({ ...form, heroHeadlinePrefix: e.target.value })}
                />
              </Field>
              <Field label="Red Highlight Word">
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
            <Field label="4 Hero Chips (one per line)">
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
              <Field label="Offer CTA">
                <input
                  type="text"
                  className={inputCls}
                  value={form.ctaOfferLabel}
                  onChange={(e) => setForm({ ...form, ctaOfferLabel: e.target.value })}
                />
              </Field>
              <Field label="Final CTA">
                <input
                  type="text"
                  className={inputCls}
                  value={form.ctaFinalLabel}
                  onChange={(e) => setForm({ ...form, ctaFinalLabel: e.target.value })}
                />
              </Field>
              <Field label="Sticky CTA">
                <input
                  type="text"
                  className={inputCls}
                  value={form.ctaStickyLabel}
                  onChange={(e) => setForm({ ...form, ctaStickyLabel: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Hero Image URL">
              <input
                type="url"
                className={`${inputCls} font-mono text-xs`}
                value={form.heroImageUrl}
                onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
              />
            </Field>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-950">
                Carousel Slides ({form.carouselSamples.length})
              </h2>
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
                className="px-2.5 py-1 rounded bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Slide</span>
              </button>
            </div>
            {form.carouselSamples.map((s, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 grid grid-cols-1 sm:grid-cols-[56px_1fr_1.4fr_auto] gap-2.5 items-center"
              >
                <div className="w-14 h-16 rounded bg-white border border-zinc-200 overflow-hidden flex items-center justify-center">
                  {s.imageUrl && (
                    <img src={s.imageUrl} alt={s.title} className="w-full h-full object-contain" />
                  )}
                </div>
                <input
                  type="text"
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
                  className="p-2 rounded bg-red-50 text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-950">
                Sample Gallery Grid ({form.gallerySamples.length})
              </h2>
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
                className="px-2.5 py-1 rounded bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Card</span>
              </button>
            </div>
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
                  className="p-2 rounded bg-red-50 text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sections' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">How It Works &amp; Inside Checklist</h2>
            <Field label="Inside Checklist Items (one per line)">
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
              <span className="text-xs font-bold text-zinc-700 block">Free Bonus Rows</span>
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
                    className="p-2 rounded bg-red-50 text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {form.howItWorksSteps.map((st, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                  <input
                    type="text"
                    className={inputCls}
                    value={st.title}
                    onChange={(e) => {
                      const next = [...form.howItWorksSteps];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setForm({ ...form, howItWorksSteps: next });
                    }}
                  />
                  <textarea
                    rows={2}
                    className={inputCls}
                    value={st.description}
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

          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">Class Cards (5 Levels)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {form.classCards.map((c, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                  <input
                    type="text"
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
                    className={inputCls}
                    value={c.grade}
                    onChange={(e) => {
                      const next = [...form.classCards];
                      next[idx] = { ...next[idx], grade: e.target.value };
                      setForm({ ...form, classCards: next });
                    }}
                  />
                  <textarea
                    rows={2}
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

      {tab === 'routine' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">Week Plan &amp; Parent Benefits</h2>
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

          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">Central #buy Offer Card</h2>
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
              <Field label="Delivery Strip Label">
                <input
                  type="text"
                  className={inputCls}
                  value={form.offerDeliveryLabel}
                  onChange={(e) => setForm({ ...form, offerDeliveryLabel: e.target.value })}
                />
              </Field>
              <Field label="Payment Methods">
                <input
                  type="text"
                  className={inputCls}
                  value={form.offerPaymentMethods}
                  onChange={(e) => setForm({ ...form, offerPaymentMethods: e.target.value })}
                />
              </Field>
            </div>
          </div>
        </div>
      )}

      {tab === 'faqs' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-950">
                FAQs ({form.faqs.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    faqs: [...form.faqs, { q: 'New question?', a: 'Answer here.' }],
                  })
                }
                className="px-2.5 py-1 rounded bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add FAQ</span>
              </button>
            </div>
            {form.faqs.map((faq, idx) => (
              <div key={idx} className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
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
                    className="p-2 rounded bg-red-50 text-red-600 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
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

          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-bold text-zinc-950">Final CTA &amp; Footer</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Final Dark CTA Heading">
                <input
                  type="text"
                  className={inputCls}
                  value={form.finalCtaHeading}
                  onChange={(e) => setForm({ ...form, finalCtaHeading: e.target.value })}
                />
              </Field>
              <Field label="Final Dark CTA Subheading">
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

      {tab === 'bump' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
              <div>
                <h2 className="text-base font-bold text-zinc-950">One-Click Checkout Order Bump</h2>
                <p className="text-xs text-zinc-500">
                  Displayed directly on /checkout before payment so customers can add a 1-click upsell.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.bumpEnabled)}
                  onChange={(e) => setForm({ ...form, bumpEnabled: e.target.checked })}
                />
                <span className="text-xs font-bold text-zinc-800">
                  {form.bumpEnabled ? 'Bump Offer: ACTIVE' : 'Bump Offer: OFF'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Top Ribbon Badge">
                <input
                  type="text"
                  className={inputCls}
                  value={form.bumpBadge}
                  onChange={(e) => setForm({ ...form, bumpBadge: e.target.value })}
                />
              </Field>
              <Field label="Bump Offer Title">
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
              <Field label="Bump Price (₹)">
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
              <Field label="Original Cut Price (₹)">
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
              <Field label="Discount Badge">
                <div className="px-3 py-2 rounded-md bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800">
                  {form.bumpOriginalPrice > form.bumpPrice
                    ? `${Math.round(
                        ((form.bumpOriginalPrice - form.bumpPrice) / form.bumpOriginalPrice) * 100
                      )}% OFF`
                    : '0% OFF'}
                </div>
              </Field>
            </div>

            <Field label="Bump Cover Image URL">
              <input
                type="url"
                className={`${inputCls} font-mono text-xs`}
                value={form.bumpImage}
                onChange={(e) => setForm({ ...form, bumpImage: e.target.value })}
              />
            </Field>

            <Field label="Checkbox Text ({bumpPrice} auto-updates)">
              <input
                type="text"
                className={inputCls}
                value={form.bumpCheckboxLabel}
                onChange={(e) => setForm({ ...form, bumpCheckboxLabel: e.target.value })}
              />
            </Field>

            <Field
              label="Bump Google Drive Link"
              hint="Delivered automatically ONLY when buyer checks & pays for this bump offer."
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
        </div>
      )}
    </form>
  );
}
