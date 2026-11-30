import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import ProductMediaFields from '../components/common/ProductMediaFields';
import {
  DEFAULT_EBOOK_LANDING_CONFIG,
  EbookLandingConfig,
} from '../lib/ebookLanding';

type EditorTab = 'basics' | 'media' | 'copy';

export default function EbookLanding() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const [activeTab, setActiveTab] = useState<EditorTab>('basics');
  const [form, setForm] = useState<EbookLandingConfig>(DEFAULT_EBOOK_LANDING_CONFIG);
  const [galleryText, setGalleryText] = useState('');

  const { data: liveConfig, isLoading } = useQuery({
    queryKey: ['ebook-landing-config'],
    queryFn: () => portalApi.getEbookLandingConfig(),
  });

  useEffect(() => {
    if (liveConfig) {
      setForm(liveConfig);
      setGalleryText((liveConfig.galleryImages || []).join('\n'));
    }
  }, [liveConfig]);

  const saveMutation = useMutation({
    mutationFn: (nextConfig: EbookLandingConfig) => portalApi.saveEbookLandingConfig(nextConfig),
    onSuccess: (saved) => {
      queryClient.setQueryData(['ebook-landing-config'], saved);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      success('Ebook landing configuration saved live to Firestore!');
    },
    onError: (err: any) => {
      error(err?.message || 'Failed to save ebook landing config.');
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const galleryImages = galleryText
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http') || u.startsWith('/'));

    saveMutation.mutate({
      ...form,
      audiobookUrl: '',
      bumpEnabled: false,
      price: Number(form.price || 199),
      regularPrice: Number(form.regularPrice || 399),
      timerMinutes: Number(form.timerMinutes || 15),
      galleryImages,
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
        <span className="text-sm font-medium">Loading Ebook Landing Controller...</span>
      </div>
    );
  }

  const tabs: Array<{ id: EditorTab; label: string; icon: React.ComponentType<any> }> = [
    { id: 'basics', label: 'Pricing & PDF Links', icon: FileText },
    { id: 'media', label: 'Mockups & Gallery (ImgBB)', icon: ImageIcon },
    { id: 'copy', label: 'Headline, Points & FAQs', icon: Layers },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-16">
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-white tracking-tight">
                Ebook Standalone Landing (/ebook)
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-bold uppercase tracking-wider">
                2-in-1 PDFs · Unlisted
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Controls Hindi &amp; English PDF links, ImgBB cover mockups, pricing, and clear-cut landing points on vaultzet.shop/ebook.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
              className="rounded border-slate-700 text-sky-600 focus:ring-sky-500"
            />
            <span>{form.enabled ? 'Page Live' : 'Page Paused'}</span>
          </label>

          <a
            href="https://www.vaultzet.shop/100-non-negotiable-rules-for-men"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Live Page</span>
          </a>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-sky-600 border-sky-500 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'basics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
              Pricing &amp; Titles
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Book Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Hindi Title</label>
                <input
                  type="text"
                  value={form.hindiTitle}
                  onChange={(e) => setForm((p) => ({ ...p, hindiTitle: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Timer (Minutes)</label>
                <input
                  type="number"
                  min={1}
                  value={form.timerMinutes}
                  onChange={(e) => setForm((p) => ({ ...p, timerMinutes: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Sale Price (INR)</label>
                <input
                  type="number"
                  min={1}
                  value={form.price}
                  onChange={(e) => setForm((p) => ({ ...p, price: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-bold text-emerald-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Original Price</label>
                <input
                  type="number"
                  min={1}
                  value={form.regularPrice}
                  onChange={(e) => setForm((p) => ({ ...p, regularPrice: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-300"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
              2-in-1 PDF Delivery Links (Google Drive)
            </h2>
            <p className="text-xs text-slate-400">
              Dono Hindi PDF aur English PDF links Cashfree payment ke baad `/ebook/success` aur Gmail par bheje jate hain.
            </p>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                <FileText className="w-3.5 h-3.5 text-sky-400" />
                <span>1. Hindi Edition PDF Drive URL</span>
              </label>
              <input
                type="url"
                value={form.hindiPdfUrl}
                onChange={(e) => setForm((p) => ({ ...p, hindiPdfUrl: e.target.value }))}
                placeholder="https://drive.google.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                <span>2. English Edition PDF Drive URL</span>
              </label>
              <input
                type="url"
                value={form.englishPdfUrl}
                onChange={(e) => setForm((p) => ({ ...p, englishPdfUrl: e.target.value }))}
                placeholder="https://drive.google.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">CTA Button Label</label>
              <input
                type="text"
                value={form.ctaPrimaryLabel}
                onChange={(e) => setForm((p) => ({ ...p, ctaPrimaryLabel: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'media' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-white">
              Product Cover Mockup &amp; Page Preview Gallery (ImgBB)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Upload your main cover mockup and Hindi/English inside page spreads via ImgBB.
            </p>
          </div>

          <ProductMediaFields
            featuredImage={form.featuredImage}
            previewVideoUrl=""
            galleryImagesText={galleryText}
            onChangeFeaturedImage={(url) => setForm((p) => ({ ...p, featuredImage: url }))}
            onChangePreviewVideoUrl={() => {}}
            onChangeGalleryImagesText={setGalleryText}
            onNotifySuccess={success}
            onNotifyError={error}
          />
        </div>
      )}

      {activeTab === 'copy' && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
              Animated Header Headline &amp; Clear-Cut Points
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Main Headline (Animated Bold Header)</label>
              <input
                type="text"
                value={form.heroHeadline}
                onChange={(e) => setForm((p) => ({ ...p, heroHeadline: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Short Tagline (1-Line)</label>
              <input
                type="text"
                value={form.heroSubheadline}
                onChange={(e) => setForm((p) => ({ ...p, heroSubheadline: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Clear-Cut Transcript Points (One per line)
              </label>
              <textarea
                rows={5}
                value={form.heroBullets.join('\n')}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    heroBullets: e.target.value.split('\n').filter((l) => l.trim()),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
                FAQs ({form.faqs.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    faqs: [...p.faqs, { question: '', answer: '' }],
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-sky-600/20 border border-sky-500/40 text-sky-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add FAQ
              </button>
            </div>

            <div className="space-y-3">
              {form.faqs.map((faq, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-400">FAQ #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          faqs: p.faqs.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={faq.question}
                    placeholder="Question"
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        faqs: p.faqs.map((item, i) =>
                          i === idx ? { ...item, question: e.target.value } : item
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white font-semibold"
                  />
                  <textarea
                    rows={2}
                    value={faq.answer}
                    placeholder="Short 1-2 line answer"
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        faqs: p.faqs.map((item, i) =>
                          i === idx ? { ...item, answer: e.target.value } : item
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 rounded-2xl px-5 py-3.5">
        <span className="text-xs text-slate-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-sky-400" />
          <span>
            Updates Firestore <code>products/ebook-100-non-negotiable-rules</code> cleanly as unlisted (`status: &apos;private&apos;`).
          </span>
        </span>
        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save All</span>
        </button>
      </div>
    </form>
  );
}
