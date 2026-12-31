'use client';

import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Zap,
  Globe,
  CreditCard,
  LayoutDashboard,
  BellRing,
  Search,
  Smartphone,
  Clock,
  Layers,
  LayoutGrid,
  X,
} from 'lucide-react';
import { optimizeImageUrl } from '@/lib/imageOptimized';
import './store-build.css';

export interface StoreBuildProductItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  reelCount: number;
  thumbnail: string;
  price: number;
}

const SUPPORT_EMAIL = 'support@vaultzet.shop';
const LIVE_DEMO_URL = 'https://www.vaultzet.shop';
const SALE_PRICE = '₹1,999';
const CUT_PRICE = '₹4,999';
const DISCOUNT_LABEL = '60% OFF';

function buildWhatsAppLink(customMessage?: string) {
  const msg =
    customMessage ||
    `Hi VaultZet Studio! I want to get my own Digital Product Store built at ${SALE_PRICE} (60% OFF from ${CUT_PRICE}) with 2-Day Delivery + Free 1-Year Hosting & .shop/.store Domain. Please share the next steps.`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Digital Product Store Build Inquiry (₹1,999)')}&body=${encodeURIComponent(msg)}`;
}

function formatClipCount(count: number): string {
  if (!count || count <= 0) return 'Digital Pack';
  if (count >= 100000) return `${Math.round(count / 100000)} Lakh+ Files`;
  if (count >= 1000) return `${count.toLocaleString('en-IN')}+ Clips`;
  return `${count}+ Clips`;
}

/* Interactive 3D Glossy Crystal Ruby Card with subtle mouse tilt & specular spotlight */
function CrystalRubyCard({
  children,
  className = '',
  enableTilt = true,
}: {
  children: React.ReactNode;
  className?: string;
  enableTilt?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    if (enableTilt && window.innerWidth >= 1024) {
      const rx = (y / rect.height - 0.5) * -5.5;
      const ry = (x / rect.width - 0.5) * 5.5;
      el.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
    }
  };

  const handleMouseLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = '';
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`sb-ruby-card rounded-2xl sm:rounded-3xl ${className}`}
    >
      {children}
    </div>
  );
}

const CORE_PILLARS = [
  {
    key: 'launch',
    image: '/store-build/icon-ruby-launch.webp',
    alt: '3D Crystal Ruby rocket icon representing 2-day express store delivery',
    eyebrow: '01 / EXPRESS DELIVERY',
    title: 'Live in Just 2 Days',
    description:
      'Skip weeks of waiting. Your complete, branded digital storefront goes live on your custom domain within 48 hours — tested and ready for ads.',
    highlight: '48-Hour Guaranteed Launch',
  },
  {
    key: 'products',
    image: '/store-build/icon-ruby-products.webp',
    alt: '3D Crystal Ruby stacked digital bundle icon representing free products and domain hosting setup',
    eyebrow: '02 / ZERO SETUP EFFORT',
    title: 'All Products Setup Free',
    description:
      'We upload and configure your entire ready-to-sell digital catalog, covers, pricing, and instant download links at zero extra cost — plus 1 Year Free Hosting & .shop/.store Domain.',
    highlight: 'Catalog + 1-Yr Domain & Hosting Free',
  },
  {
    key: 'gateway',
    image: '/store-build/icon-ruby-gateway.webp',
    alt: '3D Crystal Ruby security shield and payment card icon representing your own payment gateway',
    eyebrow: '03 / 100% DIRECT PAYOUT',
    title: 'Your Own Payment Gateway',
    description:
      'We integrate your own Cashfree, Razorpay, or UPI gateway directly with your bank account. Keep 100% of your sales revenue with zero middleman commissions.',
    highlight: 'Direct UPI & Bank Settlements',
  },
  {
    key: 'crm',
    image: '/store-build/icon-ruby-crm.webp',
    alt: '3D Crystal Ruby analytics prism and gear icon representing CRM and admin panel',
    eyebrow: '04 / FULL CONTROL',
    title: 'CRM & Easy Admin Panel',
    description:
      'Manage orders, add products, create coupons, track live profit curves, and view customer data from a beginner-friendly dashboard — works smoothly on phone & laptop.',
    highlight: 'No Coding Required Ever',
  },
];

const STORE_FEATURES = [
  {
    icon: Zap,
    title: 'Instant Auto-Delivery',
    desc: 'The second a buyer completes UPI payment, their download page unlocks and an automated delivery email is sent — zero manual work 24/7.',
  },
  {
    icon: CreditCard,
    title: 'Order Bumps & Coupons',
    desc: 'Boost your average order value automatically with 1-click checkout order bumps, bundle combos, and custom discount coupon codes.',
  },
  {
    icon: Search,
    title: 'Google SEO & AI Search Ready',
    desc: 'Clean metadata, sitemaps, schema markup, and fast loading speeds built in so your store ranks organically on Google and ChatGPT.',
  },
  {
    icon: BellRing,
    title: 'Live Telegram Sales Alerts',
    desc: 'Get instant order alerts on Telegram with buyer details, payment amount, and exact traffic source (Meta Ads, Google SEO, or Organic).',
  },
  {
    icon: LayoutDashboard,
    title: 'Meta Pixel & CAPI Integrated',
    desc: 'Built-in browser Pixel + server-side Conversions API tracking so your Instagram & Facebook ads optimize accurately from Day 1.',
  },
  {
    icon: Smartphone,
    title: 'Mobile-First Speed Design',
    desc: '90%+ Indian buyers shop on mobile. Every product page and checkout flow is engineered to load fast and convert smoothly on every screen.',
  },
];

const DELIVERY_TIMELINE = [
  {
    step: 'Step 01',
    time: 'Day 1 — Morning',
    title: 'Brand Name, Domain & Gateway Kickoff',
    desc: 'Share your brand name and choose your free .shop or .store domain on WhatsApp. We register your domain, provision 1-year hosting, and set up SSL security.',
  },
  {
    step: 'Step 02',
    time: 'Day 1 — Evening',
    title: 'Full Storefront, All Products & Admin CRM Setup',
    desc: 'We design your store, upload all ready-to-sell digital products for free, configure your own payment gateway, and activate your CRM Admin Panel.',
  },
  {
    step: 'Step 03',
    time: 'Day 2 — Handover',
    title: 'Live Checkout Test & Complete Ownership Handover',
    desc: 'We run an end-to-end payment and auto-delivery test together, hand over your Admin Panel login + walkthrough, and your store is live and ready to scale.',
  },
];

const PRICING_INCLUDED = [
  'Complete High-Converting Digital Storefront (Same Live Design)',
  'FREE 1-Year Premium Web Hosting with SSL Certificate',
  'FREE 1-Year Custom .shop or .store Domain Name',
  'All Digital Products & Reel Bundles Uploaded Free',
  'Your Own Payment Gateway Setup (Cashfree / Razorpay / UPI)',
  'Full CRM Dashboard & Easy-to-Use Admin Panel Access',
  'Instant Automated Email & Download Link Delivery System',
  'Meta Pixel, CAPI, Google Analytics & On-Page SEO Ready',
  'Order Bumps, Discount Coupons & Live Telegram Order Alerts',
  '2-Day Express Delivery + Direct WhatsApp Launch Support',
];

const FAQS = [
  {
    q: 'Does ₹1,999 really include both 1-year hosting and a .shop or .store domain?',
    a: 'Yes, 100%. At ₹1,999 (60% OFF from ₹4,999), the one-time build fee covers your complete storefront development, all products free setup, CRM admin panel, payment gateway setup, 1 full year of hosting, and 1 full year of your chosen .shop or .store domain — with zero hidden agency charges.',
  },
  {
    q: 'How fast will my digital product store be delivered?',
    a: 'Your entire store is built, loaded with products, tested end-to-end, and handed over live within 2 days (48 hours) of kickoff.',
  },
  {
    q: 'Will customer payments go directly into my own bank account?',
    a: 'Yes. We connect your own payment gateway account (such as Cashfree or Razorpay) directly to your store, so 100% of your sales revenue settles straight into your own bank account.',
  },
  {
    q: 'Do I need coding or technical skills to run the Admin Panel?',
    a: 'Not at all. The CRM & Admin Panel is designed so anyone can add or edit products, update prices, generate coupons, check sales analytics, and manage customers in seconds right from a phone or laptop.',
  },
  {
    q: 'Can I sell Reels Bundles, Ebooks, Courses, Templates, or Printable Worksheets?',
    a: 'Yes. Your store supports any digital download product — viral reels bundles, Canva templates, kids printable worksheets, ebooks, software, or digital courses — all with instant automated delivery.',
  },
  {
    q: 'How do I book my store build at 60% OFF (₹1,999)?',
    a: 'Simply tap any CTA button on this page (or enter your preferred brand name in the free domain checker below) to email our team directly at support@vaultzet.shop. We confirm domain availability immediately and start Day 1 setup.',
  },
];

export default function StoreBuildClient({
  includedProducts,
}: {
  includedProducts: StoreBuildProductItem[];
}) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showStickyCta, setShowStickyCta] = useState(false);
  const [brandInput, setBrandInput] = useState('');
  const [domainExt, setDomainExt] = useState<'.shop' | '.store'>('.shop');

  // All Included Products Gallery Modal State
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');

  const productCount = includedProducts.length;

  const categories = useMemo(() => {
    const set = new Set<string>();
    includedProducts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All Categories', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [includedProducts]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return includedProducts.filter((p) => {
      const catMatch = selectedCategory === 'All Categories' || p.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [includedProducts, catalogSearch, selectedCategory]);

  // Body scroll lock & Escape handler when Products Modal is open
  useEffect(() => {
    if (!isCatalogOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCatalogOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isCatalogOpen]);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyCta(window.scrollY > 520);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('sb-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    const els = document.querySelectorAll('.sb-reveal');
    els.forEach((el) => observer.observe(el));

    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  const handleCustomDomainBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBrand = brandInput.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    const customMsg = cleanBrand
      ? `Hi VaultZet Studio! I want to build my Digital Store at ${SALE_PRICE} (60% OFF from ${CUT_PRICE}) with 2-Day Delivery + Free 1-Yr Hosting & Domain + All ${productCount} Products Free. Preferred domain: ${cleanBrand}${domainExt}. Please share next steps!`
      : `Hi VaultZet Studio! I want to build my Digital Store at ${SALE_PRICE} (60% OFF from ${CUT_PRICE}) with a free ${domainExt} domain & 1-year hosting. Please share next steps!`;
    window.open(buildWhatsAppLink(customMsg), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="sb-root font-sans selection:bg-rose-600/40 selection:text-white">
      <div className="sb-ambient" aria-hidden="true" />

      {/* Minimal Agency Top Bar with Official VaultZet Logo (Zero Store Nav Clutter) */}
      <div className="relative z-20 border-b border-white/[0.06] bg-black/50 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-black border border-white/15 overflow-hidden shrink-0 shadow-[0_0_20px_rgba(225,29,72,0.4)]">
              <img
                src="/logo.webp"
                alt="VaultZet Official Logo"
                width={36}
                height={36}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="leading-none min-w-0">
              <span className="font-display font-bold text-white tracking-tight text-sm sm:text-base block truncate">
                VAULTZET <span className="text-rose-500">STUDIO</span>
              </span>
              <span className="hidden sm:block text-[11px] text-zinc-400 mt-0.5">
                Official Turnkey Store Agency
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsCatalogOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-300 hover:text-white transition-colors px-2.5 py-1.5"
            >
              <LayoutGrid className="w-4 h-4 text-rose-400" />
              <span>All {productCount} Products</span>
            </button>
            <a
              href={buildWhatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="sb-cta-primary rounded-xl px-3.5 sm:px-5 py-2.5 text-xs sm:text-sm whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Claim {DISCOUNT_LABEL}</span>
            </a>
          </div>
        </div>
      </div>

      <main className="relative z-10 pb-28 sm:pb-24">
        {/* ================= HERO SECTION ================= */}
        <section className="relative pt-10 sm:pt-14 lg:pt-20 pb-16 sm:pb-24">
          <div className="sb-grid-bg" aria-hidden="true" />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy Column */}
              <div className="lg:col-span-6 text-left">
                <div className="flex items-center gap-3 mb-5">
                  <span className="h-[2px] w-8 bg-gradient-to-r from-rose-500 to-red-600 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-[0.18em] text-rose-400">
                    Complete Store Build • {DISCOUNT_LABEL} • 48-Hr Delivery
                  </span>
                </div>

                <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[52px] leading-[1.06] tracking-tight text-white">
                  Launch Your Own{' '}
                  <span className="sb-ruby-text">Digital Store</span> in 2 Days for{' '}
                  <span className="inline-flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-white underline decoration-rose-500/85 decoration-4 underline-offset-8">
                      {SALE_PRICE}
                    </span>
                    <span className="text-2xl sm:text-3xl font-semibold text-zinc-500 line-through">
                      {CUT_PRICE}
                    </span>
                  </span>
                </h1>

                <p className="mt-6 text-base sm:text-lg text-zinc-300 leading-relaxed max-w-xl">
                  Get this exact high-converting digital products &amp; reels bundle store built
                  under your brand. Includes{' '}
                  <strong className="text-white">1-Year Free Hosting</strong>,{' '}
                  <strong className="text-white">Free .shop or .store Domain</strong>,{' '}
                  <strong className="text-white">All {productCount} Products Free Setup</strong>,{' '}
                  <strong className="text-white">Your Own Payment Gateway</strong>, and an{' '}
                  <strong className="text-white">Easy-to-Use CRM Admin Panel</strong>.
                </p>

                {/* Primary & Secondary CTAs */}
                <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <a
                    href={buildWhatsAppLink()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sb-cta-primary rounded-2xl px-5 sm:px-6 py-4 text-sm sm:text-[15px] whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    <span>
                      Book Store {SALE_PRICE} ({DISCOUNT_LABEL})
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </a>

                  <button
                    type="button"
                    onClick={() => setIsCatalogOpen(true)}
                    className="sb-cta-secondary rounded-2xl px-5 py-4 text-sm sm:text-[15px] whitespace-nowrap"
                  >
                    <LayoutGrid className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>View All {productCount} Products</span>
                  </button>
                </div>

                {/* Clean Metric Strip */}
                <div className="mt-9 pt-7 border-t border-white/[0.08] grid grid-cols-3 gap-4 sm:gap-6 max-w-lg">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display font-bold text-2xl sm:text-3xl text-white">
                        {SALE_PRICE}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm text-zinc-400 mt-1">
                      <span className="line-through text-zinc-500 mr-1">{CUT_PRICE}</span>
                      <span className="text-emerald-400 font-semibold">{DISCOUNT_LABEL}</span>
                    </div>
                  </div>
                  <div>
                    <div className="font-display font-bold text-2xl sm:text-3xl text-rose-400">
                      48 Hrs
                    </div>
                    <div className="text-xs sm:text-sm text-zinc-400 mt-1">
                      Ready &amp; Live Delivery
                    </div>
                  </div>
                  <div>
                    <div className="font-display font-bold text-2xl sm:text-3xl text-white">
                      {productCount}+
                    </div>
                    <div className="text-xs sm:text-sm text-zinc-400 mt-1">
                      Free Setup Products
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Glossy 3D Crystal Ruby Card Featuring Real Homepage Screenshot */}
              <div className="lg:col-span-6">
                <CrystalRubyCard className="p-4 sm:p-6">
                  {/* Sleek Browser Bar */}
                  <div className="flex items-center justify-between px-2.5 pb-3 mb-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500/85" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400/75" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/75" />
                    </div>
                    <div className="text-[11px] sm:text-xs font-mono text-zinc-400 truncate max-w-[180px] sm:max-w-none">
                      yourbrand.shop — Live Storefront Preview
                    </div>
                    <a
                      href={LIVE_DEMO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1 shrink-0"
                    >
                      <span>Live Demo</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Real Homepage Screenshot */}
                  <div className="relative rounded-xl sm:rounded-2xl overflow-hidden border border-white/[0.12] bg-[#0a0a10] shadow-[0_20px_50px_-15px_rgba(225,29,72,0.35)]">
                    <img
                      src="/store-build/store-homepage-screenshot.webp"
                      alt="Live VaultZet Digital Product Storefront Homepage Preview — Ready-to-launch design included in ₹1,999 store build"
                      width={1440}
                      height={788}
                      fetchPriority="high"
                      className="w-full h-auto block"
                    />
                  </div>

                  {/* Card Footer Summary + Quick View All Products Button */}
                  <div className="mt-5 space-y-3.5">
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                        Same Design • Your Brand Name
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-emerald-400 shrink-0">
                        100% Yours • Save ₹3,000
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm text-zinc-200">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>.shop / .store Free</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>1-Yr Hosting Free</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>{productCount}+ Products Free</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>CRM Admin Panel</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsCatalogOpen(true)}
                      className="sb-cta-secondary rounded-xl px-4 py-3 text-xs sm:text-sm w-full"
                    >
                      <LayoutGrid className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>See All {productCount} Included Products (With Covers)</span>
                      <ArrowRight className="w-4 h-4 text-rose-400 shrink-0" />
                    </button>
                  </div>
                </CrystalRubyCard>
              </div>
            </div>
          </div>
        </section>

        {/* ================= 4 CORE 3D CRYSTAL RUBY DELIVERABLES ================= */}
        <section id="deliverables" className="py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="sb-reveal max-w-2xl">
              <div className="flex items-center gap-3 mb-3">
                <span className="h-[2px] w-8 bg-rose-500" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-rose-400">
                  Everything Built For You
                </span>
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[42px] leading-tight text-white">
                4 Pillars of a Ready-to-Earn Digital Store
              </h2>
              <p className="mt-3 text-zinc-400 text-base sm:text-lg">
                No technical headaches, no monthly subscriptions, no half-built templates. We hand
                over a complete business system in 48 hours.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-7">
              {CORE_PILLARS.map((item, idx) => (
                <div
                  key={item.title}
                  className="sb-reveal"
                  style={{ transitionDelay: `${idx * 80}ms` }}
                >
                  <CrystalRubyCard className="p-6 sm:p-8 h-full flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="text-[11px] font-bold tracking-[0.18em] text-rose-400 uppercase">
                            {item.eyebrow}
                          </div>
                          <h3 className="mt-2 font-display font-bold text-2xl text-white">
                            {item.title}
                          </h3>
                        </div>
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#050508] border border-white/[0.08] shrink-0 overflow-hidden flex items-center justify-center p-1.5 shadow-[0_12px_32px_rgba(225,29,72,0.22)]">
                          <img
                            src={item.image}
                            alt={item.alt}
                            width={512}
                            height={512}
                            loading="lazy"
                            className={`w-full h-full object-contain sb-crystal-blend ${
                              idx % 2 === 0 ? 'sb-float' : 'sb-float-delayed'
                            }`}
                          />
                        </div>
                      </div>

                      <p className="mt-4 text-sm sm:text-base text-zinc-300 leading-relaxed">
                        {item.description}
                      </p>

                      {item.key === 'products' && (
                        <button
                          type="button"
                          onClick={() => setIsCatalogOpen(true)}
                          className="mt-4 sb-cta-secondary rounded-xl px-4 py-2.5 text-xs sm:text-sm"
                        >
                          <LayoutGrid className="w-4 h-4 text-rose-400 shrink-0" />
                          <span>Browse All {productCount} Included Products</span>
                          <ArrowRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        </button>
                      )}
                    </div>

                    <div className="mt-6 pt-4 border-t border-white/[0.07] flex items-center justify-between text-xs sm:text-sm font-semibold">
                      <span className="text-rose-300">{item.highlight}</span>
                      <span className="text-zinc-400">Included in {SALE_PRICE}</span>
                    </div>
                  </CrystalRubyCard>
                </div>
              ))}
            </div>

            {/* Section CTA */}
            <div className="sb-reveal mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-rose-500/25 bg-gradient-to-r from-rose-950/40 via-[#0d0b14] to-[#0b0b12] px-6 py-5">
              <div>
                <p className="font-display font-bold text-lg text-white">
                  Want this exact setup + all {productCount} products under your own brand?
                </p>
                <p className="text-sm text-zinc-400">
                  Lock your free .shop or .store domain today at{' '}
                  <span className="text-white font-semibold">{SALE_PRICE}</span>{' '}
                  <span className="line-through text-zinc-500">{CUT_PRICE}</span> ({DISCOUNT_LABEL}
                  ).
                </p>
              </div>
              <a
                href={buildWhatsAppLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="sb-cta-primary rounded-xl px-6 py-3.5 text-sm shrink-0 w-full sm:w-auto whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  Start Store — {SALE_PRICE} ({DISCOUNT_LABEL})
                </span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </section>

        {/* ================= ADMIN PANEL & CRM DASHBOARD SCREENSHOT SHOWCASE ================= */}
        <section id="dashboard" className="py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="sb-reveal text-center max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-3 mb-3">
                <span className="h-[2px] w-7 bg-rose-500" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-rose-400">
                  Admin Panel &amp; CRM Preview
                </span>
                <span className="h-[2px] w-7 bg-rose-500" />
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[42px] leading-tight text-white">
                Control Your Entire Business From One Easy Dashboard
              </h2>
              <p className="mt-3 text-zinc-400 text-base sm:text-lg">
                Track daily revenue, monitor automated deliveries, see which ads bring buyers, and
                manage products or coupons in seconds — no developer needed.
              </p>
            </div>

            {/* Real Retina Dashboard Screenshot inside Glossy 3D Browser Frame */}
            <div className="sb-reveal mt-10 sm:mt-12">
              <div className="sb-browser-frame rounded-2xl sm:rounded-3xl p-2 sm:p-3.5">
                <div className="flex items-center justify-between px-3 py-2 sm:px-4 sm:py-2.5 border-b border-white/[0.07] mb-2 sm:mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
                  </div>
                  <div className="text-[11px] sm:text-xs font-mono text-zinc-400 truncate max-w-[210px] sm:max-w-none">
                    admin.yourbrand.shop — Live CRM &amp; Revenue Console
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-400 hidden sm:block">
                    SSL Secured
                  </div>
                </div>

                <div className="rounded-xl sm:rounded-2xl overflow-hidden bg-[#09090f] border border-white/[0.06]">
                  <img
                    src="/store-build/admin-dashboard-screenshot.webp"
                    alt="VaultZet Custom Digital Store Admin Panel and CRM Dashboard showing live revenue growth curve, orders, attribution channels, and instant automated delivery"
                    width={1600}
                    height={1000}
                    loading="lazy"
                    className="w-full h-auto block"
                  />
                </div>
              </div>
            </div>

            {/* 3 Simple Dashboard Benefits Below Screenshot */}
            <div className="sb-reveal mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-rose-400 shrink-0" />
                  1-Click Product &amp; Price Manager
                </div>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                  Add unlimited new bundles, change pricing, upload thumbnails, and attach Google
                  Drive delivery links anytime.
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />
                  Complete Customer CRM &amp; Orders
                </div>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                  View every buyer&apos;s name, WhatsApp number, email, payment status, and instant
                  delivery logs in one searchable table.
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-rose-400 shrink-0" />
                  Built-In Marketing Controls
                </div>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                  Toggle checkout order bumps, create festive coupon codes, paste your Meta Pixel
                  ID, and track ROAS effortlessly.
                </p>
              </div>
            </div>

            {/* Dashboard CTA */}
            <div className="sb-reveal mt-8 text-center">
              <a
                href={buildWhatsAppLink(
                  `Hi VaultZet Studio! I saw the CRM Admin Panel screenshot on /store-build and want my own digital store at ${SALE_PRICE} (60% OFF from ${CUT_PRICE}). Please share details!`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="sb-cta-primary rounded-2xl px-7 py-4 text-sm sm:text-base"
              >
                <MessageCircle className="w-5 h-5" />
                <span>
                  Get Admin Panel + Store — {SALE_PRICE} ({DISCOUNT_LABEL})
                </span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </section>

        {/* ================= EASY-TO-UNDERSTAND STORE FEATURES ================= */}
        <section id="features" className="py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="sb-reveal max-w-2xl">
              <div className="flex items-center gap-3 mb-3">
                <span className="h-[2px] w-8 bg-rose-500" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-rose-400">
                  Built For High Conversions
                </span>
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl leading-tight text-white">
                Every Feature You Need to Scale Sales Smoothly
              </h2>
              <p className="mt-3 text-zinc-400 text-base">
                Simple for you to manage, effortless for customers to buy from — engineered using
                the exact architecture powering real high-converting Indian digital stores.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {STORE_FEATURES.map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="sb-reveal"
                    style={{ transitionDelay: `${idx * 60}ms` }}
                  >
                    <CrystalRubyCard enableTilt={false} className="p-6 h-full">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-rose-500/25 to-red-900/30 border border-rose-500/35 flex items-center justify-center text-rose-400 shadow-[0_8px_24px_rgba(225,29,72,0.2)]">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="mt-4 font-display font-bold text-lg text-white">
                        {feat.title}
                      </h3>
                      <p className="mt-2 text-sm text-zinc-300 leading-relaxed">{feat.desc}</p>
                    </CrystalRubyCard>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= 2-DAY LAUNCH ROADMAP ================= */}
        <section className="py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="sb-reveal text-center max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-3 mb-3">
                <span className="h-[2px] w-7 bg-rose-500" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-rose-400">
                  48-Hour Process
                </span>
                <span className="h-[2px] w-7 bg-rose-500" />
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-white">
                How Your Store Goes Live in 2 Days
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              {DELIVERY_TIMELINE.map((t, idx) => (
                <div
                  key={t.step}
                  className="sb-reveal"
                  style={{ transitionDelay: `${idx * 80}ms` }}
                >
                  <CrystalRubyCard enableTilt={false} className="p-6 sm:p-7 h-full">
                    <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                      <span className="text-rose-400">{t.step}</span>
                      <span className="text-zinc-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-rose-400" />
                        {t.time}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display font-bold text-xl text-white">{t.title}</h3>
                    <p className="mt-2.5 text-sm text-zinc-300 leading-relaxed">{t.desc}</p>
                  </CrystalRubyCard>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= TRANSPARENT ₹1,999 (60% OFF) PRICING CARD ================= */}
        <section id="pricing" className="py-16 sm:py-24">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="sb-reveal">
              <CrystalRubyCard className="p-7 sm:p-10 lg:p-12 border-rose-500/35">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  <div className="lg:col-span-5 text-left">
                    <div className="text-xs font-bold uppercase tracking-[0.2em] text-rose-400">
                      Limited-Time Offer • {DISCOUNT_LABEL}
                    </div>
                    <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-white">
                      All-In-One Store Build
                    </h2>
                    <div className="mt-5 flex items-baseline gap-3">
                      <span className="font-display font-bold text-5xl sm:text-6xl text-white tracking-tight">
                        {SALE_PRICE}
                      </span>
                      <span className="text-lg font-semibold text-zinc-500 line-through">
                        {CUT_PRICE}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-emerald-400 font-semibold">
                      Save ₹3,000 ({DISCOUNT_LABEL}) • Free 1-Year Hosting &amp; .shop / .store
                      Domain
                    </p>

                    <div className="mt-6 space-y-3">
                      <a
                        href={buildWhatsAppLink()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sb-cta-primary rounded-2xl px-6 py-4 text-sm sm:text-base w-full"
                      >
                        <MessageCircle className="w-5 h-5" />
                        <span>
                          Book Now — {SALE_PRICE} ({DISCOUNT_LABEL})
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setIsCatalogOpen(true)}
                        className="sb-cta-secondary rounded-2xl px-6 py-3.5 text-sm w-full"
                      >
                        <LayoutGrid className="w-4 h-4 text-rose-400" />
                        <span>View All {productCount} Free Products</span>
                      </button>
                      <a
                        href={LIVE_DEMO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sb-cta-secondary rounded-2xl px-6 py-3.5 text-sm w-full"
                      >
                        <span>Check Live Store Demo</span>
                        <ExternalLink className="w-4 h-4 text-rose-400" />
                      </a>
                    </div>
                  </div>

                  <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-white/[0.09] pt-7 lg:pt-0 lg:pl-9">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-400 mb-4">
                      Everything Included — Zero Hidden Costs
                    </div>
                    <ul className="space-y-3">
                      {PRICING_INCLUDED.map((point) => (
                        <li key={point} className="flex items-start gap-3 text-sm text-zinc-200">
                          <span className="w-5 h-5 rounded-md bg-rose-500/20 border border-rose-500/40 flex items-center justify-center shrink-0 mt-0.5">
                            <Check className="w-3.5 h-3.5 text-rose-400" />
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CrystalRubyCard>
            </div>
          </div>
        </section>

        {/* ================= INTERACTIVE DOMAIN + WHATSAPP LAUNCH BOX ================= */}
        <section className="py-12 sm:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="sb-reveal">
              <CrystalRubyCard enableTilt={false} className="p-6 sm:p-9">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="max-w-md">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-rose-400">
                      <Globe className="w-4 h-4" />
                      <span>Free 1-Year Domain Check</span>
                    </div>
                    <h2 className="mt-2 font-display font-bold text-2xl sm:text-3xl text-white">
                      Claim Your Free .shop or .store Domain
                    </h2>
                    <p className="mt-2 text-sm text-zinc-300">
                      Type your brand name below — we&apos;ll verify availability instantly on
                      WhatsApp and kick off your 2-day build at {SALE_PRICE} ({DISCOUNT_LABEL}).
                    </p>
                  </div>

                  <form
                    onSubmit={handleCustomDomainBooking}
                    className="w-full md:w-auto flex-1 max-w-md space-y-3"
                  >
                    <div className="flex rounded-xl bg-black/70 border border-white/15 focus-within:border-rose-500/70 transition-colors overflow-hidden">
                      <input
                        type="text"
                        value={brandInput}
                        onChange={(e) => setBrandInput(e.target.value)}
                        placeholder="yourbrandname"
                        aria-label="Preferred store brand name"
                        className="flex-1 bg-transparent px-4 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none min-w-0"
                      />
                      <div className="flex items-center border-l border-white/10 bg-white/[0.03] p-1">
                        {(['.shop', '.store'] as const).map((ext) => (
                          <button
                            key={ext}
                            type="button"
                            onClick={() => setDomainExt(ext)}
                            className={`px-3 py-2 text-xs font-bold rounded-lg transition-colors ${
                              domainExt === ext
                                ? 'bg-rose-600 text-white shadow-md'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {ext}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="sb-cta-primary rounded-xl px-5 py-3.5 text-sm w-full"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>
                        Book on WhatsApp — {SALE_PRICE} ({DISCOUNT_LABEL})
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  </form>
                </div>
              </CrystalRubyCard>
            </div>
          </div>
        </section>

        {/* ================= FAQ ACCORDION (SEO RICH RESULTS) ================= */}
        <section id="faq" className="py-16 sm:py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="sb-reveal text-center">
              <div className="inline-flex items-center gap-3 mb-3">
                <span className="h-[2px] w-7 bg-rose-500" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-rose-400">
                  Common Questions
                </span>
                <span className="h-[2px] w-7 bg-rose-500" />
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-white">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="mt-10 space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="sb-reveal rounded-2xl border border-white/[0.09] bg-white/[0.025] overflow-hidden transition-colors hover:border-rose-500/35"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4"
                    >
                      <span className="font-semibold text-sm sm:text-base text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-rose-400 shrink-0 transition-transform duration-300 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <div
                      className={`grid transition-all duration-300 ease-out ${
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="px-5 sm:px-6 pb-5 text-sm text-zinc-300 leading-relaxed">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= FINAL HIGH-IMPACT CTA ================= */}
        <section className="pt-8 pb-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="sb-reveal rounded-3xl border border-rose-500/30 bg-gradient-to-b from-rose-950/50 via-[#0d0911] to-[#07070c] p-8 sm:p-12 shadow-[0_30px_90px_-30px_rgba(225,29,72,0.45)]">
              <div className="w-12 h-12 rounded-2xl mx-auto mb-5 bg-black border border-white/15 overflow-hidden shadow-[0_0_24px_rgba(225,29,72,0.45)]">
                <img
                  src="/logo.webp"
                  alt="VaultZet Official Logo"
                  width={48}
                  height={48}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-white">
                Ready to Launch Your Digital Store in 48 Hours?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-zinc-300 max-w-xl mx-auto">
                Pay just <strong className="text-white">{SALE_PRICE}</strong>{' '}
                <span className="line-through text-zinc-500">{CUT_PRICE}</span> ({DISCOUNT_LABEL})
                once. Get 1-Year Free Hosting, Free .shop / .store Domain, All {productCount}{' '}
                Products Free Setup, Your Own Payment Gateway &amp; Easy CRM Admin Panel.
              </p>
              <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <a
                  href={buildWhatsAppLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sb-cta-primary rounded-2xl px-8 py-4 text-sm sm:text-base w-full sm:w-auto"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>
                    Start on WhatsApp — {SALE_PRICE} ({DISCOUNT_LABEL})
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setIsCatalogOpen(true)}
                  className="sb-cta-secondary rounded-2xl px-6 py-4 text-sm sm:text-base w-full sm:w-auto"
                >
                  <LayoutGrid className="w-4 h-4 text-rose-400" />
                  <span>View All {productCount} Products</span>
                </button>
              </div>
              <p className="mt-5 text-xs text-zinc-500">
                Direct Agency Desk • support@vaultzet.shop • VaultZet Studio
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* ================= ALL INCLUDED PRODUCTS COVER GALLERY MODAL ================= */}
      {isCatalogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="included-products-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 lg:p-6 bg-black/80 backdrop-blur-md"
          onClick={() => setIsCatalogOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl h-[92vh] sm:h-[88vh] rounded-t-3xl sm:rounded-3xl border border-rose-500/30 bg-[#08080e] shadow-[0_30px_100px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] bg-gradient-to-r from-rose-950/35 via-[#0b0b13] to-[#08080e] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-black border border-white/15 overflow-hidden shrink-0">
                  <img
                    src="/logo.webp"
                    alt="VaultZet Logo"
                    width={36}
                    height={36}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    id="included-products-modal-title"
                    className="font-display font-bold text-base sm:text-xl text-white truncate"
                  >
                    All {productCount} Free Setup Products (With Covers)
                  </h2>
                  <p className="text-xs text-zinc-400 truncate">
                    Every bundle below comes pre-uploaded &amp; ready to sell inside your{' '}
                    {SALE_PRICE} store.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCatalogOpen(false)}
                aria-label="Close product list"
                className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-rose-600/25 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search & Category Filter Bar */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-white/[0.07] bg-[#0a0a12] flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search bundles (e.g. GTA 6, AI Reels, Kids, Sheru, Horror, Anime)..."
                  className="w-full rounded-xl bg-black/60 border border-white/12 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-500/70 transition-colors"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  aria-label="Filter products by category"
                  className="flex-1 sm:flex-none rounded-xl bg-black/70 border border-white/12 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-200 focus:outline-none focus:border-rose-500/70"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#0b0b12] text-white">
                      {cat}
                    </option>
                  ))}
                </select>
                <span className="text-xs font-semibold text-zinc-400 whitespace-nowrap">
                  {filteredProducts.length} / {productCount}
                </span>
              </div>
            </div>

            {/* Scrollable Product Cards Grid With Cover Images */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {filteredProducts.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-zinc-300 font-semibold">No matching bundle found.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogSearch('');
                      setSelectedCategory('All Categories');
                    }}
                    className="mt-3 text-sm font-semibold text-rose-400 hover:text-rose-300"
                  >
                    Reset search &amp; view all {productCount} products
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                  {filteredProducts.map((product, idx) => {
                    const imgSrc = optimizeImageUrl(product.thumbnail, 384, 75) || '/logo.webp';
                    return (
                      <div
                        key={product.id}
                        className="group rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-[#0b0b12] overflow-hidden flex flex-col hover:border-rose-500/45 transition-all duration-300"
                      >
                        <div className="relative aspect-[4/4] w-full bg-[#06060b] overflow-hidden">
                          <img
                            src={imgSrc}
                            alt={product.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm border border-white/15 text-[10px] font-bold text-zinc-200">
                            #{idx + 1}
                          </div>
                        </div>

                        <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400 truncate">
                              {product.category}
                            </div>
                            <h3 className="mt-1 text-xs sm:text-sm font-semibold text-white leading-snug line-clamp-2">
                              {product.title}
                            </h3>
                          </div>

                          <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
                            <span className="text-zinc-400 truncate">
                              {formatClipCount(product.reelCount)}
                            </span>
                            <span className="text-emerald-400 font-bold shrink-0">FREE Setup</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Sticky Conversion Footer */}
            <div className="px-4 sm:px-6 py-3.5 border-t border-white/[0.08] bg-[#0a0a12] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="text-center sm:text-left">
                <div className="text-xs sm:text-sm font-bold text-white">
                  All {productCount} Products Uploaded Free in Your Store
                </div>
                <div className="text-[11px] text-zinc-400">
                  Complete Store + Free 1-Yr Domain &amp; Hosting •{' '}
                  <span className="line-through text-zinc-500">{CUT_PRICE}</span>{' '}
                  <span className="text-emerald-400 font-bold">
                    {SALE_PRICE} ({DISCOUNT_LABEL})
                  </span>
                </div>
              </div>
              <a
                href={buildWhatsAppLink(
                  `Hi VaultZet Studio! I checked all ${productCount} included products on /store-build and want to book my ₹1,999 (60% OFF from ₹4,999) store build right now!`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="sb-cta-primary rounded-xl px-5 py-3 text-xs sm:text-sm w-full sm:w-auto whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>
                  Book Store — {SALE_PRICE} ({DISCOUNT_LABEL})
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Sticky Conversion Action Bar (Mobile & Desktop) */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-xl transition-all duration-300 ${
          showStickyCta && !isCatalogOpen
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-6 pointer-events-none'
        }`}
      >
        <div className="rounded-2xl border border-rose-500/35 bg-[#0b0a12]/90 backdrop-blur-xl px-4 py-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
              <span>Store Build</span>
              <span className="text-rose-400">{SALE_PRICE}</span>
              <span className="text-xs text-zinc-500 line-through font-normal">{CUT_PRICE}</span>
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              {productCount}+ Free Products • Free 1-Yr Domain &amp; Hosting
            </div>
          </div>
          <a
            href={buildWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="sb-cta-primary rounded-xl px-4 sm:px-5 py-2.5 text-xs sm:text-sm shrink-0 whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Book ({DISCOUNT_LABEL})</span>
          </a>
        </div>
      </div>
    </div>
  );
}
