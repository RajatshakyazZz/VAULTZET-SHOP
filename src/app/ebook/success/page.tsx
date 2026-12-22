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
    const verifyUrl = `/api/payment/cashfree/verify-order?order_id=${encodeURIComponent(targetId)}${
      rawToken ? `&token=${encodeURIComponent(rawToken)}` : ''
    }${testParam}`;

    const runVerification = (attempt = 0) => {
      fetch(verifyUrl, { cache: 'no-store' })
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
                      item_category: 'Ebooks',
                      price: Number(item.price || data.order_amount || 199),
                      quantity: 1,
                      index: idx,
                    }))
                  : [
                      {
                        item_id: String(orderNum),
                        item_name: '100 Non-Negotiable Rules For Men',
                        item_category: 'Ebooks',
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
            const gatewayStatus = String(data?.order_status || '').toUpperCase();
            if ((gatewayStatus === 'ACTIVE' || gatewayStatus === 'PENDING') && attempt < 6) {
              pollTimer = setTimeout(() => runVerification(attempt + 1), 1200);
              return;
            }
            setStatus('unpaid');
          }
        })
        .catch(() => {
          if (cancelled) return;
          if (attempt < 2) {
            pollTimer = setTimeout(() => runVerification(attempt + 1), 1200);
            return;
          }
          setStatus('unpaid');
        });
    };

    runVerification(0);

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [rawOrderId, rawToken, retryCount, searchParams]);

  const items: any[] = Array.isArray(verifiedData?.items) ? verifiedData.items : [];

  return (
    <div className="ebook-canvas py-10 sm:py-16 px-4">
      <div className="ebook-sky-dots" aria-hidden="true" />
      <div className="ebook-sky-texture" aria-hidden="true" />
      <div className="ebook-paper-grain" aria-hidden="true" />

      <div className="relative z-10 max-w-2xl mx-auto">
        {status === 'verifying' && (
          <div className="bg-white border border-sky-200 rounded-2xl p-8 sm:p-10 text-center shadow-sm space-y-4">
            <Loader2 className="w-10 h-10 text-[#0284C7] animate-spin mx-auto" />
            <h1 className="text-xl font-black text-[#0C2340]">Verifying Your Payment...</h1>
            <p className="text-sm text-slate-600">
              Confirming transaction #{orderId || '...'} and unlocking your Hindi &amp; English PDF downloads.
            </p>
          </div>
        )}

        {status === 'unpaid' && (
          <div className="bg-white border border-sky-200 rounded-2xl p-8 sm:p-10 text-center shadow-sm space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-black text-[#0C2340]">
                Payment Not Completed Yet
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                If money was deducted, click refresh status below. Otherwise return to checkout to pay safely.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="ebook-solid-btn px-6 py-3 rounded-xl bg-[#0C2340] hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh Status</span>
              </button>
              <Link
                href="/ebook/checkout"
                className="ebook-solid-btn px-6 py-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Checkout</span>
              </Link>
            </div>
          </div>
        )}

        {status === 'paid' && (
          <div className="space-y-6">
            <div className="bg-white border border-sky-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-sky-100 border border-sky-200 text-[#0284C7] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <span className="inline-block px-3 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[#0369A1] text-xs font-extrabold uppercase tracking-wider">
                Order Confirmed · #{verifiedData?.orderNumber || orderId}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-[#0C2340] tracking-tight">
                Your Hindi &amp; English PDFs Are Ready!
              </h1>
              <p className="text-sm text-slate-600 max-w-lg mx-auto">
                A backup copy has been sent to{' '}
                <strong className="text-[#0C2340]">
                  {verifiedData?.customer?.email || 'your email'}
                </strong>
                . Save both files for lifetime reading.
              </p>
            </div>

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
                    className="bg-white border border-sky-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
                      <h2 className="text-base sm:text-lg font-black text-[#0C2340]">
                        {item.title}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-[#0369A1] text-[11px] font-extrabold">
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
                          className="ebook-solid-btn w-full py-3.5 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm flex items-center justify-between gap-3"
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

            <div className="bg-white border border-sky-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-bold">
                <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span>Need help opening either PDF?</span>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href="https://wa.me/917895317940?text=Hi%20I%20purchased%20100%20Non-Negotiable%20Rules%20Ebook%20and%20need%20help."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-extrabold text-[#0369A1] hover:underline"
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
        <div className="min-h-screen bg-[#E0F2FE] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#0284C7] animate-spin" />
        </div>
      }
    >
      <EbookSuccessInner />
    </Suspense>
  );
}
