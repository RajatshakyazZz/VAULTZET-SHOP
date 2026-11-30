'use client';

import React, { useEffect, useMemo, useRef, useState, Suspense } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import {
  EBOOK_BUMP_PRODUCT_ID,
  EBOOK_PRODUCT_ID,
  EbookLandingConfig,
} from '@/lib/ebookLanding';
import {
  sanitizePhoneInput,
  validateEmail,
  validateFullName,
  validatePhone,
} from '@/lib/checkoutValidation';
import { getMetaAttributionData, track } from '@/lib/analytics';
import '../ebook.css';

interface CashfreeCtaProps {
  isProcessing: boolean;
  total: number;
  compact?: boolean;
}

function CashfreePayButton({ isProcessing, total, compact = false }: CashfreeCtaProps) {
  return (
    <button
      type="submit"
      disabled={isProcessing}
      className={`ebook-solid-btn cta-button w-full ${
        compact ? 'py-3.5 px-4 text-sm' : 'py-4 px-6 text-base'
      } rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold flex items-center justify-center gap-2.5 shadow-[0_10px_24px_rgba(29,78,216,0.28)] cursor-pointer disabled:opacity-70`}
    >
      {isProcessing ? (
        <span className="inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Opening Cashfree Secure Checkout...</span>
        </span>
      ) : (
        <>
          <Lock className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">Pay ₹{total}.00 with</span>
          <span className="bg-white px-2 py-0.5 rounded-md inline-flex items-center shrink-0 shadow-2xs">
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

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean; phone?: boolean }>({});

  const [bumpAdded, setBumpAdded] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [couponMessage, setCouponMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    urlError
      ? 'Payment was incomplete or cancelled. Review your details below and tap Pay to retry safely.'
      : null
  );

  // Short reservation timer matching the landing page urgency
  const initialSeconds = Math.max(300, (config.timerMinutes || 15) * 60);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  const lastTrackedLeadRef = useRef('');

  const nameError = validateFullName(fullName);
  const emailError = validateEmail(email);
  const phoneError = validatePhone(phone);

  const basePrice = Number(config.price || 199);
  const bumpPrice = config.bumpEnabled && bumpAdded ? Number(config.bumpPrice || 499) : 0;
  const subtotal = basePrice + bumpPrice;
  const couponDiscount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, Math.max(0, subtotal - 1)) : 0;
  const checkoutTotal = Math.max(1, subtotal - couponDiscount);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? initialSeconds : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [initialSeconds]);

  // Reset coupon if subtotal changes so percentage discounts don't become stale
  const prevSubtotalRef = useRef(subtotal);
  useEffect(() => {
    if (prevSubtotalRef.current !== subtotal && appliedCoupon) {
      setAppliedCoupon(null);
      setCouponMessage(null);
    }
    prevSubtotalRef.current = subtotal;
  }, [subtotal, appliedCoupon]);

  // Meta Pixel InitiateCheckout upon opening checkout page
  useEffect(() => {
    track('begin_checkout', {
      currency: 'INR',
      value: basePrice,
      items: [
        {
          item_id: EBOOK_PRODUCT_ID,
          item_name: config.title,
          item_category: 'Ebooks & Audiobooks',
          price: basePrice,
          quantity: 1,
        },
      ],
    });
  }, [basePrice, config.title]);

  // Debounced abandoned-checkout lead capture
  useEffect(() => {
    const validPhone = !phoneError && phone.trim().length === 10;
    const validEmail = !emailError && email.trim().includes('@');
    if (!validPhone && !validEmail) return;

    const sig = `${phone.trim()}_${email.trim().toLowerCase()}_${checkoutTotal}_${bumpAdded}`;
    if (lastTrackedLeadRef.current === sig) return;

    const timer = setTimeout(() => {
      lastTrackedLeadRef.current = sig;
      fetch('/api/orders/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
                price: basePrice,
              },
            ],
            orderBump:
              config.bumpEnabled && bumpAdded
                ? { title: config.bumpTitle, price: Number(config.bumpPrice || 499) }
                : null,
            totalAmount: checkoutTotal,
          },
        }),
      }).catch(() => {});
    }, 1400);

    return () => clearTimeout(timer);
  }, [phone, phoneError, email, emailError, fullName, checkoutTotal, bumpAdded, basePrice, config]);

  const formatClock = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) {
      setCouponMessage({ type: 'error', text: 'Enter a promo code first.' });
      return;
    }
    setIsValidatingCoupon(true);
    setCouponMessage(null);
    try {
      const res = await fetch('/api/coupon/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean, subtotal }),
      });
      const data = await res.json();
      if (data.success && data.discountAmount > 0) {
        setAppliedCoupon({ code: data.code, discountAmount: Number(data.discountAmount) });
        setCouponMessage({ type: 'success', text: data.message });
        track('coupon_applied', { code: data.code, discount: data.discountAmount });
      } else {
        setAppliedCoupon(null);
        setCouponMessage({ type: 'error', text: data.error || 'Invalid or expired promo code.' });
      }
    } catch {
      setCouponMessage({ type: 'error', text: 'Could not validate coupon right now.' });
    } finally {
      setIsValidatingCoupon(false);
    }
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
        price: basePrice,
      },
    ];

    const bumpPayload =
      config.bumpEnabled && bumpAdded
        ? [
            {
              id: EBOOK_BUMP_PRODUCT_ID,
              slug: EBOOK_BUMP_PRODUCT_ID,
              title: config.bumpTitle,
              price: Number(config.bumpPrice || 499),
            },
          ]
        : [];

    track('add_payment_info', {
      payment_type: 'Cashfree UPI / Netbanking / Cards',
      currency: 'INR',
      value: checkoutTotal,
      items: checkoutItemsPayload.map((it, idx) => ({
        item_id: it.id,
        item_name: it.title,
        item_category: 'Ebooks & Audiobooks',
        price: it.price,
        quantity: 1,
        index: idx,
      })),
    });

    const orderNumber = `VZ-${Math.floor(100000 + Math.random() * 900000)}`;
    const orderPayload = {
      orderNumber,
      sourceFunnel: 'ebook',
      customer: {
        fullName: fullName.trim().replace(/\s+/g, ' '),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
      },
      items: checkoutItemsPayload,
      orderBump: bumpPayload[0] || null,
      orderBumps: bumpPayload,
      totalAmount: checkoutTotal,
      couponCode: appliedCoupon ? appliedCoupon.code : undefined,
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
        throw new Error(data.error || 'Could not initialize Cashfree checkout. Please try again.');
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
          })
        );
      } catch {}

      if (typeof window !== 'undefined' && (window as any).Cashfree) {
        const cashfreeInstance = (window as any).Cashfree({
          mode: data.environment === 'SANDBOX' ? 'sandbox' : 'production',
        });
        await cashfreeInstance.checkout({
          paymentSessionId: data.payment_session_id,
          redirectTarget: '_self',
        });
        return;
      }

      throw new Error('Cashfree secure payment script is still loading. Please tap Pay again in a second.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to start Cashfree payment right now.');
      setIsProcessing(false);
    }
  };

  if (!config.enabled) {
    return (
      <div className="ebook-canvas flex items-center justify-center p-6">
        <div className="ebook-animated-grid" />
        <div className="ebook-paper-grain" />
        <div className="ebook-cool-wash" />
        <div className="relative z-10 max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#0F172A]">Checkout Currently Unavailable</h1>
          <p className="text-sm text-slate-600">This digital bundle is temporarily paused by the store admin.</p>
          <Link href="/ebook" className="inline-flex items-center gap-2 text-sm font-bold text-[#1D4ED8] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Return to Edition Overview
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ebook-canvas pb-40 lg:pb-14">
      <div className="ebook-animated-grid" aria-hidden="true" />
      <div className="ebook-paper-grain" aria-hidden="true" />
      <div className="ebook-cool-wash" aria-hidden="true" />

      {/* Top Clean Checkout Micro-Header (NO Store Footer/Header) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 py-3">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link
            href="/ebook"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-600 hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Book</span>
          </Link>

          <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E] bg-[#CCFBF1]/70 border border-[#99F6E4] px-3 py-1 rounded-lg">
            <Clock className="w-3.5 h-3.5" />
            <span className="tabular-nums">Offer Reserved: {formatClock(secondsLeft)}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#047857]" />
            <span>256-Bit SSL Checkout</span>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
        <form onSubmit={handlePlaceOrder} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT COLUMN: Buyer Delivery Inputs & One-Time Offer Bump */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Delivery Information */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-2xs space-y-5">
              <div className="border-b border-slate-100 pb-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                    Step 1 · Instant Digital Delivery
                  </span>
                  <h1 className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
                    Where Should We Send Your 3-in-1 Download Links?
                  </h1>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[11px] font-bold shrink-0">
                  Gmail + Screen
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
                {/* Email */}
                <div>
                  <label htmlFor="ebook-email-field" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    Email Address <span className="text-red-600">*</span>
                    <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                      (Access link is sent immediately here)
                    </span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="ebook-email-field"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                      placeholder="yourname@gmail.com"
                      autoComplete="email"
                      className={`w-full pl-10 pr-4 py-3 rounded-xl bg-[#F8FAFC] border text-sm font-medium text-[#0F172A] focus:outline-none focus:bg-white transition-colors ${
                        touched.email && emailError
                          ? 'border-red-400 focus:border-red-500'
                          : 'border-slate-300 focus:border-[#1D4ED8]'
                      }`}
                    />
                  </div>
                  {touched.email && emailError && (
                    <p className="mt-1 text-xs font-semibold text-red-600">{emailError}</p>
                  )}
                </div>

                {/* WhatsApp Phone */}
                <div>
                  <label htmlFor="ebook-phone-field" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    Phone / WhatsApp Number <span className="text-red-600">*</span>
                  </label>
                  <div className="flex items-stretch">
                    <span className="inline-flex items-center px-3.5 rounded-l-xl bg-slate-100 border border-r-0 border-slate-300 text-xs font-extrabold text-slate-700 select-none">
                      🇮🇳 +91
                    </span>
                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="ebook-phone-field"
                        type="tel"
                        inputMode="numeric"
                        value={phone}
                        onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                        onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                        placeholder="10-digit mobile number"
                        autoComplete="tel-national"
                        className={`w-full pl-9 pr-4 py-3 rounded-r-xl bg-[#F8FAFC] border text-sm font-medium text-[#0F172A] focus:outline-none focus:bg-white transition-colors ${
                          touched.phone && phoneError
                            ? 'border-red-400 focus:border-red-500'
                            : 'border-slate-300 focus:border-[#1D4ED8]'
                        }`}
                      />
                    </div>
                  </div>
                  {touched.phone && phoneError && (
                    <p className="mt-1 text-xs font-semibold text-red-600">{phoneError}</p>
                  )}
                </div>

                {/* Full Name */}
                <div>
                  <label htmlFor="ebook-name-field" className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="ebook-name-field"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      className={`w-full pl-10 pr-4 py-3 rounded-xl bg-[#F8FAFC] border text-sm font-medium text-[#0F172A] focus:outline-none focus:bg-white transition-colors ${
                        touched.name && nameError
                          ? 'border-red-400 focus:border-red-500'
                          : 'border-slate-300 focus:border-[#1D4ED8]'
                      }`}
                    />
                  </div>
                  {touched.name && nameError && (
                    <p className="mt-1 text-xs font-semibold text-red-600">{nameError}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Step 2: Optional One-Time Offer Order Bump Card */}
            {config.bumpEnabled && (
              <section
                onClick={() => setBumpAdded((prev) => !prev)}
                className={`rounded-2xl border-2 border-dashed p-5 sm:p-6 transition-all cursor-pointer select-none ${
                  bumpAdded
                    ? 'bg-[#EFF6FF] border-[#1D4ED8] shadow-sm'
                    : 'bg-white border-slate-300 hover:border-[#1D4ED8]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    aria-label="Toggle VIP eBooks Community Order Bump"
                    onClick={(e) => {
                      e.stopPropagation();
                      setBumpAdded((prev) => !prev);
                    }}
                    className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      bumpAdded
                        ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                        : 'bg-white border-slate-400 text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </button>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#CCFBF1] border border-[#99F6E4] text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                        <Sparkles className="w-3 h-3" />
                        {config.bumpBadge}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-400 line-through">
                          ₹{config.bumpRegularPrice}
                        </span>
                        <span className="text-sm font-black text-[#1D4ED8]">
                          +₹{config.bumpPrice}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3.5 items-start">
                      {config.bumpImage && (
                        <img
                          src={config.bumpImage}
                          alt={config.bumpTitle}
                          className="w-20 h-20 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
                        />
                      )}
                      <div className="space-y-1.5">
                        <h2 className="text-sm sm:text-base font-extrabold text-[#0F172A] leading-snug">
                          Yes! {config.bumpTitle}
                        </h2>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {config.bumpSubtitle}
                        </p>
                      </div>
                    </div>

                    {config.bumpBullets.length > 0 && (
                      <ul className="space-y-1.5 pt-1 border-t border-slate-200/80">
                        {config.bumpBullets.map((b, idx) => (
                          <li key={idx} className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* RIGHT COLUMN: Order Summary & Cashfree Payment Box */}
          <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-slate-100 pb-3.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Order Summary
                </span>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                  What You Get Instantly
                </h2>
              </div>

              {/* Line Item: Main 3-in-1 Ebook */}
              <div className="flex items-start gap-3.5 pb-4 border-b border-slate-100">
                {config.featuredImage ? (
                  <img
                    src={config.featuredImage}
                    alt={config.title}
                    className="w-16 h-20 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-50"
                  />
                ) : (
                  <div className="w-16 h-20 rounded-xl bg-[#0F172A] text-white flex flex-col items-center justify-center p-1.5 shrink-0 text-center">
                    <span className="text-base font-black leading-none">100</span>
                    <span className="text-[8px] font-bold uppercase tracking-wider text-sky-300 mt-1">
                      RULES
                    </span>
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="text-sm font-extrabold text-[#0F172A] leading-snug">
                    {config.title}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold text-[#0F766E]">
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      <FileText className="w-3 h-3" /> Hindi PDF
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      <BookOpen className="w-3 h-3" /> English PDF
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      <Headphones className="w-3 h-3" /> MP3 Audio
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-400 line-through font-semibold">
                    ₹{config.regularPrice}
                  </div>
                  <div className="text-sm font-black text-[#0F172A] tabular-nums">
                    ₹{basePrice}
                  </div>
                </div>
              </div>

              {/* Coupon Box */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Have a promo code?"
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-300 text-xs font-bold uppercase tracking-wider text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon}
                    className="ebook-solid-btn px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {isValidatingCoupon ? 'Checking...' : 'Apply'}
                  </button>
                </div>
                {couponMessage && (
                  <p
                    className={`text-xs font-semibold ${
                      couponMessage.type === 'success' ? 'text-[#047857]' : 'text-red-600'
                    }`}
                  >
                    {couponMessage.text}
                  </p>
                )}
              </div>

              {/* Price Totals */}
              <div className="space-y-2 text-sm border-t border-slate-100 pt-3.5">
                <div className="flex justify-between text-slate-600 font-semibold">
                  <span>3-in-1 Ebook &amp; Audiobook</span>
                  <span className="tabular-nums">₹{basePrice}.00</span>
                </div>
                {config.bumpEnabled && bumpAdded && (
                  <div className="flex justify-between text-[#1D4ED8] font-bold">
                    <span>VIP 3,000+ eBooks Upgrade</span>
                    <span className="tabular-nums">+₹{bumpPrice}.00</span>
                  </div>
                )}
                {appliedCoupon && couponDiscount > 0 && (
                  <div className="flex justify-between text-[#047857] font-bold">
                    <span>Discount ({appliedCoupon.code})</span>
                    <span className="tabular-nums">-₹{couponDiscount}.00</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-base font-black text-[#0F172A] pt-2.5 border-t border-slate-200">
                  <span>Total Payable</span>
                  <span className="text-2xl text-[#1D4ED8] tabular-nums">₹{checkoutTotal}.00</span>
                </div>
              </div>

              {/* Desktop Solid Hard Color CTA Button with Cashfree Official Logo */}
              <div className="hidden lg:block space-y-3 pt-1">
                <CashfreePayButton isProcessing={isProcessing} total={checkoutTotal} />

                <div className="text-center space-y-1.5 text-[11px] font-medium text-slate-500">
                  <p className="flex items-center justify-center gap-1.5 text-[#0F766E] font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Instant Google Drive Access · Zero Extra Tax</span>
                  </p>
                  <p>Supports GPay, PhonePe, Paytm, CRED, UPI &amp; Cards via Cashfree</p>
                </div>
              </div>

              {/* Legal Consent Line */}
              <p className="text-[11px] text-center text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                By paying, you agree to our{' '}
                <Link href="/terms-and-conditions" target="_blank" className="text-[#1D4ED8] font-semibold hover:underline">
                  Terms
                </Link>
                ,{' '}
                <Link href="/privacy-policy" target="_blank" className="text-[#1D4ED8] font-semibold hover:underline">
                  Privacy Policy
                </Link>
                , and{' '}
                <Link href="/refund-policy" target="_blank" className="text-[#1D4ED8] font-semibold hover:underline">
                  Refund Policy
                </Link>
                .
              </p>
            </div>
          </aside>

          {/* STICKY LOCKED MOBILE CHECKOUT BAR WITH OFFICIAL CASHFREE LOGO */}
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-10px_28px_rgba(15,23,42,0.12)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            <div className="max-w-md mx-auto space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Total</span>
                  <span className="text-xl font-black text-[#0F172A] tabular-nums">
                    ₹{checkoutTotal}.00
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F766E] bg-[#CCFBF1] px-2 py-0.5 rounded-md border border-[#99F6E4]">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Cashfree Secured</span>
                </span>
              </div>

              <CashfreePayButton isProcessing={isProcessing} total={checkoutTotal} compact />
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
      <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" strategy="afterInteractive" />
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3 text-[#0F172A]">
            <Loader2 className="w-8 h-8 animate-spin text-[#1D4ED8]" />
            <p className="text-sm font-bold">Loading Secure Cashfree Checkout...</p>
          </div>
        }
      >
        <EbookCheckoutInner config={config} />
      </Suspense>
    </>
  );
}
