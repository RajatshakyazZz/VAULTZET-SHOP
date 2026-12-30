'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { Inter, Outfit } from 'next/font/google';
import { useCart } from '@/context/CartContext';
import { track } from '@/lib/analytics';
import { fetchCustomProductBySlug } from '@/lib/customProducts';
import { BundleProduct } from '@/types';
import './ot3.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['700', '800'],
  variable: '--font-outfit',
  display: 'swap',
});

interface SampleShort {
  key: string;
  title: string;
  duration: string;
}

const ALL_SHORTS: SampleShort[] = [
  { key: 'ship-of-theseus', title: 'The Ship of Theseus Paradox explained in 3D', duration: '0:18' },
  { key: 'bullet-train', title: 'How does a 320 km/h Bullet Train work?', duration: '2:32' },
  { key: 'hydro-dam', title: 'What does it take to charge your phone?', duration: '1:14' },
  { key: 'elevator', title: 'How does an elevator find your floor?', duration: '1:07' },
  { key: 'taipei-101', title: 'Why does Taipei 101 sway?', duration: '0:46' },
  { key: 'camera', title: 'How does a phone steady your video?', duration: '0:39' },
  { key: 'laptop', title: 'How does a laptop fit together?', duration: '0:33' },
];

const DEMO_ITEMS: Array<{ key: string; topic: string }> = [
  { key: 'bullet-train', topic: 'How does a 320 km/h Bullet Train work?' },
  { key: 'hydro-dam', topic: 'What does it take to charge your phone?' },
  { key: 'taipei-101', topic: 'Why does Taipei 101 sway?' },
];

const MID_SHORTS: SampleShort[] = [
  ALL_SHORTS[0], // airplane
  ALL_SHORTS[3], // elevator
  ALL_SHORTS[5], // camera
  ALL_SHORTS[6], // laptop
];

const ROTATING_PAINS = [
  'editing for hours',
  'boring stock clips',
  'paying an editor',
  'skipped uploads',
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
    a: 'Email support@vaultzet.shop or tap the WhatsApp button on this page.',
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

  // Scroll UI flags
  const [pastTop, setPastTop] = useState(false);
  const [showBar, setShowBar] = useState(false);

  // Rotating "No more ___" state
  const [painIdx, setPainIdx] = useState(0);
  const [painCut, setPainCut] = useState(false);
  const [painOut, setPainOut] = useState(false);

  // Hero phone player state
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPlaying, setHeroPlaying] = useState(false);
  const [heroProgress, setHeroProgress] = useState(0);
  const heroWrapRef = useRef<HTMLDivElement | null>(null);
  const heroVidRef = useRef<HTMLVideoElement | null>(null);
  const heroVisibleRef = useRef(false);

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

  // Mid-page 4 shorts refs & playing state
  const midCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const midVidRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const midVisibleRef = useRef<boolean[]>([false, false, false, false]);
  const [midPlaying, setMidPlaying] = useState<boolean[]>([false, false, false, false]);

  // Lightbox (full video with sound)
  const [lightboxKey, setLightboxKey] = useState<string | null>(null);
  const lightboxVidRef = useRef<HTMLVideoElement | null>(null);
  const isLightboxOpenRef = useRef(false);

  useEffect(() => {
    setLiveProduct(product);
  }, [product]);

  // Refresh live Firestore overrides (e.g. price / Drive link updated from Admin Panel)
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

  // Remove global body mobile bottom padding while standalone page is mounted (avoids white strip below dark footer)
  useEffect(() => {
    const prevPaddingBottom = document.body.style.paddingBottom;
    document.body.style.paddingBottom = '0px';
    return () => {
      document.body.style.paddingBottom = prevPaddingBottom;
    };
  }, []);

  // Track ViewContent once (skip when ProductDetailClient already tracked view_item)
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
    midVidRefs.current.forEach((v) => v?.pause());
  }, []);

  const resumeVisibleLoops = useCallback(() => {
    if (isLightboxOpenRef.current) return;
    if (heroVisibleRef.current && heroVidRef.current?.getAttribute('src')) {
      heroVidRef.current.play().catch(() => {});
    }
    if (demoVisibleRef.current && demoVidRef.current?.getAttribute('src')) {
      demoVidRef.current.play().catch(() => {});
    }
    midVidRefs.current.forEach((v, idx) => {
      if (midVisibleRef.current[idx] && v?.getAttribute('src')) {
        v.play().catch(() => {});
      }
    });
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

  // Play lightbox video with sound when opened, lock body scroll, Escape closes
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

  // Scroll listener for sticky top countdown & mobile bottom bar
  useEffect(() => {
    const onScroll = () => {
      setPastTop(window.scrollY > 60);
      setShowBar(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Launch offer countdown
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

  // "No more ___" rotating pain word animation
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

  // Hero phone auto-play observer & source syncing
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
      { threshold: 0.3 }
    );

    obs.observe(node);
    return () => obs.disconnect();
  }, [heroIdx]);

  // Switch hero video whenever heroIdx changes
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

  // Cross out the 6 jobs when "Now it's one message." enters viewport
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
      { threshold: 0.6 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Typing -> Building -> Video Ready demo loop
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
          }, 2400);
        }, 600);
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
      { threshold: 0.35 }
    );

    obs.observe(wrap);
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      obs.disconnect();
    };
  }, []);

  // Mid-page 4 silent preview cards observer
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observers: IntersectionObserver[] = [];

    midCardRefs.current.forEach((card, idx) => {
      if (!card) return;
      const obs = new IntersectionObserver(
        (entries) => {
          const seen = entries.some((e) => e.isIntersecting);
          midVisibleRef.current[idx] = seen;
          const v = midVidRefs.current[idx];
          if (!v) return;
          if (!seen) {
            v.pause();
            return;
          }
          if (!v.getAttribute('src')) {
            v.src = `${MEDIA_BASE}/${MID_SHORTS[idx].key}-loop.mp4`;
          }
          if (!isLightboxOpenRef.current) {
            v.play().catch(() => {});
          }
        },
        { threshold: 0.35 }
      );
      obs.observe(card);
      observers.push(obs);
    });

    return () => {
      observers.forEach((o) => o.disconnect());
    };
  }, []);

  const currentHero = ALL_SHORTS[heroIdx];
  const currentDemo = DEMO_ITEMS[demoItemIdx];

  return (
    <div className={`ot3-page ${inter.variable} ${outfit.variable} ${pastTop ? 'past' : ''}`}>
      {/* Inline SVG Sprite Symbols */}
      <svg className="defs" width="0" height="0" aria-hidden="true">
        <symbol id="ot3-i-cc" viewBox="0 0 24 24">
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <path d="M7 11h4M14 11h3M7 15h7" />
        </symbol>
        <symbol id="ot3-i-snd" viewBox="0 0 24 24">
          <path d="M4 10v4h3l5 4V6L7 10H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
        </symbol>
        <symbol id="ot3-i-cam" viewBox="0 0 24 24">
          <rect x="3" y="7" width="12" height="10" rx="2.5" />
          <path d="M15 11l6-3v8l-6-3" />
        </symbol>
        <symbol id="ot3-i-cube" viewBox="0 0 24 24">
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9" />
        </symbol>
        <symbol id="ot3-i-hd" viewBox="0 0 24 24">
          <rect x="3" y="6" width="18" height="12" rx="3" />
          <path d="M7 9.5v5M7 12h3M10 9.5v5M13.5 9.5v5H15a2.5 2.5 0 0 0 0-5h-1.5z" />
        </symbol>
        <symbol id="ot3-i-clock" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </symbol>
        <symbol id="ot3-i-bolt" viewBox="0 0 24 24">
          <path d="M13 3L5 13h6l-1 8 8-10h-6l1-8z" />
        </symbol>
        <symbol id="ot3-i-dev" viewBox="0 0 24 24">
          <rect x="2" y="5" width="14" height="10" rx="2" />
          <path d="M6 19h6M9 15v4" />
          <rect x="17.5" y="9" width="4.5" height="10" rx="1.5" />
        </symbol>
        <symbol id="ot3-i-like" viewBox="0 0 24 24">
          <path d="M7 11v9H4v-9h3zM7 11l4-7c1.5 0 2.5 1 2.5 2.5V10H18a2 2 0 0 1 2 2.4l-1.2 6a2 2 0 0 1-2 1.6H7" />
        </symbol>
        <symbol id="ot3-i-msg" viewBox="0 0 24 24">
          <path d="M4 5h16v11H9l-5 4V5z" />
        </symbol>
        <symbol id="ot3-i-share" viewBox="0 0 24 24">
          <path d="M13 5l7 7-7 7v-4c-5 0-8 1.5-10 5 0-7 4-11 10-11V5z" />
        </symbol>
        <symbol id="ot3-i-ok" viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </symbol>
        <symbol id="ot3-i-x" viewBox="0 0 24 24">
          <path d="M7 7l10 10M17 7L7 17" />
        </symbol>
        <symbol id="ot3-i-down" viewBox="0 0 24 24">
          <path d="M12 5v14M6 13l6 6 6-6" />
        </symbol>
      </svg>

      {/* Top Launch Offer Strip */}
      <p className="offer" role="note">
        <span className="dot" aria-hidden="true" />
        Launch price
        <b className="now"> {salePriceText}</b> ends in <b className="cd">{cd.text}</b>
        <span className="then"> · then {regularPriceText}</span>
      </p>

      {/* Minimal Clean Vaultzet Top Bar (No Store Header) */}
      <nav className="top" aria-label="Primary">
        <a className="wm" href="#sample">
          <img
            src="/logo.png"
            alt="Vaultzet"
            width={30}
            height={30}
            className="wm-logo"
          />
          <span>Vaultzet</span>
        </a>
        <p className="t-cd">
          Launch price ends in <b className="cd">{cd.text}</b>
        </p>
        <button type="button" className="btn sm" onClick={handleCheckout}>
          Get it{' '}
          <b>
            <s>{regularPriceText}</s>
            {salePriceText}
          </b>
        </button>
      </nav>

      <main>
        {/* 1. HERO SECTION */}
        <section className="hero" id="sample">
          <div className="w">
            <p className="nope">
              <span className="x" aria-hidden="true">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <use href="#ot3-i-x" />
                </svg>
              </span>
              No more{' '}
              <span className={`rot ${painCut ? 'cut' : ''} ${painOut ? 'out' : ''}`}>
                <b>{ROTATING_PAINS[painIdx]}</b>
              </span>
            </p>

            <h1>
              3D Explainer Video Skill for <em>Claude</em>, <em>ChatGPT</em> or <em>Antigravity</em>
            </h1>
            <p className="sub">
              Type a topic. Get a 3D Short for your <b>YouTube</b> channel.
            </p>
            <p className="noai">
              <b>NO</b>AI Video Model Required
            </p>

            <div className="cta">
              <button type="button" className="btn big" onClick={handleCheckout}>
                Get 3D Tech Explainer{' '}
                <b>
                  <s>{regularPriceText}</s>
                  {salePriceText}
                </b>
              </button>
              <p className="micro">Works on PC and mobile · Pay once · Instant download</p>
            </div>

            {/* Center Phone Showcase with Orbiting Chips */}
            <div className="stage" ref={heroWrapRef}>
              <span className="chip c1">
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-cc" />
                  </svg>
                </i>
                Auto captions
              </span>
              <span className="chip c2">
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-snd" />
                  </svg>
                </i>
                Sound effects
              </span>
              <span className="chip c3">
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-cam" />
                  </svg>
                </i>
                Camera moves
              </span>
              <span className="chip c4">
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-hd" />
                  </svg>
                </i>
                Full HD · 60 fps
              </span>

              <div
                className={`phone ${heroPlaying ? 'on' : ''}`}
                tabIndex={0}
                role="button"
                aria-label="Play this Short with sound"
                onClick={() => openLightbox(currentHero.key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openLightbox(currentHero.key);
                  }
                }}
              >
                <div className="scr">
                  <img
                    src={`${MEDIA_BASE}/${currentHero.key}-m.webp`}
                    alt={currentHero.title}
                    width={540}
                    height={960}
                    decoding="async"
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
                  />
                  <div className="segs" aria-hidden="true">
                    {ALL_SHORTS.map((s, k) => (
                      <i key={s.key}>
                        <b
                          style={{
                            transform: `scaleX(${
                              k < heroIdx ? 1 : k === heroIdx ? heroProgress : 0
                            })`,
                          }}
                        />
                      </i>
                    ))}
                  </div>
                  <span className="snd">
                    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                      <use href="#ot3-i-snd" />
                    </svg>
                    Tap for sound
                  </span>
                  <div className="acts" aria-hidden="true">
                    <svg className="ic" viewBox="0 0 24 24">
                      <use href="#ot3-i-like" />
                    </svg>
                    <svg className="ic" viewBox="0 0 24 24">
                      <use href="#ot3-i-msg" />
                    </svg>
                    <svg className="ic" viewBox="0 0 24 24">
                      <use href="#ot3-i-share" />
                    </svg>
                  </div>
                  <div className="meta">
                    <p className="who">
                      <i className="av" aria-hidden="true" />
                      <span>@yourchannel</span>
                      <b>Subscribe</b>
                    </p>
                    <p className="ttl">{currentHero.title}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* 7 Thumbnail Pickers */}
            <div className="picks">
              {ALL_SHORTS.map((s, idx) => (
                <button
                  key={s.key}
                  type="button"
                  className={`pk ${idx === heroIdx ? 'on' : ''}`}
                  aria-label={`Show: ${s.title}`}
                  aria-pressed={idx === heroIdx}
                  onClick={() => setHeroIdx(idx)}
                >
                  <img
                    src={`${MEDIA_BASE}/${s.key}-m.webp`}
                    alt=""
                    width={540}
                    height={960}
                    decoding="async"
                  />
                </button>
              ))}
            </div>
            <p className="hint">7 Shorts made with this skill · tap the phone for sound</p>
          </div>
        </section>

        {/* 2. THE PROBLEM */}
        <section className="sec pain" id="why">
          <div className="w">
            <p className="eye bad">The problem</p>
            <h2>
              One YouTube Short. <em>Six jobs.</em>
            </h2>
            <ul className={`jobs ${jobsStruck ? 'go' : ''}`}>
              <li>Stock clips</li>
              <li>Editing</li>
              <li>Captions</li>
              <li>Sound effects</li>
              <li>Camera moves</li>
              <li>Export</li>
            </ul>
            <p className="so">That’s why most faceless channels stop posting.</p>
          </div>
        </section>

        {/* 3. THE FIX */}
        <section className="sec fix" id="how">
          <span className="down" aria-hidden="true">
            <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
              <use href="#ot3-i-down" />
            </svg>
          </span>
          <div className="w">
            <p className="eye good">The fix</p>
            <h2 ref={fixHeadingRef}>
              Now it’s <em>one message.</em>
            </h2>

            <div className={`demo ${demoPhase}`} ref={demoWrapRef}>
              <div className="d-chat">
                <p className="d-lbl">You type</p>
                <p className="d-msg">
                  <span>{demoTyped}</span>
                  <i className="caret" aria-hidden="true" />
                </p>
              </div>
              <i className="d-link" aria-hidden="true" />
              <div className="d-core">
                <p className="d-skill">
                  <i className="ring" aria-hidden="true" />
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-ok" />
                  </svg>
                  Vaultzet 3D Skill
                </p>
                <p className="d-stat">{demoStat}</p>
              </div>
              <i className="d-link" aria-hidden="true" />
              <div className="d-res">
                <div
                  className={`d-out ${demoVidPlaying ? 'on' : ''}`}
                  tabIndex={0}
                  role="button"
                  aria-label="Play this Short with sound"
                  onClick={() => openLightbox(currentDemo.key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openLightbox(currentDemo.key);
                    }
                  }}
                >
                  <img
                    src={`${MEDIA_BASE}/${currentDemo.key}-m.webp`}
                    alt=""
                    width={540}
                    height={960}
                    loading="lazy"
                    decoding="async"
                  />
                  <video
                    ref={demoVidRef}
                    muted
                    loop
                    playsInline
                    preload="none"
                    onPlaying={() => setDemoVidPlaying(true)}
                  />
                  <span className="pl" aria-hidden="true" />
                </div>
                <p className="d-tag">
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-ok" />
                  </svg>
                  Ready for YouTube
                </p>
              </div>
            </div>

            <ul className="tiles">
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-cc" />
                  </svg>
                </i>
                Auto captions
              </li>
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-snd" />
                  </svg>
                </i>
                Sound effects
              </li>
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-cam" />
                  </svg>
                </i>
                Camera moves
              </li>
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-cube" />
                  </svg>
                </i>
                3D scenes
              </li>
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-hd" />
                  </svg>
                </i>
                Full HD · 60&nbsp;fps
              </li>
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-clock" />
                  </svg>
                </i>
                Any length
              </li>
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-bolt" />
                  </svg>
                </i>
                Fast rendering
              </li>
              <li>
                <i>
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <use href="#ot3-i-dev" />
                  </svg>
                </i>
                PC and mobile
              </li>
            </ul>
            <p className="more">…and more. You only pick the topic.</p>
          </div>
        </section>

        {/* 4. WATCH WHAT IT MAKES */}
        <section className="sec reel" id="shorts">
          <div className="w">
            <p className="eye hot">Made with 3D Tech Explainer</p>
            <h2>
              Watch what it <em>makes.</em>
            </h2>
            <div className="vids">
              {MID_SHORTS.map((item, idx) => (
                <div
                  key={item.key}
                  ref={(el) => {
                    midCardRefs.current[idx] = el;
                  }}
                  className={`vc ${midPlaying[idx] ? 'on' : ''}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`Play with sound: ${item.title}`}
                  onClick={() => openLightbox(item.key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openLightbox(item.key);
                    }
                  }}
                >
                  <img
                    src={`${MEDIA_BASE}/${item.key}-m.webp`}
                    alt=""
                    width={540}
                    height={960}
                    loading="lazy"
                    decoding="async"
                  />
                  <video
                    ref={(el) => {
                      midVidRefs.current[idx] = el;
                    }}
                    muted
                    loop
                    playsInline
                    preload="none"
                    onPlaying={() =>
                      setMidPlaying((prev) => prev.map((v, k) => (k === idx ? true : v)))
                    }
                  />
                  <span className="vt">{item.duration}</span>
                  <span className="pl" aria-hidden="true" />
                  <p className="vn">{item.title}</p>
                </div>
              ))}
            </div>
            <p className="hint">Tap a Short to play it with sound</p>
          </div>
        </section>

        {/* 5. PRICING CARD */}
        <section className="sec buy" id="buy">
          <div className="w">
            <div className="card">
              <div className="c-head">
                <div>
                  <p className="c-name">3D Tech Explainer</p>
                  <p className="c-ver">Version 3.0 · for Claude, ChatGPT or Antigravity</p>
                </div>
                <p className="c-price">
                  <s>{regularPriceText}</s>
                  {salePriceText}
                  <span>one-time</span>
                </p>
              </div>

              <div className="cdbox">
                <p className="cd-t">
                  <span className="dot" aria-hidden="true" />
                  Launch price ends in
                </p>
                <p className="cd-u cd">
                  <span>
                    <b>{cd.d}</b>days
                  </span>
                  <span>
                    <b>{cd.h}</b>hrs
                  </span>
                  <span>
                    <b>{cd.m}</b>min
                  </span>
                  <span>
                    <b>{cd.s}</b>sec
                  </span>
                </p>
                <p className="cd-n">Then {regularPriceText}. The same countdown for everyone.</p>
              </div>

              <button type="button" className="btn big wide" onClick={handleCheckout}>
                Get 3D Tech Explainer{' '}
                <b>
                  <s>{regularPriceText}</s>
                  {salePriceText}
                </b>
              </button>
              <p className="pays">
                UPI · Cards · Netbanking · Wallets · Secure payments by Cashfree
              </p>
              <p className="pays">
                Instant Google Drive download link unlocked on screen &amp; sent to your email
              </p>

              <div className="two">
                <div className="get">
                  <h3>You get</h3>
                  <ul>
                    <li>
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                        <use href="#ot3-i-ok" />
                      </svg>
                      The 3D Tech Explainer skill with an easy installer
                    </li>
                    <li>
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                        <use href="#ot3-i-ok" />
                      </svg>
                      START HERE guide and 17 ready prompts
                    </li>
                    <li>
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                        <use href="#ot3-i-ok" />
                      </svg>
                      Free updates
                    </li>
                    <li>
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                        <use href="#ot3-i-ok" />
                      </svg>
                      Commercial use, no watermark
                    </li>
                    <li>
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                        <use href="#ot3-i-ok" />
                      </svg>
                      Instant download, plus the link by email
                    </li>
                  </ul>
                </div>

                <div className="need">
                  <h3>You need</h3>
                  <ul>
                    <li>
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                        <use href="#ot3-i-ok" />
                      </svg>
                      A PC or a phone
                    </li>
                    <li>
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                        <use href="#ot3-i-ok" />
                      </svg>
                      Internet
                    </li>
                  </ul>
                </div>
              </div>

              <p className="lic">
                <b>One licence = one person.</b> No resale or sharing: every copy carries the
                buyer’s name and its own licence ID. The videos you make are yours to post and
                monetise.
              </p>
            </div>
          </div>
        </section>

        {/* 6. FAQ */}
        <section className="sec" id="faq">
          <div className="w">
            <h2>
              Quick <em>answers</em>
            </h2>
            <div className="faq">
              {FAQS.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 7. FINAL CTA */}
        <section className="last">
          <div className="w">
            <h2>
              Your YouTube channel is <em>one message away.</em>
            </h2>
            <button type="button" className="btn big" onClick={handleCheckout}>
              Get 3D Tech Explainer{' '}
              <b>
                <s>{regularPriceText}</s>
                {salePriceText}
              </b>
            </button>
            <p className="micro">
              Launch price ends in <b className="cd">{cd.text}</b> · then {regularPriceText}
            </p>
          </div>
        </section>
      </main>

      {/* Dedicated Clean Vaultzet Dark Footer (Not Store Footer) */}
      <footer className="foot">
        <div className="foot-in">
          <div className="f-brand">
            <a className="wm" href="#sample">
              <img
                src="/logo.png"
                alt="Vaultzet"
                width={30}
                height={30}
                className="wm-logo"
              />
              <span>Vaultzet</span>
            </a>
            <p className="f-tag">
              AI video skills: 3D explainer Shorts for faceless YouTube channels, made by simply
              asking Claude, ChatGPT or Antigravity.
            </p>
            <button type="button" className="btn sm" onClick={handleCheckout}>
              Get the skill{' '}
              <b>
                <s>{regularPriceText}</s>
                {salePriceText}
              </b>
            </button>
            <p className="f-pay">
              Secure payments by Cashfree · UPI · Cards · Netbanking · Wallets
            </p>
          </div>

          <nav className="f-col" aria-label="Product">
            <p className="f-h">Product</p>
            <a href="#sample">Videos</a>
            <a href="#how">How it works</a>
            <a href="#buy">Price</a>
            <a href="#faq">FAQ</a>
            <Link href="/shop" prefetch={false}>
              All Store Products
            </Link>
          </nav>

          <nav className="f-col" aria-label="Policies">
            <p className="f-h">Policies</p>
            <Link href="/terms-and-conditions" prefetch={false}>
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy-policy" prefetch={false}>
              Privacy Policy
            </Link>
            <Link href="/refund-policy" prefetch={false}>
              Refunds &amp; Cancellations
            </Link>
            <Link href="/my-order" prefetch={false}>
              My Orders &amp; Delivery
            </Link>
          </nav>

          <div className="f-col">
            <p className="f-h">Contact Us</p>
            <a href="mailto:support@vaultzet.shop">support@vaultzet.shop</a>
            <a
              href="https://wa.me/917895317940?text=Hi%20Vaultzet%2C%20I%20have%20a%20question%20about%203D%20Tech%20Explainer."
              target="_blank"
              rel="noopener noreferrer"
            >
              +91 78953 17940 (WhatsApp)
            </a>
            <span>Monday to Saturday, 10 am to 7 pm IST</span>
            <Link href="/contact-us" prefetch={false}>
              Contact page →
            </Link>
          </div>
        </div>

        <div className="f-bot">
          <p>Vaultzet Store · India · support@vaultzet.shop</p>
          <p>© 2026 Vaultzet Store. All rights reserved.</p>
          <p className="fine">
            Vaultzet 3D Tech Explainer is an independent product. It is not affiliated with,
            endorsed by or sponsored by Google, YouTube, OpenAI or Anthropic. Their names are used
            only to describe where the videos are posted and where the skill runs. YouTube and
            Antigravity are trademarks of Google LLC; ChatGPT and Codex are trademarks of OpenAI;
            Claude is a trademark of Anthropic.
          </p>
        </div>
      </footer>

      {/* Sticky Mobile Bottom CTA Bar */}
      <div className={`bar ${showBar ? 'on' : ''}`}>
        <p>
          Launch price ends in <b className="cd">{cd.text}</b>
        </p>
        <button type="button" className="btn" onClick={handleCheckout}>
          Get it{' '}
          <b>
            <s>{regularPriceText}</s>
            {salePriceText}
          </b>
        </button>
      </div>

      {/* Full-Screen Video Lightbox With Sound + Buy Button */}
      {lightboxKey && (
        <div
          className="ot3-lb"
          role="dialog"
          aria-modal="true"
          aria-label="3D Tech Explainer video preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLightbox();
          }}
        >
          <div className="ot3-lb-in">
            <button
              type="button"
              className="ot3-lb-x"
              aria-label="Close video"
              onClick={closeLightbox}
            >
              ×
            </button>
            <video
              ref={lightboxVidRef}
              playsInline
              controls
              poster={`${MEDIA_BASE}/${lightboxKey}-m.webp`}
            />
            <button type="button" className="btn" onClick={handleCheckout}>
              Get 3D Tech Explainer{' '}
              <b>
                <s>{regularPriceText}</s>
                {salePriceText}
              </b>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
