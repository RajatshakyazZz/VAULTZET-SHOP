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
import WhatsAppButton from '@/components/WhatsAppButton';
import CookieConsentBanner from '@/components/CookieConsentBanner';
import { getLiveStoreMetrics } from '@/lib/storeMetrics';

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
  const metrics = await getLiveStoreMetrics();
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
      google: GSC_VERIFICATION,
      ...(BING_VERIFICATION ? { other: { 'msvalidate.01': BING_VERIFICATION } } : {}),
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
        url: SITE_URL,
        logo: `${SITE_URL}/logo.webp`,
        sameAs: [
          'https://www.instagram.com/vaultzet',
          'https://youtube.com/@vaultzet',
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          email: 'support@vaultzet.shop',
          telephone: '+91-7895317940',
          contactType: 'customer support',
          areaServed: 'IN',
          availableLanguage: ['English', 'Hindi'],
        },
      },
    ],
  };

  return (
    <html lang="en-IN" className={`${dmSans.variable} ${spaceGrotesk.variable}`}>
      <head>
        <meta httpEquiv="Content-Security-Policy" content="upgrade-insecure-requests" />
        {GSC_VERIFICATION && (
          <meta name="google-site-verification" content={GSC_VERIFICATION} />
        )}
        {BING_VERIFICATION && (
          <meta name="msvalidate.01" content={BING_VERIFICATION} />
        )}
        <link rel="preconnect" href="https://reelsbundles.in" />
        <link rel="dns-prefetch" href="https://reelsbundles.in" />
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="preconnect" href="https://connect.facebook.net" />
        <link rel="dns-prefetch" href="https://connect.facebook.net" />
        <link rel="preconnect" href="https://pagead2.googlesyndication.com" />
        <link rel="dns-prefetch" href="https://pagead2.googlesyndication.com" />
        {ADSENSE_CLIENT_ID && (
          <meta name="google-adsense-account" content={ADSENSE_CLIENT_ID} />
        )}
        <link rel="preload" as="image" href="/logo.webp" />
        <link
          rel="preload"
          as="image"
          href="/_next/image?url=https%3A%2F%2Freelsbundles.in%2Fwp-content%2Fuploads%2F2026%2F10%2F1500-mad-scientist-reels-bundle-4-2-1024x768.jpg&w=384&q=75"
          fetchPriority="high"
        />
        {ADSENSE_CLIENT_ID && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`}
            crossOrigin="anonymous"
          />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased selection:bg-red-600 selection:text-white pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        {/* Global Storefront Red Dots Grid Background */}
        <div aria-hidden="true" className="vz-store-dot-grid" />
        {/* Meta Pixel (noscript) — single primary pixel only */}
        {META_PIXEL_ID && (
          <noscript>
            <img
              height="1"
              width="1"
              style={{ display: 'none' }}
              src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
              alt=""
            />
          </noscript>
        )}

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
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
                window.gtag('js', new Date());

                window.gtag('config', '${GA4_ID}', { send_page_view: false });
              `}
            </Script>
          </>
        )}

        {/* Meta Pixel Script (single consolidated primary pixel) */}
        {META_PIXEL_ID && (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`
              try {
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];
                if(!b.querySelector('script[src*="fbevents.js"]')){
                  t=b.createElement(e);t.async=!0;
                  t.src=v;s=b.getElementsByTagName(e)[0];
                  if(s && s.parentNode){s.parentNode.insertBefore(t,s);}
                  else{(b.head||b.body||b.documentElement).appendChild(t);}
                }}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                if(window.__vzMetaPixelInited !== '${META_PIXEL_ID}') {
                  window.__vzMetaPixelInited = '${META_PIXEL_ID}';
                  window.fbq('init', '${META_PIXEL_ID}');
                }
              } catch(e) { console.warn('Meta Pixel init skipped:', e); }
            `}
          </Script>
        )}

        {/* Site-Wide JSON-LD Structured Data: Organization & WebSite */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'Vaultzet',
              legalName: 'Vaultzet Store',
              url: 'https://www.vaultzet.shop',
              logo: 'https://www.vaultzet.shop/logo.webp',
              description:
                "India's leading digital product store for viral ready-to-post vertical reels bundles with instant Google Drive access.",
              sameAs: [
                'https://www.instagram.com/vaultzet',
                'https://t.me/vaultzet',
              ],
              contactPoint: {
                '@type': 'ContactPoint',
                telephone: '+91-7895317940',
                contactType: 'customer support',
                areaServed: 'IN',
                availableLanguage: ['en', 'hi'],
              },
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Vaultzet',
              alternateName: 'Vaultzet Store',
              url: 'https://www.vaultzet.shop',
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: 'https://www.vaultzet.shop/shop?q={search_term_string}',
                },
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />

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
              <WhatsAppButton />
              <CookieConsentBanner />
            </CartProvider>
          </ResellerAuthProvider>
        </StoreSettingsProvider>
      </body>
    </html>
  );
}
