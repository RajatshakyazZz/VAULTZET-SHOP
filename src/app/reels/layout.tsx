import type { Metadata } from 'next';
import { getLiveStoreMetrics } from '@/lib/storeMetrics';

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');

export async function generateMetadata(): Promise<Metadata> {
  const metrics = await getLiveStoreMetrics();
  return {
    title: 'Live Reels Previews — Watch 1080P Sample Clips Before Buying',
    description: `Watch live vertical video previews of ${metrics.totalReelsFormatted} viral reels across ${metrics.bundleCount} bundles on Vaultzet Reel Bundle Store. 1080P HD, watermark-free, instant Google Drive download.`,
    keywords: [
      'reels bundle preview',
      'viral reels video samples',
      'instagram reels bundle demo',
      'vaultzet live reels feed',
      '1080p watermark free reels preview',
    ],
    alternates: {
      canonical: `${siteUrl}/reels`,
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
      title: 'Live Reels Previews | Reel Bundle Store Vaultzet',
      description: `Watch and preview ${metrics.totalReelsFormatted} viral reels across ${metrics.bundleCount} bundles on Vaultzet Reel Bundle Store before downloading.`,
      url: `${siteUrl}/reels`,
      siteName: 'Vaultzet - Reel Bundle Store',
      locale: 'en_IN',
      images: [
        {
          url: `${siteUrl}/og-banner.webp`,
          width: 1200,
          height: 630,
          alt: 'Live Reels Previews – Vaultzet Reel Bundle Store',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Live Reels Previews | Reel Bundle Store Vaultzet',
      description: `Watch and preview ${metrics.totalReelsFormatted} viral reels across ${metrics.bundleCount} bundles on Vaultzet Reel Bundle Store before downloading.`,
      images: [`${siteUrl}/og-banner.webp`],
    },
  };
}

export default function ReelsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
