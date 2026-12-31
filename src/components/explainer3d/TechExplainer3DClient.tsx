'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Check,
  Volume2,
  X,
  ArrowRight,
  Sparkles,
  Play,
  ShieldCheck,
  Download,
  Clapperboard,
  Captions,
  Music,
  Video,
  Box,
  MonitorSmartphone,
  Clock,
  Zap,
  Plus,
  Mail,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { track } from '@/lib/analytics';
import { fetchCustomProductBySlug } from '@/lib/customProducts';
import { BundleProduct } from '@/types';
import './ot3.css';

interface SampleShort {
  key: string;
  title: string;
  duration: string;
}

const ALL_SHORTS: SampleShort[] = [
  { key: 'click-pen', title: 'How does a click pen work inside?', duration: '0:36' },
  { key: 'ship-of-theseus', title: 'The Ship of Theseus Paradox explained in 3D', duration: '0:18' },
  { key: 'bullet-train', title: 'How does a 320 km/h Bullet Train work?', duration: '2:32' },
  { key: 'hydro-dam', title: 'What does it take to charge your phone?', duration: '1:14' },
  { key: 'wooden-bridge', title: 'How does a wooden plank become a bridge?', duration: '1:38' },
  { key: 'galaxy-s25', title: 'What’s inside a Galaxy S25 Ultra?', duration: '1:37' },
  { key: 'toaster', title: 'What makes a pop-up toaster pop?', duration: '0:17' },
];

// 6 seamless continuous silent preview videos (3 top + 3 bottom flush grid on mobile, 6-column seamless strip on desktop)
const WALL_SIX_SHORTS: SampleShort[] = [
  ALL_SHORTS[0], // click-pen
  ALL_SHORTS[4], // wooden-bridge
  ALL_SHORTS[5], // galaxy-s25
  ALL_SHORTS[6], // toaster
  ALL_SHORTS[2], // bullet-train
  ALL_SHORTS[3], // hydro-dam
];

const DEMO_ITEMS: Array<{ key: string; topic: string }> = [
  { key: 'click-pen', topic: 'How does a click pen work inside?' },
  { key: 'galaxy-s25', topic: 'What’s inside a Galaxy S25 Ultra?' },
  { key: 'toaster', topic: 'What makes a pop-up toaster pop?' },
];

const ROTATING_PAINS = [
  'editing for hours',
  'boring stock clips',
  'paying an editor',
  'skipped uploads',
];

const SIX_JOBS = [
  'Stock clips',
  'Editing',
  'Captions',
  'Sound effects',
  'Camera moves',
  'Export',
];

const FEATURE_TILES = [
  { label: 'Auto captions', icon: Captions },
  { label: 'Sound effects', icon: Music },
  { label: 'Camera moves', icon: Video },
  { label: '3D scenes', icon: Box },
  { label: 'Full HD · 60 fps', icon: Clapperboard },
  { label: 'Any length', icon: Clock },
  { label: 'Fast rendering', icon: Zap },
  { label: 'PC and mobile', icon: MonitorSmartphone },
];

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'Do I need editing or 3D experience?',
    a: 'No. Type the topic. It builds the 3D scene, moves the camera and hands you the finished video.',
  },
  {
    q: 'Does it work on mobile?',
    a: 'Yes. It works on PC and on mobile.',
  },
  {
    q: 'Claude, ChatGPT or Antigravity: which one?',
    a: 'Any of them. You add the skill to Claude, ChatGPT or Antigravity. The START HERE guide walks you through it.',
  },
  {
    q: 'Are captions and sound effects included?',
    a: 'Yes. Ask for captions or sound effects and it adds them, timed to the video.',
  },
  {
    q: 'How long can the videos be?',
    a: 'Any length: a quick YouTube Short or a longer video. Vertical Full HD at 60 fps.',
  },
  {
    q: 'Can I post and monetise the videos on YouTube?',
    a: 'Yes. The videos you make are yours to post, monetise and deliver to clients, with no watermark and no credit needed.',
  },
  {
    q: 'Does it use an AI video model?',
    a: 'No. It builds real 3D animation, so there is no AI video model or video service to pay for.',
  },
  {
    q: 'Can I share or resell the skill?',
    a: 'No. One licence is for one person. Selling, sharing or uploading the skill or any of its files is not allowed, and every copy carries the buyer’s name and licence ID.',
  },
  {
    q: 'What happens after I pay?',
    a: 'Your download opens on the very next page, and we email you a private link to it as well. You pay once; nothing is charged again.',
  },
  {
    q: 'Are updates free?',
    a: 'Yes. When the skill gets a new version, every buyer gets it free through their download link and email.',
  },
  {
    q: 'How do I get help?',
    a: 'Email support@vaultzet.shop anytime and our team will assist you.',
  },
];

const MEDIA_BASE = '/3d-explainer-media';
const COUNTDOWN_STORAGE_KEY = 'vz_3d_explainer_offer_end_v1';
const OFFER_WINDOW_MS = (4 * 3600 + 10 * 60 + 55) * 1000;

interface TechExplainer3DClientProps {
  product: BundleProduct;
  onBuyNowOverride?: () => void;
  skipViewItemTrack?: boolean;
}

export default function TechExplainer3DClient({
  product,
  onBuyNowOverride,
  skipViewItemTrack = false,
}: TechExplainer3DClientProps) {
  const { buyNow } = useCart();
  const [liveProduct, setLiveProduct] = useState<BundleProduct>(product);

  // Countdown state
  const [cd, setCd] = useState({ d: '00', h: '04', m: '10', s: '55', text: '04h 10m 55s' });

  // Sticky bottom CTA visibility
  const [showBar, setShowBar] = useState(false);

  // Rotating "No more ___" state
  const [painIdx, setPainIdx] = useState(0);
  const [painCut, setPainCut] = useState(false);
  const [painOut, setPainOut] = useState(false);

  // Hero phone player state (all 7 Shorts — tap/click plays with full audio)
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPlaying, setHeroPlaying] = useState(false);
  const [heroProgress, setHeroProgress] = useState(0);
  const heroWrapRef = useRef<HTMLDivElement | null>(null);
  const heroVidRef = useRef<HTMLVideoElement | null>(null);
  const heroVisibleRef = useRef(false);

  // 6-Video continuous silent wall refs
  const wallSectionRef = useRef<HTMLElement | null>(null);
  const wallVidRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const wallVisibleRef = useRef(false);

  // Six jobs strikethrough state
  const [jobsStruck, setJobsStruck] = useState(false);
  const fixHeadingRef = useRef<HTMLHeadingElement | null>(null);

  // Live typing demo state
  const [demoPhase, setDemoPhase] = useState<'s-type' | 's-work' | 's-done'>('s-type');
  const [demoTyped, setDemoTyped] = useState('');
  const [demoStat, setDemoStat] = useState('Waiting for your topic');
  const [demoItemIdx, setDemoItemIdx] = useState(0);
  const [demoVidPlaying, setDemoVidPlaying] = useState(false);
  const demoWrapRef = useRef<HTMLDivElement | null>(null);
  const demoVidRef = useRef<HTMLVideoElement | null>(null);
  const demoVisibleRef = useRef(false);
  const demoStartedRef = useRef(false);

  // Lightbox (full HD video WITH AUDIO for hero phone & live demo)
  const [lightboxKey, setLightboxKey] = useState<string | null>(null);
  const lightboxVidRef = useRef<HTMLVideoElement | null>(null);
  const isLightboxOpenRef = useRef(false);

  useEffect(() => {
    setLiveProduct(product);
  }, [product]);

  // Refresh live Firestore overrides (price / Drive / skill link updated from Admin Panel)
  useEffect(() => {
    let active = true;
    fetchCustomProductBySlug(product.slug, true)
      .then((live) => {
        if (active && live) {
          setLiveProduct((prev) => ({ ...prev, ...live }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [product.slug]);

  const salePrice = Number(liveProduct.personalPrice || 299);
  const regularPrice = Number(liveProduct.personalOriginalPrice || 599);
  const salePriceText = `₹${salePrice.toLocaleString('en-IN')}`;
  const regularPriceText = `₹${regularPrice.toLocaleString('en-IN')}`;

  useEffect(() => {
    const prevPaddingBottom = document.body.style.paddingBottom;
    document.body.style.paddingBottom = '0px';
    return () => {
      document.body.style.paddingBottom = prevPaddingBottom;
    };
  }, []);

  // Track ViewContent once
  useEffect(() => {
    if (skipViewItemTrack) return;
    track('view_item', {
      currency: 'INR',
      value: salePrice,
      items: [
        {
          item_id: liveProduct.id,
          item_name: liveProduct.title,
          item_category: liveProduct.category || 'AI Reels',
          price: salePrice,
          quantity: 1,
          item_variant: 'personal',
        },
      ],
    });
  }, [skipViewItemTrack, liveProduct.id, liveProduct.title, liveProduct.category, salePrice]);

  const handleCheckout = useCallback(() => {
    setLightboxKey(null);
    if (onBuyNowOverride) {
      onBuyNowOverride();
      return;
    }
    buyNow(liveProduct, 'personal', false);
  }, [buyNow, liveProduct, onBuyNowOverride]);

  const pauseAllInlineLoops = useCallback(() => {
    heroVidRef.current?.pause();
    demoVidRef.current?.pause();
    wallVidRefs.current.forEach((v) => v?.pause());
  }, []);

  const resumeVisibleLoops = useCallback(() => {
    if (isLightboxOpenRef.current) return;
    if (heroVisibleRef.current && heroVidRef.current?.getAttribute('src')) {
      heroVidRef.current.play().catch(() => {});
    }
    if (demoVisibleRef.current && demoVidRef.current?.getAttribute('src')) {
      demoVidRef.current.play().catch(() => {});
    }
    if (wallVisibleRef.current) {
      wallVidRefs.current.forEach((v) => {
        if (v) {
          v.muted = true;
          v.play().catch(() => {});
        }
      });
    }
  }, []);

  const openLightbox = useCallback(
    (key: string) => {
      isLightboxOpenRef.current = true;
      pauseAllInlineLoops();
      setLightboxKey(key);
    },
    [pauseAllInlineLoops]
  );

  const closeLightbox = useCallback(() => {
    isLightboxOpenRef.current = false;
    if (lightboxVidRef.current) {
      lightboxVidRef.current.pause();
      lightboxVidRef.current.removeAttribute('src');
      lightboxVidRef.current.load();
    }
    setLightboxKey(null);
    resumeVisibleLoops();
  }, [resumeVisibleLoops]);

  // Play lightbox video WITH AUDIO when opened
  useEffect(() => {
    if (!lightboxKey) {
      document.documentElement.style.overflow = '';
      return;
    }
    document.documentElement.style.overflow = 'hidden';
    const vid = lightboxVidRef.current;
    if (vid) {
      vid.muted = false;
      vid.src = `${MEDIA_BASE}/${lightboxKey}.mp4`;
      vid.play().catch(() => {});
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [lightboxKey, closeLightbox]);

  // Sticky mobile CTA visibility
  useEffect(() => {
    const onScroll = () => {
      setShowBar(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Countdown timer
  useEffect(() => {
    let targetMs = Date.now() + OFFER_WINDOW_MS;
    try {
      const saved = Number(localStorage.getItem(COUNTDOWN_STORAGE_KEY) || 0);
      if (saved > Date.now() + 60_000) {
        targetMs = saved;
      } else {
        localStorage.setItem(COUNTDOWN_STORAGE_KEY, String(targetMs));
      }
    } catch {}

    const two = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const tick = () => {
      let rem = Math.floor((targetMs - Date.now()) / 1000);
      if (rem <= 0) {
        targetMs = Date.now() + OFFER_WINDOW_MS;
        try {
          localStorage.setItem(COUNTDOWN_STORAGE_KEY, String(targetMs));
        } catch {}
        rem = Math.floor(OFFER_WINDOW_MS / 1000);
      }
      const d = Math.floor(rem / 86400);
      const h = Math.floor((rem % 86400) / 3600);
      const m = Math.floor((rem % 3600) / 60);
      const s = rem % 60;
      setCd({
        d: two(d),
        h: two(h),
        m: two(m),
        s: two(s),
        text: `${d > 0 ? `${d}d ` : ''}${two(h)}h ${two(m)}m ${two(s)}s`,
      });
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  // Rotating "No more ___" pain animation
  useEffect(() => {
    let cancelled = false;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const schedule = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(t);
    };

    const step = () => {
      schedule(() => {
        setPainCut(true);
        schedule(() => {
          setPainOut(true);
          schedule(() => {
            setPainIdx((prev) => (prev + 1) % ROTATING_PAINS.length);
            setPainCut(false);
            schedule(() => {
              setPainOut(false);
              step();
            }, 420);
          }, 300);
        }, 1300);
      }, 1100);
    };

    step();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  // Hero phone auto-play loop observer
  useEffect(() => {
    const node = heroWrapRef.current;
    const vid = heroVidRef.current;
    if (!node || !vid || typeof IntersectionObserver === 'undefined') return;

    const obs = new IntersectionObserver(
      (entries) => {
        const seen = entries.some((e) => e.isIntersecting);
        heroVisibleRef.current = seen;
        if (seen && !isLightboxOpenRef.current) {
          const targetSrc = `${MEDIA_BASE}/${ALL_SHORTS[heroIdx].key}-loop.mp4`;
          if (vid.getAttribute('src') !== targetSrc) {
            vid.src = targetSrc;
          }
          vid.play().catch(() => {});
        } else {
          vid.pause();
        }
      },
      { threshold: 0.2 }
    );

    obs.observe(node);
    return () => obs.disconnect();
  }, [heroIdx]);

  useEffect(() => {
    const vid = heroVidRef.current;
    if (!vid) return;
    setHeroPlaying(false);
    setHeroProgress(0);
    if (heroVisibleRef.current && !isLightboxOpenRef.current) {
      vid.src = `${MEDIA_BASE}/${ALL_SHORTS[heroIdx].key}-loop.mp4`;
      vid.play().catch(() => {});
    }
  }, [heroIdx]);

  // 6-Video Seamless Continuous Muted Preview Wall observer
  useEffect(() => {
    const node = wallSectionRef.current;
    if (!node) return;

    const syncWall = (visible: boolean) => {
      wallVisibleRef.current = visible;
      wallVidRefs.current.forEach((video) => {
        if (!video) return;
        video.muted = true;
        if (visible && !isLightboxOpenRef.current) {
          if (video.paused) video.play().catch(() => {});
        } else {
          if (!video.paused) video.pause();
        }
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      syncWall(true);
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        const seen = entries.some((e) => e.isIntersecting);
        syncWall(seen);
      },
      { rootMargin: '240px' }
    );

    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  // Strikethrough 6 jobs when "Now it's one message." enters viewport
  useEffect(() => {
    const el = fixHeadingRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setJobsStruck(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setJobsStruck(true);
          obs.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Live typing demo cycle
  useEffect(() => {
    const wrap = demoWrapRef.current;
    if (!wrap || typeof IntersectionObserver === 'undefined') return;

    let cancelled = false;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const schedule = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(t);
    };

    const runCycle = (idx: number) => {
      const item = DEMO_ITEMS[idx % DEMO_ITEMS.length];
      const fullText = `Make a YouTube Short: ${item.topic}`;
      setDemoItemIdx(idx % DEMO_ITEMS.length);
      setDemoTyped('');
      setDemoStat('Waiting for your topic');
      setDemoPhase('s-type');
      setDemoVidPlaying(false);

      const v = demoVidRef.current;
      if (v) {
        v.pause();
        v.removeAttribute('src');
      }

      let charCount = 0;
      const typeNext = () => {
        charCount += 1;
        setDemoTyped(fullText.slice(0, charCount));
        if (charCount < fullText.length) {
          schedule(typeNext, 26 + Math.random() * 34);
          return;
        }
        schedule(() => {
          setDemoStat('Building your Short…');
          setDemoPhase('s-work');
          schedule(() => {
            setDemoStat('Done');
            setDemoPhase('s-done');
            const vid = demoVidRef.current;
            if (vid) {
              vid.src = `${MEDIA_BASE}/${item.key}-loop.mp4`;
              if (demoVisibleRef.current && !isLightboxOpenRef.current) {
                vid.play().catch(() => {});
              }
            }
            schedule(() => runCycle(idx + 1), 6500);
          }, 2200);
        }, 550);
      };

      typeNext();
    };

    const obs = new IntersectionObserver(
      (entries) => {
        const seen = entries.some((e) => e.isIntersecting);
        demoVisibleRef.current = seen;
        if (seen && !demoStartedRef.current) {
          demoStartedRef.current = true;
          runCycle(0);
        } else if (seen && !isLightboxOpenRef.current && demoVidRef.current?.getAttribute('src')) {
          demoVidRef.current.play().catch(() => {});
        } else if (!seen) {
          demoVidRef.current?.pause();
        }
      },
      { threshold: 0.3 }
    );

    obs.observe(wrap);
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      obs.disconnect();
    };
  }, []);

  const currentHero = ALL_SHORTS[heroIdx];
  const currentDemo = DEMO_ITEMS[demoItemIdx];

  const timerBlocks: Array<{ value: string; unit: string }> = [
    { value: cd.d, unit: 'days' },
    { value: cd.h, unit: 'hrs' },
    { value: cd.m, unit: 'min' },
    { value: cd.s, unit: 'sec' },
  ];

  return (
    <div className="vz3d-root">
      {/* Top Launch Urgency Strip (Vaultzet Dark Bar) */}
      <div className="bg-zinc-950 text-white text-center px-3 py-2 text-[12px] sm:text-[13px] font-semibold tracking-tight border-b border-zinc-800">
        <span className="inline-flex items-center justify-center gap-2 flex-wrap">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span>
            Launch price <strong className="text-red-400 font-extrabold">{salePriceText}</strong> ends in{' '}
            <strong className="font-mono text-white tabular-nums">{cd.text}</strong>
            <span className="text-zinc-400"> · then {regularPriceText}</span>
          </span>
        </span>
      </div>

      {/* Minimal Vaultzet Standalone Top Bar (Zero Store Nav Clutter) */}
      <header className="sticky top-0 z-40 bg-[#fcfcfb]/90 backdrop-blur-md border-b border-zinc-200/90">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <a href="#sample" className="inline-flex items-center gap-2.5 group">
            <img
              src="/logo.png"
              alt="Vaultzet"
              width={30}
              height={30}
              className="w-7 h-7 rounded-md object-contain"
            />
            <span className="font-display font-extrabold text-[17px] tracking-tight text-zinc-950">
              Vaultzet
            </span>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[10.5px] font-extrabold uppercase tracking-wider text-red-700">
              3D Skill v3.0
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-bold text-zinc-600" aria-label="Page sections">
            <a href="#shorts" className="hover:text-zinc-950 transition-colors">
              Live Previews
            </a>
            <a href="#how" className="hover:text-zinc-950 transition-colors">
              How it works
            </a>
            <a href="#buy" className="hover:text-zinc-950 transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-zinc-950 transition-colors">
              FAQ
            </a>
          </nav>

          <button
            type="button"
            onClick={handleCheckout}
            className="vz-btn-red px-4 sm:px-5 py-2 text-[12.5px] sm:text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Get Skill</span>
            <span className="line-through text-red-200 font-medium text-[11px]">{regularPriceText}</span>
            <span className="font-extrabold">{salePriceText}</span>
          </button>
        </div>
      </header>

      <main>
        {/* ================================================================
            SECTION 1: VAULTZET 2-COLUMN EDITORIAL HERO + INTERACTIVE PHONE (WITH SOUND ON PLAY)
        ================================================================ */}
        <section id="sample" className="py-10 sm:py-14 lg:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Vaultzet Editorial Copy, App Badges & Primary CTA */}
              <div className="lg:col-span-7 text-center lg:text-left space-y-5">
                {/* Rotating Pain Pill */}
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-zinc-200 shadow-xs text-[13px] font-bold text-zinc-700">
                  <span className="w-5 h-5 rounded-full bg-red-100 text-red-600 inline-flex items-center justify-center">
                    <X className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>
                    No more{' '}
                    <span className={`vz3d-rot ${painCut ? 'cut' : ''} ${painOut ? 'out' : ''}`}>
                      {ROTATING_PAINS[painIdx]}
                    </span>
                  </span>
                </div>

                {/* Main Headline */}
                <h1 className="font-display font-extrabold text-[34px] sm:text-[46px] lg:text-[54px] leading-[1.06] tracking-[-0.03em] text-zinc-950">
                  3D Explainer Video Skill for{' '}
                  <span className="text-red-600">Claude</span>,{' '}
                  <span className="text-red-600">ChatGPT</span> or{' '}
                  <span className="text-red-600">Antigravity</span>
                </h1>

                {/* Subheadline */}
                <p className="text-[16px] sm:text-[18px] text-zinc-600 font-medium max-w-xl mx-auto lg:mx-0 leading-relaxed">
                  Type a topic. Get a Full HD 60fps 3D Short for your{' '}
                  <strong className="text-zinc-950 font-extrabold">YouTube</strong> channel.
                </p>

                {/* NO AI Video Model Badge + 3 App Compatibility Chips */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-zinc-950 text-white text-[12.5px] font-extrabold tracking-tight shadow-xs">
                    <span className="px-1.5 py-0.5 rounded bg-red-600 text-[10px] font-black uppercase">
                      NO
                    </span>
                    <span>AI Video Model Required</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-[12px] font-bold text-zinc-800">
                    <Sparkles className="w-3.5 h-3.5 text-red-600" />
                    <span>Works on Claude, ChatGPT &amp; Antigravity</span>
                  </span>
                </div>

                {/* Primary CTA Row */}
                <div className="pt-1 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                  <button
                    type="button"
                    onClick={handleCheckout}
                    className="vz-btn-red w-full sm:w-auto px-7 py-4 text-[15px] sm:text-[16px] inline-flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <span>Get 3D Tech Explainer</span>
                    <span className="line-through text-red-200 font-medium text-[13px]">
                      {regularPriceText}
                    </span>
                    <span className="font-black text-white">{salePriceText}</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>

                  <a
                    href="#shorts"
                    className="vz-btn-outline w-full sm:w-auto px-6 py-4 text-[14px] inline-flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 text-red-600 fill-red-600" />
                    <span>Watch Live Samples</span>
                  </a>
                </div>

                <p className="text-[12.5px] font-semibold text-zinc-500">
                  Works on PC and mobile · Pay once · Instant download &amp; email delivery
                </p>

                {/* 4 Crisp Feature Mini-Cards (Vaultzet Grid Style) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 max-w-xl mx-auto lg:mx-0">
                  {[
                    { icon: Captions, label: 'Auto captions' },
                    { icon: Music, label: 'Sound effects' },
                    { icon: Video, label: 'Camera moves' },
                    { icon: Clapperboard, label: 'Full HD · 60 fps' },
                  ].map((feat) => {
                    const Icon = feat.icon;
                    return (
                      <div
                        key={feat.label}
                        className="bg-white border border-zinc-200 rounded-xl px-3 py-2.5 flex items-center justify-center lg:justify-start gap-2 shadow-xs"
                      >
                        <span className="w-7 h-7 rounded-lg bg-red-50 text-red-600 inline-flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-[12px] font-bold text-zinc-900 leading-tight">
                          {feat.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Interactive Phone Player (All 7 Shorts — Tap for Full Sound) */}
              <div className="lg:col-span-5 flex flex-col items-center" ref={heroWrapRef}>
                <div className="relative w-[256px] sm:w-[276px] rounded-[36px] p-2.5 bg-zinc-950 shadow-[0_28px_60px_rgba(24,24,27,0.24)] border-[3px] border-zinc-800">
                  {/* Top Notch */}
                  <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 w-20 h-4 rounded-full bg-black/80 pointer-events-none" />

                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`Play with sound: ${currentHero.title}`}
                    onClick={() => openLightbox(currentHero.key)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openLightbox(currentHero.key);
                      }
                    }}
                    className="relative aspect-[9/16] w-full rounded-[27px] overflow-hidden bg-black cursor-pointer group"
                  >
                    <img
                      src={`${MEDIA_BASE}/${currentHero.key}-m.webp`}
                      alt={currentHero.title}
                      width={540}
                      height={960}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <video
                      ref={heroVidRef}
                      muted
                      playsInline
                      preload="none"
                      onPlaying={() => setHeroPlaying(true)}
                      onTimeUpdate={(e) => {
                        const el = e.currentTarget;
                        if (el.duration) {
                          setHeroProgress(Math.min(1, el.currentTime / el.duration));
                        }
                      }}
                      onEnded={() => {
                        if (heroVisibleRef.current && !isLightboxOpenRef.current) {
                          setHeroIdx((prev) => (prev + 1) % ALL_SHORTS.length);
                        }
                      }}
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                        heroPlaying ? 'opacity-100' : 'opacity-0'
                      }`}
                    />

                    {/* Story Progress Segments */}
                    <div className="absolute top-2.5 left-3 right-3 z-10 flex gap-1" aria-hidden="true">
                      {ALL_SHORTS.map((s, k) => (
                        <div key={s.key} className="h-[2.5px] flex-1 rounded-full bg-white/30 overflow-hidden">
                          <div
                            className="h-full bg-white origin-left"
                            style={{
                              transform: `scaleX(${
                                k < heroIdx ? 1 : k === heroIdx ? heroProgress : 0
                              })`,
                            }}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Tap for Sound Pill */}
                    <div className="absolute top-8 right-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white text-[11px] font-bold group-hover:bg-red-600 transition-colors">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Tap for sound</span>
                    </div>

                    {/* Center Subtle Play Pulse on Hover */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-12 h-12 rounded-full bg-black/45 backdrop-blur-sm border border-white/30 text-white flex items-center justify-center opacity-85 group-hover:opacity-100 group-hover:scale-110 group-hover:bg-red-600 group-hover:border-red-400 transition-all shadow-lg">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>

                    {/* Bottom Shorts Metadata Overlay */}
                    <div className="absolute inset-x-0 bottom-0 p-3.5 pt-12 bg-gradient-to-t from-black/90 via-black/45 to-transparent text-white">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="w-5 h-5 rounded-full bg-gradient-to-tr from-red-600 to-rose-400 inline-block shrink-0" />
                        <span className="text-[11px] font-bold text-white/95">@yourchannel</span>
                        <span className="px-2 py-0.5 rounded-full bg-white text-zinc-950 text-[9.5px] font-extrabold">
                          Subscribe
                        </span>
                      </div>
                      <p className="text-[12.5px] font-extrabold leading-snug line-clamp-2">
                        {currentHero.title}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 7 Thumbnail Switcher Pills */}
                <div className="mt-4 flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap max-w-[360px]">
                  {ALL_SHORTS.map((s, idx) => (
                    <button
                      key={s.key}
                      type="button"
                      aria-label={`Show: ${s.title}`}
                      aria-pressed={idx === heroIdx}
                      onClick={() => setHeroIdx(idx)}
                      className={`relative w-10 h-14 sm:w-11 sm:h-16 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        idx === heroIdx
                          ? 'border-red-600 scale-105 shadow-md shadow-red-600/25'
                          : 'border-zinc-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={`${MEDIA_BASE}/${s.key}-m.webp`}
                        alt={s.title}
                        width={540}
                        height={960}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11.5px] font-bold text-zinc-500 text-center">
                  7 Shorts made with this skill · tap the phone to play with sound
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 2: SEAMLESS 6-VIDEO CONTINUOUS SILENT PREVIEW WALL
            - Desktop (PC): 6 flush columns side-by-side edge-to-edge + cinematic bottom overlay
            - Mobile: 3 top + 3 bottom flush 3x2 grid (zero gap, continuously looping silently)
        ================================================================ */}
        <section
          ref={wallSectionRef}
          id="shorts"
          aria-label="6 Continuous Silent 3D Explainer Previews"
          className="relative w-full bg-[#070709] text-white border-y border-zinc-800 overflow-hidden select-none scroll-mt-14"
        >
          {/* Mobile Compact Header Above Flush 3x2 Video Wall */}
          <div className="md:hidden px-4 pt-5 pb-3.5 text-center space-y-1 bg-[#070709]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-600/20 border border-red-500/35 text-red-400 text-[10px] font-extrabold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              Made with 3D Tech Explainer
            </span>
            <h2 className="font-display font-extrabold text-[24px] leading-tight tracking-tight text-white">
              Watch what it <span className="text-red-500">makes.</span>
            </h2>
            <p className="text-[12px] text-zinc-400 font-medium">
              6 Full HD 60fps 3D Shorts running live — zero editing, zero AI video model.
            </p>
          </div>

          {/* Seamless Flush Mosaic Container:
              Mobile: 3 columns x 2 rows (3 uper + 3 neeche, gap-0, aapas mein chipke hue!)
              Desktop: 6 columns x 1 row full-bleed cinematic strip */}
          <div className="relative w-full md:min-h-[580px] lg:min-h-[640px] md:flex md:flex-col md:justify-end">
            <div className="grid grid-cols-3 md:grid-cols-6 gap-0 bg-[#070709] md:absolute md:inset-0">
              {WALL_SIX_SHORTS.map((clip, idx) => (
                <div
                  key={clip.key}
                  className="relative w-full aspect-[9/14] md:aspect-auto md:h-full overflow-hidden bg-zinc-950 border-[0.5px] border-black/80"
                >
                  <video
                    ref={(el) => {
                      wallVidRefs.current[idx] = el;
                    }}
                    src={`${MEDIA_BASE}/${clip.key}-loop.mp4`}
                    poster={`${MEDIA_BASE}/${clip.key}-m.webp`}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    className="w-full h-full object-cover scale-[1.01]"
                  />
                  {/* Subtle bottom shade on mobile tiles for polish */}
                  <div
                    aria-hidden="true"
                    className="md:hidden pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/75 to-transparent"
                  />
                  <span className="md:hidden pointer-events-none absolute bottom-1.5 left-1.5 right-1.5 text-[9.5px] font-bold text-white/90 truncate drop-shadow">
                    {clip.title}
                  </span>
                </div>
              ))}
            </div>

            {/* Desktop Cinematic Bottom Vignette & Editorial Overlay (matches GTA 6 screenshot) */}
            <div
              aria-hidden="true"
              className="hidden md:block pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070709] via-[#070709]/65 via-[30%] to-transparent to-[68%]"
            />
            <div
              aria-hidden="true"
              className="hidden md:block pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(7,7,9,0.78)_0%,rgba(7,7,9,0.28)_42%,transparent_70%)]"
            />

            <div className="hidden md:block relative z-10 w-full max-w-[1260px] mx-auto px-8 lg:px-12 pb-10 lg:pb-12 pt-44">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
                <div className="max-w-[640px]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-extrabold uppercase tracking-wider text-red-400 mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    Made with 3D Tech Explainer
                  </span>
                  <h2 className="font-display font-extrabold text-white text-[42px] lg:text-[52px] leading-[1.03] tracking-[-0.03em] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
                    Realistic 3D Shorts, straight
                    <br />
                    out of your AI chat.
                  </h2>
                  <p className="mt-3 text-[15px] text-white/80 leading-relaxed max-w-[48ch] drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
                    Type a topic in Claude, ChatGPT or Antigravity. It builds the 3D scene,
                    camera moves, captions and sound effects — no Blender, no editor, no watermark.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleCheckout}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-zinc-100 active:scale-[0.98] text-zinc-950 px-6 py-3 text-[14.5px] font-bold shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
                    >
                      <span>Get the skill</span>
                      <span className="text-red-600 font-black tabular-nums">{salePriceText}</span>
                    </button>
                    <a
                      href="#sample"
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-white/10 hover:bg-white/18 backdrop-blur-md text-white border border-white/20 px-6 py-3 text-[14px] font-semibold transition-all"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Play with sound above</span>
                    </a>
                  </div>
                </div>

                {/* Desktop Bottom-Right 4-Box Countdown */}
                <div className="shrink-0 flex flex-col items-start lg:items-end">
                  <p className="text-[13px] text-white/80 font-medium mb-2.5 drop-shadow">
                    Launch price. It is {regularPriceText} afterwards.
                  </p>
                  <div className="flex items-center gap-2">
                    {timerBlocks.map((block) => (
                      <div
                        key={block.unit}
                        className="w-[62px] py-2.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-center shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                      >
                        <span className="block font-display text-[22px] font-bold text-white leading-none tabular-nums">
                          {block.value}
                        </span>
                        <span className="block text-[10.5px] text-white/60 font-medium mt-1.5 leading-none">
                          {block.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Compact Action Footer Below Flush 3x2 Mosaic */}
          <div className="md:hidden px-4 py-4 bg-[#070709] border-t border-white/10 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-zinc-400 font-semibold">Launch price ends in</p>
              <p className="font-mono text-[13px] font-extrabold text-white tabular-nums">{cd.text}</p>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="px-4 py-2.5 rounded-full bg-white text-zinc-950 text-[12.5px] font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
            >
              <span>Get Skill</span>
              <span className="text-red-600 font-black">{salePriceText}</span>
            </button>
          </div>
        </section>

        {/* ================================================================
            SECTION 3: PROBLEM → SOLUTION WORKFLOW (VAULTZET EDITORIAL CARDS)
        ================================================================ */}
        <section id="why" className="py-14 sm:py-18">
          <div className="max-w-[1100px] mx-auto px-4 sm:px-6 space-y-12">
            {/* Problem Card */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-10 shadow-sm text-center space-y-5">
              <span className="inline-block px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-extrabold uppercase tracking-wider">
                The Problem
              </span>
              <h2 className="font-display font-extrabold text-[28px] sm:text-[40px] tracking-tight text-zinc-950 leading-tight">
                One YouTube Short. <span className="text-red-600">Six jobs.</span>
              </h2>
              <ul className="flex flex-wrap items-center justify-center gap-2.5 pt-1 max-w-2xl mx-auto">
                {SIX_JOBS.map((job) => (
                  <li
                    key={job}
                    className={`px-4 py-2 rounded-xl border text-[13.5px] font-bold transition-all ${
                      jobsStruck
                        ? 'bg-zinc-50 border-zinc-200 vz3d-job-struck'
                        : 'bg-white border-zinc-300 text-zinc-800'
                    }`}
                  >
                    {job}
                  </li>
                ))}
              </ul>
              <p className="text-[14px] sm:text-[15px] text-zinc-600 font-medium">
                That’s why most faceless channels stop posting.
              </p>
            </div>

            {/* The Fix: Live Prompt -> 3D Video Pipeline */}
            <div id="how" className="scroll-mt-20 space-y-6">
              <div className="text-center space-y-2">
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold uppercase tracking-wider">
                  The Fix
                </span>
                <h2
                  ref={fixHeadingRef}
                  className="font-display font-extrabold text-[28px] sm:text-[42px] tracking-tight text-zinc-950"
                >
                  Now it’s <span className="text-red-600">one message.</span>
                </h2>
              </div>

              {/* Vaultzet Dark Interactive Pipeline Card */}
              <div
                ref={demoWrapRef}
                className="bg-zinc-950 text-white rounded-3xl p-5 sm:p-8 border border-zinc-800 shadow-[0_24px_60px_rgba(24,24,27,0.16)]"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  {/* Step 1: Chat Prompt Box */}
                  <div className="md:col-span-5 rounded-2xl bg-zinc-900 border border-zinc-800 p-4 sm:p-5 space-y-2.5 min-h-[126px]">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      <span>You type in Claude / ChatGPT / Antigravity</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                    <p className="text-[14.5px] sm:text-[15.5px] font-semibold text-white leading-relaxed min-h-[48px]">
                      <span>{demoTyped}</span>
                      <span className="vz3d-caret" aria-hidden="true" />
                    </p>
                  </div>

                  {/* Step 2: Skill Engine Status */}
                  <div className="md:col-span-3 flex flex-col items-center justify-center text-center gap-2 py-2">
                    <div
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-[12.5px] font-extrabold transition-colors ${
                        demoPhase === 's-done'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-red-500/15 border-red-500/40 text-red-300'
                      }`}
                    >
                      {demoPhase === 's-work' ? (
                        <span className="vz3d-ring" aria-hidden="true" />
                      ) : demoPhase === 's-done' ? (
                        <Check className="w-4 h-4 stroke-[3]" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>Vaultzet 3D Skill</span>
                    </div>
                    <p className="text-[12px] font-semibold text-zinc-400">{demoStat}</p>
                  </div>

                  {/* Step 3: Rendered Output Short (Click to Play With Sound) */}
                  <div className="md:col-span-4 flex flex-col items-center">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Play rendered Short with sound"
                      onClick={() => openLightbox(currentDemo.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openLightbox(currentDemo.key);
                        }
                      }}
                      className={`relative w-[150px] sm:w-[168px] aspect-[9/16] rounded-2xl overflow-hidden border-2 cursor-pointer group transition-all ${
                        demoPhase === 's-done'
                          ? 'border-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.28)]'
                          : 'border-zinc-700 opacity-70'
                      }`}
                    >
                      <img
                        src={`${MEDIA_BASE}/${currentDemo.key}-m.webp`}
                        alt={currentDemo.topic}
                        width={540}
                        height={960}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <video
                        ref={demoVidRef}
                        muted
                        loop
                        playsInline
                        preload="none"
                        onPlaying={() => setDemoVidPlaying(true)}
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                          demoVidPlaying && demoPhase === 's-done' ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition-colors">
                        <span className="w-10 h-10 rounded-full bg-black/60 border border-white/30 text-white flex items-center justify-center group-hover:bg-red-600 transition-colors">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </span>
                      </div>
                    </div>
                    <span className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-400">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Ready for YouTube</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* 8 Feature Bento Tiles (Vaultzet Cards) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {FEATURE_TILES.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <div
                      key={tile.label}
                      className="vz-card p-4 flex items-center gap-3"
                    >
                      <span className="w-9 h-9 rounded-lg bg-red-50 text-red-600 border border-red-100 inline-flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-[13.5px] font-extrabold text-zinc-900">
                        {tile.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-center text-[13.5px] font-semibold text-zinc-500">
                …and more. You only pick the topic.
              </p>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 4: VAULTZET PRICING & OFFER CARD
        ================================================================ */}
        <section id="buy" className="py-12 sm:py-16 scroll-mt-16">
          <div className="max-w-[1040px] mx-auto px-4 sm:px-6">
            <div className="bg-white border border-zinc-200 border-t-4 border-t-red-600 rounded-3xl shadow-[0_20px_50px_rgba(24,24,27,0.08)] overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Column: What You Get + You Need */}
                <div className="lg:col-span-7 p-6 sm:p-9 space-y-6">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-50 border border-red-200 text-red-700 text-[11px] font-extrabold uppercase tracking-wider">
                      Version 3.0 · One-Time Purchase
                    </span>
                    <h2 className="mt-2 font-display font-extrabold text-[28px] sm:text-[34px] text-zinc-950 tracking-tight">
                      3D Tech Explainer Skill
                    </h2>
                    <p className="text-[14px] text-zinc-600 font-medium mt-1">
                      Works on Claude, ChatGPT &amp; Antigravity — PC and Mobile.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-zinc-100">
                    <div className="space-y-3">
                      <h3 className="text-[12px] font-black uppercase tracking-wider text-zinc-950">
                        You get
                      </h3>
                      <ul className="space-y-2.5 text-[13.5px] font-semibold text-zinc-700">
                        {[
                          'The 3D Tech Explainer skill with an easy installer',
                          'START HERE guide and 17 ready prompts',
                          'Free updates',
                          'Commercial use, no watermark',
                          'Instant download, plus the link by email',
                        ].map((point) => (
                          <li key={point} className="flex items-start gap-2">
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-[12px] font-black uppercase tracking-wider text-zinc-950">
                        You need
                      </h3>
                      <ul className="space-y-2.5 text-[13.5px] font-semibold text-zinc-700">
                        {['A PC or a phone', 'Internet'].map((point) => (
                          <li key={point} className="flex items-start gap-2">
                            <span className="w-5 h-5 rounded-full bg-zinc-100 text-zinc-700 inline-flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[12px] text-zinc-600 leading-relaxed">
                        <strong className="text-zinc-900">One licence = one person.</strong> No
                        resale or sharing: every copy carries the buyer’s name and its own licence
                        ID. The videos you make are yours to post and monetise.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Price Box + Countdown + Checkout CTA */}
                <div className="lg:col-span-5 bg-zinc-950 text-white p-6 sm:p-9 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12px] font-extrabold uppercase tracking-wider text-red-400">
                        Launch Offer
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-extrabold">
                        SAVE 50%
                      </span>
                    </div>

                    <div className="flex items-baseline gap-3">
                      <span className="font-display font-black text-[44px] leading-none text-white tabular-nums">
                        {salePriceText}
                      </span>
                      <span className="text-[20px] text-zinc-500 line-through font-bold tabular-nums">
                        {regularPriceText}
                      </span>
                      <span className="text-[12px] text-zinc-400 font-semibold">one-time</span>
                    </div>

                    {/* 4-Box Countdown */}
                    <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
                      <p className="text-[11.5px] font-bold text-red-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        <span>Launch price ends in</span>
                      </p>
                      <div className="grid grid-cols-4 gap-2">
                        {timerBlocks.map((b) => (
                          <div
                            key={b.unit}
                            className="rounded-xl bg-black/70 border border-zinc-800 py-2 text-center"
                          >
                            <span className="block font-display text-[19px] font-extrabold text-white tabular-nums leading-none">
                              {b.value}
                            </span>
                            <span className="block text-[10px] text-zinc-400 mt-1">{b.unit}</span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Then {regularPriceText}. The same countdown for everyone.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={handleCheckout}
                      className="vz-btn-red w-full py-4 px-5 text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4 stroke-[2.5]" />
                      <span>
                        Get 3D Tech Explainer · {salePriceText}
                      </span>
                    </button>

                    <div className="space-y-1.5 text-center text-[11.5px] text-zinc-400 font-medium">
                      <p className="inline-flex items-center justify-center gap-1.5 text-zinc-300 font-semibold">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        <span>UPI · Cards · Netbanking · Wallets · Cashfree</span>
                      </p>
                      <p>Instant download unlocked on screen &amp; sent to your email</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 5: FAQ ACCORDION (VAULTZET CLEAN CARDS)
        ================================================================ */}
        <section id="faq" className="py-12 sm:py-16 scroll-mt-16">
          <div className="max-w-[960px] mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center space-y-2">
              <span className="vz-eyebrow">FAQ</span>
              <h2 className="font-display font-extrabold text-[28px] sm:text-[38px] text-zinc-950 tracking-tight">
                Quick <span className="text-red-600">answers</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  className="vz3d-faq bg-white border border-zinc-200 rounded-xl p-4 sm:p-5 shadow-xs transition-colors open:border-red-300"
                >
                  <summary className="flex items-center justify-between gap-3 cursor-pointer list-none font-bold text-[14px] text-zinc-950">
                    <span>{item.q}</span>
                    <span className="vz3d-faq-plus w-6 h-6 rounded-full border border-zinc-200 bg-zinc-50 text-zinc-700 inline-flex items-center justify-center shrink-0 transition-all">
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  </summary>
                  <p className="mt-3 pt-3 border-t border-zinc-100 text-[13.5px] text-zinc-600 leading-relaxed font-medium">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 6: FINAL CONVERSION BANNER
        ================================================================ */}
        <section className="py-10 sm:py-14 pb-20">
          <div className="max-w-[960px] mx-auto px-4 sm:px-6">
            <div className="rounded-3xl bg-zinc-950 text-white p-8 sm:p-12 text-center space-y-5 border border-zinc-800 shadow-[0_24px_60px_rgba(24,24,27,0.18)]">
              <h2 className="font-display font-extrabold text-[28px] sm:text-[40px] leading-tight tracking-tight">
                Your YouTube channel is{' '}
                <span className="text-red-500">one message away.</span>
              </h2>
              <p className="text-[14px] sm:text-[15px] text-zinc-400 max-w-lg mx-auto">
                Start creating Full HD 60fps 3D explainer Shorts with Claude, ChatGPT or
                Antigravity today.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="vz-btn-red px-8 py-4 text-[15.5px] inline-flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <span>Get 3D Tech Explainer</span>
                  <span className="line-through text-red-200 font-medium text-[13px]">
                    {regularPriceText}
                  </span>
                  <span className="font-black">{salePriceText}</span>
                </button>
              </div>
              <p className="text-[12.5px] text-zinc-400 font-semibold">
                Launch price ends in <strong className="text-white font-mono">{cd.text}</strong> ·
                then {regularPriceText}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Dedicated Minimal Vaultzet Dark Footer (No Store Footer) */}
      <footer className="bg-zinc-950 text-zinc-300 border-t border-zinc-800 pb-24 md:pb-12">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <a href="#sample" className="inline-flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Vaultzet"
                width={28}
                height={28}
                className="w-7 h-7 rounded-md object-contain"
              />
              <span className="font-display font-extrabold text-[18px] text-white">Vaultzet</span>
            </a>
            <p className="text-[13px] text-zinc-400 leading-relaxed max-w-sm">
              AI video skills: 3D explainer Shorts for faceless YouTube channels, made by simply
              asking Claude, ChatGPT or Antigravity.
            </p>
            <p className="text-[12px] text-zinc-500">
              Secure payments by Cashfree · UPI · Cards · Netbanking · Wallets
            </p>
          </div>

          <nav className="md:col-span-2 space-y-2 text-[13px]" aria-label="Product">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-white mb-2">
              Product
            </p>
            <a href="#sample" className="block hover:text-white transition-colors">
              Videos
            </a>
            <a href="#how" className="block hover:text-white transition-colors">
              How it works
            </a>
            <a href="#buy" className="block hover:text-white transition-colors">
              Price
            </a>
            <a href="#faq" className="block hover:text-white transition-colors">
              FAQ
            </a>
            <Link href="/shop" prefetch={false} className="block hover:text-white transition-colors">
              All Store Products
            </Link>
          </nav>

          <nav className="md:col-span-2 space-y-2 text-[13px]" aria-label="Policies">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-white mb-2">
              Policies
            </p>
            <Link href="/terms-and-conditions" prefetch={false} className="block hover:text-white transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy-policy" prefetch={false} className="block hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/refund-policy" prefetch={false} className="block hover:text-white transition-colors">
              Refunds &amp; Cancellations
            </Link>
            <Link href="/my-order" prefetch={false} className="block hover:text-white transition-colors">
              My Orders &amp; Delivery
            </Link>
          </nav>

          <div className="md:col-span-3 space-y-2 text-[13px]">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-white mb-2">
              Contact Us
            </p>
            <a
              href="mailto:support@vaultzet.shop"
              className="inline-flex items-center gap-1.5 text-white font-bold hover:text-red-400 transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-red-500" />
              <span>support@vaultzet.shop</span>
            </a>
            <p className="text-[12px] text-zinc-400">Monday to Saturday, 10 am to 7 pm IST</p>
            <Link href="/contact-us" prefetch={false} className="inline-block text-red-400 hover:underline font-semibold">
              Contact page →
            </Link>
          </div>
        </div>

        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-6 border-t border-zinc-800/90 space-y-2 text-[11.5px] text-zinc-500">
          <p>Vaultzet Store · India · support@vaultzet.shop · © 2026 Vaultzet Store. All rights reserved.</p>
          <p className="text-[11px] text-zinc-600 leading-relaxed">
            Vaultzet 3D Tech Explainer is an independent product. It is not affiliated with,
            endorsed by or sponsored by Google, YouTube, OpenAI or Anthropic. Their names are used
            only to describe where the videos are posted and where the skill runs. YouTube and
            Antigravity are trademarks of Google LLC; ChatGPT and Codex are trademarks of OpenAI;
            Claude is a trademark of Anthropic.
          </p>
        </div>
      </footer>

      {/* Sticky Mobile Bottom CTA Bar */}
      <div
        className={`fixed bottom-0 inset-x-0 z-40 md:hidden bg-zinc-950/95 backdrop-blur-md border-t border-zinc-800 px-4 py-3 flex items-center justify-between gap-3 transition-transform duration-300 ${
          showBar ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div>
          <p className="text-[10.5px] text-zinc-400 font-semibold">Launch price ends in</p>
          <p className="font-mono text-[13px] font-extrabold text-white tabular-nums">{cd.text}</p>
        </div>
        <button
          type="button"
          onClick={handleCheckout}
          className="vz-btn-red px-5 py-2.5 text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>Get it</span>
          <span className="line-through text-red-200 text-[11px]">{regularPriceText}</span>
          <span className="font-black">{salePriceText}</span>
        </button>
      </div>

      {/* Full-Screen Video Lightbox WITH AUDIO (for Hero Phone & Live Demo) */}
      {lightboxKey && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="3D Tech Explainer video preview with sound"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLightbox();
          }}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-[380px] flex flex-col items-center gap-4">
            <button
              type="button"
              aria-label="Close video"
              onClick={closeLightbox}
              className="absolute -top-3 -right-3 z-10 w-10 h-10 rounded-full bg-zinc-900 hover:bg-red-600 text-white border border-white/20 flex items-center justify-center shadow-lg cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <video
              ref={lightboxVidRef}
              playsInline
              controls
              poster={`${MEDIA_BASE}/${lightboxKey}-m.webp`}
              className="w-full aspect-[9/16] max-h-[78vh] rounded-2xl bg-black border border-white/15 shadow-2xl object-contain"
            />
            <button
              type="button"
              onClick={handleCheckout}
              className="vz-btn-red w-full py-3.5 px-6 text-[14.5px] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Get 3D Tech Explainer</span>
              <span className="line-through text-red-200 text-[12px]">{regularPriceText}</span>
              <span className="font-black">{salePriceText}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
