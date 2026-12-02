'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Zap,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Heart,
  ArrowRight,
  PlaySquare,
  Mail,
} from 'lucide-react';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useCart } from '@/context/CartContext';
import { track } from '@/lib/analytics';

export default function Footer() {
  const pathname = usePathname();
  const { settings } = useStoreSettings();
  const { setIsCartOpen } = useCart();
  const [isResellerRoute, setIsResellerRoute] = React.useState(false);

  const footerEmail = 'support@vaultzet.shop';

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const isR = pathname?.startsWith('/r/') || pathname === '/r';
      const params = new URLSearchParams(window.location.search);
      const hasResellerParam = Boolean(
        params.get('r') ||
        params.get('reseller_slug') ||
        sessionStorage.getItem('vaultzet_reseller_slug')
      );
      const isResellerCheckoutOrSuccess =
        (pathname === '/checkout' || pathname === '/order-success') && hasResellerParam;
      setIsResellerRoute(isR || isResellerCheckoutOrSuccess);
    }
  }, [pathname]);

  // Hide footer on reels page, standalone ebook funnel, and reseller pages
  if (
    pathname?.startsWith('/reels') ||
    pathname?.startsWith('/ebook') ||
    pathname?.startsWith('/100-non-negotiable-rules-for-men') ||
    pathname?.startsWith('/r/') ||
    pathname === '/r' ||
    isResellerRoute
  ) {
    return null;
  }
  const highlights = [
    {
      title: 'Instant Access',
      subtitle: 'Get files after payment',
      icon: Zap,
      bg: 'bg-amber-100/70 text-amber-600',
    },
    {
      title: 'High Quality',
      subtitle: 'Curated digital content',
      icon: Sparkles,
      bg: 'bg-rose-100/80 text-rose-800',
    },
    {
      title: 'Regular Updates',
      subtitle: 'New bundles when available',
      icon: RefreshCw,
      bg: 'bg-slate-100 text-slate-800',
    },
    {
      title: 'Secure Checkout',
      subtitle: 'Secure digital checkout flow',
      icon: ShieldCheck,
      bg: 'bg-emerald-100/80 text-emerald-700',
    },
    {
      title: 'Creator Friendly',
      subtitle: 'Ready to post & grow',
      icon: Heart,
      bg: 'bg-red-100/80 text-red-700',
    },
  ];

  const quickLinks = [
    { label: 'Home', href: '/' },
    { label: 'All Bundles', href: '/shop' },
    { label: 'Creator Blog & Guides', href: '/blog' },
    { label: 'Reels Feed', href: '/reels' },
    { label: 'Resell & Earn', href: '/earn' },
    { label: 'AI Reels', href: '/category/ai-reels' },
    { label: 'Motivational', href: '/category/motivation-reels' },
    { label: 'Cart', href: '#cart' },
    { label: 'My Orders', href: '/my-order' },
  ];

  return (
    <footer className="pb-24 md:pb-0 [contain:layout_style]">
      {/* 5 Feature Highlights Bar */}
      <div className="border-y border-zinc-200 bg-white py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-5 gap-4 divide-y md:divide-y-0 md:divide-x divide-zinc-200/70">
          {highlights.map((h, i) => {
            const Icon = h.icon;
            return (
              <div
                key={i}
                className={`flex items-center gap-3 p-1.5 ${
                  i === 4 ? 'col-span-2 md:col-span-1 justify-center md:justify-start' : ''
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${h.bg}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-xs sm:text-sm font-bold text-zinc-950 leading-snug">
                    {h.title}
                  </h3>
                  <p className="text-[11px] text-zinc-500 font-medium">
                    {h.subtitle}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Footer Surface */}
      <div className="bg-[#f6f6f7] py-10 sm:py-12 border-t border-zinc-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Brand Left Column */}
            <div className="lg:col-span-5 space-y-3">
              <Link href="/" prefetch={false} className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center shrink-0">
                  <img
                    src="/logo.webp"
                    alt="Vaultzet Store Logo"
                    width={40}
                    height={36}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <span className="font-display font-bold text-lg text-zinc-950 tracking-tight block">
                    {settings.storeName || 'Vaultzet Store'}
                    <span className="text-red-600">.</span>
                  </span>
                  <span className="text-[11px] font-medium text-zinc-500 block">
                    {settings.tagline || 'Premium Reels for Your Growth'}
                  </span>
                </div>
              </Link>
              <p className="text-xs sm:text-sm text-zinc-500 font-normal leading-relaxed max-w-sm">
                Premium ready-to-use reels bundles for creators, pages and digital businesses by {settings.storeName || 'Vaultzet Store'}.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-2">
                <a
                  href={`mailto:${footerEmail}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-white border border-zinc-200 hover:border-red-400 text-xs font-semibold text-zinc-700 hover:text-red-600 transition-all group"
                  title="Contact Vaultzet Store Support"
                >
                  <Mail className="w-3.5 h-3.5 text-red-600" />
                  <span>{footerEmail}</span>
                </a>
              </div>
            </div>

            {/* Quick Links Column */}
            <div className="lg:col-span-7 space-y-3">
              <div>
                <h3 className="font-display font-bold text-sm text-zinc-950">
                  Quick Links
                </h3>
                <p className="text-xs text-zinc-500">
                  Browse important store links and pages.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {quickLinks.map((link) =>
                  link.href === '#cart' ? (
                    <button
                      key={link.label}
                      type="button"
                      onClick={() => setIsCartOpen(true)}
                      className="p-3 rounded-lg bg-white border border-zinc-200 hover:border-red-400 flex items-center justify-between group transition-all text-left"
                    >
                      <span className="text-xs font-bold text-zinc-800 group-hover:text-red-600 transition-colors">
                        {link.label}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-red-600 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  ) : (
                    <Link
                      key={link.label}
                      href={link.href}
                      prefetch={false}
                      className="p-3 rounded-lg bg-white border border-zinc-200 hover:border-red-400 flex items-center justify-between group transition-all"
                    >
                      <span className="text-xs font-bold text-zinc-800 group-hover:text-red-600 transition-colors">
                        {link.label}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-red-600 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  )
                )}
              </div>
            </div>
          </div>

          {/* WhatsApp Store CTA Banner */}
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-5 sm:p-6 shadow-md">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 sm:gap-4">
                <div className="w-11 h-11 rounded-md bg-black border border-white/15 flex items-center justify-center shrink-0 overflow-hidden p-1.5">
                  <img
                    src="/logo.webp"
                    alt="VaultZet"
                    width={44}
                    height={40}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h4 className="font-display text-sm sm:text-base font-bold text-white tracking-tight">
                    Want a high-converting digital store like this?
                  </h4>
                  <p className="text-xs sm:text-sm text-zinc-400 font-normal mt-0.5">
                    Launch your fully automated digital storefront in 24 hours with VaultZet.
                  </p>
                </div>
              </div>

              <a
                href="https://wa.me/917895317940?text=Hi%20VaultZet%2C%20I%20want%20to%20build%20a%20high-converting%20digital%20store%20like%20this."
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  track('whatsapp_click', {
                    cta_name: 'build_your_own_store',
                    phone: '+917895317940',
                  });
                }}
                className="w-full md:w-auto vz-btn-red inline-flex items-center justify-center gap-2.5 px-5 py-3 text-xs sm:text-sm shrink-0 cursor-pointer"
              >
                <span>Build Your Own Store</span>
                <ArrowRight className="w-4 h-4 text-white stroke-[2.5]" />
              </a>
            </div>
          </div>

          {/* Legal Links Bar */}
          <div className="pt-6 border-t border-zinc-200 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-zinc-600">
            <Link href="/privacy-policy" prefetch={false} className="hover:text-red-600 transition-colors">
              Privacy Policy
            </Link>
            <span className="text-zinc-300">•</span>
            <Link href="/refund-policy" prefetch={false} className="hover:text-red-600 transition-colors">
              Refund Policy
            </Link>
            <span className="text-zinc-300">•</span>
            <Link href="/terms-and-conditions" prefetch={false} className="hover:text-red-600 transition-colors">
              Terms &amp; Conditions
            </Link>
            <span className="text-zinc-300">•</span>
            <Link href="/cookie-preferences" prefetch={false} className="hover:text-red-600 transition-colors">
              Cookie Preferences
            </Link>
            <span className="text-zinc-300">•</span>
            <Link href="/contact-us" prefetch={false} className="hover:text-red-600 transition-colors">
              Contact Us
            </Link>
            <span className="text-zinc-300">•</span>
            <a
              href={`mailto:${footerEmail}`}
              className="inline-flex items-center gap-1.5 hover:text-red-600 transition-colors font-semibold"
              title="Official Customer Support"
            >
              <Mail className="w-3.5 h-3.5 text-red-600" />
              <span>{footerEmail}</span>
            </a>
            <span className="text-zinc-300">•</span>
            <a
              href="mailto:rajattracozegaming@gmail.com"
              className="inline-flex items-center gap-1 hover:text-red-600 transition-colors font-semibold"
              title="Registered Merchant Email"
            >
              <span>rajattracozegaming@gmail.com</span>
            </a>
          </div>

          {/* Official Merchant & Legal Compliance Badge */}
          <div className="pt-2">
            <div className="max-w-2xl mx-auto p-3.5 rounded-lg bg-white border border-zinc-200 text-center text-xs text-zinc-700 space-y-1">
              <p className="font-bold text-zinc-950 uppercase tracking-wide text-[11px] sm:text-xs">
                Official Merchant &amp; Business Information
              </p>
              <p className="text-[11px] sm:text-xs text-zinc-600 leading-relaxed">
                <strong>Legal Entity / Proprietor:</strong> <span className="font-bold text-zinc-950">RAJAT SHAKYA</span> &nbsp;|&nbsp; <strong>Brand:</strong> Vaultzet Store &nbsp;|&nbsp; <strong>Phone / WhatsApp:</strong> <a href="tel:+917895317940" className="font-bold text-zinc-950 hover:text-red-600">+91 7895317940</a> &nbsp;|&nbsp; <strong>Registered Email:</strong> <a href="mailto:rajattracozegaming@gmail.com" className="font-bold text-zinc-950 hover:text-red-600">rajattracozegaming@gmail.com</a>
              </p>
            </div>
          </div>

          {/* Bottom Copyright */}
          <div className="pt-4 border-t border-zinc-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500 text-center">
            <p>
              © {new Date().getFullYear()} <strong>Vaultzet Store</strong> (Legal Entity / Proprietor: <strong className="text-zinc-800">RAJAT SHAKYA</strong>) • Digital Storefront, India. All rights reserved.
            </p>
            <p className="font-medium text-zinc-600">
              Registered Support: <a href="mailto:rajattracozegaming@gmail.com" className="text-zinc-800 underline hover:text-red-600">rajattracozegaming@gmail.com</a> | Phone: <strong className="text-zinc-800">+91 7895317940</strong>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
