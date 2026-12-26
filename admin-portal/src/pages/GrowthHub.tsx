import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  ArrowLeft,
  Save,
  Megaphone,
  Zap,
  Flame,
  Star,
  Gift,
  Code2,
  Users,
  TrendingUp,
  Ticket,
  Mail,
  FileText,
  Palette,
  ArrowRightLeft,
  Search,
  ShoppingBag,
  Receipt,
  Download,
  Copy,
  Trash2,
  Plus,
  Loader2,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';

type ToolCategory = 'All' | 'Conversion' | 'Ads & Growth' | 'Content & SEO' | 'Operations';

interface HubToolMeta {
  id: string;
  name: string;
  category: Exclude<ToolCategory, 'All'>;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const HUB_TOOLS: HubToolMeta[] = [
  { id: 'offer-bar', name: 'Offer Bar, Timer & Promo Popup', category: 'Conversion', description: 'Top announcement bar, live countdown, and delayed coupon popup.', icon: Megaphone },
  { id: 'order-bump-combos', name: 'Order Bump & Combo Builder', category: 'Conversion', description: 'Legacy single bump, homepage combo packs & link to /order-bumps.', icon: Zap },
  { id: 'flash-sale', name: 'Bulk Flash Sale Scheduler', category: 'Conversion', description: '1-click % discount across categories with safe price backup & revert.', icon: Flame },
  { id: 'social-proof', name: 'Reviews & Social Proof Toast', category: 'Conversion', description: 'Recent-buyer live toast, testimonials & proof screenshots.', icon: Star },
  { id: 'lead-magnet', name: 'Lead Magnet / Exit-Intent', category: 'Conversion', description: 'Email/WhatsApp capture popup with private freebie Drive URL.', icon: Gift },
  { id: 'tracking-tags', name: 'Tracking Tags & Scripts', category: 'Ads & Growth', description: 'GTM, Google Ads conversion ID/label, Clarity, Hotjar & custom tags.', icon: Code2 },
  { id: 'audience-csv', name: 'Custom Audience CSV & Leads', category: 'Ads & Growth', description: 'View leads & export buyers/abandoned CSV for Meta & Google Ads.', icon: Users },
  { id: 'utm-roas', name: 'UTM Builder & ROAS Tracker', category: 'Ads & Growth', description: 'Campaign UTM link builder, daily ad spend log & net profit/ROAS.', icon: TrendingUp },
  { id: 'influencers', name: 'Influencer Promo Tracking', category: 'Ads & Growth', description: 'Auto-synced creator coupon codes & commission reports.', icon: Ticket },
  { id: 'email-templates', name: 'Email Template Editor', category: 'Content & SEO', description: 'Customize delivery & abandoned-cart email copy + test send.', icon: Mail },
  { id: 'content-cms', name: 'Blog, FAQs & Legal Pages CMS', category: 'Content & SEO', description: 'Publish SEO blog posts, edit FAQs & legal policy overrides.', icon: FileText },
  { id: 'branding-nav', name: 'Navigation, Branding & Socials', category: 'Content & SEO', description: 'Logo/favicon URLs, WhatsApp/email, social links & copyright.', icon: Palette },
  { id: 'redirects', name: '301 / 302 URL Redirects', category: 'Content & SEO', description: 'Forward old slugs cleanly with hit counters.', icon: ArrowRightLeft },
  { id: 'search-insights', name: 'Buyer Search Insights', category: 'Ads & Growth', description: 'Top buyer search queries, CTR & zero-result demand gaps.', icon: Search },
  { id: 'manual-order', name: 'Manual Order Creator', category: 'Operations', description: 'Create verified orders for direct UPI/WhatsApp DM sales.', icon: ShoppingBag },
  { id: 'gst-invoice', name: 'GST / PDF Invoice Settings', category: 'Operations', description: 'GSTIN, state code, tax rate, prefix & printable buyer invoices.', icon: Receipt },
  { id: 'backup-duplicate', name: 'Backup & Duplicate Product', category: 'Operations', description: 'Sanitized JSON export (no secrets) & 1-click product cloning.', icon: Download },
];

export default function GrowthHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTool = searchParams.get('tool') || '';
  const { success, error } = useToast();

  const [category, setCategory] = useState<ToolCategory>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [hubData, setHubData] = useState<any>(null);
  const [offers, setOffers] = useState<any>({});
  const [leadMagnetPrivate, setLeadMagnetPrivate] = useState<any>({
    freebieDriveUrl: '',
    freebieTitle: '',
    emailSubject: '',
  });
  const [emailTemplates, setEmailTemplates] = useState<any>({});
  const [testEmailTo, setTestEmailTo] = useState('');
  const [gstSettings, setGstSettings] = useState<any>({});
  const [flashForm, setFlashForm] = useState({ discountPercent: 20, category: 'all', endsAtIso: '' });

  // Secondary tool states
  const [leads, setLeads] = useState<any[]>([]);
  const [leadSummary, setLeadSummary] = useState<any>({});
  const [adSpendLogs, setAdSpendLogs] = useState<any[]>([]);
  const [roasSummary, setRoasSummary] = useState<any>({});
  const [spendForm, setSpendForm] = useState({ dateIst: new Date().toISOString().slice(0, 10), platform: 'Meta Ads', campaign: '', amountInr: '' });
  const [utmForm, setUtmForm] = useState({ baseUrl: 'https://www.vaultzet.shop/shop', source: 'instagram', medium: 'cpc', campaign: 'reels_launch', content: '' });

  const [influencers, setInfluencers] = useState<any[]>([]);
  const [infForm, setInfForm] = useState({ creatorName: '', handle: '', code: '', discountType: 'percent', discountAmount: 15, commissionPercent: 15, payoutInfo: '' });

  const [posts, setPosts] = useState<any[]>([]);
  const [legalFaq, setLegalFaq] = useState<any>({ faqs: [], privacyOverride: '', refundOverride: '', termsOverride: '' });
  const [postForm, setPostForm] = useState({ id: '', title: '', slug: '', excerpt: '', contentHtml: '', coverImage: '/og-banner.webp', category: 'Growth Guides', authorName: 'Vaultzet Editorial', authorAvatar: '/logo.webp', tags: '', published: true });

  const [redirects, setRedirects] = useState<any[]>([]);
  const [redirForm, setRedirForm] = useState({ fromPath: '', toUrl: '', statusCode: 301 });

  const [searchInsights, setSearchInsights] = useState<any>(null);
  const [manualForm, setManualForm] = useState({ customerName: '', customerEmail: '', customerPhone: '', productSlug: '', productTitle: '', amount: 99, paymentRef: '', sendEmail: true });
  const [manualResult, setManualResult] = useState<any>(null);

  const [products, setProducts] = useState<any[]>([]);
  const [cloneSourceId, setCloneSourceId] = useState('');

  const apiBase = portalApi.getStoreApiBase();
  const headers = () => portalApi.getAdminHeaders();

  const loadHub = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/growth-suite`, { headers: headers(), cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setHubData(data);
        setOffers(data.growthOffers || {});
        setLeadMagnetPrivate(data.leadMagnetPrivate || { freebieDriveUrl: '', freebieTitle: '', emailSubject: '' });
        setEmailTemplates(data.emailTemplates || {});
        setGstSettings(data.gstSettings || {});
        setLegalFaq(data.legalFaq || { faqs: [], privacyOverride: '', refundOverride: '', termsOverride: '' });
      }
      portalApi.getProducts().then((list) => setProducts(list || [])).catch(() => {});
    } catch (err: any) {
      error('Load Failed', err?.message || 'Unable to load Growth Hub.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHub();
  }, []);

  useEffect(() => {
    if (activeTool === 'audience-csv') {
      fetch(`${apiBase}/api/admin/growth-suite/leads`, { headers: headers() })
        .then((r) => r.json())
        .then((d) => { if (d?.success) { setLeads(d.leads || []); setLeadSummary(d.summary || {}); } })
        .catch(() => {});
    } else if (activeTool === 'utm-roas') {
      fetch(`${apiBase}/api/admin/growth-suite/ad-spend`, { headers: headers() })
        .then((r) => r.json())
        .then((d) => { if (d?.success) { setAdSpendLogs(d.logs || []); setRoasSummary(d.summary || {}); } })
        .catch(() => {});
    } else if (activeTool === 'influencers') {
      fetch(`${apiBase}/api/admin/growth-suite/influencers`, { headers: headers() })
        .then((r) => r.json())
        .then((d) => { if (d?.success) setInfluencers(d.influencers || []); })
        .catch(() => {});
    } else if (activeTool === 'content-cms') {
      fetch(`${apiBase}/api/admin/growth-suite/content-cms`, { headers: headers() })
        .then((r) => r.json())
        .then((d) => { if (d?.success) { setPosts(d.posts || []); if (d.legalFaq) setLegalFaq(d.legalFaq); } })
        .catch(() => {});
    } else if (activeTool === 'redirects') {
      fetch(`${apiBase}/api/admin/growth-suite/redirects`, { headers: headers() })
        .then((r) => r.json())
        .then((d) => { if (d?.success) setRedirects(d.redirects || []); })
        .catch(() => {});
    } else if (activeTool === 'search-insights') {
      fetch(`${apiBase}/api/admin/search-insights?preset=30d`, { headers: headers() })
        .then((r) => r.json())
        .then((d) => setSearchInsights(d))
        .catch(() => {});
    }
  }, [activeTool]);

  const saveOffersSection = async (patch: Record<string, any>, toastMsg = 'Settings saved live.') => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/growth-suite`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ action: 'save_offers', data: patch }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Save failed');
      setOffers(data.growthOffers || offers);
      success('Saved', toastMsg);
    } catch (err: any) {
      error('Save Failed', err?.message);
    } finally {
      setBusy(false);
    }
  };

  const filteredTools = useMemo(() => {
    return HUB_TOOLS.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
      }
      return true;
    });
  }, [category, search]);

  const generatedUtmUrl = useMemo(() => {
    try {
      const u = new URL(utmForm.baseUrl || 'https://www.vaultzet.shop/shop');
      if (utmForm.source) u.searchParams.set('utm_source', utmForm.source);
      if (utmForm.medium) u.searchParams.set('utm_medium', utmForm.medium);
      if (utmForm.campaign) u.searchParams.set('utm_campaign', utmForm.campaign);
      if (utmForm.content) u.searchParams.set('utm_content', utmForm.content);
      return u.toString();
    } catch {
      return utmForm.baseUrl;
    }
  }, [utmForm]);

  const activeToolMeta = HUB_TOOLS.find((t) => t.id === activeTool);

  const handleDownloadCsv = async (segment: string) => {
    try {
      const res = await fetch(`${apiBase}/api/admin/growth-suite/leads?export=csv&segment=${segment}`, { headers: headers() });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vaultzet-audience-${segment}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      success('CSV Exported', `Downloaded vaultzet-audience-${segment}.csv`);
    } catch (err: any) {
      error('Export Failed', err?.message);
    }
  };

  const handleExportBackup = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/growth-suite`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ action: 'export_backup' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Backup failed');
      const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vaultzet-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      success('Backup Exported', 'Sanitized JSON backup downloaded (secrets stripped).');
    } catch (err: any) {
      error('Backup Failed', err?.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[380px]">
        <Loader2 className="w-7 h-7 text-red-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          {activeTool && (
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="mb-2 inline-flex items-center gap-1 text-xs font-bold text-zinc-600 hover:text-red-600"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to All 17 Tools
            </button>
          )}
          <h1 className="text-2xl font-black text-zinc-950 tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-red-600" />
            {activeToolMeta ? activeToolMeta.name : 'Growth & Seller Hub (17 Pro Tools)'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
            {activeToolMeta
              ? activeToolMeta.description
              : 'All-in-one conversion, ad attribution, SEO CMS & store operations suite for vaultzet.shop.'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadHub}
          className="px-3.5 py-2 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-700 inline-flex items-center gap-1.5 self-start"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Refresh Data
        </button>
      </div>

      {/* Launcher Grid View */}
      {!activeTool && (
        <>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['All', 'Conversion', 'Ads & Growth', 'Content & SEO', 'Operations'] as ToolCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    category === cat
                      ? 'bg-zinc-950 text-white'
                      : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 17 tools..."
                className="w-full pl-9 pr-3 py-2 rounded-md border border-zinc-300 bg-white text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setSearchParams({ tool: tool.id })}
                  className="text-left p-5 rounded-xl bg-white border border-zinc-200 hover:border-red-400 hover:shadow-md transition-all group space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-lg bg-red-50 border border-red-100 text-red-600 flex items-center justify-center group-hover:bg-red-600 group-hover:text-white transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="px-2 py-0.5 rounded bg-zinc-100 text-[10px] font-bold text-zinc-600 uppercase">
                      {tool.category}
                    </span>
                  </div>
                  <div className="text-sm font-black text-zinc-950">{tool.name}</div>
                  <p className="text-xs text-zinc-500 leading-relaxed">{tool.description}</p>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* TOOL 1: Offer Bar, Timer & Promo Popup */}
      {activeTool === 'offer-bar' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-white border border-zinc-200 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-black">Top Announcement Offer Bar</h2>
              <label className="inline-flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={Boolean(offers.offerBar?.enabled)}
                  onChange={(e) => setOffers({ ...offers, offerBar: { ...offers.offerBar, enabled: e.target.checked } })}
                  className="accent-red-600"
                /> Enabled
              </label>
            </div>
            <input type="text" placeholder="Bar text" value={offers.offerBar?.text || ''} onChange={(e) => setOffers({ ...offers, offerBar: { ...offers.offerBar, text: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs" />
            <div className="grid grid-cols-2 gap-3">
              <input type="text" placeholder="CTA Text" value={offers.offerBar?.ctaText || ''} onChange={(e) => setOffers({ ...offers, offerBar: { ...offers.offerBar, ctaText: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
              <input type="text" placeholder="CTA Href" value={offers.offerBar?.ctaHref || ''} onChange={(e) => setOffers({ ...offers, offerBar: { ...offers.offerBar, ctaHref: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="color" value={offers.offerBar?.bgColor || '#dc2626'} onChange={(e) => setOffers({ ...offers, offerBar: { ...offers.offerBar, bgColor: e.target.value } })} className="h-9 w-full border rounded" />
              <input type="datetime-local" value={(offers.offerBar?.countdownEndIso || '').slice(0, 16)} onChange={(e) => setOffers({ ...offers, offerBar: { ...offers.offerBar, countdownEndIso: e.target.value ? new Date(e.target.value).toISOString() : '' } })} className="px-2 py-2 border rounded text-xs" />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={Boolean(offers.offerBar?.showTimer)} onChange={(e) => setOffers({ ...offers, offerBar: { ...offers.offerBar, showTimer: e.target.checked } })} className="accent-red-600" />
              Show live countdown timer
            </label>
          </div>

          <div className="p-5 rounded-xl bg-white border border-zinc-200 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-sm font-black">Delayed Promo Coupon Popup</h2>
              <label className="inline-flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={Boolean(offers.promoPopup?.enabled)}
                  onChange={(e) => setOffers({ ...offers, promoPopup: { ...offers.promoPopup, enabled: e.target.checked } })}
                  className="accent-red-600"
                /> Enabled
              </label>
            </div>
            <input type="text" placeholder="Popup title" value={offers.promoPopup?.title || ''} onChange={(e) => setOffers({ ...offers, promoPopup: { ...offers.promoPopup, title: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs" />
            <input type="text" placeholder="Subtitle" value={offers.promoPopup?.subtitle || ''} onChange={(e) => setOffers({ ...offers, promoPopup: { ...offers.promoPopup, subtitle: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs" />
            <div className="grid grid-cols-2 gap-3">
              <input type="text" placeholder="Coupon Code" value={offers.promoPopup?.couponCode || ''} onChange={(e) => setOffers({ ...offers, promoPopup: { ...offers.promoPopup, couponCode: e.target.value.toUpperCase() } })} className="px-3 py-2 border rounded text-xs font-mono font-bold" />
              <input type="number" placeholder="Delay (sec)" value={offers.promoPopup?.delaySeconds ?? 18} onChange={(e) => setOffers({ ...offers, promoPopup: { ...offers.promoPopup, delaySeconds: Number(e.target.value) } })} className="px-3 py-2 border rounded text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" placeholder="CTA Text" value={offers.promoPopup?.ctaText || ''} onChange={(e) => setOffers({ ...offers, promoPopup: { ...offers.promoPopup, ctaText: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
              <input type="text" placeholder="CTA Href" value={offers.promoPopup?.ctaHref || ''} onChange={(e) => setOffers({ ...offers, promoPopup: { ...offers.promoPopup, ctaHref: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
            </div>
          </div>

          <div className="lg:col-span-2 flex justify-end">
            <button type="button" disabled={busy} onClick={() => saveOffersSection({ offerBar: offers.offerBar, promoPopup: offers.promoPopup })} className="px-5 py-2.5 rounded-md bg-red-600 text-white text-xs font-bold inline-flex items-center gap-2">
              <Save className="w-4 h-4" /> Save Offer Bar & Popup
            </button>
          </div>
        </div>
      )}

      {/* TOOL 2: Order Bump & Combo Builder */}
      {activeTool === 'order-bump-combos' && (
        <div className="p-6 rounded-xl bg-white border border-zinc-200 space-y-5">
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-sm font-black text-red-900">Need per-page or custom Drive-link order bumps?</h3>
              <p className="text-xs text-red-700">Use the dedicated Order Bump Offers Manager. Saving combos here preserves all bumpRules safely.</p>
            </div>
            <Link to="/order-bumps" className="px-4 py-2 rounded-md bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5">
              Open /order-bumps <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b pb-5">
            <label className="flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={Boolean(offers.comboBuilder?.legacyBumpEnabled)} onChange={(e) => setOffers({ ...offers, comboBuilder: { ...offers.comboBuilder, legacyBumpEnabled: e.target.checked } })} className="accent-red-600" />
              Legacy Single Bump Active
            </label>
            <input type="text" placeholder="Product slug" value={offers.comboBuilder?.legacyBumpProductSlug || ''} onChange={(e) => setOffers({ ...offers, comboBuilder: { ...offers.comboBuilder, legacyBumpProductSlug: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input type="number" placeholder="Price (₹)" value={offers.comboBuilder?.legacyBumpPrice ?? 99} onChange={(e) => setOffers({ ...offers, comboBuilder: { ...offers.comboBuilder, legacyBumpPrice: Number(e.target.value) } })} className="px-3 py-2 border rounded text-xs" />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Homepage Combo Bundles</h3>
              <button
                type="button"
                onClick={() => {
                  const list = [...(offers.comboBuilder?.homepageCombos || [])];
                  list.push({ id: `combo_${Date.now()}`, enabled: true, title: 'Mega Creator Combo', subtitle: '3 viral packs at one price', badge: 'BEST VALUE', productSlugs: [], bundlePrice: 199, originalPrice: 999, ctaText: 'Grab Combo' });
                  setOffers({ ...offers, comboBuilder: { ...offers.comboBuilder, homepageCombos: list } });
                }}
                className="px-3 py-1.5 rounded bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Combo
              </button>
            </div>
            {(offers.comboBuilder?.homepageCombos || []).map((c: any, idx: number) => (
              <div key={c.id || idx} className="p-3.5 rounded-lg border border-zinc-200 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
                <input type="text" value={c.title} onChange={(e) => { const list = [...offers.comboBuilder.homepageCombos]; list[idx] = { ...c, title: e.target.value }; setOffers({ ...offers, comboBuilder: { ...offers.comboBuilder, homepageCombos: list } }); }} placeholder="Combo title" className="px-2.5 py-1.5 border rounded text-xs sm:col-span-2" />
                <input type="number" value={c.bundlePrice} onChange={(e) => { const list = [...offers.comboBuilder.homepageCombos]; list[idx] = { ...c, bundlePrice: Number(e.target.value) }; setOffers({ ...offers, comboBuilder: { ...offers.comboBuilder, homepageCombos: list } }); }} placeholder="Price" className="px-2.5 py-1.5 border rounded text-xs" />
                <button type="button" onClick={() => { const list = offers.comboBuilder.homepageCombos.filter((_: any, i: number) => i !== idx); setOffers({ ...offers, comboBuilder: { ...offers.comboBuilder, homepageCombos: list } }); }} className="px-2.5 py-1.5 rounded border border-red-200 text-red-600 text-xs font-bold">Remove</button>
              </div>
            ))}
          </div>

          <button type="button" disabled={busy} onClick={() => saveOffersSection({ comboBuilder: offers.comboBuilder }, 'Combo builder saved (bumpRules preserved).')} className="px-5 py-2.5 rounded-md bg-red-600 text-white text-xs font-bold inline-flex items-center gap-2">
            <Save className="w-4 h-4" /> Save Combo Builder
          </button>
        </div>
      )}

      {/* TOOL 3: Bulk Flash Sale Scheduler */}
      {activeTool === 'flash-sale' && (
        <div className="p-6 rounded-xl bg-white border border-zinc-200 space-y-5 max-w-2xl">
          <div className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs space-y-1">
            <div className="font-black text-zinc-900">Status: {offers.flashSale?.active ? `ACTIVE (${offers.flashSale.discountPercent}% OFF on ${offers.flashSale.appliedCount} products)` : 'Inactive'}</div>
            <div className="text-zinc-500">
              Price Backup: {hubData?.flashSaleBackupMeta?.hasBackup ? `Saved (${hubData.flashSaleBackupMeta.count} products backed up)` : 'No active backup yet'}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">Discount %</label>
              <input type="number" min={5} max={85} value={flashForm.discountPercent} onChange={(e) => setFlashForm({ ...flashForm, discountPercent: Number(e.target.value) })} className="w-full px-3 py-2 border rounded text-xs font-bold" />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Category</label>
              <input type="text" placeholder="all or category name" value={flashForm.category} onChange={(e) => setFlashForm({ ...flashForm, category: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Ends At</label>
              <input type="datetime-local" value={flashForm.endsAtIso} onChange={(e) => setFlashForm({ ...flashForm, endsAtIso: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
            </div>
          </div>
          <div className="flex gap-3 flex-wrap">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await fetch(`${apiBase}/api/admin/growth-suite`, {
                    method: 'POST', headers: headers(),
                    body: JSON.stringify({ action: 'apply_flash_sale', ...flashForm }),
                  });
                  const d = await res.json();
                  if (!res.ok || !d?.success) throw new Error(d?.error || 'Failed');
                  success('Flash Sale Applied', `Updated ${d.applied} products in batches of 10.`);
                  loadHub();
                } catch (err: any) { error('Failed', err?.message); } finally { setBusy(false); }
              }}
              className="px-5 py-2.5 rounded-md bg-red-600 text-white text-xs font-bold"
            >
              Apply Flash Sale (Backup + Batch)
            </button>
            <button
              type="button"
              disabled={busy || !hubData?.flashSaleBackupMeta?.hasBackup}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await fetch(`${apiBase}/api/admin/growth-suite`, {
                    method: 'POST', headers: headers(),
                    body: JSON.stringify({ action: 'revert_flash_sale' }),
                  });
                  const d = await res.json();
                  if (!res.ok || !d?.success) throw new Error(d?.error || 'Failed');
                  success('Prices Restored', `Reverted ${d.restored} products back to original prices.`);
                  loadHub();
                } catch (err: any) { error('Failed', err?.message); } finally { setBusy(false); }
              }}
              className="px-5 py-2.5 rounded-md border border-zinc-300 bg-white text-zinc-900 text-xs font-bold disabled:opacity-50"
            >
              1-Click Revert Original Prices
            </button>
          </div>
        </div>
      )}

      {/* TOOL 4: Reviews & Social Proof Toast */}
      {activeTool === 'social-proof' && (
        <div className="p-6 rounded-xl bg-white border border-zinc-200 space-y-4">
          <label className="inline-flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={Boolean(offers.socialProof?.toastEnabled)} onChange={(e) => setOffers({ ...offers, socialProof: { ...offers.socialProof, toastEnabled: e.target.checked } })} className="accent-red-600" />
            Enable Live Recent-Buyer Toast on Storefront
          </label>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-black uppercase text-zinc-600">Recent Buyers List</h3>
              <button type="button" onClick={() => setOffers({ ...offers, socialProof: { ...offers.socialProof, recentBuyers: [...(offers.socialProof?.recentBuyers || []), { name: 'Rohit K.', city: 'Mumbai', productTitle: 'GTA 6 Reels Bundle', minutesAgo: 4 }] } })} className="px-2.5 py-1 rounded bg-zinc-950 text-white text-[11px] font-bold">+ Add Buyer</button>
            </div>
            {(offers.socialProof?.recentBuyers || []).map((b: any, idx: number) => (
              <div key={idx} className="grid grid-cols-4 gap-2">
                <input type="text" value={b.name} onChange={(e) => { const l = [...offers.socialProof.recentBuyers]; l[idx] = { ...b, name: e.target.value }; setOffers({ ...offers, socialProof: { ...offers.socialProof, recentBuyers: l } }); }} placeholder="Name" className="px-2 py-1.5 border rounded text-xs" />
                <input type="text" value={b.city} onChange={(e) => { const l = [...offers.socialProof.recentBuyers]; l[idx] = { ...b, city: e.target.value }; setOffers({ ...offers, socialProof: { ...offers.socialProof, recentBuyers: l } }); }} placeholder="City" className="px-2 py-1.5 border rounded text-xs" />
                <input type="text" value={b.productTitle} onChange={(e) => { const l = [...offers.socialProof.recentBuyers]; l[idx] = { ...b, productTitle: e.target.value }; setOffers({ ...offers, socialProof: { ...offers.socialProof, recentBuyers: l } }); }} placeholder="Bundle" className="px-2 py-1.5 border rounded text-xs" />
                <button type="button" onClick={() => setOffers({ ...offers, socialProof: { ...offers.socialProof, recentBuyers: offers.socialProof.recentBuyers.filter((_: any, i: number) => i !== idx) } })} className="border border-red-200 text-red-600 rounded text-xs font-bold">Remove</button>
              </div>
            ))}
          </div>
          <button type="button" disabled={busy} onClick={() => saveOffersSection({ socialProof: offers.socialProof })} className="px-5 py-2.5 rounded-md bg-red-600 text-white text-xs font-bold inline-flex items-center gap-2">
            <Save className="w-4 h-4" /> Save Social Proof
          </button>
        </div>
      )}

      {/* TOOL 5: Lead Magnet / Exit-Intent */}
      {activeTool === 'lead-magnet' && (
        <div className="p-6 rounded-xl bg-white border border-zinc-200 space-y-4 max-w-2xl">
          <div className="flex gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={Boolean(offers.leadMagnet?.enabled)} onChange={(e) => setOffers({ ...offers, leadMagnet: { ...offers.leadMagnet, enabled: e.target.checked } })} className="accent-red-600" />
              Popup Enabled
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={Boolean(offers.leadMagnet?.triggerExitIntent)} onChange={(e) => setOffers({ ...offers, leadMagnet: { ...offers.leadMagnet, triggerExitIntent: e.target.checked } })} className="accent-red-600" />
              Trigger Exit-Intent
            </label>
          </div>
          <input type="text" placeholder="Popup Title" value={offers.leadMagnet?.title || ''} onChange={(e) => setOffers({ ...offers, leadMagnet: { ...offers.leadMagnet, title: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs" />
          <input type="text" placeholder="Subtitle" value={offers.leadMagnet?.subtitle || ''} onChange={(e) => setOffers({ ...offers, leadMagnet: { ...offers.leadMagnet, subtitle: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs" />
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
            <div className="text-xs font-extrabold text-amber-900">Private Freebie Drive Link (stored strictly in growth_private/lead_magnet)</div>
            <input type="url" placeholder="https://drive.google.com/drive/folders/..." value={leadMagnetPrivate.freebieDriveUrl || ''} onChange={(e) => setLeadMagnetPrivate({ ...leadMagnetPrivate, freebieDriveUrl: e.target.value })} className="w-full px-3 py-2 border border-amber-300 bg-white rounded text-xs font-mono" />
            <input type="text" placeholder="Email Subject" value={leadMagnetPrivate.emailSubject || ''} onChange={(e) => setLeadMagnetPrivate({ ...leadMagnetPrivate, emailSubject: e.target.value })} className="w-full px-3 py-2 border border-amber-300 bg-white rounded text-xs" />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await fetch(`${apiBase}/api/admin/growth-suite`, {
                  method: 'POST', headers: headers(),
                  body: JSON.stringify({ action: 'save_lead_magnet', publicConfig: offers.leadMagnet, privateConfig: leadMagnetPrivate }),
                });
                const d = await res.json();
                if (!res.ok || !d?.success) throw new Error(d?.error || 'Failed');
                success('Lead Magnet Saved', 'Private freebie URL securely stored server-side.');
              } catch (err: any) { error('Failed', err?.message); } finally { setBusy(false); }
            }}
            className="px-5 py-2.5 rounded-md bg-red-600 text-white text-xs font-bold"
          >
            Save Lead Magnet Settings
          </button>
        </div>
      )}

      {/* TOOL 6: Tracking Tags */}
      {activeTool === 'tracking-tags' && (
        <div className="p-6 rounded-xl bg-white border border-zinc-200 space-y-3 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" placeholder="GTM-XXXXXXX" value={offers.trackingTags?.gtmId || ''} onChange={(e) => setOffers({ ...offers, trackingTags: { ...offers.trackingTags, gtmId: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input type="text" placeholder="Google Ads ID (AW-123456)" value={offers.trackingTags?.googleAdsId || ''} onChange={(e) => setOffers({ ...offers, trackingTags: { ...offers.trackingTags, googleAdsId: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input type="text" placeholder="Conversion Label" value={offers.trackingTags?.googleAdsConversionLabel || ''} onChange={(e) => setOffers({ ...offers, trackingTags: { ...offers.trackingTags, googleAdsConversionLabel: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input type="text" placeholder="Microsoft Clarity ID" value={offers.trackingTags?.clarityId || ''} onChange={(e) => setOffers({ ...offers, trackingTags: { ...offers.trackingTags, clarityId: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input type="text" placeholder="Hotjar Site ID" value={offers.trackingTags?.hotjarId || ''} onChange={(e) => setOffers({ ...offers, trackingTags: { ...offers.trackingTags, hotjarId: e.target.value } })} className="px-3 py-2 border rounded text-xs font-mono" />
          </div>
          <textarea rows={3} placeholder="Custom Head Script (optional, sanitized)" value={offers.trackingTags?.customHeadScript || ''} onChange={(e) => setOffers({ ...offers, trackingTags: { ...offers.trackingTags, customHeadScript: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs font-mono" />
          <textarea rows={3} placeholder="Custom Body Script (optional, sanitized)" value={offers.trackingTags?.customBodyScript || ''} onChange={(e) => setOffers({ ...offers, trackingTags: { ...offers.trackingTags, customBodyScript: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs font-mono" />
          <button type="button" disabled={busy} onClick={() => saveOffersSection({ trackingTags: offers.trackingTags }, 'Tracking tags saved & sanitized.')} className="px-5 py-2.5 rounded-md bg-red-600 text-white text-xs font-bold">
            Save Tracking Tags
          </button>
        </div>
      )}

      {/* TOOL 7: Custom Audience CSV & Leads */}
      {activeTool === 'audience-csv' && (
        <div className="p-6 rounded-xl bg-white border border-zinc-200 space-y-4">
          <div className="flex flex-wrap gap-2">
            {['all', 'buyers', 'leads', 'abandoned'].map((seg) => (
              <button key={seg} type="button" onClick={() => handleDownloadCsv(seg)} className="px-4 py-2 rounded-md bg-zinc-950 text-white text-xs font-bold inline-flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> Export {seg.toUpperCase()} CSV
              </button>
            ))}
          </div>
          <div className="text-xs text-zinc-500">
            Buyers: <strong>{leadSummary.buyerCount || 0}</strong> · Lead Magnet: <strong>{leadSummary.leadCount || 0}</strong> · Abandoned: <strong>{leadSummary.abandonedCount || 0}</strong>
          </div>
          <div className="divide-y border rounded-lg">
            {leads.map((l) => (
              <div key={l.id} className="p-3 flex items-center justify-between text-xs gap-2">
                <div>
                  <div className="font-bold text-zinc-900">{l.email}</div>
                  <div className="text-zinc-500">{l.phone || 'No phone'} · {l.source} · {l.createdAt?.slice(0, 10)}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`${apiBase}/api/admin/growth-suite/leads?id=${encodeURIComponent(l.id)}`, { method: 'DELETE', headers: headers() });
                    setLeads((prev) => prev.filter((x) => x.id !== l.id));
                  }}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {leads.length === 0 && <div className="p-6 text-center text-xs text-zinc-500">No captured leads yet.</div>}
          </div>
        </div>
      )}

      {/* TOOL 8: UTM Builder & ROAS Tracker */}
      {activeTool === 'utm-roas' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 bg-white border rounded-xl"><div className="text-[11px] font-bold text-zinc-500">Total Revenue</div><div className="text-xl font-black text-zinc-950">₹{roasSummary.totalRevenue || 0}</div></div>
            <div className="p-4 bg-white border rounded-xl"><div className="text-[11px] font-bold text-zinc-500">Total Ad Spend</div><div className="text-xl font-black text-red-600">₹{roasSummary.totalSpend || 0}</div></div>
            <div className="p-4 bg-white border rounded-xl"><div className="text-[11px] font-bold text-zinc-500">Net Profit</div><div className="text-xl font-black text-emerald-600">₹{roasSummary.netProfit || 0}</div></div>
            <div className="p-4 bg-white border rounded-xl"><div className="text-[11px] font-bold text-zinc-500">ROAS</div><div className="text-xl font-black text-blue-600">{roasSummary.roas || 0}x</div></div>
          </div>

          <div className="p-5 bg-white border rounded-xl space-y-3">
            <h3 className="text-sm font-black">UTM Campaign Link Builder</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input value={utmForm.baseUrl} onChange={(e) => setUtmForm({ ...utmForm, baseUrl: e.target.value })} placeholder="Base URL" className="px-3 py-2 border rounded text-xs sm:col-span-2" />
              <input value={utmForm.source} onChange={(e) => setUtmForm({ ...utmForm, source: e.target.value })} placeholder="utm_source" className="px-3 py-2 border rounded text-xs" />
              <input value={utmForm.medium} onChange={(e) => setUtmForm({ ...utmForm, medium: e.target.value })} placeholder="utm_medium" className="px-3 py-2 border rounded text-xs" />
              <input value={utmForm.campaign} onChange={(e) => setUtmForm({ ...utmForm, campaign: e.target.value })} placeholder="utm_campaign" className="px-3 py-2 border rounded text-xs" />
              <input value={utmForm.content} onChange={(e) => setUtmForm({ ...utmForm, content: e.target.value })} placeholder="utm_content" className="px-3 py-2 border rounded text-xs" />
            </div>
            <div className="p-2.5 bg-zinc-50 border rounded flex items-center justify-between gap-2 text-xs font-mono">
              <span className="truncate">{generatedUtmUrl}</span>
              <button type="button" onClick={() => { navigator.clipboard.writeText(generatedUtmUrl); success('Copied', 'UTM link copied.'); }} className="px-2.5 py-1 bg-zinc-950 text-white rounded text-[11px] font-bold shrink-0 inline-flex items-center gap-1"><Copy className="w-3 h-3" /> Copy</button>
            </div>
          </div>

          <div className="p-5 bg-white border rounded-xl space-y-3">
            <h3 className="text-sm font-black">Log Daily Ad Spend</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <input type="date" value={spendForm.dateIst} onChange={(e) => setSpendForm({ ...spendForm, dateIst: e.target.value })} className="px-2 py-2 border rounded text-xs" />
              <input value={spendForm.platform} onChange={(e) => setSpendForm({ ...spendForm, platform: e.target.value })} placeholder="Platform" className="px-2 py-2 border rounded text-xs" />
              <input value={spendForm.campaign} onChange={(e) => setSpendForm({ ...spendForm, campaign: e.target.value })} placeholder="Campaign" className="px-2 py-2 border rounded text-xs" />
              <input type="number" value={spendForm.amountInr} onChange={(e) => setSpendForm({ ...spendForm, amountInr: e.target.value })} placeholder="Amount ₹" className="px-2 py-2 border rounded text-xs" />
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch(`${apiBase}/api/admin/growth-suite/ad-spend`, { method: 'POST', headers: headers(), body: JSON.stringify({ ...spendForm, amountInr: Number(spendForm.amountInr) }) });
                  const d = await res.json();
                  if (d?.success) { setAdSpendLogs((p) => [d.log, ...p]); setSpendForm({ ...spendForm, amountInr: '' }); success('Logged', 'Ad spend added.'); }
                }}
                className="px-3 py-2 bg-red-600 text-white rounded text-xs font-bold"
              >Add Spend</button>
            </div>
            <div className="divide-y">
              {adSpendLogs.map((l) => (
                <div key={l.id} className="py-2 flex items-center justify-between text-xs">
                  <span><strong>{l.dateIst}</strong> · {l.platform} · {l.campaign}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-black text-red-600">₹{l.amountInr}</span>
                    <button type="button" onClick={async () => { await fetch(`${apiBase}/api/admin/growth-suite/ad-spend?id=${encodeURIComponent(l.id)}`, { method: 'DELETE', headers: headers() }); setAdSpendLogs((p) => p.filter((x) => x.id !== l.id)); }} className="text-zinc-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TOOL 9: Influencer Promo Tracking */}
      {activeTool === 'influencers' && (
        <div className="p-6 bg-white border rounded-xl space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input placeholder="Creator Name" value={infForm.creatorName} onChange={(e) => setInfForm({ ...infForm, creatorName: e.target.value })} className="px-2.5 py-2 border rounded text-xs" />
            <input placeholder="@handle" value={infForm.handle} onChange={(e) => setInfForm({ ...infForm, handle: e.target.value })} className="px-2.5 py-2 border rounded text-xs" />
            <input placeholder="CODE" value={infForm.code} onChange={(e) => setInfForm({ ...infForm, code: e.target.value.toUpperCase() })} className="px-2.5 py-2 border rounded text-xs font-mono font-bold" />
            <input type="number" placeholder="Discount %" value={infForm.discountAmount} onChange={(e) => setInfForm({ ...infForm, discountAmount: Number(e.target.value) })} className="px-2.5 py-2 border rounded text-xs" />
            <input type="number" placeholder="Comm %" value={infForm.commissionPercent} onChange={(e) => setInfForm({ ...infForm, commissionPercent: Number(e.target.value) })} className="px-2.5 py-2 border rounded text-xs" />
            <button
              type="button"
              onClick={async () => {
                const res = await fetch(`${apiBase}/api/admin/growth-suite/influencers`, { method: 'POST', headers: headers(), body: JSON.stringify(infForm) });
                const d = await res.json();
                if (d?.success) {
                  setInfluencers((p) => [d.influencer, ...p.filter((x) => x.code !== d.influencer.code)]);
                  success('Synced', `Coupon ${d.influencer.code} auto-activated at checkout.`);
                } else error('Failed', d?.error);
              }}
              className="px-3 py-2 bg-red-600 text-white rounded text-xs font-bold"
            >Save & Sync</button>
          </div>
          <div className="divide-y border rounded-lg">
            {influencers.map((inf) => (
              <div key={inf.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-black text-red-600 mr-2">{inf.code}</span>
                  <strong>{inf.creatorName}</strong> {inf.handle && <span className="text-zinc-500">({inf.handle})</span>}
                </div>
                <div className="flex items-center gap-4">
                  <span>Uses: <strong>{inf.uses || 0}</strong></span>
                  <span>Rev: <strong>₹{inf.attributedRevenue || 0}</strong></span>
                  <span>Comm: <strong>₹{inf.commissionEarned || 0}</strong></span>
                  <button type="button" onClick={async () => { await fetch(`${apiBase}/api/admin/growth-suite/influencers?id=${encodeURIComponent(inf.code)}`, { method: 'DELETE', headers: headers() }); setInfluencers((p) => p.filter((x) => x.code !== inf.code)); success('Disabled', `${inf.code} deactivated in coupons.`); }} className="text-red-600 hover:underline font-bold">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOOL 10: Email Template Editor */}
      {activeTool === 'email-templates' && (
        <div className="p-6 bg-white border rounded-xl space-y-4 max-w-2xl">
          <input placeholder="Delivery Subject" value={emailTemplates.deliverySubject || ''} onChange={(e) => setEmailTemplates({ ...emailTemplates, deliverySubject: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
          <input placeholder="Delivery Headline" value={emailTemplates.deliveryHeadline || ''} onChange={(e) => setEmailTemplates({ ...emailTemplates, deliveryHeadline: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
          <textarea rows={3} placeholder="Delivery Intro" value={emailTemplates.deliveryIntro || ''} onChange={(e) => setEmailTemplates({ ...emailTemplates, deliveryIntro: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
          <input placeholder="Abandoned Subject" value={emailTemplates.abandonedSubject || ''} onChange={(e) => setEmailTemplates({ ...emailTemplates, abandonedSubject: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
          <textarea rows={2} placeholder="Abandoned Intro" value={emailTemplates.abandonedIntro || ''} onChange={(e) => setEmailTemplates({ ...emailTemplates, abandonedIntro: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
          <div className="flex gap-2 flex-wrap pt-2 border-t">
            <button type="button" onClick={async () => { const r = await fetch(`${apiBase}/api/admin/growth-suite`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'save_email_templates', templates: emailTemplates }) }); if (r.ok) success('Saved', 'Email templates updated.'); }} className="px-4 py-2 bg-red-600 text-white rounded text-xs font-bold">Save Templates</button>
            <input type="email" placeholder="Test recipient email" value={testEmailTo} onChange={(e) => setTestEmailTo(e.target.value)} className="px-3 py-2 border rounded text-xs flex-1 min-w-[200px]" />
            <button type="button" onClick={async () => { const r = await fetch(`${apiBase}/api/admin/growth-suite`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'send_test_email', to: testEmailTo }) }); const d = await r.json(); if (d?.success) success('Test Sent', 'Check inbox for sample email.'); else error('Failed', d?.error); }} className="px-4 py-2 bg-zinc-950 text-white rounded text-xs font-bold">Send Test Email</button>
          </div>
        </div>
      )}

      {/* TOOL 11: Blog, FAQs & Legal Pages CMS */}
      {activeTool === 'content-cms' && (
        <div className="space-y-5">
          <div className="p-5 bg-white border rounded-xl space-y-3">
            <h3 className="text-sm font-black">Publish SEO Blog Post</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input placeholder="Post Title" value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} className="px-3 py-2 border rounded text-xs" />
              <input placeholder="Slug (auto if blank)" value={postForm.slug} onChange={(e) => setPostForm({ ...postForm, slug: e.target.value })} className="px-3 py-2 border rounded text-xs font-mono" />
              <input placeholder="Cover Image URL" value={postForm.coverImage} onChange={(e) => setPostForm({ ...postForm, coverImage: e.target.value })} className="px-3 py-2 border rounded text-xs" />
              <input placeholder="Author Avatar URL (defaults /logo.webp)" value={postForm.authorAvatar} onChange={(e) => setPostForm({ ...postForm, authorAvatar: e.target.value })} className="px-3 py-2 border rounded text-xs" />
            </div>
            <input placeholder="Excerpt" value={postForm.excerpt} onChange={(e) => setPostForm({ ...postForm, excerpt: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
            <textarea rows={4} placeholder="HTML / Content" value={postForm.contentHtml} onChange={(e) => setPostForm({ ...postForm, contentHtml: e.target.value })} className="w-full px-3 py-2 border rounded text-xs font-mono" />
            <button type="button" onClick={async () => { const r = await fetch(`${apiBase}/api/admin/growth-suite/content-cms`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'save_post', post: postForm }) }); const d = await r.json(); if (d?.success) { setPosts((p) => [d.post, ...p.filter((x) => x.id !== d.post.id)]); success('Published', 'Blog post saved.'); } }} className="px-4 py-2 bg-red-600 text-white rounded text-xs font-bold">Publish Post</button>
            <div className="divide-y pt-2">
              {posts.map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                  <span><strong>{p.title}</strong> <span className="font-mono text-zinc-400">/{p.slug}</span></span>
                  <button type="button" onClick={async () => { await fetch(`${apiBase}/api/admin/growth-suite/content-cms?id=${encodeURIComponent(p.id)}`, { method: 'DELETE', headers: headers() }); setPosts((prev) => prev.filter((x) => x.id !== p.id)); }} className="text-red-600 font-bold">Delete</button>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 bg-white border rounded-xl space-y-3">
            <h3 className="text-sm font-black">Legal Pages Override (Leave blank to keep default Vaultzet policy)</h3>
            <textarea rows={3} placeholder="Privacy Policy Override" value={legalFaq.privacyOverride || ''} onChange={(e) => setLegalFaq({ ...legalFaq, privacyOverride: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
            <textarea rows={3} placeholder="Refund Policy Override" value={legalFaq.refundOverride || ''} onChange={(e) => setLegalFaq({ ...legalFaq, refundOverride: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
            <textarea rows={3} placeholder="Terms & Conditions Override" value={legalFaq.termsOverride || ''} onChange={(e) => setLegalFaq({ ...legalFaq, termsOverride: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
            <button type="button" onClick={async () => { const r = await fetch(`${apiBase}/api/admin/growth-suite/content-cms`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'save_legal_faq', legalFaq }) }); if (r.ok) success('Saved', 'Legal overrides updated.'); }} className="px-4 py-2 bg-zinc-950 text-white rounded text-xs font-bold">Save Legal & FAQs</button>
          </div>
        </div>
      )}

      {/* TOOL 12: Navigation, Branding & Social Links */}
      {activeTool === 'branding-nav' && (
        <div className="p-6 bg-white border rounded-xl space-y-3 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Logo URL" value={offers.brandingNav?.logoUrl || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, logoUrl: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="Favicon URL" value={offers.brandingNav?.faviconUrl || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, faviconUrl: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="Support WhatsApp" value={offers.brandingNav?.supportWhatsapp || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, supportWhatsapp: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="Support Email" value={offers.brandingNav?.supportEmail || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, supportEmail: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="Instagram URL" value={offers.brandingNav?.instagramUrl || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, instagramUrl: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="YouTube URL" value={offers.brandingNav?.youtubeUrl || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, youtubeUrl: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="Telegram URL" value={offers.brandingNav?.telegramUrl || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, telegramUrl: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="Facebook URL" value={offers.brandingNav?.facebookUrl || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, facebookUrl: e.target.value } })} className="px-3 py-2 border rounded text-xs" />
          </div>
          <input placeholder="Footer Copyright" value={offers.brandingNav?.footerCopyright || ''} onChange={(e) => setOffers({ ...offers, brandingNav: { ...offers.brandingNav, footerCopyright: e.target.value } })} className="w-full px-3 py-2 border rounded text-xs" />
          <button type="button" disabled={busy} onClick={() => saveOffersSection({ brandingNav: offers.brandingNav })} className="px-5 py-2.5 rounded-md bg-red-600 text-white text-xs font-bold">Save Branding & Socials</button>
        </div>
      )}

      {/* TOOL 13: 301 / 302 URL Redirects */}
      {activeTool === 'redirects' && (
        <div className="p-6 bg-white border rounded-xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input placeholder="/old-slug" value={redirForm.fromPath} onChange={(e) => setRedirForm({ ...redirForm, fromPath: e.target.value })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input placeholder="/product/new-slug or https://..." value={redirForm.toUrl} onChange={(e) => setRedirForm({ ...redirForm, toUrl: e.target.value })} className="px-3 py-2 border rounded text-xs font-mono sm:col-span-2" />
            <div className="flex gap-2">
              <select value={redirForm.statusCode} onChange={(e) => setRedirForm({ ...redirForm, statusCode: Number(e.target.value) })} className="px-2 py-2 border rounded text-xs">
                <option value={301}>301</option>
                <option value={302}>302</option>
              </select>
              <button type="button" onClick={async () => { const r = await fetch(`${apiBase}/api/admin/growth-suite/redirects`, { method: 'POST', headers: headers(), body: JSON.stringify(redirForm) }); const d = await r.json(); if (d?.success) { setRedirects((p) => [d.redirect, ...p.filter((x) => x.id !== d.redirect.id)]); setRedirForm({ fromPath: '', toUrl: '', statusCode: 301 }); success('Added', 'Redirect rule active.'); } else error('Failed', d?.error); }} className="px-4 py-2 bg-red-600 text-white rounded text-xs font-bold flex-1">Add</button>
            </div>
          </div>
          <div className="divide-y border rounded-lg">
            {redirects.map((r) => (
              <div key={r.id} className="p-3 flex items-center justify-between text-xs gap-2">
                <div className="font-mono"><strong>{r.fromPath}</strong> → {r.toUrl} <span className="ml-2 px-1.5 py-0.5 rounded bg-zinc-100 text-[10px] font-bold">{r.statusCode}</span></div>
                <div className="flex items-center gap-3">
                  <span className="text-zinc-500">Hits: <strong>{r.hits || 0}</strong></span>
                  <button type="button" onClick={async () => { await fetch(`${apiBase}/api/admin/growth-suite/redirects?id=${encodeURIComponent(r.id)}`, { method: 'DELETE', headers: headers() }); setRedirects((p) => p.filter((x) => x.id !== r.id)); }} className="text-red-600 font-bold">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOOL 14: Buyer Search Insights */}
      {activeTool === 'search-insights' && (
        <div className="p-6 bg-white border rounded-xl space-y-4">
          <div className="text-xs text-zinc-500">30-Day Buyer Search Queries & Zero-Result Opportunities</div>
          <div className="divide-y border rounded-lg">
            {(searchInsights?.rows || []).slice(0, 30).map((row: any) => (
              <div key={row.term} className="p-3 flex items-center justify-between text-xs">
                <span className="font-bold text-zinc-900">{row.term}</span>
                <div className="flex gap-4 text-zinc-600">
                  <span>Searches: <strong>{row.searchCount}</strong></span>
                  <span>Zero-Res: <strong>{row.zeroResultCount}</strong></span>
                  <span>CTR: <strong>{Math.round((row.ctr || 0) * 100)}%</strong></span>
                </div>
              </div>
            ))}
            {(!searchInsights?.rows || searchInsights.rows.length === 0) && (
              <div className="p-6 text-center text-xs text-zinc-500">No search insight events recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 15: Manual Order Creator */}
      {activeTool === 'manual-order' && (
        <div className="p-6 bg-white border rounded-xl space-y-4 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Customer Name" value={manualForm.customerName} onChange={(e) => setManualForm({ ...manualForm, customerName: e.target.value })} className="px-3 py-2 border rounded text-xs" />
            <input type="email" placeholder="Customer Email *" value={manualForm.customerEmail} onChange={(e) => setManualForm({ ...manualForm, customerEmail: e.target.value })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="WhatsApp / Phone" value={manualForm.customerPhone} onChange={(e) => setManualForm({ ...manualForm, customerPhone: e.target.value })} className="px-3 py-2 border rounded text-xs" />
            <input type="number" placeholder="Amount Paid (₹)" value={manualForm.amount} onChange={(e) => setManualForm({ ...manualForm, amount: Number(e.target.value) })} className="px-3 py-2 border rounded text-xs" />
            <select
              value={manualForm.productSlug}
              onChange={(e) => {
                const p = products.find((x) => x.slug === e.target.value);
                setManualForm({ ...manualForm, productSlug: e.target.value, productTitle: p?.name || manualForm.productTitle, amount: p?.price ?? manualForm.amount });
              }}
              className="px-3 py-2 border rounded text-xs"
            >
              <option value="">Select Store Product...</option>
              {products.map((p) => <option key={p.id} value={p.slug}>{p.name} (₹{p.price})</option>)}
            </select>
            <input placeholder="UPI Ref / Note" value={manualForm.paymentRef} onChange={(e) => setManualForm({ ...manualForm, paymentRef: e.target.value })} className="px-3 py-2 border rounded text-xs" />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={manualForm.sendEmail} onChange={(e) => setManualForm({ ...manualForm, sendEmail: e.target.checked })} className="accent-red-600" />
            Auto-send Google Drive delivery email
          </label>
          <div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await fetch(`${apiBase}/api/admin/orders/manual`, { method: 'POST', headers: headers(), body: JSON.stringify(manualForm) });
                  const d = await r.json();
                  if (!r.ok || !d?.success) throw new Error(d?.error || 'Failed');
                  setManualResult(d);
                  success('Order Created', `Manual order #${d.orderId} ready.`);
                } catch (err: any) { error('Failed', err?.message); } finally { setBusy(false); }
              }}
              className="px-5 py-2.5 bg-red-600 text-white rounded text-xs font-bold"
            >
              Create Verified Order & Generate Links
            </button>
          </div>
          {manualResult && (
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
              <div className="font-black text-emerald-900">Order #{manualResult.orderId} Created!</div>
              <div className="flex gap-2 flex-wrap">
                <a href={manualResult.orderSuccessUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 bg-zinc-950 text-white rounded font-bold">Open Order Success Page</a>
                <a href={manualResult.whatsappShareUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 bg-emerald-600 text-white rounded font-bold">Send via WhatsApp</a>
                <a href={manualResult.invoiceUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 border border-zinc-300 bg-white rounded font-bold">Open GST Invoice</a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOOL 16: GST / PDF Invoice Settings */}
      {activeTool === 'gst-invoice' && (
        <div className="p-6 bg-white border rounded-xl space-y-3 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Business Name" value={gstSettings.businessName || ''} onChange={(e) => setGstSettings({ ...gstSettings, businessName: e.target.value })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="GSTIN (optional)" value={gstSettings.gstin || ''} onChange={(e) => setGstSettings({ ...gstSettings, gstin: e.target.value.toUpperCase() })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input placeholder="State Code (e.g. 09)" value={gstSettings.stateCode || ''} onChange={(e) => setGstSettings({ ...gstSettings, stateCode: e.target.value })} className="px-3 py-2 border rounded text-xs" />
            <input placeholder="Invoice Prefix (VZ)" value={gstSettings.invoicePrefix || 'VZ'} onChange={(e) => setGstSettings({ ...gstSettings, invoicePrefix: e.target.value.toUpperCase() })} className="px-3 py-2 border rounded text-xs font-mono" />
            <input type="number" min={0} max={28} placeholder="GST Rate %" value={gstSettings.gstRatePercent ?? 0} onChange={(e) => setGstSettings({ ...gstSettings, gstRatePercent: Number(e.target.value) })} className="px-3 py-2 border rounded text-xs" />
            <label className="inline-flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={Boolean(gstSettings.showTaxBreakdown)} onChange={(e) => setGstSettings({ ...gstSettings, showTaxBreakdown: e.target.checked })} className="accent-red-600" /> Show GST Breakdown
            </label>
          </div>
          <input placeholder="Business Address" value={gstSettings.address || ''} onChange={(e) => setGstSettings({ ...gstSettings, address: e.target.value })} className="w-full px-3 py-2 border rounded text-xs" />
          <button type="button" onClick={async () => { const r = await fetch(`${apiBase}/api/admin/growth-suite`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'save_gst_settings', gstSettings }) }); if (r.ok) success('Saved', 'GST invoice settings updated.'); }} className="px-5 py-2.5 bg-red-600 text-white rounded text-xs font-bold">Save GST Settings</button>
        </div>
      )}

      {/* TOOL 17: Backup & Duplicate Product */}
      {activeTool === 'backup-duplicate' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-6 bg-white border rounded-xl space-y-3">
            <h3 className="text-sm font-black">Sanitized Full JSON Backup</h3>
            <p className="text-xs text-zinc-500">Exports catalog, categories, coupons, growth config, blogs & redirects while strictly stripping API keys, CAPI tokens, SMTP passwords, and Drive links.</p>
            <button type="button" disabled={busy} onClick={handleExportBackup} className="px-4 py-2.5 bg-zinc-950 text-white rounded text-xs font-bold inline-flex items-center gap-1.5">
              <Download className="w-4 h-4" /> Download Sanitized Backup JSON
            </button>
          </div>
          <div className="p-6 bg-white border rounded-xl space-y-3">
            <h3 className="text-sm font-black">1-Click Product Duplicate</h3>
            <select value={cloneSourceId} onChange={(e) => setCloneSourceId(e.target.value)} className="w-full px-3 py-2 border rounded text-xs">
              <option value="">Select product to clone...</option>
              {products.map((p) => <option key={p.id} value={p.slug || p.id}>{p.name}</option>)}
            </select>
            <button
              type="button"
              disabled={!cloneSourceId || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await fetch(`${apiBase}/api/admin/growth-suite`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'duplicate_product', productId: cloneSourceId }) });
                  const d = await r.json();
                  if (!r.ok || !d?.success) throw new Error(d?.error || 'Clone failed');
                  success('Cloned', `Created draft "${d.product.name}".`);
                } catch (err: any) { error('Clone Failed', err?.message); } finally { setBusy(false); }
              }}
              className="px-4 py-2.5 bg-red-600 text-white rounded text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Copy className="w-4 h-4" /> Clone Selected Product
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
