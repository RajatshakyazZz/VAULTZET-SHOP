'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  MessageCircle,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';

interface EnvStatus {
  metaTokenConfigured: boolean;
  phoneNumberIdConfigured: boolean;
  phoneNumberIdPreview: string;
  webhookConfigured: boolean;
  envTemplateName: string | null;
  envTemplateLang: string | null;
  ready: boolean;
}

interface DeliverySettings {
  autoDeliveryEnabled: boolean;
  provider: 'meta_cloud_api' | 'custom_webhook';
  templateName: string;
  templateLang: string;
  deliveryMode: 'template' | 'text';
  customClosingNote: string;
  supportContactLine: string;
}

interface DeliveryLog {
  id: string;
  orderNumber: string;
  recipient: string;
  customerName: string;
  status: 'sent' | 'failed';
  provider: string;
  messageId: string | null;
  error: string | null;
  itemCount: number;
  timestamp: string;
}

const ADMIN_KEY_STORAGE = 'vaultzet_admin_key_cache';

export default function AdminWhatsappDeliveryPage() {
  const [adminKey, setAdminKey] = useState('');
  const [needsKeyPrompt, setNeedsKeyPrompt] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const [envStatus, setEnvStatus] = useState<EnvStatus | null>(null);
  const [settings, setSettings] = useState<DeliverySettings>({
    autoDeliveryEnabled: true,
    provider: 'meta_cloud_api',
    templateName: 'vaultzet_order_delivery',
    templateLang: 'en',
    deliveryMode: 'template',
    customClosingNote:
      'Save these Google Drive links for lifetime access. Reply here or email support@vaultzet.shop if you ever need assistance!',
    supportContactLine: '+91 78953 17940 • support@vaultzet.shop',
  });
  const [templatePreview, setTemplatePreview] = useState<{
    name: string;
    category: string;
    language: string;
    bodyText: string;
  } | null>(null);
  const [logs, setLogs] = useState<DeliveryLog[]>([]);

  const [testPhone, setTestPhone] = useState('');
  const [testName, setTestName] = useState('Rajat');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ADMIN_KEY_STORAGE);
      if (saved) setAdminKey(saved);
    } catch {}
  }, []);

  const buildHeaders = useCallback(
    (override?: string) => {
      const h: Record<string, string> = { 'Content-Type': 'application/json' };
      const storageKey =
        typeof window !== 'undefined' ? window.localStorage.getItem(ADMIN_KEY_STORAGE) || '' : '';
      const k = (override ?? (adminKey || storageKey)).trim();
      if (k) h['x-admin-key'] = k;
      return h;
    },
    [adminKey]
  );

  const loadConfig = useCallback(
    async (override?: string) => {
      setIsLoading(true);
      try {
        const res = await fetch('/api/admin/whatsapp-delivery', {
          headers: buildHeaders(override),
          cache: 'no-store',
        });
        if (res.status === 401) {
          setNeedsKeyPrompt(true);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('vaultzet:admin-unauthorized'));
          }
          setIsLoading(false);
          return;
        }
        const data = await res.json();
        if (!res.ok || !data.success) {
          setBanner({ type: 'error', text: data?.error || 'Could not load WhatsApp settings.' });
          return;
        }
        setNeedsKeyPrompt(false);
        if (data.envStatus) setEnvStatus(data.envStatus);
        if (data.settings) setSettings(data.settings);
        if (data.recommendedTemplate) setTemplatePreview(data.recommendedTemplate);
        if (Array.isArray(data.logs)) setLogs(data.logs);
      } catch (err: any) {
        setBanner({ type: 'error', text: err?.message || 'Network error loading config.' });
      } finally {
        setIsLoading(false);
      }
    },
    [buildHeaders]
  );

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = adminKey.trim();
    if (!clean) return;
    try {
      window.localStorage.setItem(ADMIN_KEY_STORAGE, clean);
    } catch {}
    await loadConfig(clean);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/whatsapp-delivery', {
        method: 'PATCH',
        headers: buildHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: 'error', text: data?.error || 'Could not save settings.' });
        return;
      }
      if (data.settings) setSettings(data.settings);
      setBanner({ type: 'success', text: 'Auto WhatsApp Order Delivery settings saved cleanly.' });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Save failed.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTesting(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/whatsapp-delivery', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          action: 'test',
          phone: testPhone.trim(),
          customerName: testName.trim() || 'Rajat',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({
          type: 'error',
          text: `Test WhatsApp failed: ${data?.error || 'Check Meta token, Phone Number ID & approved template name.'}`,
        });
        await loadConfig();
        return;
      }
      setBanner({
        type: 'success',
        text: `Test Thank-You + Bundle Link delivered via ${data.provider} to +${data.recipient} (ID: ${data.messageId}).`,
      });
      await loadConfig();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Network error sending test message.' });
    } finally {
      setIsTesting(false);
    }
  };

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Admin Hub
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
              <MessageCircle className="w-7 h-7 text-emerald-400 shrink-0" />
              <span>Auto WhatsApp Order Delivery (Post-Purchase)</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Payment success hote hi buyer ke entered WhatsApp number par automatic Thank-You Note aur Google Drive Bundle Links send karein.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 ${
                envStatus?.ready
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  envStatus?.ready ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {envStatus?.ready ? 'Meta Cloud API Ready' : 'Vercel Env Keys Pending'}
            </span>
            <button
              onClick={() => loadConfig()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {needsKeyPrompt && (
          <form onSubmit={handleUnlock} className="p-5 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-3">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <KeyRound className="w-4 h-4" />
              Admin Key Required
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                placeholder="Enter ADMIN_KEY"
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm"
              >
                Unlock Settings
              </button>
            </div>
          </form>
        )}

        {banner && (
          <div
            className={`p-4 rounded-2xl border flex items-start gap-2.5 text-xs sm:text-sm font-medium ${
              banner.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
            }`}
          >
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {/* Env Var Setup Status */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Step 1: Vercel Environment Variables (Secret &amp; Server-Only)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div>
                <code className="font-mono text-emerald-300 font-bold">META_WHATSAPP_ACCESS_TOKEN</code>
                <p className="text-[11px] text-slate-400 mt-0.5">Meta System User Permanent Token</p>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                  envStatus?.metaTokenConfigured
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {envStatus?.metaTokenConfigured ? 'SET' : 'MISSING'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div>
                <code className="font-mono text-emerald-300 font-bold">META_WHATSAPP_PHONE_NUMBER_ID</code>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {envStatus?.phoneNumberIdPreview
                    ? `ID: ${envStatus.phoneNumberIdPreview}`
                    : 'Meta WhatsApp API Phone Number ID'}
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                  envStatus?.phoneNumberIdConfigured
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {envStatus?.phoneNumberIdConfigured ? 'SET' : 'MISSING'}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Meta Business Manager &rarr; Billing mein <strong>Prepaid UPI Deposit</strong> select karke balance add karein (~₹0.14/order). Uske baad <code className="text-slate-200">META_WHATSAPP_ACCESS_TOKEN</code> aur <code className="text-slate-200">META_WHATSAPP_PHONE_NUMBER_ID</code> Vercel Environment Variables mein save karke Redeploy karein.
          </p>
        </div>

        {/* Utility Template Copy Card + Settings Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Step 2: Meta Utility Template (Copy &amp; Approve)
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Meta WhatsApp Manager &rarr; Message Templates &rarr; Create Template (Category: <strong>UTILITY</strong>)
                </p>
              </div>
              {templatePreview && (
                <button
                  type="button"
                  onClick={() => copyText(templatePreview.bodyText, 'tpl')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedId === 'tpl' ? 'Copied!' : 'Copy Body'}</span>
                </button>
              )}
            </div>

            {templatePreview && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-sky-300">
                    Name: {templatePreview.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-emerald-300">
                    Category: {templatePreview.category}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-amber-300">
                    Lang: {templatePreview.language}
                  </span>
                </div>
                <pre className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                  {templatePreview.bodyText}
                </pre>
                <p className="text-[11px] text-slate-400">
                  <strong>Variables mapping:</strong> {'{{1}}'} Customer Name • {'{{2}}'} Order ID &amp; Paid Amount • {'{{3}}'} Purchased Pack(s) • {'{{4}}'} Google Drive Link(s) + Order Portal Link
                </p>
              </div>
            )}
          </div>

          <form onSubmit={handleSave} className="lg:col-span-6 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-white">Delivery Rules &amp; Template Config</h2>

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-white block">Enable Automatic Delivery on Payment Success</span>
                <span className="text-[11px] text-slate-400">Runs automatically when Cashfree confirms PAID</span>
              </div>
              <input
                type="checkbox"
                checked={settings.autoDeliveryEnabled}
                onChange={(e) => setSettings((s) => ({ ...s, autoDeliveryEnabled: e.target.checked }))}
                className="w-5 h-5 accent-emerald-500 rounded"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Meta Template Name</label>
                <input
                  type="text"
                  value={settings.templateName}
                  onChange={(e) => setSettings((s) => ({ ...s, templateName: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Template Language</label>
                <input
                  type="text"
                  value={settings.templateLang}
                  onChange={(e) => setSettings((s) => ({ ...s, templateLang: e.target.value }))}
                  placeholder="en or en_US"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Provider Mode</label>
                <select
                  value={settings.provider}
                  onChange={(e) => setSettings((s) => ({ ...s, provider: e.target.value as any }))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="meta_cloud_api">Meta Official WhatsApp Cloud API</option>
                  <option value="custom_webhook">Custom Webhook (WHATSAPP_WEBHOOK_URL)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Message Type</label>
                <select
                  value={settings.deliveryMode}
                  onChange={(e) => setSettings((s) => ({ ...s, deliveryMode: e.target.value as any }))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="template">Utility Template (Works Anytime - Recommended)</option>
                  <option value="text">Free-Form Text (24h Window / Webhook Only)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Custom Thank-You Closing Note (for Text/Webhook mode)</label>
              <textarea
                rows={2}
                value={settings.customClosingNote}
                onChange={(e) => setSettings((s) => ({ ...s, customClosingNote: e.target.value }))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Delivery Settings</span>
            </button>
          </form>
        </div>

        {/* Test Sender & Recent Logs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSendTest} className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-white">Step 3: Send Live Test Delivery</h2>
            <p className="text-[11px] text-slate-400">
              Apne number par test Thank-You Note + Sample Bundle Link bhej kar verify karein.
            </p>
            <input
              type="text"
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
              placeholder="Customer Name (e.g. Rajat)"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
            <input
              type="tel"
              required
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="10-digit mobile (e.g. 7895317940)"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white"
            />
            <button
              type="submit"
              disabled={isTesting}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>Send Test WhatsApp Message</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-white">Recent Auto WhatsApp Deliveries ({logs.length})</h2>
            {logs.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Abhi tak koi WhatsApp API delivery log record nahi hua hai.
              </p>
            ) : (
              <div className="divide-y divide-slate-800 max-h-64 overflow-y-auto">
                {logs.map((l) => (
                  <div key={l.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        #{l.orderNumber} • +{l.recipient} ({l.customerName})
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {l.error ? `Err: ${l.error}` : l.messageId ? `ID: ${l.messageId}` : l.provider}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                        l.status === 'sent'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {l.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
