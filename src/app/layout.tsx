import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Suspense } from 'react';
import { DM_Sans, Space_Grotesk } from 'next/font/google';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});
import { CartProvider } from '@/context/CartContext';
import { StoreSettingsProvider } from '@/context/StoreSettingsContext';
import { ResellerAuthProvider } from '@/context/ResellerAuthContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileBottomNav from '@/components/MobileBottomNav';
import CartDrawer from '@/components/CartDrawer';
import FreeBundlesModal from '@/components/FreeBundlesModal';
import TrendingPopupModal from '@/components/TrendingPopupModal';
import FloatingSheruButton from '@/components/FloatingSheruButton';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import MetaPixelScript from '@/components/MetaPixelScript';
import SupportButton from '@/components/SupportButton';
import CookieConsentBanner from '@/components/CookieConsentBanner';
import GrowthRuntime from '@/components/GrowthRuntime';
import { getLiveStoreMetrics } from '@/lib/storeMetrics';
import { getSeoVerificationConfig } from '@/lib/growthSuiteStore';

// Vaultzet Store canonical production configuration
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop';
const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID || 'G-7RMXL2RZ4J';
const GSC_VERIFICATION = process.env.NEXT_PUBLIC_GSC_VERIFICATION || 'googlef90de30240e3b03b';
const BING_VERIFICATION = process.env.NEXT_PUBLIC_BING_VERIFICATION || '';
const META_PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID || '1715650960276913').trim();
const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-2595907489604979';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#dc2626',
};

export async function generateMetadata(): Promise<Metadata> {
  const [metrics, seoVerify] = await Promise.all([
    getLiveStoreMetrics(),
    getSeoVerificationConfig().catch(() => ({ google: '', bing: '' })),
  ]);
  const dynamicGsc = seoVerify.google || GSC_VERIFICATION;
  const dynamicBing = seoVerify.bing || BING_VERIFICATION;
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `Reel Bundle Store Vaultzet | ${metrics.totalReelsFormatted} Viral Reels Bundles India`,
      template: '%s | Vaultzet',
    },
    description: `Vaultzet is India's #1 reel bundle store. Download ${metrics.totalReelsFormatted} viral ready-to-post vertical reels across ${metrics.bundleCount} bundles and ${metrics.categoryCount} niches for Instagram Reels, YouTube Shorts & Facebook. Zero watermarks, commercial & reseller rights, and instant Google Drive access.`,
    keywords: [
      'reel bundle store vaultzet',
      'vaultzet reel bundle store',
      'reel bundle store',
      'reels bundle store',
      'vaultzet',
      'vaultzet store',
      'vaultzet shop',
      'viral reels bundle',
      'viral reels bundle store india',
      'ai reels bundle',
      'instagram reels bundle india',
      'youtube shorts bundle',
      'ready to post reels',
      'faceless instagram reels',
      'motivational reels bundle',
      '3d animation reels bundle',
      'digital products resell india',
      'watermark free reels download',
    ],
    authors: [{ name: 'Vaultzet Store', url: SITE_URL }],
    creator: 'Vaultzet Store',
    publisher: 'Vaultzet Store',
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      url: SITE_URL,
      siteName: 'Vaultzet - Reel Bundle Store',
      title: `Reel Bundle Store Vaultzet | ${metrics.totalReelsFormatted} Viral Reels Bundles India`,
      description: `Over ${metrics.totalReelsFormatted} vertical HD reels across ${metrics.categoryCount} niches with zero watermarks & full commercial rights. Instant Google Drive delivery.`,
      images: [
        {
          url: `${SITE_URL}/og-banner.webp`,
          width: 1200,
          height: 630,
          alt: 'Vaultzet Store - Viral Reels Bundles India',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Vaultzet Store | Viral Reels Bundles – Instant Google Drive Access',
      description: `Grow faster on Instagram & YouTube Shorts with ${metrics.totalReelsFormatted} ready-to-post HD reels across ${metrics.bundleCount} bundles.`,
      images: [`${SITE_URL}/og-banner.webp`],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: 'Vaultzet Store',
    },
    icons: {
      icon: '/logo.webp',
      shortcut: '/logo.webp',
      apple: '/logo.png',
    },
    verification: {
      google: dynamicGsc,
      ...(dynamicBing ? { other: { 'msvalidate.01': dynamicBing } } : {}),
    },
    formatDetection: {
      telephone: false,
    },
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Vaultzet Store',
        description:
          'India’s #1 marketplace for ready-to-post viral Instagram Reels & YouTube Shorts bundles with instant Google Drive delivery.',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/shop?s={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Vaultzet Store',
        legalName: 'Vaultzet Store',
        url: SITE_URL,
        logo: `${SITE_URL}/logo.webp`,
        description:
          "India's leading digital product store for viral ready-to-post vertical reels bundles, printable kids worksheets, and self-improvement guides with instant Google Drive access.",
        founder: {
          '@type': 'Person',
          name: 'Rajat Shakya',
        },
        sameAs: [
          'https://www.instagram.com/vaultzet',
          'https://youtube.com/@vaultzet',
          'https://t.me/vaultzet',
        ],
        areaServed: 'IN',
        knowsAbout: [
          'Instagram Reels Bundles',
          'YouTube Shorts Video Packs',
          '3D Tech Explainer Video Skill for Claude, ChatGPT & Antigravity',
          'Faceless 3D YouTube Shorts Automation',
          'Faceless Content Creation',
          'Printable Kids Worksheets',
          'Digital Product Reselling India',
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          email: 'support@vaultzet.shop',
          contactType: 'customer support',
          areaServed: 'IN',
          availableLanguage: ['English', 'Hindi'],
        },
      },
      {
        '@type': 'OnlineStore',
        '@id': `${SITE_URL}/#store`,
        name: 'Vaultzet — Reel Bundle Store India',
        url: SITE_URL,
        image: `${SITE_URL}/og-banner.webp`,
        logo: `${SITE_URL}/logo.webp`,
        description:
          "India's #1 viral reels bundle store offering 100% watermark-free 1080P HD Instagram Reels & YouTube Shorts video packs with instant Google Drive access and Master Resell Rights.",
        priceRange: '₹49 - ₹1999',
        currenciesAccepted: 'INR',
        paymentAccepted: 'UPI, Google Pay, PhonePe, Paytm, Credit Card, Debit Card, NetBanking',
        areaServed: {
          '@type': 'Country',
          name: 'India',
        },
        email: 'support@vaultzet.shop',
        parentOrganization: {
          '@id': `${SITE_URL}/#organization`,
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          reviewCount: '1240',
          bestRating: '5',
          worstRating: '1',
        },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Vaultzet Viral Reels Bundles & Digital Products Catalog',
          itemListElement: [
            {
              '@type': 'OfferCatalog',
              name: 'Instagram Reels & YouTube Shorts Video Bundles',
              url: `${SITE_URL}/shop`,
            },
            {
              '@type': 'OfferCatalog',
              name: '3D Tech Explainer Video Skill for Claude, ChatGPT & Antigravity',
              url: `${SITE_URL}/product/3d-tech-explainer`,
            },
            {
              '@type': 'OfferCatalog',
              name: 'AI Reels & Faceless Video Packs',
              url: `${SITE_URL}/category/ai-reels`,
            },
            {
              '@type': 'OfferCatalog',
              name: 'Gaming & GTA 6 Viral Reels Bundles',
              url: `${SITE_URL}/category/gaming-reels`,
            },
            {
              '@type': 'OfferCatalog',
              name: 'Done-For-You Digital Store Build Service',
              url: `${SITE_URL}/store-build`,
            },
          ],
        },
      },
    ],
  };

  return (
    <html lang="en-IN" suppressHydrationWarning className={`${dmSans.variable} ${spaceGrotesk.variable}`}>
      <head>
        <meta httpEquiv="Content-Security-Policy" content="upgrade-insecure-requests" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="Vaultzet Store AI Summary (llms.txt)" />
        <link rel="alternate" type="text/plain" href="/llms-full.txt" title="Vaultzet Store Complete AI Catalog (llms-full.txt)" />
        <link rel="preconnect" href="https://reelsbundles.in" />
        <link rel="dns-prefetch" href="https://reelsbundles.in" />
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="preconnect" href="https://connect.facebook.net" />
        <link rel="dns-prefetch" href="https://connect.facebook.net" />
        {META_PIXEL_ID && (
          <script
            id="meta-pixel-head"
            dangerouslySetInnerHTML={{
              __html: `try{var _p=(window.location.pathname||'').toLowerCase(),_q=(window.location.search||'').toLowerCase();if(!(_p.indexOf('/kids-sheet')===0||((_p.indexOf('/checkout')===0||_p.indexOf('/order-success')===0)&&(_q.indexOf('kids-sheet')!==-1||_q.indexOf('rb-kids-sheet-15000')!==-1)))){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];n.disablePushState=!0;if(!b.querySelector('script[src*="fbevents.js"]')){t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];if(s&&s.parentNode){s.parentNode.insertBefore(t,s)}else{(b.head||b.documentElement).appendChild(t)}}}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');window.__vzInitedMetaPixels=window.__vzInitedMetaPixels||{};if(window.__vzMetaPixelInited!=='${META_PIXEL_ID}'&&!window.__vzInitedMetaPixels['${META_PIXEL_ID}']){window.__vzMetaPixelInited='${META_PIXEL_ID}';window.__vzInitedMetaPixels['${META_PIXEL_ID}']=true;window.fbq('init','${META_PIXEL_ID}');}}}catch(e){}`,
            }}
          />
        )}
        {ADSENSE_CLIENT_ID && (
          <meta name="google-adsense-account" content={ADSENSE_CLIENT_ID} />
        )}
      </head>
      <body suppressHydrationWarning className="min-h-screen flex flex-col antialiased selection:bg-red-600 selection:text-white pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {/* Global Storefront Red Dots Grid Background */}
        <div aria-hidden="true" className="vz-store-dot-grid" />
        {/* Single Consolidated Meta Pixel (suppressed automatically on /kids-sheet standalone funnel) */}
        <MetaPixelScript pixelId={META_PIXEL_ID} />

        {/* Google Consent Mode v2: default denied, update non-blocking */}
        <Script id="consent-mode-v2" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('consent', 'default', {
              'ad_storage': 'denied',
              'analytics_storage': 'denied',
              'ad_user_data': 'denied',
              'ad_personalization': 'denied',
              'wait_for_update': 500
            });
            gtag('consent', 'update', {
              'ad_storage': 'granted',
              'analytics_storage': 'granted',
              'ad_user_data': 'granted',
              'ad_personalization': 'granted'
            });
          `}
        </Script>

        {/* Google tag (gtag.js) */}
        {GA4_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`}
              strategy="lazyOnload"
            />
            <Script id="google-analytics" strategy="lazyOnload">
              {`
                window.dataLayer = window.dataLayer || [];
                window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
                window.gtag('js', new Date());

                window.gtag('config', '${GA4_ID}', { send_page_view: false });
              `}
            </Script>
          </>
        )}

        {/* Google Analytics 4 + Meta Pixel controlled dynamically via MetaPixelScript */}

        {/* Client-Side SPA Route Tracking */}
        <Suspense fallback={null}>
          <AnalyticsTracker />
        </Suspense>

        <StoreSettingsProvider>
          <ResellerAuthProvider>
            <CartProvider>
              <Header />
              <main className="flex-grow">{children}</main>
              <Footer />
              <CartDrawer />
              <FreeBundlesModal />
              <TrendingPopupModal />
              <FloatingSheruButton />
              <MobileBottomNav />
              <SupportButton />
              <GrowthRuntime />
              <CookieConsentBanner />
            </CartProvider>
          </ResellerAuthProvider>
        </StoreSettingsProvider>
      </body>
    </html>
  );
}
