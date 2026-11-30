'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { track } from '@/lib/analytics';
import '../ebook.css';

function EbookSuccessInner() {
  const searchParams = useSearchParams();
  const rawOrderId = searchParams.get('order_id') || searchParams.get('orderId') || '';
  const rawToken = searchParams.get('token') || '';

  const [orderId, setOrderId] = useState(rawOrderId);
  const [status, setStatus] = useState<'verifying' | 'paid' | 'unpaid'>('verifying');
  const [verifiedData, setVerifiedData] = useState<any>(null);
  const [retryCount, setRetryCount] = useState(0);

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
      setStatus('unpaid');
      return;
    }

    setOrderId(targetId);
    let cancelled = false;
    setStatus('verifying');

    const testCode =
      searchParams.get('test_event_code') ||
      (typeof window !== 'undefined' ? sessionStorage.getItem('vaultzet_meta_test_event_code') : null);
    const testParam = testCode ? `&test_event_code=${encodeURIComponent(testCode)}` : '';
    const verifyUrl = `/api/payment/cashfree/verify-order?order_id=${encodeURIComponent(targetId)}${
      rawToken ? `&token=${encodeURIComponent(rawToken)}` : ''
    }${testParam}`;

    fetch(verifyUrl)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success && data.paid) {
          setVerifiedData(data);
          setStatus('paid');
          const orderNum = data.orderNumber || targetId;

          try {
            localStorage.removeItem('vaultzet_latest_order');
          } catch {}

          const sessionTrackKey = `vaultzet_purchase_tracked_${orderNum}`;
          const alreadyTracked =
            typeof window !== 'undefined' && sessionStorage.getItem(sessionTrackKey);

          if (!alreadyTracked) {
            if (typeof window !== 'undefined') {
              try {
                sessionStorage.setItem(sessionTrackKey, 'true');
              } catch {}
            }

            const purchaseItems =
              Array.isArray(data.items) && data.items.length > 0
                ? data.items.map((item: any, idx: number) => ({
                    item_id: String(item.id || item.slug || `ebook-${idx + 1}`),
                    item_name: String(item.title || item.name || '100 Non-Negotiable Rules For Men'),
                    item_category: 'Ebooks & Audiobooks',
                    price: Number(item.price || data.order_amount || 199),
                    quantity: 1,
                    index: idx,
                  }))
                : [
                    {
                      item_id: String(orderNum),
                      item_name: '100 Non-Negotiable Rules For Men',
                      item_category: 'Ebooks & Audiobooks',
                      price: Number(data.order_amount || 199),
                      quantity: 1,
                    },
                  ];

            track('purchase', {
              transaction_id: String(orderNum),
              event_id: data.purchase_event_id || `purchase_${orderNum}`,
              value: Number(data.order_amount || 0),
              currency: 'INR',
              tax: 0,
              shipping: 0,
              items: purchaseItems,
              customer: data.customer,
            });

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
          setStatus('unpaid');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('unpaid');
      });

    return () => {
      cancelled = true;
    };
  }, [rawOrderId, rawToken, retryCount, searchParams]);

  const items: any[] = Array.isArray(verifiedData?.items) ? verifiedData.items : [];

  return (
    <div className="ebook-canvas py-10 sm:py-16 px-4">
      <div className="ebook-animated-grid" aria-hidden="true" />
      <div className="ebook-paper-grain" aria-hidden="true" />
      <div className="ebook-cool-wash" aria-hidden="true" />

      <div className="relative z-10 max-w-2xl mx-auto">
        {status === 'verifying' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center shadow-sm space-y-4">
            <Loader2 className="w-10 h-10 text-[#1D4ED8] animate-spin mx-auto" />
            <h1 className="text-xl font-extrabold text-[#0F172A]">Verifying Your Payment...</h1>
            <p className="text-sm text-slate-600">
              Confirming transaction #{orderId || '...'} with Cashfree and unlocking your Google Drive downloads.
            </p>
          </div>
        )}

        {status === 'unpaid' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center shadow-sm space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                Payment Not Completed Yet
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                If money was deducted, click refresh verification below. Otherwise you can return to checkout to finish securely.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="ebook-solid-btn px-6 py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh Status</span>
              </button>
              <Link
                href="/ebook/checkout"
                className="ebook-solid-btn px-6 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Checkout</span>
              </Link>
            </div>
          </div>
        )}

        {status === 'paid' && (
          <div className="space-y-6">
            {/* Success Confirmation Banner */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#CCFBF1] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <span className="inline-block px-3 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-extrabold uppercase tracking-wider">
                Order Confirmed · #{verifiedData?.orderNumber || orderId}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Your 3-in-1 Download Links Are Ready!
              </h1>
              <p className="text-sm text-slate-600 max-w-lg mx-auto">
                A backup copy has also been sent to{' '}
                <strong className="text-[#0F172A]">
                  {verifiedData?.customer?.email || 'your email'}
                </strong>
                . Save or bookmark these links for lifetime access.
              </p>
            </div>

            {/* Direct Download Cards for Every Resolved File */}
            <div className="space-y-4">
              {items.map((item, idx) => {
                const filesList: Array<{ id?: string; name: string; file_url: string }> =
                  Array.isArray(item.files) && item.files.length > 0
                    ? item.files
                    : item.googleDriveLink
                    ? [{ name: `${item.title} Access Link`, file_url: item.googleDriveLink }]
                    : [];

                return (
                  <div
                    key={`${item.id || 'item'}-${idx}`}
                    className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                        {item.title}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                        Unlocked
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {filesList.map((f, fIdx) => (
                        <a
                          key={`${f.id || fIdx}`}
                          href={f.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ebook-solid-btn w-full py-3.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm flex items-center justify-between gap-3"
                        >
                          <span className="inline-flex items-center gap-2 min-w-0 truncate">
                            <Download className="w-4 h-4 shrink-0" />
                            <span className="truncate">{f.name}</span>
                          </span>
                          <ExternalLink className="w-4 h-4 shrink-0 opacity-90" />
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Support & Backup Options */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span>Need any help opening a PDF or MP3?</span>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href="/my-order"
                  className="inline-flex items-center gap-1.5 font-bold text-[#1D4ED8] hover:underline"
                >
                  <Mail className="w-3.5 h-3.5" /> Order Lookup
                </Link>
                <span className="text-slate-300">|</span>
                <a
                  href="https://wa.me/917895317940?text=Hi%20I%20just%20purchased%20the%20100%20Non-Negotiable%20Rules%20Ebook%20and%20need%20help."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-[#0F766E] hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Support
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function EbookSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#1D4ED8] animate-spin" />
        </div>
      }
    >
      <EbookSuccessInner />
    </Suspense>
  );
}
