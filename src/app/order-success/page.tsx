'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle,
  FolderOpen,
  ArrowRight,
  ArrowUpRight,
  Download,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Lock,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Send,
  Calendar,
  Mail,
  Zap,
  Play,
  Star,
  Flame,
  Award,
} from 'lucide-react';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useCart } from '@/context/CartContext';
import { ALL_ACCESS_PLANS, is3dTechExplainerIdentifier } from '@/data/bundles';
import { BundleProduct } from '@/types';
import { track, setKidsMetaPixelIdInBrowser } from '@/lib/analytics';
import { STATIC_STORE_METRICS, getLiveStoreMetrics } from '@/lib/storeMetrics';
import { classifyOrderItemFiles } from '@/lib/skillFileUrl';

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const rawOrderId =
    searchParams.get('order_id') || searchParams.get('orderId') || '';

  const { settings } = useStoreSettings();
  const { buyNow } = useCart();

  const [orderId, setOrderId] = useState<string>(rawOrderId);
  const [status, setStatus] = useState<'verifying' | 'paid' | 'unpaid'>('verifying');
  const [verifiedData, setVerifiedData] = useState<any>(null);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [upsellTab, setUpsellTab] = useState<'personal' | 'reseller'>('reseller');
  const [metrics, setMetrics] = useState(STATIC_STORE_METRICS);

  useEffect(() => {
    getLiveStoreMetrics().then(setMetrics).catch(() => {});
  }, []);

  const isResellerOrder = Boolean(
    searchParams.get('r') ||
    searchParams.get('reseller_slug') ||
    verifiedData?.reseller_id ||
    verifiedData?.reseller_slug ||
    (typeof window !== 'undefined' && (() => {
      try {
        return sessionStorage.getItem('vaultzet_reseller_slug') || localStorage.getItem('vaultzet_reseller_slug');
      } catch {
        return null;
      }
    })())
  );

  useEffect(() => {
    let targetId = rawOrderId;
    if (!targetId && typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('vaultzet_latest_order');
        if (saved) {
          const parsed = JSON.parse(saved);
          targetId = parsed.orderId || parsed.orderNumber || '';
        }
      } catch {}
    }

    if (!targetId) {
      targetId = 'VZ-DEMO';
    }
    setOrderId(targetId);

    const rawToken = searchParams.get('token') || '';

    // Call server-side payment verification endpoint (with auto-poll during UPI settlement lag)
    let isCancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    setStatus('verifying');

    let storedTestCode: string | null = null;
    if (typeof window !== 'undefined') {
      try {
        storedTestCode =
          sessionStorage.getItem('vaultzet_meta_test_event_code') ||
          localStorage.getItem('vaultzet_meta_test_event_code');
      } catch {}
    }
    const testCode = searchParams.get('test_event_code') || storedTestCode;
    const testParam = testCode ? `&test_event_code=${encodeURIComponent(testCode)}` : '';
    const verifyUrl = `/api/payment/cashfree/verify-order?order_id=${encodeURIComponent(targetId)}${rawToken ? `&token=${encodeURIComponent(rawToken)}` : ''}${testParam}`;

    const runVerification = (attempt = 0) => {
      fetch(verifyUrl, { cache: 'no-store' })
        .then((res) => res.json())
        .then((data) => {
          if (isCancelled) return;
          if (data.success && data.paid) {
            setVerifiedData(data);
            setStatus('paid');
            const orderNum = data.orderNumber || targetId;

            try {
              localStorage.removeItem('vaultzet_latest_order');
              const existingRaw = localStorage.getItem('vaultzet_purchased_orders');
              const list = existingRaw ? JSON.parse(existingRaw) : [];
              const alreadyInLocal = list.some((o: any) => (o.orderNumber || o.order_id || o.orderId) === orderNum);
              if (!alreadyInLocal) {
                list.unshift({
                  orderNumber: orderNum,
                  order_id: targetId,
                  order_amount: data.order_amount,
                  date_created: new Date().toISOString(),
                  customer: data.customer,
                  items: data.items,
                  hasBump: data.hasBump,
                });
                localStorage.setItem('vaultzet_purchased_orders', JSON.stringify(list));
              }
            } catch (e) {
              console.warn('Could not store order locally:', e);
            }

            // Build commerce items
            const purchaseItems = Array.isArray(data.items) && data.items.length > 0
              ? data.items.map((item: any, idx: number) => ({
                  item_id: String(item.id || item.slug || `bundle-${idx + 1}`),
                  item_name: String(item.title || item.name || 'Reels Bundle'),
                  item_category: item.category || 'Reels Bundle',
                  price: Number(item.price || data.order_amount || 0),
                  quantity: Number(item.quantity || 1),
                  item_variant: item.license || 'personal',
                  index: idx,
                }))
              : [
                  {
                    item_id: String(orderNum),
                    item_name: 'Reels Bundle Order',
                    item_category: 'Reels Bundle',
                    price: Number(data.order_amount || 0),
                    quantity: 1,
                  },
                ];

            if (data.hasBump) {
              purchaseItems.push({
                item_id: 'order-bump-course',
                item_name: 'Viral Reels Masterclass & Canva Templates',
                item_category: 'Order Bump',
                price: 99,
                quantity: 1,
                item_variant: 'bump',
                index: purchaseItems.length,
              });
            }

            // Single-fire per order in browser session: guarantees Purchase ALWAYS fires
            // on initial view without depending on server-side flags that can be false
            // due to webhook/redirect timing! Meta deduplicates with CAPI via identical event_id.
            const sessionTrackKey = `vaultzet_purchase_tracked_${orderNum}`;
            const alreadyTrackedInSession = typeof window !== 'undefined' && sessionStorage.getItem(sessionTrackKey);

            if (!alreadyTrackedInSession) {
              if (typeof window !== 'undefined') {
                try {
                  sessionStorage.setItem(sessionTrackKey, 'true');
                } catch {}
              }

              if (data.dedicated_pixel_id) {
                setKidsMetaPixelIdInBrowser(data.dedicated_pixel_id);
              }

              // Fire GA4 and Meta Pixel with deterministic event ID identical to CAPI
              track('purchase', {
                transaction_id: String(orderNum),
                event_id: data.purchase_event_id || `purchase_${orderNum}`,
                value: Number(data.order_amount || 0),
                currency: 'INR',
                tax: 0,
                shipping: 0,
                items: purchaseItems,
                customer: data.customer,
                metaPixelId: data.dedicated_pixel_id || undefined,
                isKidsSheetOrder: Boolean(data.is_kids_sheet_order),
              });

              // Notify server to mark client fired
              fetch('/api/payment/cashfree/verify-order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'mark_client_fired',
                  orderId: orderNum,
                  token: data.order_token || rawToken,
                }),
              }).catch(() => {});
            }
          } else {
            const gatewayStatus = String(data?.order_status || '').toUpperCase();
            if ((gatewayStatus === 'ACTIVE' || gatewayStatus === 'PENDING') && attempt < 6) {
              pollTimer = setTimeout(() => runVerification(attempt + 1), 1200);
              return;
            }
            setStatus('unpaid');
          }
        })
        .catch((err) => {
          if (isCancelled) return;
          if (attempt < 2) {
            pollTimer = setTimeout(() => runVerification(attempt + 1), 1200);
            return;
          }
          console.warn('Order verification failed:', err);
          setStatus('unpaid');
        });
    };

    runVerification(0);

    return () => {
      isCancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [rawOrderId, retryCount]);

  const handleCopyLink = (text: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  const handleBuyUpsell = (planType: 'personal' | 'reseller') => {
    const plan = planType === 'reseller' ? ALL_ACCESS_PLANS[1] : ALL_ACCESS_PLANS[0];
    const masterProduct: BundleProduct = {
      id: plan.id,
      slug: plan.id,
      title: plan.name,
      shortDescription: plan.subtitle,
      category: 'All Access Membership',
      categorySlug: 'all-access',
      reelCount: 222000,
      personalPrice: plan.price,
      personalOriginalPrice: plan.originalPrice,
      resellerPrice: plan.price,
      resellerOriginalPrice: plan.originalPrice,
      thumbnail:
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
      galleryImages: [],
      tags: ['ALL ACCESS', plan.badge],
      rating: 5.0,
      reviewCount: 310,
      resolution: '1080p Full HD',
      aspectRatio: '9:16 Vertical',
      format: 'MP4 Video',
      audioIncluded: true,
      googleDriveLink: 'https://drive.google.com/drive/folders/master-all-access-vaultzet',
      features: plan.features,
      faqs: [],
    };
    buyNow(masterProduct, plan.licenseType);
  };

  const hasAllAccessPurchased =
    Array.isArray(verifiedData?.items) &&
    verifiedData.items.some(
      (it: any) =>
        Boolean(it?.isAllAccess) ||
        (typeof it?.id === 'string' && it.id.includes('plan-')) ||
        (typeof it?.title === 'string' && it.title.toLowerCase().includes('all bundles'))
    );

  const is3dSkillOrder =
    Array.isArray(verifiedData?.items) &&
    verifiedData.items.some(
      (it: any) =>
        Boolean(it?.isDirectDownload) ||
        String(it?.googleDriveLink || '').includes('/api/orders/download') ||
        (Array.isArray(it?.files) &&
          it.files.some((f: any) => String(f?.file_url || '').includes('/api/orders/download'))) ||
        is3dTechExplainerIdentifier(it?.id) ||
        is3dTechExplainerIdentifier(it?.slug) ||
        /3d tech explainer|skill file|explainer video skill/i.test(
          `${it?.title || ''} ${it?.format || ''}`
        )
    );

  const isDirectSkillItem = (it: any) =>
    Boolean(it?.isDirectDownload) ||
    String(it?.googleDriveLink || '').includes('/api/orders/download') ||
    (Array.isArray(it?.files) &&
      it.files.some((f: any) => String(f?.file_url || '').includes('/api/orders/download'))) ||
    is3dTechExplainerIdentifier(it?.id) ||
    is3dTechExplainerIdentifier(it?.slug) ||
    /3d tech explainer|skill file|explainer video skill/i.test(
      `${it?.title || ''} ${it?.format || ''}`
    );

  const supportEmail = settings?.supportEmail || 'support@vaultzet.shop';

  const heroClassifiedList = Array.isArray(verifiedData?.items)
    ? verifiedData.items.map((it: any) => classifyOrderItemFiles(it))
    : [];
  const heroPrimarySkillFile =
    heroClassifiedList.find((c: any) => Boolean(c.primarySkillFile))?.primarySkillFile || null;
  const heroPrimaryTutorialFile =
    heroClassifiedList.find((c: any) => Boolean(c.primaryTutorialFile))?.primaryTutorialFile || null;
  const heroDownloadUrl =
    heroPrimarySkillFile?.file_url ||
    heroClassifiedList[0]?.otherFiles?.[0]?.file_url ||
    verifiedData?.items?.[0]?.googleDriveLink ||
    'https://drive.google.com';
  const heroHasDirectSkill = Boolean(heroPrimarySkillFile);

  return (
    <div className="rbt-page py-6 sm:py-12 bg-transparent min-h-screen text-slate-950">
      <div className="rbt-container max-w-[1180px] mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">

        {/* 1. STATE: VERIFYING PAYMENT */}
        {status === 'verifying' && (
          <div className="bg-white rounded-3xl p-8 sm:p-14 border border-red-100 shadow-[0_12px_36px_rgba(239,68,68,0.08)] text-center space-y-6 max-w-2xl mx-auto my-12">
            <div className="w-20 h-20 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto shadow-inner animate-pulse">
              <Lock className="w-10 h-10 stroke-[2.2]" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-100 text-red-800">
                <ShieldCheck className="w-3.5 h-3.5" />
                Security Verification
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-950">
                Verifying Payment &amp; Unlocking Files...
              </h1>
              <p className="text-sm text-slate-600 font-medium max-w-md mx-auto leading-relaxed">
                We are securely confirming your transaction status with the Cashfree gateway.
                Your Google Drive access links will appear immediately upon verification.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-red-50/70 border border-red-100 inline-flex items-center gap-2 text-xs font-mono font-bold text-red-700">
              <RefreshCw className="w-4 h-4 animate-spin text-red-600" />
              <span>Verifying Order: {orderId}</span>
            </div>
          </div>
        )}

        {/* 2. STATE: UNPAID OR PENDING */}
        {status === 'unpaid' && (
          <div className="bg-white rounded-3xl p-8 sm:p-14 border border-rose-100 shadow-[0_12px_36px_rgba(225,29,72,0.08)] text-center space-y-6 max-w-2xl mx-auto my-12">
            <div className="w-20 h-20 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto shadow-inner">
              <AlertTriangle className="w-10 h-10 stroke-[2.2]" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-rose-100 text-rose-800">
                Access Protected
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-950">
                Payment Not Confirmed Yet
              </h1>
              <p className="text-sm text-slate-600 font-medium max-w-md mx-auto leading-relaxed">
                Google Drive files are locked and only accessible after a confirmed payment.
                If you already paid via UPI or Card, click below to re-check your payment status.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 inline-flex flex-wrap items-center justify-center gap-4 text-xs font-bold text-slate-700">
              <span>Order Reference: <strong className="text-slate-900">{orderId}</strong></span>
              <span>•</span>
              <span className="text-rose-600 font-semibold">Payment Status: Unconfirmed</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="w-full sm:w-auto px-7 py-3 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-red-500/25 transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Re-Check Payment Status</span>
              </button>

              <Link
                href="/checkout"
                className="w-full sm:w-auto px-7 py-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
              >
                Complete Payment at Checkout
              </Link>
            </div>

            <p className="text-[12px] text-slate-400 font-medium pt-2">
              Need assistance? WhatsApp Support is available 24/7 for instant order verification.
            </p>
          </div>
        )}

        {/* 3. STATE: VERIFIED & PAID (RESELLER DEDICATED CLEAN & MINIMAL SUCCESS UI) */}
        {status === 'paid' && isResellerOrder && (
          <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8 animate-fadeIn">
            {/* Top Minimal Brand Bar */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 text-xs text-slate-500">
              <span className="font-bold text-slate-700">Vaultzet Order Confirmation</span>
              <span className="font-mono text-[11px] bg-red-50 text-red-700 px-2.5 py-1 rounded-full font-bold">
                Order #{verifiedData?.orderNumber || orderId}
              </span>
            </div>

            {/* Celebratory Hero Card */}
            <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-emerald-50 via-white to-red-50/40 border border-emerald-200/80 shadow-lg text-center space-y-4">
              <div className="relative w-20 h-20 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/25">
                <Check className="w-10 h-10 stroke-[3.5]" />
                <div className="absolute -inset-1 rounded-full border-2 border-emerald-400/50 animate-ping pointer-events-none" />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-600 bg-emerald-100/80 px-3 py-1 rounded-full">
                  Payment Verified & Completed
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-950 pt-1">
                  {is3dSkillOrder
                    ? 'Order Confirmed! Download Skill File — ⚠️ DO NOT Extract After Download'
                    : 'Thank You for Your Order!'}
                </h1>
                {is3dSkillOrder && (
                  <div className="mx-auto max-w-lg rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-left shadow-xs">
                    <p className="text-xs sm:text-sm font-black text-amber-950">
                      ⚠️ IMPORTANT: Download ke baad file ko EXTRACT (Unzip) NA KAREIN!
                    </p>
                    <p className="text-[11px] sm:text-xs font-semibold text-amber-900 mt-1 leading-relaxed">
                      DO NOT extract or unzip this file after downloading. Seedha downloaded file ko bina extract kiye <strong>Claude, ChatGPT ya Antigravity</strong> mein upload/install karein.
                    </p>
                  </div>
                )}
                <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-md mx-auto leading-relaxed">
                  {is3dSkillOrder
                    ? 'Your payment was confirmed. Click below to download your skill file directly'
                    : 'Your payment was confirmed. Your reels bundle is ready for instant access below'}
                  {verifiedData?.customer?.email && (
                    <> and has been sent to <strong className="text-slate-900">{verifiedData.customer.email}</strong></>
                  )}.
                </p>
              </div>

              {/* Direct Instant Download / Open Drive CTA + Separate Video Tutorial CTA */}
              <div className="pt-2 space-y-3">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <a
                    href={heroDownloadUrl}
                    {...(heroHasDirectSkill || is3dSkillOrder
                      ? { download: '' }
                      : { target: '_blank', rel: 'noopener noreferrer' })}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-xl shadow-emerald-600/25 transition-transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Download className="w-5 h-5 stroke-[2.5]" />
                    <span>
                      {heroHasDirectSkill || is3dSkillOrder
                        ? 'Download Skill File Now (Do Not Extract)'
                        : 'Open Google Drive & Access Reels Now'}
                    </span>
                    {!(heroHasDirectSkill || is3dSkillOrder) && (
                      <ExternalLink className="w-4 h-4 opacity-80" />
                    )}
                  </a>

                  {heroPrimaryTutorialFile && (
                    <a
                      href={heroPrimaryTutorialFile.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-sm shadow-lg shadow-indigo-600/25 transition-transform hover:scale-[1.02] active:scale-[0.98]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Watch Video Tutorial</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                  )}
                </div>

                {heroDownloadUrl && heroDownloadUrl !== 'https://drive.google.com' && (
                  <div>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(heroDownloadUrl, 'reseller-drive-link')}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors py-1"
                    >
                      {copiedKey === 'reseller-drive-link' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">
                            {heroHasDirectSkill || is3dSkillOrder
                              ? 'Skill Download Link Copied!'
                              : 'Google Drive Link Copied!'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>
                            {heroHasDirectSkill || is3dSkillOrder
                              ? 'Copy Skill Download Link'
                              : 'Copy Google Drive Link'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Purchased Items Card */}
            <div className="rounded-3xl p-6 bg-white border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 pb-3 border-b border-slate-100 flex items-center justify-between">
                <span>{is3dSkillOrder ? 'Purchased AI Skill File' : 'Purchased Bundle'}</span>
                <span className="text-xs text-emerald-600 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
                  Instant Access Unlocked
                </span>
              </h2>

              <div className="space-y-3">
                {verifiedData?.items?.map((item: any, idx: number) => {
                  const classified = classifyOrderItemFiles(item);
                  const itemSkillUrl =
                    classified.primarySkillFile?.file_url ||
                    classified.otherFiles[0]?.file_url ||
                    item.googleDriveLink ||
                    'https://drive.google.com';
                  const itemHasDirect = classified.hasDirectSkillFile || isDirectSkillItem(item);
                  return (
                    <div
                      key={idx}
                      className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 items-start sm:items-center justify-between"
                    >
                      <div className="flex gap-3 items-center min-w-0">
                        {item.thumbnail && (
                          <img
                            src={item.thumbnail}
                            alt={item.title}
                            className="w-14 h-16 object-cover rounded-xl shrink-0 border border-slate-200"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <h4 className="font-bold text-xs sm:text-sm text-slate-950 leading-snug">
                            {item.title}
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded">
                              {itemHasDirect ? 'AI Skill v3.0' : '1080x1920 HD'}
                            </span>
                            <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                              {itemHasDirect ? 'Claude, ChatGPT & Antigravity' : 'Zero Watermarks'}
                            </span>
                            {item.isFreeBonus && (
                              <span className="bg-emerald-100 text-[#076647] font-black px-2 py-0.5 rounded">
                                🎁 Free Bonus Gift
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-2 shrink-0">
                        <a
                          href={itemSkillUrl}
                          {...(itemHasDirect
                            ? { download: '' }
                            : { target: '_blank', rel: 'noopener noreferrer' })}
                          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-md shadow-red-500/20 transition-all"
                        >
                          {itemHasDirect ? (
                            <Download className="w-4 h-4" />
                          ) : (
                            <FolderOpen className="w-4 h-4" />
                          )}
                          <span>{itemHasDirect ? 'Download Skill File' : 'Open Folder'}</span>
                        </a>

                        {classified.primaryTutorialFile && (
                          <a
                            href={classified.primaryTutorialFile.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-md shadow-indigo-500/20 transition-all"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Watch Tutorial</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order Meta details */}
              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="text-[11px] text-slate-400 font-bold block">Total Amount</span>
                  <strong className="text-sm font-black text-slate-800">
                    ₹{verifiedData?.order_amount || verifiedData?.totalAmount || 0}.00
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="text-[11px] text-slate-400 font-bold block">Payment Gateway</span>
                  <strong className="text-xs font-bold text-slate-800">
                    Cashfree Verified
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 col-span-2 sm:col-span-1">
                  <span className="text-[11px] text-slate-400 font-bold block">License Type</span>
                  <strong className="text-xs font-bold text-red-700">
                    Lifetime Commercial
                  </strong>
                </div>
              </div>
            </div>

            {/* Simple Step-by-Step Instructions */}
            <div className="rounded-3xl p-6 bg-white border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                How to use your reels
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-red-50/60 border border-red-100 space-y-1">
                  <span className="text-red-700 font-black block">1. Open Google Drive</span>
                  <p className="text-slate-600 text-[11px]">Click the button above to view your folder of high quality vertical videos.</p>
                </div>
                <div className="p-3 rounded-xl bg-red-50/60 border border-red-100 space-y-1">
                  <span className="text-red-700 font-black block">2. Save to Phone/PC</span>
                  <p className="text-slate-600 text-[11px]">Download individual reels or entire folders with 1 click without watermarks.</p>
                </div>
                <div className="p-3 rounded-xl bg-red-50/60 border border-red-100 space-y-1">
                  <span className="text-red-700 font-black block">3. Post & Grow</span>
                  <p className="text-slate-600 text-[11px]">Upload to Instagram, YouTube Shorts, or Facebook. Edit or add trending audio as desired.</p>
                </div>
              </div>
            </div>

            {/* Quick Email Support */}
            <div className="p-5 rounded-2xl bg-slate-100 text-center space-y-2">
              <p className="text-xs text-slate-600 font-medium">
                Need any help with your download? Our support team is here to assist you.
              </p>
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(
                  `Order Support #${verifiedData?.orderNumber || orderId}`
                )}`}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>Email Support ({supportEmail})</span>
              </a>
            </div>
          </div>
        )}

        {/* 4. STATE: VERIFIED & PAID (REELSUNDLES FULL BRANDING) */}
        {status === 'paid' && !isResellerOrder && (
          <div className="space-y-6 sm:space-y-8 animate-fadeIn">
            
            {/* Top Breadcrumb Kicker */}
            <div className="flex items-center justify-between gap-4 text-xs font-bold text-slate-500">
              <div className="flex items-center gap-2 text-emerald-600">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span>
                  {is3dSkillOrder
                    ? 'Payment Confirmed • Direct Skill File Download Unlocked (Do NOT Extract After Download)'
                    : 'Payment Confirmed • Instant Google Drive Access Granted'}
                </span>
              </div>
              <div className="hidden sm:block text-slate-400 font-mono text-[11.5px]">
                Ref: {verifiedData?.orderNumber || orderId}
              </div>
            </div>

            {/* Compact Confirmation Bar so Product Image + Download Buttons appear immediately above the fold */}
            <section className="rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4 border border-emerald-200 bg-gradient-to-r from-[#f0fff8] via-[#ffffff] to-[#fff5f5] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#12b763] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Check className="w-5 h-5 stroke-[3.5]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-base sm:text-xl font-black text-slate-950 tracking-tight">
                      {is3dSkillOrder
                        ? 'Order Completed! Download Your Skill File — ⚠️ DO NOT Extract After Download'
                        : 'Order Completed! Your Downloads Are Ready'}
                    </h1>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                      <Sparkles className="w-3 h-3" /> Verified
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 truncate">
                    Order <strong className="font-mono text-slate-900">#{verifiedData?.orderNumber || orderId}</strong>
                    {verifiedData?.customer?.email ? ` · Download link sent to ${verifiedData.customer.email}` : ''}
                  </p>
                </div>
              </div>
              <a
                href={`/api/orders/invoice?orderId=${encodeURIComponent(verifiedData?.orderNumber || orderId)}${searchParams.get('token') ? `&token=${encodeURIComponent(searchParams.get('token') || '')}` : ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download GST / PDF Invoice</span>
              </a>
            </section>

            {/* CRITICAL DO NOT EXTRACT WARNING BANNER FOR SKILL FILES */}
            {is3dSkillOrder && (
              <section className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 sm:p-5 shadow-sm flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-black text-amber-950 uppercase tracking-tight">
                    ⚠️ IMPORTANT: Download ke baad is file ko EXTRACT (Unzip) NA KAREIN!
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-amber-900 leading-relaxed">
                    <strong>DO NOT extract or unzip</strong> the downloaded skill file. Keep it exactly as downloaded and upload/import it directly into <strong>Claude, ChatGPT, or Antigravity</strong>.
                  </p>
                </div>
              </section>
            )}

            {/* Primary Above-the-Fold Downloads Card List */}
            {Array.isArray(verifiedData?.items) && verifiedData.items.length > 0 && (
              <section className="space-y-3">
                {verifiedData.items.map((item: any, idx: number) => {
                  const classified = classifyOrderItemFiles(item);
                  const primaryDownloadUrl =
                    classified.primarySkillFile?.file_url ||
                    classified.otherFiles[0]?.file_url ||
                    item.googleDriveLink ||
                    item.files?.[0]?.file_url ||
                    'https://drive.google.com';
                  const itemIsDirect = classified.hasDirectSkillFile || isDirectSkillItem(item);
                  const hasSeparateTutorial = Boolean(classified.primaryTutorialFile);
                  const hasSkillOrDriveButton =
                    Boolean(classified.primarySkillFile) ||
                    classified.otherFiles.length > 0 ||
                    !hasSeparateTutorial;
                  return (
                    <div
                      key={`quick-${idx}`}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="relative w-full sm:w-28 aspect-[16/10] sm:aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.thumbnail || '/og-banner.webp'}
                          alt={item.title || 'Digital Bundle'}
                          className="w-full h-full object-cover"
                        />
                        {item.isFreeBonus && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                            Free Bonus
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {itemIsDirect ? 'AI Skill File' : item.resolution || '1080P Full HD'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold">
                            {itemIsDirect ? '⚠️ Do Not Extract' : item.format || 'MP4'}
                          </span>
                          {hasSeparateTutorial && (
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                              🎬 Video Tutorial Included
                            </span>
                          )}
                          {item.isFreeBonus && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-black uppercase">
                              FREE BONUS
                            </span>
                          )}
                        </div>
                        <h2 className="text-sm sm:text-base font-black text-slate-950 leading-snug">
                          {item.title || 'Digital Bundle'}
                        </h2>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                        {hasSkillOrDriveButton && (
                          <a
                            href={primaryDownloadUrl}
                            {...(itemIsDirect
                              ? { download: '' }
                              : { target: '_blank', rel: 'noopener noreferrer' })}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold shadow-sm transition-colors"
                          >
                            {itemIsDirect ? (
                              <Download className="w-4 h-4" />
                            ) : (
                              <FolderOpen className="w-4 h-4" />
                            )}
                            <span>{itemIsDirect ? 'Download Skill File' : 'Open Google Drive'}</span>
                          </a>
                        )}

                        {classified.primaryTutorialFile && (
                          <a
                            href={classified.primaryTutorialFile.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-sm transition-colors"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Watch Video Tutorial</span>
                            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            )}

            {/* ReelsBundles 6-Column Order Summary Strip (.rbt-order-summary) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-[0_6px_22px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-100">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-950 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-red-600" />
                  <span>Order Summary &amp; Verification Details</span>
                </h3>
                <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100 flex items-center gap-1">
                  <Check className="w-3 h-3 stroke-[3]" />
                  <span>Cashfree Verified</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {/* 1. Order Number */}
                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center font-bold text-xs shrink-0">
                    #
                  </div>
                  <div className="min-w-0">
                    <small className="block text-[11px] font-bold text-slate-400">Order ID</small>
                    <strong className="block text-xs font-black text-slate-950 truncate">
                      {verifiedData?.orderNumber || orderId}
                    </strong>
                  </div>
                </div>

                {/* 2. Date */}
                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <small className="block text-[11px] font-bold text-slate-400">Date</small>
                    <strong suppressHydrationWarning className="block text-xs font-black text-slate-950">
                      {new Date().toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </strong>
                  </div>
                </div>

                {/* 3. Customer Email */}
                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-center gap-3 col-span-2 sm:col-span-1">
                  <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <small className="block text-[11px] font-bold text-slate-400">Access Sent To</small>
                    <strong className="block text-xs font-black text-slate-950 truncate" title={verifiedData?.customer?.email || 'Your Gmail'}>
                      {verifiedData?.customer?.email || 'customer@gmail.com'}
                    </strong>
                  </div>
                </div>

                {/* 4. Total Amount */}
                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                    ₹
                  </div>
                  <div className="min-w-0">
                    <small className="block text-[11px] font-bold text-slate-400">Total Paid</small>
                    <strong suppressHydrationWarning className="block text-xs font-black text-slate-950">
                      ₹{verifiedData?.order_amount || verifiedData?.totalAmount || 0}.00
                    </strong>
                  </div>
                </div>

                {/* 5. Payment Status */}
                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>
                  <div className="min-w-0">
                    <small className="block text-[11px] font-bold text-slate-400">Payment Status</small>
                    <strong className="block text-xs font-black text-emerald-600">
                      Paid &amp; Verified
                    </strong>
                  </div>
                </div>

                {/* 6. Quick Portal Action */}
                <div className="flex items-center justify-end col-span-2 sm:col-span-3 lg:col-span-1">
                  <Link
                    href="/my-order"
                    className="w-full h-full min-h-[46px] px-3 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>My Orders</span>
                  </Link>
                </div>
              </div>
            </section>

            {/* SPECIAL VIP BANNER: IF ALL-ACCESS MEMBERSHIP PURCHASED */}
            {hasAllAccessPurchased && (
              <section className="relative rounded-[26px] p-6 sm:p-8 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white shadow-[0_16px_40px_rgba(239,68,68,0.28)] overflow-hidden">
                <div className="pointer-events-none absolute -top-12 -right-8 w-52 h-52 rounded-full bg-white/10" />
                <div className="hidden sm:block absolute left-3.5 top-5 bottom-5 w-[4px] bg-white/95 rounded-full" />

                <div className="relative space-y-4">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-black uppercase tracking-wider text-white">
                    <Sparkles className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                    <span>VIP All-Access Membership Activated</span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-xl sm:text-3xl font-black text-white tracking-tight">
                      You Have Unlocked Every Reels Bundle in the Store!
                    </h2>
                    <p className="text-xs sm:text-sm text-red-50 max-w-2xl font-medium leading-relaxed">
                      Congratulations! You now have lifetime master access to all {metrics.bundleCount} published reels bundles ({metrics.totalReelsFormatted} viral HD videos), future upcoming releases, and commercial reseller rights.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                    <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15">
                      <strong className="block text-base sm:text-lg font-black text-white">{metrics.categoryCount}</strong>
                      <span className="text-[11px] text-red-100 font-bold">Categories Included</span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15">
                      <strong className="block text-base sm:text-lg font-black text-white">{metrics.totalReelsFormatted}</strong>
                      <span className="text-[11px] text-red-100 font-bold">Ready-to-Post Reels</span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15">
                      <strong className="block text-base sm:text-lg font-black text-white">Reseller</strong>
                      <span className="text-[11px] text-red-100 font-bold">Commercial License</span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15">
                      <strong className="block text-base sm:text-lg font-black text-white">Lifetime</strong>
                      <span className="text-[11px] text-red-100 font-bold">Cloud Drive Updates</span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* UNLOCKED GOOGLE DRIVE PRODUCTS LIST (.rbt-products) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 border border-red-200/60 flex items-center justify-center font-black">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-950 leading-none">
                      {is3dSkillOrder ? 'Your Direct Skill File Downloads' : 'Your Google Drive Download Links'}
                    </h2>
                    <small className="text-xs text-slate-500 font-medium">
                      {is3dSkillOrder
                        ? 'Click Download below — ⚠️ DO NOT extract/unzip the file after downloading'
                        : "Click 'Open Google Drive Folder' to view, stream or download your files"}
                    </small>
                  </div>
                </div>

                <span className="text-xs font-black text-red-700 bg-red-50 px-3 py-1 rounded-full border border-red-100">
                  {verifiedData?.items?.length || 1} Item(s) Ready
                </span>
              </div>

              {/* Products Grid */}
              <div className="space-y-4">
                {verifiedData?.items?.map((item: any, idx: number) => {
                  const driveUrl = item.googleDriveLink || 'https://drive.google.com';
                  const isReseller = item.license === 'reseller';
                  const copyKey = `item-${idx}`;

                  return (
                    <article
                      key={idx}
                      className="rounded-[22px] border border-slate-200 bg-white p-4 sm:p-5 shadow-[0_8px_24px_rgba(15,23,42,0.05)] transition-all hover:shadow-[0_12px_32px_rgba(15,23,42,0.08)]"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                        
                        {/* 1. Thumbnail Column */}
                        <div className="md:col-span-3">
                          <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 shadow-sm border border-slate-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={
                                item.thumbnail ||
                                'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80'
                              }
                              alt={item.title}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-[10px] font-black uppercase tracking-wider text-white">
                              {item.resolution || '1080P FULL HD'}
                            </div>
                            {item.isFreeBonus && (
                              <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-amber-400 text-[10px] font-black uppercase text-slate-950">
                                Free Bonus
                              </div>
                            )}
                            <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-bold uppercase text-white">
                              {item.format || 'MP4'}
                            </div>
                            <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-emerald-600/90 text-[10px] font-black uppercase text-white">
                              Unlocked
                            </div>
                          </div>
                        </div>

                        {/* 2. Middle Content Column */}
                        <div className="md:col-span-5 space-y-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10.5px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                                isReseller
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {isReseller ? 'Reseller Rights Included' : 'Personal License'}
                            </span>
                            {Array.isArray(item.files) && item.files.length > 1 && (
                              <span className="text-[10.5px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                {item.files.length} Drive Files Included
                              </span>
                            )}
                            <span className="text-[11px] font-bold text-slate-400">
                              Format: {item.format || 'MP4 Video'}
                            </span>
                          </div>

                          <h3 className="text-base sm:text-lg font-black text-slate-950 leading-snug">
                            {item.title}
                          </h3>

                          <p className="text-xs text-slate-600 font-medium leading-relaxed">
                            {is3dTechExplainerIdentifier(item?.id) ||
                            is3dTechExplainerIdentifier(item?.slug) ||
                            /3d tech explainer|skill file/i.test(`${item?.title || ''} ${item?.format || ''}`)
                              ? 'Includes the 3D Tech Explainer Skill v3.0 installer, START HERE setup guide, and 17 ready prompts for Claude, ChatGPT & Antigravity. Full HD 60fps commercial YouTube use included.'
                              : 'Organized in high-speed Google Drive folders. Ready to post directly to Instagram Reels, YouTube Shorts & TikTok with trending audio.'}
                          </p>

                          <div className="flex items-center gap-4 text-xs font-bold text-slate-600 pt-1">
                            <span className="flex items-center gap-1.5">
                              <Zap className="w-3.5 h-3.5 text-red-600" />
                              <span>Instant Delivery</span>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Lifetime Access</span>
                            </span>
                          </div>
                        </div>

                        {/* 3. Right Access Card (.rbt-access) */}
                        <div className="md:col-span-4">
                          {(() => {
                            const classified = classifyOrderItemFiles(item);
                            const itemIsSkill = classified.hasDirectSkillFile || isDirectSkillItem(item);
                            const useSplitSkillLayout =
                              classified.hasDirectSkillFile || classified.tutorialFiles.length > 0;

                            if (useSplitSkillLayout) {
                              return (
                                <div className="rounded-2xl border border-[#dcefe4] bg-gradient-to-r from-[#f2fff8] to-[#f8fffb] p-4 sm:p-5 space-y-3.5">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-[#16aa5d] text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/20">
                                      <Download className="w-5 h-5 stroke-[2.5]" />
                                    </div>
                                    <div>
                                      <strong className="block text-xs sm:text-sm font-black text-[#16894e]">
                                        Skill File Ready to Download
                                      </strong>
                                      <span className="block text-[11px] text-[#63708b] font-medium">
                                        ⚠️ Do NOT extract after download
                                      </span>
                                    </div>
                                  </div>

                                  {/* Skill File Download Button(s) */}
                                  {classified.skillFiles.length > 0 && (
                                    <div className="space-y-2.5 pt-1">
                                      {classified.skillFiles.map((f, fIdx) => {
                                        const fCopyKey = `item-${idx}-skill-${fIdx}`;
                                        return (
                                          <div
                                            key={f.id || fIdx}
                                            className="p-2.5 rounded-xl bg-white border border-emerald-200 shadow-xs space-y-2"
                                          >
                                            <div className="flex items-center justify-between gap-2 text-[11px]">
                                              <span className="font-extrabold text-slate-950 truncate">
                                                ⬇️ {f.name || `Skill File #${fIdx + 1}`}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => handleCopyLink(f.file_url, fCopyKey)}
                                                className="text-[10px] font-bold text-slate-500 hover:text-red-700 shrink-0"
                                              >
                                                {copiedKey === fCopyKey ? 'Copied!' : 'Copy'}
                                              </button>
                                            </div>
                                            <a
                                              href={f.file_url}
                                              download=""
                                              className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-transform hover:scale-[1.01]"
                                            >
                                              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                                              <span>Download Skill File Now</span>
                                              <ArrowRight className="w-3.5 h-3.5" />
                                            </a>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Separate Video Tutorial Button(s) */}
                                  {classified.tutorialFiles.length > 0 && (
                                    <div className="space-y-2 pt-1 border-t border-emerald-200/70">
                                      <div className="text-[10px] font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1 pt-1">
                                        <Play className="w-3 h-3 fill-current" />
                                        <span>Setup Video Tutorial</span>
                                      </div>
                                      {classified.tutorialFiles.map((tf, tIdx) => {
                                        const tCopyKey = `item-${idx}-tut-${tIdx}`;
                                        return (
                                          <div
                                            key={tf.id || tIdx}
                                            className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 shadow-xs space-y-2"
                                          >
                                            <div className="flex items-center justify-between gap-2 text-[11px]">
                                              <span className="font-bold text-indigo-950 truncate">
                                                🎬 {tf.name || 'Watch Setup Video Tutorial'}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => handleCopyLink(tf.file_url, tCopyKey)}
                                                className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 shrink-0"
                                              >
                                                {copiedKey === tCopyKey ? 'Copied!' : 'Copy'}
                                              </button>
                                            </div>
                                            <a
                                              href={tf.file_url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-transform hover:scale-[1.01]"
                                            >
                                              <Play className="w-3.5 h-3.5 fill-current" />
                                              <span>Watch Video Tutorial</span>
                                              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                                            </a>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Any Additional Non-Tutorial Drive Files */}
                                  {classified.otherFiles.length > 0 && (
                                    <div className="space-y-2 pt-1 border-t border-emerald-200/70">
                                      {classified.otherFiles.map((of, oIdx) => (
                                        <a
                                          key={of.id || oIdx}
                                          href={of.file_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="w-full py-2 px-3 rounded-lg bg-white border border-slate-200 hover:border-red-300 text-slate-900 font-bold text-xs flex items-center justify-between gap-2"
                                        >
                                          <span className="truncate">📁 {of.name}</span>
                                          <ExternalLink className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            }

                            return (
                              <div className="rounded-2xl border border-[#dcefe4] bg-gradient-to-r from-[#f2fff8] to-[#f8fffb] p-4 sm:p-5 space-y-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-[#16aa5d] text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/20">
                                    {itemIsSkill ? (
                                      <Download className="w-5 h-5 stroke-[2.5]" />
                                    ) : (
                                      <FolderOpen className="w-5 h-5 stroke-[2.5]" />
                                    )}
                                  </div>
                                  <div>
                                    <strong className="block text-xs sm:text-sm font-black text-[#16894e]">
                                      {itemIsSkill ? 'Skill File Ready to Download' : 'Google Drive Unlocked'}
                                    </strong>
                                    <span className="block text-[11px] text-[#63708b] font-medium">
                                      {itemIsSkill
                                        ? '⚠️ Do NOT extract after download'
                                        : Array.isArray(item.files) && item.files.length > 1
                                        ? `${item.files.length} shared folders ready`
                                        : 'Your shared link is ready to open'}
                                    </span>
                                  </div>
                                </div>

                                {Array.isArray(item.files) && item.files.length > 1 ? (
                                  <div className="space-y-2.5 pt-1">
                                    {item.files.map((f: any, fIdx: number) => {
                                      const fUrl = f.file_url || f.url || driveUrl;
                                      const fCopyKey = `item-${idx}-file-${fIdx}`;
                                      return (
                                        <div
                                          key={f.id || fIdx}
                                          className="p-2.5 rounded-xl bg-white border border-emerald-100 shadow-sm space-y-1.5"
                                        >
                                          <div className="flex items-center justify-between gap-1 text-[11px]">
                                            <span className="font-bold text-slate-950 truncate">
                                              {f.name || `Drive File #${fIdx + 1}`}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => handleCopyLink(fUrl, fCopyKey)}
                                              className="text-[10px] font-bold text-slate-500 hover:text-red-700 shrink-0"
                                            >
                                              {copiedKey === fCopyKey ? 'Copied' : 'Copy'}
                                            </button>
                                          </div>
                                          <a
                                            href={fUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-transform hover:scale-[1.01]"
                                          >
                                            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                                            <span>Open Drive Folder</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                          </a>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <>
                                    <a
                                      href={driveUrl}
                                      {...(itemIsSkill ? { download: '' } : { target: '_blank', rel: 'noopener noreferrer' })}
                                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(239,68,68,0.25)] transition-transform hover:scale-[1.02]"
                                    >
                                      <Download className="w-4 h-4 stroke-[2.5]" />
                                      <span>
                                        {itemIsSkill
                                          ? 'Download Skill File Now'
                                          : 'Open Google Drive Folder'}
                                      </span>
                                      <ArrowRight className="w-4 h-4" />
                                    </a>

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                      <button
                                        type="button"
                                        onClick={() => handleCopyLink(driveUrl, copyKey)}
                                        className="text-[11px] font-bold text-slate-500 hover:text-red-700 flex items-center gap-1 transition-colors"
                                      >
                                        {copiedKey === copyKey ? (
                                          <>
                                            <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                                            <span className="text-emerald-600">Copied to Clipboard!</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3 h-3" />
                                            <span>{itemIsSkill ? 'Copy Download Link' : 'Copy Drive Link'}</span>
                                          </>
                                        )}
                                      </button>

                                      <a
                                        href={driveUrl}
                                        {...(itemIsSkill ? { download: '' } : { target: '_blank', rel: 'noopener noreferrer' })}
                                        className="text-[11px] font-bold text-red-600 hover:underline flex items-center gap-1"
                                      >
                                        <span>Direct Link</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                      </div>
                    </article>
                  );
                })}

                {/* BONUS PACK IF ORDER BUMP ADDED */}
                {verifiedData?.hasBump && (
                  <article className="rounded-[22px] border border-red-200/80 bg-gradient-to-r from-red-50/40 to-rose-50/30 p-4 sm:p-5 shadow-[0_8px_24px_rgba(239,68,68,0.06)]">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                      <div className="md:col-span-3">
                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 border border-red-200">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="https://reelsbundles.in/wp-content/uploads/2026/10/3200-ultimate-twisted-world-reel-bundle-reels-bundle-1-2-768x576.png"
                            alt="Bonus Twisted World Reels"
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-red-600 text-[10px] font-black uppercase text-white">
                            ★ EXCLUSIVE BONUS
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-5 space-y-2">
                        <span className="text-[10.5px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-100 text-red-900">
                          Order Bump Bonus Offer
                        </span>
                        <h3 className="text-base sm:text-lg font-black text-slate-950">
                          1500+ Ultimate Twisted World &amp; Viral AI Reels Pack
                        </h3>
                        <p className="text-xs text-slate-600 font-medium leading-relaxed">
                          Extra bonus collection unlocked via checkout special offer. High retention surreal &amp; reverse world AI animations.
                        </p>
                      </div>

                      <div className="md:col-span-4">
                        <a
                          href="https://drive.google.com/drive/folders/bonus-pack-twisted-world"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-red-500/25 transition-transform hover:scale-[1.02]"
                        >
                          <Download className="w-4 h-4 stroke-[2.5]" />
                          <span>Open Bonus Drive Folder</span>
                          <ArrowRight className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </article>
                )}
              </div>
            </section>

            {/* STEP-BY-STEP DOWNLOAD & ACCESS GUIDE (.rbt-info-grid) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              
              {/* Left 4-Step Walkthrough */}
              <div className="lg:col-span-8 rounded-[24px] border border-slate-200 bg-white p-5 sm:p-7 shadow-[0_8px_24px_rgba(15,23,42,0.04)] space-y-4">
                <div className="flex items-center gap-2 text-red-600">
                  <Play className="w-4 h-4 fill-red-600" />
                  <h3 className="text-sm sm:text-base font-black text-slate-950 uppercase tracking-wide">
                    How to Download &amp; Save to Google Drive
                  </h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {/* Step 1 */}
                  <div className="relative rounded-2xl border border-red-100 bg-red-50/40 p-4 text-center flex flex-col items-center justify-center space-y-2">
                    <span className="absolute top-2 left-2 w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-black flex items-center justify-center">
                      1
                    </span>
                    <span className="text-2xl">📂</span>
                    <strong className="text-xs font-black text-slate-950">Open Drive</strong>
                    <p className="text-[11px] text-slate-500 font-medium">Click the button above to launch folder</p>
                  </div>

                  {/* Step 2 */}
                  <div className="relative rounded-2xl border border-red-100 bg-red-50/40 p-4 text-center flex flex-col items-center justify-center space-y-2">
                    <span className="absolute top-2 left-2 w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-black flex items-center justify-center">
                      2
                    </span>
                    <span className="text-2xl">⭐</span>
                    <strong className="text-xs font-black text-slate-950">Add Shortcut</strong>
                    <p className="text-[11px] text-slate-500 font-medium">Click 3-dots to add shortcut or star</p>
                  </div>

                  {/* Step 3 */}
                  <div className="relative rounded-2xl border border-red-100 bg-red-50/40 p-4 text-center flex flex-col items-center justify-center space-y-2">
                    <span className="absolute top-2 left-2 w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-black flex items-center justify-center">
                      3
                    </span>
                    <span className="text-2xl">⬇️</span>
                    <strong className="text-xs font-black text-slate-950">Download</strong>
                    <p className="text-[11px] text-slate-500 font-medium">Download individual reels or whole folders</p>
                  </div>

                  {/* Step 4 */}
                  <div className="relative rounded-2xl border border-red-100 bg-red-50/40 p-4 text-center flex flex-col items-center justify-center space-y-2">
                    <span className="absolute top-2 left-2 w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-black flex items-center justify-center">
                      4
                    </span>
                    <span className="text-2xl">🚀</span>
                    <strong className="text-xs font-black text-slate-950">Post &amp; Grow</strong>
                    <p className="text-[11px] text-slate-500 font-medium">Publish to Instagram, YouTube &amp; TikTok</p>
                  </div>
                </div>
              </div>

              {/* Right Important Tips */}
              <div className="lg:col-span-4 rounded-[24px] border border-red-100 bg-gradient-to-b from-red-50/20 to-white p-5 sm:p-7 shadow-[0_8px_24px_rgba(239,68,68,0.06)] space-y-3.5 flex flex-col justify-between">
                <div className="space-y-3">
                  <h3 className="text-sm sm:text-base font-black text-red-900 uppercase tracking-wide flex items-center gap-2">
                    <span>💡</span>
                    <span>Important Creator Tips</span>
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-600 font-medium">
                    <li className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                        ✓
                      </span>
                      <span>Works seamlessly on Mobile (Google Drive App) &amp; PC / Mac.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                        ✓
                      </span>
                      <span>No zip extraction required — preview and stream directly in the cloud.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                        ✓
                      </span>
                      <span>1080p Full HD 9:16 vertical resolution with viral background audio.</span>
                    </li>
                  </ul>
                </div>

                <div className="p-3 rounded-xl bg-red-50/80 border border-red-200/60 text-[11px] text-red-900 font-semibold">
                  Access anytime later by visiting our passwordless{' '}
                  <Link href="/my-order" className="underline font-black text-red-950">
                    My Orders Portal
                  </Link>.
                </div>
              </div>

            </section>

            {/* UPSELL SECTION: IF USER BOUGHT A SINGLE BUNDLE, SHOW THE EXACT "Unlock Every Reels Bundle in One Plan" OFFER */}
            {!hasAllAccessPurchased && (
              <section className="relative rounded-[28px] sm:rounded-[34px] bg-white border border-slate-200 p-5 sm:p-8 space-y-6 shadow-[0_14px_45px_rgba(15,23,42,0.06)] overflow-hidden">
                {/* Top Accent Bar */}
                <div className="absolute top-0 left-6 right-6 h-[3px] bg-gradient-to-r from-red-600 via-rose-600 to-red-500 rounded-b-full" />

                {/* Red/Obsidian Header Banner */}
                <div className="max-w-[660px] mx-auto relative rounded-[20px] bg-gradient-to-r from-slate-950 via-slate-900 to-red-950 border border-red-500/30 px-6 py-5 sm:px-8 sm:py-6 text-white shadow-[0_12px_30px_rgba(15,23,42,0.2)] overflow-hidden text-center">
                  <div className="pointer-events-none absolute -top-12 -right-8 w-44 h-44 rounded-full bg-red-500/15" />
                  <div className="hidden sm:block absolute left-3.5 top-4 bottom-4 w-[4px] bg-red-500 rounded-full" />

                  <div className="relative space-y-1">
                    <h2 className="text-xl sm:text-[28px] font-black text-white tracking-tight leading-tight">
                      Unlock Every Reels Bundle in One Plan
                    </h2>
                    <p className="text-xs sm:text-[13px] text-slate-200 font-medium max-w-md mx-auto">
                      Choose Personal or Reseller access, pay once, and unlock every bundle included with your plan.
                    </p>
                  </div>
                </div>

                {/* Segmented Switcher */}
                <div className="max-w-[480px] mx-auto bg-slate-100 p-1.5 rounded-[18px] grid grid-cols-2 gap-1.5 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setUpsellTab('personal')}
                    className={`py-2 px-3 rounded-[14px] text-left transition-all ${
                      upsellTab === 'personal'
                        ? 'bg-white shadow-sm border border-red-200'
                        : 'hover:bg-white/50 border border-transparent'
                    }`}
                  >
                    <div className={`text-xs font-extrabold ${upsellTab === 'personal' ? 'text-red-700' : 'text-slate-700'}`}>
                      Personal
                    </div>
                    <div className="text-[10.5px] text-slate-500 font-medium">For your own pages</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setUpsellTab('reseller')}
                    className={`py-2 px-3 rounded-[14px] text-left transition-all flex items-start justify-between gap-1 ${
                      upsellTab === 'reseller'
                        ? 'bg-white shadow-sm border border-red-200'
                        : 'hover:bg-white/50 border border-transparent'
                    }`}
                  >
                    <div>
                      <div className={`text-xs font-extrabold ${upsellTab === 'reseller' ? 'text-red-700' : 'text-slate-700'}`}>
                        Reseller
                      </div>
                      <div className="text-[10.5px] text-slate-500 font-medium">For resale &amp; clients</div>
                    </div>
                    <span className="text-[9px] font-black uppercase text-red-700 bg-red-100 px-2 py-0.5 rounded-full shrink-0">
                      POPULAR
                    </span>
                  </button>
                </div>

                {/* Plan Content Card */}
                <div
                  className={`relative rounded-[24px] p-5 sm:p-7 space-y-6 transition-all ${
                    upsellTab === 'reseller'
                      ? 'bg-gradient-to-b from-red-50/40 to-white border border-red-200/80'
                      : 'bg-gradient-to-b from-slate-50 to-white border border-slate-200'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                    
                    {/* Left: Info + Price Box */}
                    <div className="md:col-span-6 space-y-4">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-11 h-11 rounded-2xl text-white flex items-center justify-center shrink-0 ${
                            upsellTab === 'reseller'
                              ? 'bg-gradient-to-br from-red-600 to-rose-600'
                              : 'bg-gradient-to-br from-slate-900 to-slate-800'
                          }`}
                        >
                          {upsellTab === 'reseller' ? (
                            <ArrowUpRight className="w-5 h-5 text-white stroke-[2.5]" />
                          ) : (
                            <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                          )}
                        </div>
                        <div>
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              upsellTab === 'reseller'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {upsellTab === 'reseller' ? 'RESELLER ACCESS' : 'PERSONAL ACCESS'}
                          </span>
                          <h4 className="text-base sm:text-lg font-black text-slate-950 mt-1">
                            {upsellTab === 'reseller'
                              ? 'All Bundles + Reseller Rights'
                              : 'All Bundles – Personal Use'}
                          </h4>
                          <p className="text-xs text-slate-600 font-medium">
                            {upsellTab === 'reseller'
                              ? 'Built for resellers, agencies and creators who need broader commercial rights.'
                              : 'Premium ready-to-post reels for your own pages and channels.'}
                          </p>
                        </div>
                      </div>

                      {/* Price Box */}
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-100 shadow-sm inline-block min-w-[240px]">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-1">
                          <span>ONE-TIME PRICE</span>
                          <span className="text-emerald-700 font-extrabold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                            {upsellTab === 'reseller' ? `${ALL_ACCESS_PLANS[1].discountPercentage}% OFF` : `${ALL_ACCESS_PLANS[0].discountPercentage}% OFF`}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                          <strong className="text-2xl font-black text-red-600">
                            {upsellTab === 'reseller' ? `₹${ALL_ACCESS_PLANS[1].price}` : `₹${ALL_ACCESS_PLANS[0].price}`}
                          </strong>
                          <del className="text-xs font-bold text-slate-400">
                            {upsellTab === 'reseller' ? `₹${ALL_ACCESS_PLANS[1].originalPrice}` : `₹${ALL_ACCESS_PLANS[0].originalPrice}`}
                          </del>
                        </div>
                        <small className="block text-[11px] text-slate-500 font-semibold mt-0.5">
                          Pay once • Instant access
                        </small>
                      </div>
                    </div>

                    {/* Right: Bullet List & Best Value Badge */}
                    <div className="md:col-span-6 space-y-3">
                      <div className="flex justify-end">
                        <span className="text-[10px] font-black uppercase tracking-wider text-white bg-red-600 px-3 py-1 rounded-full shadow-sm">
                          BEST VALUE
                        </span>
                      </div>

                      <ul className="space-y-2 text-xs font-semibold text-slate-800 border-t border-slate-100 pt-2">
                        <li className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-[10px] font-black">
                            ✓
                          </span>
                          <span>Access to {metrics.bundleCount} published reels bundles</span>
                        </li>
                        <li className="flex items-center gap-2 text-red-600 font-bold">
                          <span className="w-4 h-4 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-[10px] font-black">
                            ↻
                          </span>
                          <span>Import all bundles in one click</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-[10px] font-black">
                            ✓
                          </span>
                          <span>Everything in Personal Plan</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-[10px] font-black">
                            ✓
                          </span>
                          <span>Reseller rights included</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-[10px] font-black">
                            ✓
                          </span>
                          <span>Priority VIP support</span>
                        </li>
                      </ul>
                    </div>

                  </div>

                  {/* Wide Button */}
                  <Link
                    href={upsellTab === 'reseller' ? '/product/all-bundles-reseller-rights' : '/product/all-bundles-personal-use'}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-[0_12px_28px_rgba(239,68,68,0.28)] transition-transform hover:scale-[1.01]"
                  >
                    <span>{upsellTab === 'reseller' ? 'Get Reseller Access' : 'Get Personal Access'}</span>
                    <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                  </Link>
                </div>
              </section>
            )}

            {/* ACTION CARDS STRIP (.rbt-actions) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* 1. Email Support */}
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(
                  `Order Query #${verifiedData?.orderNumber || orderId}`
                )}`}
                className="rounded-2xl border border-emerald-200/80 bg-[#f5fff9] p-4 space-y-2 hover:shadow-md transition-shadow"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Mail className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-black text-slate-950">Priority Email Support</h4>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">
                  Need help downloading your files or have any question? Email our support desk.
                </p>
                <div className="pt-1 text-xs font-black text-emerald-700 flex items-center gap-1">
                  <span>Email {supportEmail}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </a>

              {/* 2. My Orders Portal */}
              <Link
                href="/my-order"
                className="rounded-2xl border border-red-200/80 bg-red-50/40 p-4 space-y-2 hover:shadow-md transition-shadow"
              >
                <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center font-bold">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-black text-slate-950">My Orders Portal</h4>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">
                  Access past orders and download folders anytime using your Gmail.
                </p>
                <div className="pt-1 text-xs font-black text-red-700 flex items-center gap-1">
                  <span>Open Portal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>

              {/* 3. Telegram VIP */}
              <a
                href="https://t.me/vaultzet"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl border border-sky-200/80 bg-[#f6fbff] p-4 space-y-2 hover:shadow-md transition-shadow"
              >
                <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
                  <Send className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-black text-slate-950">Creator Community</h4>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">
                  Join {metrics.creatorsCount} creators for daily trending audio, hooks &amp; viral reels updates.
                </p>
                <div className="pt-1 text-xs font-black text-sky-700 flex items-center gap-1">
                  <span>Join Telegram</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </a>

              {/* 4. Continue Shopping */}
              <Link
                href="/shop"
                className="rounded-2xl border border-red-200/80 bg-red-50/30 p-4 space-y-2 hover:shadow-md transition-shadow"
              >
                <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center font-bold">
                  <Flame className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-black text-slate-950">Browse 48+ Categories</h4>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">
                  Discover AI influencers, luxury lifestyle, fitness, spiritual &amp; trending reels.
                </p>
                <div className="pt-1 text-xs font-black text-red-700 flex items-center gap-1">
                  <span>Explore Shop</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            </section>

            {/* TRUST STRIP (.rbt-trust) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-[0_6px_20px_rgba(15,23,42,0.03)]">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-center sm:text-left">
                <div className="flex items-center gap-2.5 p-2">
                  <span className="text-xl">🛡️</span>
                  <div>
                    <strong suppressHydrationWarning className="block text-xs font-black text-slate-950">Virus Free</strong>
                    <small className="block text-[11px] text-slate-400 font-semibold">100% Clean Files</small>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-2">
                  <span className="text-xl">⚡</span>
                  <div>
                    <strong suppressHydrationWarning className="block text-xs font-black text-slate-950">Instant Delivery</strong>
                    <small className="block text-[11px] text-slate-400 font-semibold">Direct Cloud Access</small>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-2">
                  <span className="text-xl">🔄</span>
                  <div>
                    <strong suppressHydrationWarning className="block text-xs font-black text-slate-950">Free Updates</strong>
                    <small className="block text-[11px] text-slate-400 font-semibold">Lifetime Cloud Sync</small>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-2">
                  <span className="text-xl">🔒</span>
                  <div>
                    <strong suppressHydrationWarning className="block text-xs font-black text-slate-950">256-Bit SSL</strong>
                    <small className="block text-[11px] text-slate-400 font-semibold">Cashfree Verified</small>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-2 col-span-2 sm:col-span-1">
                  <span className="text-xl">💬</span>
                  <div>
                    <strong suppressHydrationWarning className="block text-xs font-black text-slate-950">24/7 Support</strong>
                    <small className="block text-[11px] text-slate-400 font-semibold">Creator Assistance</small>
                  </div>
                </div>
              </div>
            </section>

          </div>
        )}

      </div>
    </div>
  );
}

class OrderSuccessErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('OrderSuccess Error Boundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen py-16 px-4 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 text-white flex items-center justify-center">
          <div className="max-w-md w-full bg-slate-900/90 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                Payment Received &amp; Verified
              </span>
              <h2 className="text-2xl font-black text-white">Your Order is Safe!</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Your payment was successfully received. You can access your reels bundle directly via Google Drive or contact our 24/7 WhatsApp support.
              </p>
            </div>

            <div className="pt-2 space-y-3">
              <a
                href="https://drive.google.com/drive/folders/vaultzet-master-access"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Open Google Drive Access</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href={`mailto:${supportEmail}?subject=Order%20Download%20Assistance`}
                className="w-full py-3.5 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 transition"
              >
                <Mail className="w-4 h-4 text-emerald-400" />
                <span>Email Support ({supportEmail})</span>
              </a>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full py-2.5 text-xs text-slate-500 hover:text-slate-300 transition"
              >
                Reload Confirmation Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function OrderSuccessPage() {
  return (
    <OrderSuccessErrorBoundary>
      <Suspense
        fallback={
          <div className="min-h-screen py-24 text-center space-y-4">
            <div className="w-12 h-12 rounded-full border-4 border-red-600 border-t-transparent animate-spin mx-auto" />
            <p className="text-sm font-bold text-slate-500">Loading order verification...</p>
          </div>
        }
      >
        <OrderSuccessContent />
      </Suspense>
    </OrderSuccessErrorBoundary>
  );
}
