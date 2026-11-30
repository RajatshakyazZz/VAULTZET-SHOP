import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Headphones,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import ProductMediaFields from '../components/common/ProductMediaFields';
import { uploadImageToImgBB } from '../lib/imgbb';
import {
  DEFAULT_EBOOK_LANDING_CONFIG,
  EbookLandingConfig,
} from '../lib/ebookLanding';

type EditorTab = 'basics' | 'media' | 'bump' | 'copy';

export default function EbookLanding() {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const [activeTab, setActiveTab] = useState<EditorTab>('basics');
  const [form, setForm] = useState<EbookLandingConfig>(DEFAULT_EBOOK_LANDING_CONFIG);
  const [galleryText, setGalleryText] = useState('');
  const [isBumpUploading, setIsBumpUploading] = useState(false);
  const bumpFileRef = useRef<HTMLInputElement>(null);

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
      price: Number(form.price || 199),
      regularPrice: Number(form.regularPrice || 999),
      bumpPrice: Number(form.bumpPrice || 499),
      bumpRegularPrice: Number(form.bumpRegularPrice || 999),
      timerMinutes: Number(form.timerMinutes || 15),
      galleryImages,
    });
  };

  const handleBumpImageUpload = async (file?: File | null) => {
    if (!file) return;
    setIsBumpUploading(true);
    try {
      const res = await uploadImageToImgBB(file);
      setForm((prev) => ({ ...prev, bumpImage: res.url }));
      success('Bump mockup image uploaded to ImgBB!');
    } catch (err: any) {
      error(err?.message || 'Failed to upload bump mockup.');
    } finally {
      setIsBumpUploading(false);
      if (bumpFileRef.current) bumpFileRef.current.value = '';
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
        <span className="text-sm font-medium">Loading Ebook Landing Controller...</span>
      </div>
    );
  }

  const tabs: Array<{ id: EditorTab; label: string; icon: React.ComponentType<any> }> = [
    { id: 'basics', label: 'Pricing & Drive Links', icon: FileText },
    { id: 'media', label: 'Mockups & Gallery (ImgBB)', icon: ImageIcon },
    { id: 'bump', label: 'Checkout Order Bump', icon: Sparkles },
    { id: 'copy', label: 'Copy, Pillars & FAQs', icon: Layers },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-16">
      {/* Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-white tracking-tight">
                Ebook Standalone Landing (/ebook)
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-teal-500/15 border border-teal-500/30 text-teal-300 text-[10px] font-bold uppercase tracking-wider">
                Unlisted Funnel · Private Status
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Controls every mockup, ImgBB image, price, Drive link, and Cashfree bump on vaultzet.shop/ebook without listing inside the main store.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
              className="rounded border-slate-700 text-blue-600 focus:ring-blue-500"
            />
            <span>{form.enabled ? 'Page Live' : 'Page Paused'}</span>
          </label>

          <a
            href="https://www.vaultzet.shop/ebook"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open /ebook</span>
          </a>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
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

      {/* Tabs */}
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
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BASICS, PRICING & 3-IN-1 GOOGLE DRIVE LINKS */}
      {activeTab === 'basics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
              Offer Pricing & Titles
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
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Original Price (Strike-through)</label>
                <input
                  type="number"
                  min={1}
                  value={form.regularPrice}
                  onChange={(e) => setForm((p) => ({ ...p, regularPrice: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Hero CTA Label</label>
                <input
                  type="text"
                  value={form.ctaPrimaryLabel}
                  onChange={(e) => setForm((p) => ({ ...p, ctaPrimaryLabel: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Social Proof Count</label>
                <input
                  type="text"
                  value={form.socialProofCount}
                  onChange={(e) => setForm((p) => ({ ...p, socialProofCount: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
              3-in-1 Instant Delivery Links (Google Drive)
            </h2>
            <p className="text-xs text-slate-400">
              Yeh teeno links buyer ko checkout ke baad `/ebook/success` page, Email aur Telegram alert mein automatically milenge.
            </p>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                <FileText className="w-3.5 h-3.5 text-rose-400" />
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
                <BookOpen className="w-3.5 h-3.5 text-blue-400" />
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
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                <Headphones className="w-3.5 h-3.5 text-teal-400" />
                <span>3. MP3 Audiobook Drive URL</span>
              </label>
              <input
                type="url"
                value={form.audiobookUrl}
                onChange={(e) => setForm((p) => ({ ...p, audiobookUrl: e.target.value }))}
                placeholder="https://drive.google.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Resource Summary Tag</label>
              <input
                type="text"
                value={form.totalSizeLabel}
                onChange={(e) => setForm((p) => ({ ...p, totalSizeLabel: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCT MOCKUP & GALLERY IMAGES (IMGBB) */}
      {activeTab === 'media' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-white">
              Product Cover Mockup &amp; Page Preview Gallery (ImgBB Upload)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Upload your ChatGPT-generated 3D book mockup as the Main Cover, and inside spreads / audiobook phone mockups into the Gallery Slider. Images upload directly to ImgBB.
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

      {/* TAB 3: CHECKOUT ORDER BUMP CONTROLLER */}
      {activeTab === 'bump' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5 max-w-4xl">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-extrabold text-white">
                Checkout One-Time Upgrade (Order Bump)
              </h2>
              <p className="text-xs text-slate-400">
                Shown as the high-converting dashed upgrade box inside /ebook/checkout. Synced automatically with Cashfree server pricing.
              </p>
            </div>
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.bumpEnabled}
                onChange={(e) => setForm((p) => ({ ...p, bumpEnabled: e.target.checked }))}
                className="rounded border-slate-700 text-blue-600"
              />
              <span>Enable Order Bump</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Bump Badge</label>
              <input
                type="text"
                value={form.bumpBadge}
                onChange={(e) => setForm((p) => ({ ...p, bumpBadge: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Bump Price (INR)</label>
                <input
                  type="number"
                  min={1}
                  value={form.bumpPrice}
                  onChange={(e) => setForm((p) => ({ ...p, bumpPrice: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-bold text-emerald-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Regular Price</label>
                <input
                  type="number"
                  min={1}
                  value={form.bumpRegularPrice}
                  onChange={(e) => setForm((p) => ({ ...p, bumpRegularPrice: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-300"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">Bump Offer Title</label>
            <input
              type="text"
              value={form.bumpTitle}
              onChange={(e) => setForm((p) => ({ ...p, bumpTitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">Bump Subtitle</label>
            <textarea
              rows={2}
              value={form.bumpSubtitle}
              onChange={(e) => setForm((p) => ({ ...p, bumpSubtitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Bump Google Drive / Community Invite Link
            </label>
            <input
              type="url"
              value={form.bumpDriveLink}
              onChange={(e) => setForm((p) => ({ ...p, bumpDriveLink: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
            />
          </div>

          {/* Bump Mockup ImgBB Uploader */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-300">
              Bump Mockup Image (ImgBB Upload or URL)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {form.bumpImage && (
                <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-700">
                  <img src={form.bumpImage} alt="Bump preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, bumpImage: '' }))}
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <input
                type="url"
                value={form.bumpImage}
                onChange={(e) => setForm((p) => ({ ...p, bumpImage: e.target.value }))}
                placeholder="https://i.ibb.co/..."
                className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                ref={bumpFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleBumpImageUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => bumpFileRef.current?.click()}
                disabled={isBumpUploading}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isBumpUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>Upload to ImgBB</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Bump Bullet Highlights (One per line)
            </label>
            <textarea
              rows={3}
              value={form.bumpBullets.join('\n')}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  bumpBullets: e.target.value.split('\n').filter((line) => line.trim()),
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
          </div>
        </div>
      )}

      {/* TAB 4: HERO COPY, PILLARS & FAQs */}
      {activeTab === 'copy' && (
        <div className="space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
              Hero Headline &amp; Bullets
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Eyebrow Badge</label>
              <input
                type="text"
                value={form.eyebrowBadge}
                onChange={(e) => setForm((p) => ({ ...p, eyebrowBadge: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Main Headline</label>
              <input
                type="text"
                value={form.heroHeadline}
                onChange={(e) => setForm((p) => ({ ...p, heroHeadline: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">Subheadline</label>
              <textarea
                rows={3}
                value={form.heroSubheadline}
                onChange={(e) => setForm((p) => ({ ...p, heroSubheadline: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Hero Checklist Bullets (One per line)
              </label>
              <textarea
                rows={4}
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

          {/* Editable FAQs */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
                Frequently Asked Questions ({form.faqs.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    faqs: [...p.faqs, { question: '', answer: '' }],
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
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
                    placeholder="Answer"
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

      {/* Save Status Pill Footer */}
      <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 rounded-2xl px-5 py-3.5">
        <span className="text-xs text-slate-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          <span>
            Saving updates Firestore docs <code>products/ebook-100-non-negotiable-rules</code> &amp;{' '}
            <code>products/ebook-100-non-negotiable-rules-bump</code> with <code>status: &apos;private&apos;</code>.
          </span>
        </span>
        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save All</span>
        </button>
      </div>
    </form>
  );
}
