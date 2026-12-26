import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2, Search, Globe, Loader2 } from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function MetaPixel() {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [savingTracking, setSavingTracking] = useState(false);
  const [savingSeo, setSavingSeo] = useState(false);

  const [form, setForm] = useState({
    enabled: true,
    pixel_id: '',
    capi_token: '',
    capi_token_masked: '',
    has_capi_token: false,
    test_event_code: '',
    ga4_measurement_id: '',
    track_pageviews: true,
    track_view_content: true,
    track_add_to_cart: true,
    track_initiate_checkout: true,
    track_purchase: true,
  });

  const [seoForm, setSeoForm] = useState({
    google: '',
    bing: '',
  });

  const apiBase = portalApi.getStoreApiBase();

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${apiBase}/api/admin/tracking`, { headers: portalApi.getAdminHeaders(), cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch(`${apiBase}/api/admin/seo-verification`, { headers: portalApi.getAdminHeaders(), cache: 'no-store' }).then((r) => r.json()).catch(() => null),
    ])
      .then(([tr, seo]) => {
        if (!active) return;
        if (tr?.success && tr?.config) {
          setForm((prev) => ({
            ...prev,
            ...tr.config,
            capi_token: tr.config.capi_token_masked || '',
          }));
        }
        if (seo?.success) {
          setSeoForm({
            google: seo.google || '',
            bing: seo.bing || '',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiBase]);

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTracking(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/tracking`, {
        method: 'POST',
        headers: portalApi.getAdminHeaders(),
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Save failed');
      setForm((prev) => ({
        ...prev,
        ...data.config,
        capi_token: data.config?.capi_token_masked || '',
      }));
      success('Tracking Updated', 'Dynamic Meta Pixel, CAPI v21.0 & GA4 saved (zero redeploy needed).');
    } catch (err: any) {
      error('Save Failed', err?.message || 'Could not save tracking configuration.');
    } finally {
      setSavingTracking(false);
    }
  };

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSeo(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/seo-verification`, {
        method: 'POST',
        headers: portalApi.getAdminHeaders(),
        body: JSON.stringify(seoForm),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Save failed');
      setSeoForm({ google: data.google || '', bing: data.bing || '' });
      success('SEO Verification Saved', 'Verification meta tags extracted & injected live into <head>.');
    } catch (err: any) {
      error('Save Failed', err?.message || 'Could not save verification tokens.');
    } finally {
      setSavingSeo(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[320px]">
        <Loader2 className="w-7 h-7 text-red-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-950 tracking-tight">
          Meta Pixel, CAPI v21.0, GA4 & SEO Verification
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 font-medium mt-0.5">
          Dynamic database-backed tracking & Search Console verification — changes apply live with zero redeploy.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Meta Pixel & GA4 */}
        <form onSubmit={handleSaveTracking} className="lg:col-span-7 p-6 rounded-lg bg-white border border-zinc-200 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
            <span className="text-xs font-bold text-zinc-700">Meta Pixel & CAPI v21.0 Status</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                className="w-4 h-4 rounded text-red-600 accent-red-600"
              />
              <span className="text-xs font-bold text-zinc-950">{form.enabled ? 'Enabled' : 'Disabled'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700 block">Meta Dataset / Pixel ID</label>
              <input
                type="text"
                value={form.pixel_id}
                onChange={(e) => setForm({ ...form, pixel_id: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700 block">GA4 Measurement ID</label>
              <input
                type="text"
                placeholder="G-XXXXXXXXXX"
                value={form.ga4_measurement_id}
                onChange={(e) => setForm({ ...form, ga4_measurement_id: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">
              Server-Side CAPI Access Token {form.has_capi_token && <span className="text-emerald-600 font-semibold">(Configured)</span>}
            </label>
            <input
              type="password"
              placeholder="Paste new EAAG... token to update"
              value={form.capi_token}
              onChange={(e) => setForm({ ...form, capi_token: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 block">Test Event Code (Optional)</label>
            <input
              type="text"
              placeholder="e.g. TEST12345"
              value={form.test_event_code}
              onChange={(e) => setForm({ ...form, test_event_code: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-950 font-mono"
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-zinc-200">
            <span className="text-xs font-bold text-zinc-500 block">Active Standard Events:</span>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { key: 'track_pageviews', label: 'PageView' },
                { key: 'track_view_content', label: 'ViewContent' },
                { key: 'track_add_to_cart', label: 'AddToCart' },
                { key: 'track_initiate_checkout', label: 'InitiateCheckout' },
                { key: 'track_purchase', label: 'Purchase (CAPI Deduped)' },
              ].map((ev) => (
                <label key={ev.key} className="flex items-center gap-2 text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean((form as any)[ev.key])}
                    onChange={(e) => setForm({ ...form, [ev.key]: e.target.checked })}
                    className="accent-red-600"
                  />
                  <span>{ev.label}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingTracking}
            className="px-6 py-2.5 rounded-md bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-sm transition-all flex items-center gap-2"
          >
            {savingTracking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Tracking Config</span>
          </button>
        </form>

        {/* Right Column: Google Search Console & Bing Verification */}
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleSaveSeo} className="p-6 rounded-lg bg-white border border-zinc-200 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-zinc-200">
              <Search className="w-4 h-4 text-red-600" />
              <h2 className="text-sm font-black text-zinc-950">Search Engine Verification</h2>
            </div>
            <p className="text-[11px] text-zinc-500">
              Paste either the <strong>full &lt;meta ...&gt; tag</strong> or just the raw token. Our server extracts the token and injects it dynamically into the root <code className="font-mono">&lt;head&gt;</code>.
            </p>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700 block">Google Search Console</label>
              <input
                type="text"
                placeholder='<meta name="google-site-verification" content="..." />'
                value={seoForm.google}
                onChange={(e) => setSeoForm({ ...seoForm, google: e.target.value })}
                className="w-full px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-700 block">Bing Webmaster Tools</label>
              <input
                type="text"
                placeholder='<meta name="msvalidate.01" content="..." />'
                value={seoForm.bing}
                onChange={(e) => setSeoForm({ ...seoForm, bing: e.target.value })}
                className="w-full px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={savingSeo}
              className="w-full py-2.5 rounded-md bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              {savingSeo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>Save Verification Tags</span>
            </button>
          </form>

          <div className="p-5 rounded-lg bg-white border border-zinc-200 space-y-2">
            <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>CAPI v21.0 Deduplication Active</span>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Early browser Meta Pixel events queue automatically until dynamic DB settings load, then fire with deterministic <code className="font-mono">event_id</code> matching server-side CAPI v21.0.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
