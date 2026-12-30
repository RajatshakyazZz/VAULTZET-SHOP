'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { X, ArrowRight, Gift, CheckCircle2, ShoppingBag } from 'lucide-react';
import type { PublicGrowthOffersConfig } from '@/lib/growthSuiteShared';

declare global {
  interface Window {
    __vzPublicConfig?: any;
    __vzDynamicTracking?: any;
    __vzPendingMetaEvents?: Array<() => void>;
  }
}

export default function GrowthRuntime() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const isSuppressed = pathname.startsWith('/admin') || pathname.startsWith('/store-build');
  const isStandaloneCleanPage =
    pathname.startsWith('/3d-tech-explainer') ||
    pathname.includes('/product/3d-tech-explainer');

  const [offers, setOffers] = useState<PublicGrowthOffersConfig | null>(null);
  const [countdownText, setCountdownText] = useState('');
  const [showPromo, setShowPromo] = useState(false);
  const [showLead, setShowLead] = useState(false);
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadStatus, setLeadStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [leadMsg, setLeadMsg] = useState('');
  const [toastBuyerIdx, setToastBuyerIdx] = useState<number | null>(null);

  // 1. Fetch public config once & apply dynamic tracking config + redirects
  useEffect(() => {
    if (isSuppressed) return;
    let active = true;

    fetch('/api/store/public-config', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.success) return;
        window.__vzPublicConfig = data;
        if (data.tracking) {
          window.__vzDynamicTracking = data.tracking;
          window.dispatchEvent(new CustomEvent('vz:tracking-ready', { detail: data.tracking }));
        }
        if (data.growthOffers) {
          setOffers(data.growthOffers);
          // Load validated GTM / Clarity / Hotjar snippets lazily
          const tags = data.growthOffers.trackingTags || {};
          if (tags.gtmId && !document.getElementById('vz-gtm-loader')) {
            const s = document.createElement('script');
            s.id = 'vz-gtm-loader';
            s.async = true;
            s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtmId)}`;
            document.head.appendChild(s);
          }
          if (tags.clarityId && !document.getElementById('vz-clarity-loader')) {
            const s = document.createElement('script');
            s.id = 'vz-clarity-loader';
            s.innerHTML = `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${tags.clarityId}");`;
            document.head.appendChild(s);
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isSuppressed]);

  // 2. Check configured 301/302 URL redirects on navigation
  useEffect(() => {
    if (isSuppressed || pathname === '/') return;
    fetch(`/api/store/redirects?path=${encodeURIComponent(pathname)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d?.matched && d?.toUrl) {
          if (/^https?:\/\//i.test(d.toUrl)) window.location.replace(d.toUrl);
          else router.replace(d.toUrl);
        }
      })
      .catch(() => {});
  }, [pathname, isSuppressed, router]);

  // 3. Offer bar live countdown
  useEffect(() => {
    const endIso = offers?.offerBar?.countdownEndIso;
    if (!offers?.offerBar?.enabled || !offers?.offerBar?.showTimer || !endIso) {
      setCountdownText('');
      return;
    }
    const tick = () => {
      const diff = new Date(endIso).getTime() - Date.now();
      if (diff <= 0) {
        setCountdownText('');
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdownText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [offers?.offerBar]);

  // 4. Delayed Promo Popup
  useEffect(() => {
    if (isSuppressed || !offers?.promoPopup?.enabled) return;
    if (typeof window !== 'undefined' && sessionStorage.getItem('vz_promo_dismissed')) return;
    const ms = Math.max(5, Number(offers.promoPopup.delaySeconds || 18)) * 1000;
    const t = setTimeout(() => setShowPromo(true), ms);
    return () => clearTimeout(t);
  }, [isSuppressed, offers?.promoPopup]);

  // 5. Lead Magnet Exit-Intent + Delayed Trigger
  useEffect(() => {
    if (isSuppressed || !offers?.leadMagnet?.enabled) return;
    if (typeof window !== 'undefined' && sessionStorage.getItem('vz_lead_dismissed')) return;

    const trigger = () => {
      if (!sessionStorage.getItem('vz_lead_dismissed')) setShowLead(true);
    };
    const onMouseOut = (e: MouseEvent) => {
      if (offers.leadMagnet.triggerExitIntent && e.clientY <= 4) trigger();
    };
    document.addEventListener('mouseout', onMouseOut);
    const t = setTimeout(trigger, Math.max(8, Number(offers.leadMagnet.delaySeconds || 25)) * 1000);
    return () => {
      document.removeEventListener('mouseout', onMouseOut);
      clearTimeout(t);
    };
  }, [isSuppressed, offers?.leadMagnet]);

  // 6. Recent Buyer Social Proof Toast
  useEffect(() => {
    const buyers = offers?.socialProof?.recentBuyers || [];
    if (isSuppressed || !offers?.socialProof?.toastEnabled || buyers.length === 0) {
      setToastBuyerIdx(null);
      return;
    }
    const intervalMs = Math.max(10, Number(offers.socialProof.toastIntervalSec || 18)) * 1000;
    let i = 0;
    const showNext = () => {
      setToastBuyerIdx(i % buyers.length);
      i += 1;
      setTimeout(() => setToastBuyerIdx(null), 5000);
    };
    const startTimer = setTimeout(showNext, 6000);
    const loop = setInterval(showNext, intervalMs);
    return () => {
      clearTimeout(startTimer);
      clearInterval(loop);
    };
  }, [isSuppressed, offers?.socialProof]);

  if (isSuppressed || isStandaloneCleanPage || !offers) return null;

  const activeBuyer =
    toastBuyerIdx !== null ? offers.socialProof?.recentBuyers?.[toastBuyerIdx] : null;

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadStatus('submitting');
    try {
      const res = await fetch('/api/store/lead-capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: leadEmail,
          phone: leadPhone,
          source: 'exit_intent_magnet',
          pagePath: pathname,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.success) throw new Error(d?.error || 'Could not submit.');
      setLeadStatus('done');
      setLeadMsg(offers.leadMagnet.successMessage || d.message);
      sessionStorage.setItem('vz_lead_dismissed', '1');
    } catch (err: any) {
      setLeadStatus('error');
      setLeadMsg(err?.message || 'Try again.');
    }
  };

  return (
    <>
      {/* Top Announcement Offer Bar */}
      {offers.offerBar?.enabled && offers.offerBar.text && (
        <div
          className="fixed top-0 inset-x-0 z-[45] text-white text-[11px] sm:text-xs font-bold py-1.5 px-3 flex items-center justify-center gap-2.5 flex-wrap shadow-sm"
          style={{ backgroundColor: offers.offerBar.bgColor || '#dc2626' }}
        >
          <span className="truncate">{offers.offerBar.text}</span>
          {countdownText && (
            <span className="px-1.5 py-0.5 rounded bg-black/25 font-mono text-[10px]">
              {countdownText}
            </span>
          )}
          {offers.offerBar.ctaText && (
            <Link
              href={offers.offerBar.ctaHref || '/shop'}
              className="underline font-extrabold inline-flex items-center gap-0.5"
            >
              {offers.offerBar.ctaText}
              <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </div>
      )}

      {/* Recent Buyer Social Proof Toast */}
      {activeBuyer && (
        <div className="fixed bottom-20 md:bottom-5 left-4 z-40 max-w-[280px] p-3 rounded-xl bg-white border border-zinc-200 shadow-lg flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2">
          <div className="w-8 h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div className="min-w-0 text-[11px] leading-snug">
            <div className="font-bold text-zinc-900 truncate">
              {activeBuyer.name} ({activeBuyer.city})
            </div>
            <div className="text-zinc-600 truncate">Bought {activeBuyer.productTitle}</div>
            <div className="text-[10px] text-emerald-600 font-semibold">
              {activeBuyer.minutesAgo || 5} mins ago · Verified Purchase
            </div>
          </div>
        </div>
      )}

      {/* Delayed Promo Popup */}
      {showPromo && offers.promoPopup?.enabled && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => {
                setShowPromo(false);
                sessionStorage.setItem('vz_promo_dismissed', '1');
              }}
              aria-label="Close offer"
              className="absolute right-3 top-3 p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="text-xs font-extrabold uppercase tracking-widest text-red-600">
              Limited Time Offer
            </div>
            <h3 className="text-2xl font-black text-zinc-950">{offers.promoPopup.title}</h3>
            <p className="text-sm text-zinc-600">{offers.promoPopup.subtitle}</p>
            {offers.promoPopup.couponCode && (
              <div className="py-2.5 px-4 rounded-lg bg-zinc-100 border border-dashed border-red-400 font-mono text-lg font-black text-zinc-950 tracking-widest">
                {offers.promoPopup.couponCode}
              </div>
            )}
            <Link
              href={offers.promoPopup.ctaHref || `/shop?coupon=${encodeURIComponent(offers.promoPopup.couponCode || '')}`}
              onClick={() => {
                setShowPromo(false);
                sessionStorage.setItem('vz_promo_dismissed', '1');
              }}
              className="block w-full py-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-sm"
            >
              {offers.promoPopup.ctaText || 'Claim Discount'}
            </Link>
          </div>
        </div>
      )}

      {/* Exit-Intent Lead Magnet Popup */}
      {showLead && !showPromo && offers.leadMagnet?.enabled && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => {
                setShowLead(false);
                sessionStorage.setItem('vz_lead_dismissed', '1');
              }}
              aria-label="Close"
              className="absolute right-3 top-3 p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-[11px] font-bold">
              <Gift className="w-3.5 h-3.5" /> Free Starter Pack
            </div>
            <h3 className="text-xl font-black text-zinc-950">{offers.leadMagnet.title}</h3>
            <p className="text-xs text-zinc-600">{offers.leadMagnet.subtitle}</p>
            {leadStatus === 'done' ? (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {leadMsg}
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="space-y-2.5">
                <input
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="Enter your Gmail address"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-xs"
                />
                {offers.leadMagnet.collectWhatsapp && (
                  <input
                    type="tel"
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="WhatsApp number (optional)"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-xs"
                  />
                )}
                {leadStatus === 'error' && (
                  <p className="text-xs text-red-600 font-semibold">{leadMsg}</p>
                )}
                <button
                  type="submit"
                  disabled={leadStatus === 'submitting'}
                  className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  {leadStatus === 'submitting' ? 'Sending...' : offers.leadMagnet.ctaText || 'Send Free Pack'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
