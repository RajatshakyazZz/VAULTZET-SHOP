import type { Metadata } from 'next';
import { getLiveStoreMetrics } from '@/lib/storeMetrics';
import { BUNDLE_PRODUCTS } from '@/data/bundles';

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');

export async function generateMetadata(): Promise<Metadata> {
  const metrics = await getLiveStoreMetrics();
  const minPrice = Math.min(
    ...BUNDLE_PRODUCTS.map((b) => b.personalPrice).filter((p) => typeof p === 'number' && p > 0)
  );

  const titleText = `Shop All ${metrics.bundleCount} Viral Reels Bundles (${metrics.totalReelsCompact} HD Clips)`;
  const description = `Download ${metrics.bundleCount} curated viral reels bundles (${metrics.totalReelsFormatted} 1080P watermark-free clips across ${metrics.categoryCount} niches) from ₹${minPrice}. Instant Google Drive delivery & MRR.`;

  return {
    title: titleText,
    description,
    keywords: [
      'buy reels bundle india',
      'viral reels bundle shop',
      'instagram reels bundle download',
      'youtube shorts bundle india',
      'reel bundle store vaultzet',
      'watermark free reels bundle google drive',
      'ai reels bundle download',
      'gta 6 reels bundle',
      'motivational reels bundle india',
      'master resell rights reels bundle',
      'faceless reels pack india',
    ],
    alternates: {
      canonical: `${siteUrl}/shop`,
    },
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
      title: `${titleText} | Vaultzet`,
      description,
      url: `${siteUrl}/shop`,
      type: 'website',
      locale: 'en_IN',
      siteName: 'Vaultzet - Reel Bundle Store',
      images: [
        {
          url: `${siteUrl}/og-banner.webp`,
          width: 1200,
          height: 630,
          alt: `${metrics.bundleCount} Viral Reels Bundles – Vaultzet Store India`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${titleText} | Vaultzet`,
      description,
      images: [`${siteUrl}/og-banner.webp`],
    },
  };
}

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
