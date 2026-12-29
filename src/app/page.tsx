import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Hero from '@/components/Hero';
import FreeBundleOfferBanner from '@/components/FreeBundleOfferBanner';
import TrendingMarquee from '@/components/TrendingMarquee';
import ReelsVideoPreview from '@/components/ReelsVideoPreview';
import FreshReelsGrid from '@/components/FreshReelsGrid';
import MembershipPlans from '@/components/MembershipPlans';
import UpcomingBundles from '@/components/UpcomingBundles';
import CreatorProof from '@/components/CreatorProof';
import ReelBundleStoreSEOSection from '@/components/ReelBundleStoreSEOSection';
import { BUNDLE_PRODUCTS, isGta6Identifier } from '@/data/bundles';
import { resolveBundleSlug } from '@/lib/bundleResolver';
import { fetchCustomProductBySlug, fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import { getSpecResolutionLabel } from '@/lib/productResolution';
import { getLiveStoreMetrics } from '@/lib/storeMetrics';
import { getPublicGrowthOffers } from '@/lib/growthSuiteStore';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const metrics = await getLiveStoreMetrics();
  const title = `Reel Bundle Store India | ${metrics.totalReelsFormatted} Viral Reels Bundles (₹49+)`;
  const description = `Download ${metrics.totalReelsFormatted} ready-to-post 1080P watermark-free Instagram Reels & YouTube Shorts bundles across ${metrics.bundleCount} packs & ${metrics.categoryCount} niches. Instant Google Drive access via UPI.`;

  return {
    title,
    description,
    keywords: [
      'reel bundle store',
      'reels bundle store india',
      'reel bundle store vaultzet',
      'viral reels bundle download',
      'instagram reels bundle india',
      'youtube shorts bundle',
      'ai reels bundle download',
      'gta 6 viral reels bundle',
      'faceless reels pack india',
      'watermark free reels google drive',
      'master resell rights reels bundle',
    ],
    alternates: {
      canonical: siteUrl,
    },
    openGraph: {
      title: `${title} | Vaultzet`,
      description,
      url: siteUrl,
      siteName: 'Vaultzet - Reel Bundle Store',
      locale: 'en_IN',
      type: 'website',
      images: [
        {
          url: `${siteUrl}/og-banner.webp`,
          width: 1200,
          height: 630,
          alt: 'Vaultzet – India’s #1 Viral Reels Bundle Store',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Vaultzet`,
      description,
      images: [`${siteUrl}/og-banner.webp`],
    },
  };
}

export default async function HomePage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const [metrics, fetchedGta6, growthOffers, customProducts] = await Promise.all([
    getLiveStoreMetrics(),
    fetchCustomProductBySlug('2000-gta-6-viral-reels-bundle').catch(() => null),
    getPublicGrowthOffers().catch(() => null),
    fetchCustomProducts().catch(() => []),
  ]);
  const gta6Product = fetchedGta6 || resolveBundleSlug('2000-gta-6-viral-reels-bundle');
  const gta6PromoResolution = getSpecResolutionLabel(gta6Product?.resolution);
  const gta6PromoCount = gta6Product?.reelCount || 2000;
  const gta6PromoPrice = Number(gta6Product?.personalPrice || 99);

  const allBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  const topFeatured = allBundles.slice(0, 12);

  // Server-rendered Featured Bundles ItemList + Breadcrumb JSON-LD for Google Rich Results & AI Citations
  const homeFeaturedJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Top Viral Reels Bundles on Vaultzet Store India',
    numberOfItems: topFeatured.length,
    itemListElement: topFeatured.map((b, idx) => {
      const productUrl = `${siteUrl}/product/${b.slug}`;
      const skipPrice = isGta6Identifier(b.slug);
      const img = b.thumbnail
        ? b.thumbnail.startsWith('http')
          ? b.thumbnail
          : `${siteUrl}${b.thumbnail.startsWith('/') ? '' : '/'}${b.thumbnail}`
        : `${siteUrl}/og-banner.webp`;
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: productUrl,
        item: {
          '@type': 'Product',
          name: b.title,
          url: productUrl,
          image: img,
          brand: { '@type': 'Brand', name: 'Vaultzet' },
          ...(!skipPrice && b.personalPrice
            ? {
                offers: {
                  '@type': 'Offer',
                  priceCurrency: 'INR',
                  price: b.personalPrice,
                  availability: 'https://schema.org/InStock',
                  url: productUrl,
                },
              }
            : {}),
        },
      };
    }),
  };

  const homeBreadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Vaultzet Reel Bundle Store',
        item: siteUrl,
      },
    ],
  };

  // Dynamic Single Pinned VIP Banner (falls back cleanly to GTA 6 only when never configured)
  const pinned = growthOffers?.pinnedBundle;
  const showBanner = pinned ? Boolean(pinned.enabled && (pinned.headlineTitle || pinned.productSlug)) : true;
  const bannerHref = pinned
    ? pinned.customHref || `/product/${pinned.productSlug || '2000-gta-6-viral-reels-bundle'}`
    : `/product/${gta6Product?.slug || '2000-gta-6-viral-reels-bundle'}`;
  const bannerBadge = pinned?.badgeLabel || 'HOT';
  const bannerTitle = pinned?.headlineTitle || `GTA 6 Viral Reels Bundle (${gta6PromoCount}+)`;
  const bannerSubtitle = pinned?.headlineSubtitle || `Ready to Upload ${gta6PromoResolution} Pack`;
  const bannerPrice = pinned ? Number(pinned.displayPrice || 0) : gta6PromoPrice;
  const bannerCta = pinned?.ctaText || 'Get Now';

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeFeaturedJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeBreadcrumbJsonLd) }}
      />

      {/* Dynamic Single Pinned VIP Announcement Bar */}
      {showBanner && (
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 overflow-hidden">
          <Link
            href={bannerHref}
            prefetch={false}
            className="w-full flex items-center justify-between gap-2 p-2.5 sm:py-2.5 sm:px-4 rounded-lg bg-zinc-950 text-white shadow-sm hover:border-red-500/60 transition-all border border-zinc-800 group overflow-hidden"
          >
            <div className="flex items-center gap-2.5 min-w-0 max-w-full overflow-hidden">
              <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] sm:text-xs font-extrabold uppercase tracking-wider shrink-0 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse inline-block" />
                {bannerBadge}
              </span>
              <span className="text-xs sm:text-[13px] font-bold truncate block min-w-0">
                <strong className="text-amber-300">{bannerTitle}</strong>
                {bannerSubtitle ? ` — ${bannerSubtitle}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {bannerPrice > 0 && (
                <span className="text-xs sm:text-sm font-black text-amber-300">₹{bannerPrice}</span>
              )}
              <span className="px-3 py-1 rounded-md bg-red-600 text-white font-bold text-[11px] sm:text-xs group-hover:bg-red-500 transition-colors flex items-center gap-1">
                <span>{bannerCta}</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </Link>
        </div>
      )}

      {/* Hero with Value H1, Typewriter & 3D Cards */}
      <Hero initialMetrics={metrics} />

      {/* Special Free Bundles Offer Banner */}
      <FreeBundleOfferBanner variant="home" />

      {/* Trending Bundles Auto-Marquee (Items 1-6) */}
      <TrendingMarquee />

      {/* Interactive Smartphone Video Preview Section */}
      <ReelsVideoPreview />

      {/* Fresh Reels Grid (Distinct Items 7-14, No Duplicates) */}
      <FreshReelsGrid />

      {/* All Access Personal vs Reseller Plans */}
      <MembershipPlans initialMetrics={metrics} />

      {/* Upcoming Bundles & Notify Me */}
      <UpcomingBundles />

      {/* Creator Growth Analytics & Testimonials */}
      <CreatorProof />

      {/* Authority SEO Section & FAQs for Google Ranking */}
      <ReelBundleStoreSEOSection initialMetrics={metrics} />
    </div>
  );
}
