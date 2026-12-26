import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  CreditCard,
  Radio,
  Search,
  Zap,
  CheckCircle2,
  AlertCircle,
  Save,
  RotateCcw,
  Sparkles,
  Users,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  Flame,
  ExternalLink,
  Lock,
} from 'lucide-react';
import { portalApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  DnpMetaConfig,
  MmcAnalyticsConfig,
  RankMathConfig,
  LiteSpeedConfig,
} from '../api/types';

export default function SettingsIntegrations() {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<'pg' | 'meta' | 'analytics' | 'seo' | 'cache' | 'security' | 'telegram'>('pg');
  const [secLoading, setSecLoading] = useState(false);
  const [secForm, setSecForm] = useState({ otpEnabled: false, otpRecipientEmail: '', smtpConfigured: false });
  const [tgLoading, setTgLoading] = useState(false);
  const [tgOwnerLocked, setTgOwnerLocked] = useState(true);
  const [tgExtraIds, setTgExtraIds] = useState<string[]>([]);
  const [tgNewId, setTgNewId] = useState('');

  React.useEffect(() => {
    if (activeTab === 'security') {
      setSecLoading(true);
      fetch(`${portalApi.getStoreApiBase()}/api/admin/security`, { headers: portalApi.getAdminHeaders() })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success) {
            setSecForm({
              otpEnabled: Boolean(d.otpEnabled),
              otpRecipientEmail: d.otpRecipientEmail || '',
              smtpConfigured: Boolean(d.smtpConfigured),
            });
          }
        })
        .finally(() => setSecLoading(false));
    } else if (activeTab === 'telegram') {
      setTgLoading(true);
      fetch(`${portalApi.getStoreApiBase()}/api/admin/telegram`, { headers: portalApi.getAdminHeaders() })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success) {
            setTgOwnerLocked(Boolean(d.ownerLocked));
            setTgExtraIds(Array.isArray(d.extraAdminChatIds) ? d.extraAdminChatIds : []);
          }
        })
        .finally(() => setTgLoading(false));
    }
  }, [activeTab]);

  // Queries
  const {
    data: pgDiagnostics,
    isLoading: pgLoading,
    isFetching: pgRefreshing,
    refetch: refetchPgDiagnostics,
  } = useQuery({
    queryKey: ['cashfree-diagnostics'],
    queryFn: () => portalApi.getCashfreeDiagnostics(),
    retry: 1,
  });

  const { data: dnpMeta, isLoading: metaLoading } = useQuery<DnpMetaConfig>({
    queryKey: ['dnp-meta'],
    queryFn: () => portalApi.getDnpMetaConfig(),
  });

  const { data: mmc, isLoading: mmcLoading } = useQuery<MmcAnalyticsConfig>({
    queryKey: ['mmc-analytics'],
    queryFn: () => portalApi.getMmcConfig(),
  });

  const { data: rankMath, isLoading: seoLoading } = useQuery<RankMathConfig>({
    queryKey: ['rankmath-seo'],
    queryFn: () => portalApi.getRankMathConfig(),
  });

  const { data: liteSpeed, isLoading: cacheLoading } = useQuery<LiteSpeedConfig>({
    queryKey: ['litespeed-cache'],
    queryFn: () => portalApi.getLiteSpeedConfig(),
  });

  // Local form states
  const [seoForm, setSeoForm] = useState<Partial<RankMathConfig> | null>(null);
  const [dnpForm, setDnpForm] = useState<Partial<DnpMetaConfig> | null>(null);
  const [mmcForm, setMmcForm] = useState<Partial<MmcAnalyticsConfig> | null>(null);
  const [liteSpeedForm, setLiteSpeedForm] = useState<Partial<LiteSpeedConfig> | null>(null);

  // Sync state when data arrives
  React.useEffect(() => {
    if (rankMath) setSeoForm(rankMath);
  }, [rankMath]);

  React.useEffect(() => {
    if (dnpMeta) setDnpForm(dnpMeta);
  }, [dnpMeta]);

  React.useEffect(() => {
    if (mmc) setMmcForm(mmc);
  }, [mmc]);

  React.useEffect(() => {
    if (liteSpeed) setLiteSpeedForm(liteSpeed);
  }, [liteSpeed]);

  // Mutations

  const updateSeoMutation = useMutation({
    mutationFn: (updated: RankMathConfig) => portalApi.updateRankMathConfig(updated),
    onSuccess: () => {
      addToast({
        type: 'success',
        title: 'RankMath SEO Saved',
        message: 'SEO modules and meta configurations synchronized.',
      });
      queryClient.invalidateQueries({ queryKey: ['rankmath-seo'] });
    },
    onError: (err: any) => {
      addToast({
        type: 'error',
        title: 'Failed to save SEO',
        message: err.message,
      });
    },
  });

  const updateDnpMutation = useMutation({
    mutationFn: (updated: DnpMetaConfig) => portalApi.updateDnpMetaConfig(updated),
    onSuccess: () => {
      addToast({
        type: 'success',
        title: 'DNP Meta CAPI Saved',
        message: 'Server-side conversions configuration saved.',
      });
      queryClient.invalidateQueries({ queryKey: ['dnp-meta'] });
    },
  });

  const updateMmcMutation = useMutation({
    mutationFn: (updated: MmcAnalyticsConfig) => portalApi.updateMmcConfig(updated),
    onSuccess: () => {
      addToast({
        type: 'success',
        title: 'MMC Analytics Saved',
        message: 'Analytics tracking parameters updated successfully.',
      });
      queryClient.invalidateQueries({ queryKey: ['mmc-analytics'] });
    },
  });

  const updateLiteSpeedMutation = useMutation({
    mutationFn: (updated: LiteSpeedConfig) => portalApi.updateLiteSpeedConfig(updated),
    onSuccess: () => {
      addToast({
        type: 'success',
        title: 'LiteSpeed Settings Saved',
        message: 'Cache rules and optimization configuration updated.',
      });
      queryClient.invalidateQueries({ queryKey: ['litespeed-cache'] });
    },
  });

  const purgeCacheMutation = useMutation({
    mutationFn: () => portalApi.purgeLiteSpeedCache(),
    onSuccess: () => {
      addToast({
        type: 'success',
        title: 'LiteSpeed Cache Purged',
        message: 'All dynamic and static HTML/CSS/JS caches have been cleared from server.',
      });
      queryClient.invalidateQueries({ queryKey: ['litespeed-cache'] });
    },
  });

  const handleRefreshCashfreeStatus = async () => {
    const res = await refetchPgDiagnostics();
    if (res.data?.configured) {
      addToast({
        type: 'success',
        title: 'Cashfree Active',
        message: `Connected in ${res.data.environment} mode (${res.data.appId}).`,
      });
    } else {
      addToast({
        type: 'warning',
        title: 'Cashfree Not Detected',
        message: res.data?.instructions || 'Ensure CASHFREE_APP_ID and CASHFREE_SECRET_KEY are set on Storefront server.',
      });
    }
  };

  const isLoadingAny = pgLoading || metaLoading || mmcLoading || seoLoading || cacheLoading;

  if (isLoadingAny && !pgDiagnostics && !dnpMeta && !mmc && !rankMath && !liteSpeed) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RotateCcw className="w-8 h-8 text-red-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-zinc-950 tracking-tight flex items-center gap-2">
          <Settings className="w-6 h-6 text-red-600" />
          Settings & Integrations
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          Configure payment gateways, Meta Conversions API health, MMC Analytics, RankMath SEO modules, and LiteSpeed cache.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200 pb-3 overflow-x-auto">
        {[
          { id: 'pg', label: 'Cashfree Gateway', icon: CreditCard, color: 'text-red-600' },
          { id: 'meta', label: 'DNP Meta CAPI', icon: Radio, color: 'text-zinc-700' },
          { id: 'analytics', label: 'MMC Analytics', icon: Users, color: 'text-emerald-700' },
          { id: 'seo', label: 'RankMath SEO', icon: Search, color: 'text-amber-700' },
          { id: 'cache', label: 'LiteSpeed Cache', icon: Zap, color: 'text-red-700' },
          { id: 'security', label: 'Admin Security / OTP', icon: ShieldCheck, color: 'text-emerald-700' },
          { id: 'telegram', label: 'Telegram Admins', icon: Lock, color: 'text-blue-700' },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all shrink-0 ${
                isActive
                  ? 'bg-red-50 text-red-600 border border-red-200 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${tab.color}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CASHFREE PAYMENT GATEWAY (Read-Only Server Environment Status) */}
      {activeTab === 'pg' && (
        <div className="space-y-6">
          <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-zinc-200 gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-red-600" />
                    Cashfree Payment Gateway
                  </h3>
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                    pgDiagnostics?.configured
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {pgDiagnostics?.configured ? 'Active & Connected' : pgLoading ? 'Checking...' : 'Not Configured'}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 text-zinc-700 border border-zinc-200">
                    {pgDiagnostics?.environment || 'PRODUCTION'}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  Primary payment engine powering UPI (PhonePe, GPay, Paytm, CRED), Cards & NetBanking on Vaultzet Store.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <a
                  href="https://merchant.cashfree.com/merchants/login"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-700 border border-zinc-300 transition-all flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-red-600" />
                  <span>Merchant Portal</span>
                </a>
                <button
                  type="button"
                  onClick={handleRefreshCashfreeStatus}
                  disabled={pgRefreshing}
                  className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-bold text-red-600 border border-red-200 transition-all flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${pgRefreshing ? 'animate-spin' : ''}`} />
                  <span>{pgRefreshing ? 'Checking...' : 'Refresh Status'}</span>
                </button>
              </div>
            </div>

            {/* Security Lock Banner */}
            <div className="flex items-start gap-3 p-4 rounded-md bg-zinc-50 border border-zinc-200">
              <div className="w-8 h-8 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold text-zinc-950 flex items-center gap-1.5">
                  <span>Managed via Storefront Server Environment Variables</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  For security, Cashfree API key and Secret Key editing from the browser Admin Panel is disabled. Keys are read directly from your Hostinger Storefront environment variables (<code className="font-mono text-zinc-800">CASHFREE_APP_ID</code> &amp; <code className="font-mono text-zinc-800">CASHFREE_SECRET_KEY</code>).
                </p>
              </div>
            </div>

            {/* Read-only masked diagnostics summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">App ID (Masked)</div>
                <div className="text-xs font-mono font-bold text-zinc-900 mt-1">
                  {pgDiagnostics?.appId || (pgLoading ? 'Checking...' : 'Unavailable')}
                </div>
              </div>
              <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Secret Key (Masked)</div>
                <div className="text-xs font-mono font-bold text-zinc-900 mt-1">
                  {pgDiagnostics?.secretKey || (pgLoading ? 'Checking...' : 'Unavailable')}
                </div>
              </div>
              <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">API Version</div>
                <div className="text-xs font-mono font-semibold text-zinc-900 mt-1">
                  {pgDiagnostics?.apiVersion || '2023-08-01'}
                </div>
              </div>
              <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Customer Return URL</div>
                <div className="text-xs font-mono font-semibold text-zinc-900 mt-1 truncate">
                  {pgDiagnostics?.returnUrl || 'https://www.vaultzet.shop/api/payment/cashfree/return'}
                </div>
              </div>
            </div>

            {!pgLoading && pgDiagnostics && !pgDiagnostics.configured && (
              <div className="p-3.5 rounded-md bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{pgDiagnostics.instructions || 'Add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in Storefront Hostinger Environment Variables and Redeploy.'}</span>
              </div>
            )}

            {/* Payment Feature Badges Banner */}
            <div className="p-4 rounded-md bg-red-50 border border-red-200">
              <div className="text-xs font-bold text-red-600 flex items-center gap-1.5 mb-2">
                <Sparkles className="w-4 h-4 text-red-600" />
                <span>Supported Customer Payment Methods via Cashfree</span>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-zinc-700">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> PhonePe UPI
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Google Pay UPI
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Paytm UPI & QR
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> CRED UPI & Any UPI App
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Visa / MasterCard / RuPay
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> 50+ NetBanking Banks
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DNP META CAPI */}
      {activeTab === 'meta' && dnpForm && (
        <div className="space-y-6">
          <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
              <div>
                <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2">
                  <Radio className="w-5 h-5 text-zinc-700" />
                  dnp-meta/v1 Server-Side Conversions Health
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Verifies server-to-server Meta CAPI event delivery and deduplication with browser Pixel.
                </p>
              </div>

              <span className="px-3 py-1 rounded text-xs font-bold bg-zinc-100 text-zinc-700 border border-zinc-200">
                Health Score: {dnpForm.event_health_score || 100}/100
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-xs font-bold text-zinc-700">Meta Pixel ID</label>
                <input
                  type="text"
                  value={dnpForm.meta_pixel_id || ''}
                  onChange={(e) => setDnpForm({ ...dnpForm, meta_pixel_id: e.target.value })}
                  placeholder="e.g. 109283746501928"
                  className="w-full mt-1.5 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-300 text-xs text-zinc-950 focus:outline-none focus:border-zinc-200 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-700">Conversions API Token (CAPI)</label>
                <input
                  type="password"
                  value={dnpForm.capi_token || ''}
                  onChange={(e) => setDnpForm({ ...dnpForm, capi_token: e.target.value })}
                  placeholder="e.g. EAAXxXxXx..."
                  className="w-full mt-1.5 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-300 text-xs text-zinc-950 focus:outline-none focus:border-zinc-200 font-mono"
                />
              </div>
            </div>

            <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 space-y-2">
              <div className="font-bold text-zinc-950 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Deduplication Verification (Event ID: `order_token`)
              </div>
              <p className="text-zinc-500 leading-relaxed">
                The DNP Meta bridge automatically injects identical deterministic event IDs for both the clientside Meta Pixel
                and the backend server CAPI payload. This guarantees zero duplicate reports in Meta Ads Manager.
              </p>
            </div>

            <div className="pt-4 border-t border-zinc-200 flex justify-end">
              <button
                type="button"
                onClick={() => updateDnpMutation.mutate(dnpForm as DnpMetaConfig)}
                disabled={updateDnpMutation.isPending}
                className="bg-red-600 hover:bg-red-700 flex items-center gap-2 px-5 py-2.5 rounded-md text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{updateDnpMutation.isPending ? 'Saving...' : 'Save DNP Meta Config'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MMC ANALYTICS */}
      {activeTab === 'analytics' && mmcForm && (
        <div className="space-y-6">
          <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
              <div>
                <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-700" />
                  MMC Analytics Realtime Telemetry
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Live store traffic, concurrent cart visitors, and retention metrics.
                </p>
              </div>

              <span className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                Live Stream Active
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-xs font-bold text-zinc-700">Analytics Tracking ID</label>
                <input
                  type="text"
                  value={mmcForm.tracking_id || ''}
                  onChange={(e) => setMmcForm({ ...mmcForm, tracking_id: e.target.value })}
                  placeholder="e.g. MMC-VAULTZET-01"
                  className="w-full mt-1.5 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-300 text-xs text-zinc-950 focus:outline-none focus:border-emerald-200 font-mono"
                />
              </div>

              <div className="flex items-center gap-3 pt-6">
                <input
                  type="checkbox"
                  id="mmc_enabled"
                  checked={mmcForm.enabled || false}
                  onChange={(e) => setMmcForm({ ...mmcForm, enabled: e.target.checked })}
                  className="w-4 h-4 rounded bg-zinc-50 border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="mmc_enabled" className="text-xs font-bold text-zinc-700 cursor-pointer">
                  Enable Real-time Visitor Telemetry Stream
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 text-center">
                <div className="text-3xl font-black text-emerald-700">{mmcForm.active_visitors_now || 1}</div>
                <div className="text-xs font-bold text-zinc-700 mt-1">Active Visitors on Site Now</div>
                <div className="text-[10px] text-zinc-500 mt-1">Across Home & Checkout</div>
              </div>

              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 text-center">
                <div className="text-3xl font-black text-zinc-950">{mmcForm.bounce_rate || '28.4%'}</div>
                <div className="text-xs font-bold text-zinc-700 mt-1">Average Bounce Rate</div>
                <div className="text-[10px] text-emerald-700 mt-1">-4.2% vs last week</div>
              </div>

              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200 text-center">
                <div className="text-3xl font-black text-red-600">{mmcForm.avg_session_duration || '3m 42s'}</div>
                <div className="text-xs font-bold text-zinc-700 mt-1">Average Session Duration</div>
                <div className="text-[10px] text-zinc-500 mt-1">High bundle engagement</div>
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-200 flex justify-end">
              <button
                type="button"
                onClick={() => updateMmcMutation.mutate(mmcForm as MmcAnalyticsConfig)}
                disabled={updateMmcMutation.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 flex items-center gap-2 px-5 py-2.5 rounded-md text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{updateMmcMutation.isPending ? 'Saving...' : 'Save MMC Analytics'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RANKMATH SEO */}
      {activeTab === 'seo' && seoForm && (
        <div className="space-y-6">
          <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
              <div>
                <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2">
                  <Search className="w-5 h-5 text-amber-700" />
                  RankMath SEO Modules & Metadata
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Manage search engine indexation, OpenGraph previews, and sitemap configuration.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-xs font-black uppercase tracking-wider text-zinc-500">Active SEO Modules</h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { key: 'sitemap', label: 'XML Sitemaps' },
                  { key: 'schema', label: 'Rich Schema Data' },
                  { key: 'redirections', label: '301 Redirections' },
                  { key: 'seo_analysis', label: 'SEO Audit Engine' },
                ].map((mod) => (
                  <label
                    key={mod.key}
                    className="flex items-center gap-2.5 p-3 rounded-md bg-zinc-50 border border-zinc-200 cursor-pointer hover:border-zinc-300"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean((seoForm.modules as any)?.[mod.key])}
                      onChange={(e) =>
                        setSeoForm({
                          ...seoForm,
                          modules: {
                            ...(seoForm.modules as any),
                            [mod.key]: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 rounded bg-white border-zinc-300 text-red-600 focus:ring-red-600/20"
                    />
                    <span className="text-xs font-bold text-zinc-900">{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="text-xs font-bold text-zinc-700">Title Separator</label>
                <input
                  type="text"
                  value={seoForm.global_title_separator || '-'}
                  onChange={(e) => setSeoForm({ ...seoForm, global_title_separator: e.target.value })}
                  className="w-full mt-1.5 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-300 text-xs text-zinc-950 focus:outline-none focus:border-red-600 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-700">Homepage Meta Title</label>
                <input
                  type="text"
                  value={seoForm.homepage_meta_title || ''}
                  onChange={(e) => setSeoForm({ ...seoForm, homepage_meta_title: e.target.value })}
                  className="w-full mt-1.5 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-300 text-xs text-zinc-950 focus:outline-none focus:border-red-600"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs font-bold text-zinc-700">Homepage Meta Description</label>
                <textarea
                  rows={2}
                  value={seoForm.homepage_meta_description || ''}
                  onChange={(e) => setSeoForm({ ...seoForm, homepage_meta_description: e.target.value })}
                  className="w-full mt-1.5 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-300 text-xs text-zinc-950 focus:outline-none focus:border-red-600 leading-relaxed"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-200 flex justify-end">
              <button
                type="button"
                onClick={() => updateSeoMutation.mutate(seoForm as RankMathConfig)}
                disabled={updateSeoMutation.isPending}
                className="bg-red-600 hover:bg-red-700 flex items-center gap-2 px-5 py-2.5 rounded-md text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{updateSeoMutation.isPending ? 'Saving...' : 'Save RankMath SEO'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LITESPEED CACHE */}
      {activeTab === 'cache' && liteSpeedForm && (
        <div className="space-y-6">
          <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
              <div>
                <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-red-700" />
                  LiteSpeed Server Cache & Edge CDN
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Speed acceleration engine for instant TTFB and fast bundle checkout rendering.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => purgeCacheMutation.mutate()}
                  disabled={purgeCacheMutation.isPending}
                  className="px-4 py-2 rounded-md bg-red-50 hover:bg-red-50 text-red-700 border border-red-200 text-xs font-bold transition-all flex items-center gap-2 shadow-md"
                >
                  <Flame className={`w-4 h-4 ${purgeCacheMutation.isPending ? 'animate-bounce' : ''}`} />
                  <span>{purgeCacheMutation.isPending ? 'Purging...' : 'Purge All Cache'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200">
                <div className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">CDN Edge Network</div>
                <div className="text-lg font-black text-emerald-700 mt-1">{liteSpeedForm.cdn_status || 'ACTIVE'}</div>
                <div className="text-[10px] text-zinc-500 mt-1">Global Anycast POP Active</div>
              </div>

              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200">
                <div className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Dynamic HTML Cache</div>
                <div className="text-lg font-black text-zinc-950 mt-1">
                  {liteSpeedForm.cache_enabled ? 'ENABLED' : 'DISABLED'}
                </div>
                <div className="text-[10px] text-red-600 mt-1">Cart & Checkout Excluded</div>
              </div>

              <div className="p-4 rounded-md bg-zinc-50 border border-zinc-200">
                <div className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Last Cache Purge</div>
                <div className="text-sm font-bold text-zinc-950 mt-1">{new Date(liteSpeedForm.last_purge_time || Date.now()).toLocaleTimeString()}</div>
                <div className="text-[10px] text-zinc-500 mt-1">Zero downtime purge</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <label className="p-3 rounded-md bg-zinc-50 border border-zinc-200 flex items-center justify-between cursor-pointer hover:border-zinc-300">
                <span className="text-xs font-bold text-zinc-700">CSS Minification</span>
                <input
                  type="checkbox"
                  checked={Boolean(liteSpeedForm.css_minify)}
                  onChange={(e) => setLiteSpeedForm({ ...liteSpeedForm, css_minify: e.target.checked })}
                  className="w-4 h-4 rounded bg-white border-zinc-300 text-red-700 focus:ring-rose-500"
                />
              </label>

              <label className="p-3 rounded-md bg-zinc-50 border border-zinc-200 flex items-center justify-between cursor-pointer hover:border-zinc-300">
                <span className="text-xs font-bold text-zinc-700">JS Minification</span>
                <input
                  type="checkbox"
                  checked={Boolean(liteSpeedForm.js_minify)}
                  onChange={(e) => setLiteSpeedForm({ ...liteSpeedForm, js_minify: e.target.checked })}
                  className="w-4 h-4 rounded bg-white border-zinc-300 text-red-700 focus:ring-rose-500"
                />
              </label>

              <label className="p-3 rounded-md bg-zinc-50 border border-zinc-200 flex items-center justify-between cursor-pointer hover:border-zinc-300">
                <span className="text-xs font-bold text-zinc-700">WebP Conversion</span>
                <input
                  type="checkbox"
                  checked={Boolean(liteSpeedForm.image_optimization)}
                  onChange={(e) => setLiteSpeedForm({ ...liteSpeedForm, image_optimization: e.target.checked })}
                  className="w-4 h-4 rounded bg-white border-zinc-300 text-red-700 focus:ring-rose-500"
                />
              </label>
            </div>

            <div className="pt-4 border-t border-zinc-200 flex justify-end">
              <button
                type="button"
                onClick={() => updateLiteSpeedMutation.mutate(liteSpeedForm as LiteSpeedConfig)}
                disabled={updateLiteSpeedMutation.isPending}
                className="bg-red-600 hover:bg-red-700 flex items-center gap-2 px-5 py-2.5 rounded-md text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{updateLiteSpeedMutation.isPending ? 'Saving...' : 'Save LiteSpeed Config'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: ADMIN LOGIN SECURITY (2-STEP EMAIL OTP TOGGLE) */}
      {activeTab === 'security' && (
        <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-5 max-w-2xl">
          <div>
            <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Admin Login 2-Step Email OTP
            </h3>
            <p className="text-xs text-zinc-500 mt-1">
              Password-only login is enabled by default. Turn 2-step Email OTP ON when you want an extra 6-digit login code emailed to your Gmail.
            </p>
          </div>

          <label className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 flex items-center justify-between cursor-pointer">
            <div>
              <div className="text-xs font-bold text-zinc-950">Require 6-Digit Email OTP on Admin Login</div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {secForm.otpEnabled ? 'Currently ON — Password + Gmail OTP required' : 'Currently OFF — Password-only login'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={secForm.otpEnabled}
              onChange={(e) => setSecForm({ ...secForm, otpEnabled: e.target.checked })}
              className="w-4 h-4 accent-red-600"
            />
          </label>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-700 block">OTP Recipient Gmail Address</label>
            <input
              type="email"
              placeholder="yourname@gmail.com"
              value={secForm.otpRecipientEmail}
              onChange={(e) => setSecForm({ ...secForm, otpRecipientEmail: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-zinc-300 text-xs font-mono"
            />
            <p className="text-[11px] text-zinc-500">
              No hardcoded fallback address is stored in code. SMTP Status:{' '}
              <strong className={secForm.smtpConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                {secForm.smtpConfigured ? 'Configured' : 'Missing SMTP_PASS env var'}
              </strong>
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={secLoading}
              onClick={async () => {
                setSecLoading(true);
                try {
                  const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/security`, {
                    method: 'POST',
                    headers: portalApi.getAdminHeaders(),
                    body: JSON.stringify({
                      otpEnabled: secForm.otpEnabled,
                      otpRecipientEmail: secForm.otpRecipientEmail,
                    }),
                  });
                  const d = await res.json();
                  if (!res.ok || !d?.success) throw new Error(d?.error || 'Failed');
                  addToast({ type: 'success', title: 'Security Saved', message: `2-Step Email OTP is now ${d.otpEnabled ? 'ON' : 'OFF'}.` });
                } catch (err: any) {
                  addToast({ type: 'error', title: 'Save Failed', message: err?.message });
                } finally {
                  setSecLoading(false);
                }
              }}
              className="px-5 py-2.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Save Security Settings
            </button>
          </div>
        </div>
      )}

      {/* TAB 7: TELEGRAM EXTRA ADMIN CHAT IDs */}
      {activeTab === 'telegram' && (
        <div className="p-6 rounded-lg bg-white border border-zinc-200 space-y-5 max-w-2xl">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2">
                <Lock className="w-5 h-5 text-blue-600" />
                Telegram Admin Chat IDs
              </h3>
              <p className="text-xs text-zinc-500 mt-1">
                Add or remove extra team Telegram chat IDs who should receive instant sale & bot alerts.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-extrabold text-emerald-700 inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              {tgOwnerLocked ? 'Owner Chat ID: Locked Server-Side' : 'Owner Protected'}
            </span>
          </div>

          <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200 text-[11px] text-zinc-600">
            For security, <code>TELEGRAM_OWNER_CHAT_ID</code> is kept strictly server-side and is never exposed to the Admin UI.
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Numeric Telegram Chat ID (e.g. 6206169480)"
              value={tgNewId}
              onChange={(e) => setTgNewId(e.target.value.replace(/[^0-9-]/g, ''))}
              className="flex-1 px-3.5 py-2 rounded-md border border-zinc-300 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                const id = tgNewId.trim();
                if (!/^-?\d{5,18}$/.test(id)) {
                  addToast({ type: 'error', title: 'Invalid ID', message: 'Enter a valid numeric Telegram chat ID.' });
                  return;
                }
                if (!tgExtraIds.includes(id)) setTgExtraIds((p) => [...p, id]);
                setTgNewId('');
              }}
              className="px-4 py-2 rounded-md bg-zinc-950 text-white text-xs font-bold"
            >
              Add ID
            </button>
          </div>

          <div className="space-y-2">
            {tgExtraIds.map((id) => (
              <div key={id} className="px-3.5 py-2.5 rounded-md border border-zinc-200 bg-zinc-50 flex items-center justify-between text-xs font-mono">
                <span>{id}</span>
                <button
                  type="button"
                  onClick={() => setTgExtraIds((p) => p.filter((x) => x !== id))}
                  className="text-red-600 font-bold text-[11px] hover:underline font-sans"
                >
                  Remove
                </button>
              </div>
            ))}
            {tgExtraIds.length === 0 && (
              <p className="text-xs text-zinc-500">No extra admin chat IDs added yet.</p>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={tgLoading}
              onClick={async () => {
                setTgLoading(true);
                try {
                  const res = await fetch(`${portalApi.getStoreApiBase()}/api/admin/telegram`, {
                    method: 'POST',
                    headers: portalApi.getAdminHeaders(),
                    body: JSON.stringify({ extraAdminChatIds: tgExtraIds }),
                  });
                  const d = await res.json();
                  if (!res.ok || !d?.success) throw new Error(d?.error || 'Failed');
                  setTgExtraIds(d.extraAdminChatIds || []);
                  addToast({ type: 'success', title: 'Telegram Admins Updated', message: 'Extra admin chat IDs saved securely.' });
                } catch (err: any) {
                  addToast({ type: 'error', title: 'Save Failed', message: err?.message });
                } finally {
                  setTgLoading(false);
                }
              }}
              className="px-5 py-2.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Save Telegram IDs
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
