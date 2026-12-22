'use client';

import React, { useEffect, useRef, useState, Suspense } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Clock,
  FileText,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { EBOOK_PRODUCT_ID, EbookLandingConfig } from '@/lib/ebookLanding';
import {
  sanitizePhoneInput,
  validateEmail,
  validateFullName,
  validatePhone,
} from '@/lib/checkoutValidation';
import { getMetaAttributionData, track } from '@/lib/analytics';
import {
  attachCashfreePendingRecovery,
  launchCashfreeCheckout,
} from '@/lib/cashfreeClientRecovery';
import EbookUrgencyCountdown, {
  formatMinutesSeconds,
  useEbookCountdown,
} from '../EbookUrgencyCountdown';
import '../ebook.css';

interface CashfreeCtaProps {
  isProcessing: boolean;
  total: number;
  regularPrice: number;
  compact?: boolean;
}

function CashfreePayButton({ isProcessing, total, regularPrice, compact = false }: CashfreeCtaProps) {
  return (
    <button
      type="submit"
      disabled={isProcessing}
      className={`ebook-solid-btn cta-button w-full ${
        compact ? 'py-3.5 px-4 text-sm' : 'py-4 px-6 text-base'
      } rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-70`}
    >
      {isProcessing ? (
        <span className="inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Connecting Cashfree...</span>
        </span>
      ) : (
        <>
          <Lock className="w-4 h-4 shrink-0" />
          <span className="inline-flex items-baseline gap-1.5 tabular-nums">
            <span>Pay</span>
            <span className="line-through text-sky-200/95 font-bold text-[0.86em]">₹{regularPrice}</span>
            <span>₹{total} · Get PDFs</span>
          </span>
          <span className="bg-white px-2 py-0.5 rounded-md inline-flex items-center shrink-0">
            <img
              src="/cashfree-logo.webp"
              alt="Cashfree"
              className="h-3.5 sm:h-4 w-auto object-contain"
            />
          </span>
        </>
      )}
    </button>
  );
}

interface ClientProps {
  config: EbookLandingConfig;
}

function EbookCheckoutInner({ config }: ClientProps) {
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const urlOrderId = searchParams.get('orderId') || searchParams.get('order_id');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean; phone?: boolean }>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    urlError
      ? 'Payment was incomplete. Please verify your details and tap Pay to retry.'
      : null
  );

  useEffect(() => {
    return attachCashfreePendingRecovery({
      successPath: '/ebook/success',
      expectedFunnel: 'ebook',
      urlOrderId,
      urlError,
    });
  }, [urlOrderId, urlError]);

  const secondsLeft = useEbookCountdown(config.timerMinutes || 15);
  const lastTrackedLeadRef = useRef('');

  const nameError = validateFullName(fullName);
  const emailError = validateEmail(email);
  const phoneError = validatePhone(phone);

  const checkoutTotal = Math.max(1, Number(config.price || 199));
  const strikePrice =
    Number(config.regularPrice || 0) > checkoutTotal ? Number(config.regularPrice) : 399;

  useEffect(() => {
    track('begin_checkout', {
      currency: 'INR',
      value: checkoutTotal,
      items: [
        {
          item_id: EBOOK_PRODUCT_ID,
          item_name: config.title,
          item_category: 'Ebooks',
          price: checkoutTotal,
          quantity: 1,
        },
      ],
    });
  }, [checkoutTotal, config.title]);

  useEffect(() => {
    const validPhone = !phoneError && phone.trim().length === 10;
    const validEmail = !emailError && email.trim().includes('@');
    if (!validPhone && !validEmail) return;

    const sig = `${phone.trim()}_${email.trim().toLowerCase()}_${checkoutTotal}`;
    if (lastTrackedLeadRef.current === sig) return;

    const timer = setTimeout(() => {
      lastTrackedLeadRef.current = sig;
      track('generate_lead', {
        currency: 'INR',
        value: checkoutTotal,
        customer: {
          fullName: fullName.trim() || 'Reader',
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
        },
        items: [
          {
            item_id: EBOOK_PRODUCT_ID,
            item_name: config.title,
            item_category: 'Ebooks',
            price: checkoutTotal,
            quantity: 1,
          },
        ],
      });
      fetch('/api/orders/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          triggerReason: 'lead_captured',
          notifyTelegram: true,
          sourceFunnel: 'ebook',
          sourcePageUrl: 'https://www.vaultzet.shop/100-non-negotiable-rules-for-men',
          metaAttribution: getMetaAttributionData(),
          customer: {
            fullName: fullName.trim() || 'Reader',
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
          },
          orderDetails: {
            items: [
              {
                id: EBOOK_PRODUCT_ID,
                slug: EBOOK_PRODUCT_ID,
                title: config.title,
                license: 'personal',
                price: checkoutTotal,
              },
            ],
            orderBump: null,
            totalAmount: checkoutTotal,
          },
        }),
      })
        .then((r) => r.json())
        .then((resData) => {
          if (resData?.scheduled && resData?.dueAtMs && resData?.mode !== 'resend_scheduled') {
            const waitMs = Math.max(5_000, Number(resData.dueAtMs) - Date.now() + 8_000);
            setTimeout(() => {
              fetch('/api/recovery/process', { keepalive: true }).catch(() => {});
            }, Math.min(waitMs, 360_000));
          }
        })
        .catch(() => {});
    }, 1400);

    return () => clearTimeout(timer);
  }, [phone, phoneError, email, emailError, fullName, checkoutTotal, config.title]);

  const formatClock = (totalSec: number) => {
    const { mins, secs } = formatMinutesSeconds(totalSec);
    return `${mins.padStart(2, '0')}:${secs}`;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setTouched({ name: true, email: true, phone: true });

    if (emailError) {
      setErrorMessage(emailError);
      document.getElementById('ebook-email-field')?.focus();
      return;
    }
    if (phoneError) {
      setErrorMessage(phoneError);
      document.getElementById('ebook-phone-field')?.focus();
      return;
    }
    if (nameError) {
      setErrorMessage(nameError);
      document.getElementById('ebook-name-field')?.focus();
      return;
    }

    setIsProcessing(true);

    const checkoutItemsPayload = [
      {
        id: EBOOK_PRODUCT_ID,
        slug: EBOOK_PRODUCT_ID,
        title: config.title,
        license: 'personal',
        price: checkoutTotal,
      },
    ];

    track('add_payment_info', {
      payment_type: 'Cashfree UPI / Netbanking / Cards',
      currency: 'INR',
      value: checkoutTotal,
      customer: {
        fullName: fullName.trim().replace(/\s+/g, ' '),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
      },
      items: [
        {
          item_id: EBOOK_PRODUCT_ID,
          item_name: config.title,
          item_category: 'Ebooks',
          price: checkoutTotal,
          quantity: 1,
          index: 0,
        },
      ],
    });

    const orderNumber = `VZ-${Math.floor(100000 + Math.random() * 900000)}`;
    const orderPayload = {
      orderNumber,
      sourceFunnel: 'ebook',
      sourcePageUrl: 'https://www.vaultzet.shop/100-non-negotiable-rules-for-men',
      customer: {
        fullName: fullName.trim().replace(/\s+/g, ' '),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
      },
      items: checkoutItemsPayload,
      orderBump: null,
      orderBumps: [],
      totalAmount: checkoutTotal,
      metaAttribution: getMetaAttributionData(),
    };

    try {
      const res = await fetch('/api/payment/cashfree/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });
      const data = await res.json();

      if (!res.ok || !data.success || !data.payment_session_id) {
        throw new Error(data.error || 'Could not initialize Cashfree checkout.');
      }

      try {
        localStorage.setItem(
          'vaultzet_latest_order',
          JSON.stringify({
            ...orderPayload,
            orderId: orderNumber,
            paymentSessionId: data.payment_session_id,
            orderToken: data.order_token,
            status: 'pending',
            createdAtMs: Date.now(),
          })
        );
      } catch {}

      const launchResult = await launchCashfreeCheckout({
        paymentSessionId: data.payment_session_id,
        environment: data.environment,
        orderId: data.order_id || orderNumber,
        orderToken: data.order_token,
        successPath: '/ebook/success',
      });

      if (!launchResult.redirected && launchResult.errorMessage) {
        fetch('/api/orders/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...orderPayload,
            triggerReason: 'payment_dropped',
            failureReason: launchResult.errorMessage,
          }),
        }).catch(() => {});
        setErrorMessage(launchResult.errorMessage);
        setIsProcessing(false);
      }
      return;
    } catch (err: any) {
      fetch('/api/orders/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...orderPayload,
          triggerReason: 'payment_failed',
          failureReason: err?.message || 'Unable to start Cashfree payment.',
        }),
      }).catch(() => {});
      setErrorMessage(err?.message || 'Unable to start Cashfree payment.');
      setIsProcessing(false);
    }
  };

  if (!config.enabled) {
    return (
      <div className="ebook-canvas flex items-center justify-center p-6">
        <div className="ebook-sky-dots" />
        <div className="ebook-sky-texture" />
        <div className="ebook-paper-grain" />
        <div className="relative z-10 max-w-md w-full bg-white border border-sky-200 rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-xl font-black text-[#0C2340]">Checkout Paused</h1>
          <Link href="/100-non-negotiable-rules-for-men" className="inline-flex items-center gap-2 text-sm font-bold text-[#0284C7] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Back to Book Page
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ebook-canvas pb-40 lg:pb-14">
      <div className="ebook-sky-dots" aria-hidden="true" />
      <div className="ebook-sky-texture" aria-hidden="true" />
      <div className="ebook-paper-grain" aria-hidden="true" />

      {/* Clean Checkout Micro Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-sky-200 py-3">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link
            href="/100-non-negotiable-rules-for-men"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#0369A1] hover:text-[#0C2340]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Book</span>
          </Link>

          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0369A1] bg-sky-100 border border-sky-200 px-3 py-1 rounded-lg tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            <span>Offer Reserved: {formatClock(secondsLeft)}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
            <span>256-Bit SSL Secure</span>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-6">
        <div className="max-w-xl mx-auto">
          <EbookUrgencyCountdown secondsLeft={secondsLeft} compact />
        </div>
        <form onSubmit={handlePlaceOrder} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT: Customer Details Only (No Bump, Clean Flow) */}
          <div className="lg:col-span-7">
            <section className="bg-white border border-sky-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-5">
              <div className="border-b border-sky-100 pb-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                    Instant Delivery Details
                  </span>
                  <h1 className="text-lg sm:text-xl font-black text-[#0C2340]">
                    Get Hindi + English PDFs on Email &amp; Screen
                  </h1>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[#0369A1] text-[11px] font-extrabold shrink-0">
                  2-in-1 PDF
                </span>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-semibold flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label htmlFor="ebook-email-field" className="block text-xs font-extrabold text-[#0C2340] mb-1.5">
                    Email Address <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="ebook-email-field"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                      placeholder="yourname@gmail.com"
                      autoComplete="email"
                      className={`w-full pl-10 pr-4 py-3 rounded-xl bg-[#F0F9FF] border text-sm font-semibold text-[#0C2340] focus:outline-none focus:bg-white ${
                        touched.email && emailError
                          ? 'border-red-400'
                          : 'border-sky-200 focus:border-[#0284C7]'
                      }`}
                    />
                  </div>
                  {touched.email && emailError && (
                    <p className="mt-1 text-xs font-semibold text-red-600">{emailError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="ebook-phone-field" className="block text-xs font-extrabold text-[#0C2340] mb-1.5">
                    WhatsApp / Phone Number <span className="text-red-600">*</span>
                  </label>
                  <div className="flex items-stretch">
                    <span className="inline-flex items-center px-3.5 rounded-l-xl bg-sky-100 border border-r-0 border-sky-200 text-xs font-black text-[#0C2340]">
                      🇮🇳 +91
                    </span>
                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-[#0284C7] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="ebook-phone-field"
                        type="tel"
                        inputMode="numeric"
                        value={phone}
                        onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                        onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                        placeholder="10-digit mobile number"
                        autoComplete="tel-national"
                        className={`w-full pl-9 pr-4 py-3 rounded-r-xl bg-[#F0F9FF] border text-sm font-semibold text-[#0C2340] focus:outline-none focus:bg-white ${
                          touched.phone && phoneError
                            ? 'border-red-400'
                            : 'border-sky-200 focus:border-[#0284C7]'
                        }`}
                      />
                    </div>
                  </div>
                  {touched.phone && phoneError && (
                    <p className="mt-1 text-xs font-semibold text-red-600">{phoneError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="ebook-name-field" className="block text-xs font-extrabold text-[#0C2340] mb-1.5">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#0284C7] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="ebook-name-field"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      className={`w-full pl-10 pr-4 py-3 rounded-xl bg-[#F0F9FF] border text-sm font-semibold text-[#0C2340] focus:outline-none focus:bg-white ${
                        touched.name && nameError
                          ? 'border-red-400'
                          : 'border-sky-200 focus:border-[#0284C7]'
                      }`}
                    />
                  </div>
                  {touched.name && nameError && (
                    <p className="mt-1 text-xs font-semibold text-red-600">{nameError}</p>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT: Clean Order Summary (No Coupon Input, Official Cashfree CTA) */}
          <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
            <div className="bg-white border border-sky-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
              <div className="border-b border-sky-100 pb-3">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                  Order Summary
                </span>
                <h2 className="text-base sm:text-lg font-black text-[#0C2340]">
                  Instant Digital Access
                </h2>
              </div>

              <div className="flex items-start gap-3.5 pb-4 border-b border-sky-100">
                {config.featuredImage ? (
                  <img
                    src={config.featuredImage}
                    alt={config.title}
                    className="w-16 h-20 rounded-xl object-cover border border-sky-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-20 rounded-xl bg-[#0C2340] text-white flex flex-col items-center justify-center p-1.5 shrink-0 text-center">
                    <span className="text-base font-black leading-none">100</span>
                    <span className="text-[8px] font-bold uppercase text-sky-300 mt-1">
                      RULES
                    </span>
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-sm font-extrabold text-[#0C2340] leading-snug">
                    {config.title}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold text-[#0369A1]">
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-sky-50 border border-sky-100">
                      <FileText className="w-3 h-3" /> Hindi PDF
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-sky-50 border border-sky-100">
                      <BookOpen className="w-3 h-3" /> English PDF
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-400 line-through font-bold">
                    ₹{config.regularPrice}
                  </div>
                  <div className="text-sm font-black text-[#0C2340] tabular-nums">
                    ₹{checkoutTotal}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600 font-semibold">
                  <span>Hindi + English Book PDFs</span>
                  <span className="tabular-nums">₹{checkoutTotal}.00</span>
                </div>
                <div className="flex justify-between items-center text-base font-black text-[#0C2340] pt-2.5 border-t border-sky-100">
                  <span>Final Total</span>
                  <span className="text-2xl text-[#0284C7] tabular-nums">₹{checkoutTotal}.00</span>
                </div>
              </div>

              <div className="hidden lg:block space-y-3 pt-1">
                <CashfreePayButton
                  isProcessing={isProcessing}
                  total={checkoutTotal}
                  regularPrice={strikePrice}
                />

                <div className="text-center space-y-1 text-[11px] font-medium text-slate-600">
                  <p className="flex items-center justify-center gap-1.5 text-[#0369A1] font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Instant Google Drive Download Link</span>
                  </p>
                  <p>GPay · PhonePe · Paytm · UPI · Cards</p>
                </div>
              </div>

              <p className="text-[11px] text-center text-slate-500 leading-relaxed pt-1 border-t border-sky-100">
                By paying, you agree to our{' '}
                <Link href="/terms-and-conditions" target="_blank" className="text-[#0284C7] font-bold hover:underline">
                  Terms
                </Link>
                ,{' '}
                <Link href="/privacy-policy" target="_blank" className="text-[#0284C7] font-bold hover:underline">
                  Privacy Policy
                </Link>
                , and{' '}
                <Link href="/refund-policy" target="_blank" className="text-[#0284C7] font-bold hover:underline">
                  Refund Policy
                </Link>
                .
              </p>
            </div>
          </aside>

          {/* STICKY LOCKED MOBILE CHECKOUT BAR WITH OFFICIAL CASHFREE LOGO */}
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-sky-200 shadow-[0_-8px_24px_rgba(3,105,161,0.14)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            <div className="max-w-md mx-auto space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Total</span>
                  <span className="text-xl font-black text-[#0C2340] tabular-nums">
                    ₹{checkoutTotal}.00
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0369A1] bg-sky-100 px-2 py-0.5 rounded-md border border-sky-200">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Cashfree Secured</span>
                </span>
              </div>

              <CashfreePayButton
                isProcessing={isProcessing}
                total={checkoutTotal}
                regularPrice={strikePrice}
                compact
              />
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function EbookCheckoutClient({ config }: ClientProps) {
  return (
    <>
      <link rel="preconnect" href="https://sdk.cashfree.com" />
      <link rel="dns-prefetch" href="https://sdk.cashfree.com" />
      <link rel="preconnect" href="https://api.cashfree.com" />
      <link rel="dns-prefetch" href="https://api.cashfree.com" />
      <link rel="preconnect" href="https://payments.cashfree.com" />
      <link rel="dns-prefetch" href="https://payments.cashfree.com" />
      <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" strategy="afterInteractive" />
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#E0F2FE] flex flex-col items-center justify-center gap-3 text-[#0C2340]">
            <Loader2 className="w-8 h-8 animate-spin text-[#0284C7]" />
            <p className="text-sm font-bold">Loading Secure Checkout...</p>
          </div>
        }
      >
        <EbookCheckoutInner config={config} />
      </Suspense>
    </>
  );
}
