'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mail, Headphones, X, Copy, Check, ArrowRight, FolderOpen } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { track } from '@/lib/analytics';

export default function SupportButton() {
  const pathname = usePathname() || '/';
  const { isCartOpen } = useCart();
  const { settings } = useStoreSettings();

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const isHidden =
    !mounted ||
    isCartOpen ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/r/') ||
    pathname === '/r' ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/order-success') ||
    pathname.startsWith('/order-status') ||
    pathname.startsWith('/ebook') ||
    pathname.startsWith('/100-non-negotiable-rules-for-men') ||
    pathname.startsWith('/store-build');

  if (isHidden) {
    return null;
  }

  const supportEmail = settings?.supportEmail || 'support@vaultzet.shop';
  const is3dExplainerPage =
    pathname.startsWith('/3d-tech-explainer') ||
    pathname.includes('/product/3d-tech-explainer');
  const isKidsSheetPage = pathname.startsWith('/kids-sheet');
  const isRegularProductPage = pathname.startsWith('/product/') && !is3dExplainerPage;

  const hasMobileBottomNav =
    !isKidsSheetPage &&
    !is3dExplainerPage &&
    !pathname.startsWith('/earn') &&
    pathname !== '/earn';

  const positionClass = isRegularProductPage
    ? 'bottom-[144px] right-3 md:bottom-6 md:right-6'
    : isKidsSheetPage || is3dExplainerPage
      ? 'bottom-[82px] right-3 md:bottom-6 md:right-6'
      : hasMobileBottomNav
        ? 'bottom-20 right-4 sm:bottom-6 sm:right-6'
        : 'bottom-20 md:bottom-6 right-4 sm:right-6';

  const emailSubject = is3dExplainerPage
    ? 'Support Inquiry — 3D Tech Explainer Video Skill (Vaultzet)'
    : 'Vaultzet Store Customer Support Inquiry';
  const emailBody = is3dExplainerPage
    ? 'Hi Vaultzet Support,\n\nI have a question regarding the 3D Tech Explainer Video Skill:\n\n'
    : `Hi Vaultzet Support,\n\nI need help on ${pathname}:\n\n`;
  const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(emailBody)}`;

  const handleCopyEmail = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(supportEmail).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleEmailClick = () => {
    track('support_email_click', {
      email: supportEmail,
      path: pathname,
    });
  };

  return (
    <div
      ref={containerRef}
      className={`fixed z-40 pointer-events-auto ${positionClass} print:hidden font-sans`}
    >
      {/* Compact Email Support Popover */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Vaultzet Customer Support"
          className="mb-3 w-[300px] sm:w-[320px] rounded-2xl bg-white border border-zinc-200 shadow-[0_20px_50px_rgba(15,23,42,0.22)] overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          {/* Header */}
          <div className="bg-zinc-950 px-4 py-3.5 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
                <Headphones className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black tracking-tight text-white truncate">
                  Vaultzet Support
                </p>
                <p className="text-[10.5px] text-emerald-400 font-semibold flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Email Replies in 2–4 hrs</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close support dialog"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3 bg-white">
            <p className="text-xs text-zinc-600 leading-relaxed font-medium">
              Need help with your order, instant download, or product question? Reach our support desk directly via email:
            </p>

            {/* Support Email Copy Box */}
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-4 h-4 text-red-600 shrink-0" />
                <a
                  href={mailtoHref}
                  onClick={handleEmailClick}
                  className="text-xs font-extrabold text-zinc-950 hover:text-red-600 truncate"
                >
                  {supportEmail}
                </a>
              </div>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="px-2 py-1 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 text-[10.5px] font-bold text-zinc-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                title="Copy support email"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Primary Email CTA */}
            <a
              href={mailtoHref}
              onClick={handleEmailClick}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-red-600/20 transition-all"
            >
              <Mail className="w-4 h-4" />
              <span>Email Support Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>

            {/* Quick Links */}
            <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] font-bold text-zinc-600">
              <Link
                href="/my-order"
                prefetch={false}
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center gap-1 hover:text-red-600 transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>My Downloads</span>
              </Link>
              <Link
                href="/contact-us"
                prefetch={false}
                onClick={() => setIsOpen(false)}
                className="hover:text-red-600 transition-colors"
              >
                Contact Page →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Floating Support Pill Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open Vaultzet Email Support (support@vaultzet.shop)"
        aria-expanded={isOpen}
        className="ml-auto flex items-center gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full bg-zinc-950 hover:bg-red-600 text-white border border-white/15 shadow-[0_10px_28px_rgba(15,23,42,0.3)] hover:shadow-[0_12px_32px_rgba(220,38,38,0.4)] transition-all duration-200 active:scale-95 cursor-pointer group"
      >
        <span className="relative flex items-center justify-center">
          {isOpen ? (
            <X className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          ) : (
            <Mail className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-red-400 group-hover:text-white transition-colors" />
          )}
          {!isOpen && (
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-zinc-950 group-hover:ring-red-600" />
          )}
        </span>
        <span className="text-xs sm:text-[13px] font-extrabold tracking-tight">
          {isOpen ? 'Close' : 'Support'}
        </span>
      </button>
    </div>
  );
}
