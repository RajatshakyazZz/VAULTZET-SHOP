import Link from 'next/link';
import { BUNDLE_PRODUCTS, isGta6Identifier } from '@/data/bundles';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import {
  COMPETITOR_CATEGORIES,
  fetchCustomCategories,
  canonicalizeCategorySlug,
} from '@/lib/categories';
import ShopClient from './ShopClient';

export const revalidate = 3600;

function toAbsoluteUrl(src: string | undefined, siteUrl: string): string {
  if (!src) return `${siteUrl}/og-banner.webp`;
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  return `${siteUrl}${src.startsWith('/') ? '' : '/'}${src}`;
}

export default async function ShopPage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');

  const [customProducts, allCategories] = await Promise.all([
    fetchCustomProducts().catch(() => []),
    fetchCustomCategories().catch(() => COMPETITOR_CATEGORIES),
  ]);

  const initialBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  const prices = initialBundles
    .map((b) => Number(b.personalPrice))
    .filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 49;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 999;

  // Deduplicated canonical category hubs for full crawlability
  const seenSlugs = new Set<string>();
  const canonicalCategories = allCategories.filter((c) => {
    const s = canonicalizeCategorySlug(c.slug, c.name);
    if (!s || s.endsWith('-amp') || seenSlugs.has(s)) return false;
    seenSlugs.add(s);
    return true;
  });

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${siteUrl}/shop#collection`,
    url: `${siteUrl}/shop`,
    name: `Shop All ${initialBundles.length} Viral Reels Bundles — Vaultzet Store`,
    description: `Browse ${initialBundles.length} ready-to-post 1080P HD watermark-free Instagram Reels & YouTube Shorts video bundles across ${canonicalCategories.length} niches with instant Google Drive access.`,
    inLanguage: 'en-IN',
    isPartOf: { '@id': `${siteUrl}/#website` },
    mainEntity: {
      '@type': 'OfferCatalog',
      name: 'Vaultzet Complete Reels Bundles Catalog',
      numberOfItems: initialBundles.length,
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'INR',
        lowPrice: minPrice,
        highPrice: maxPrice,
        offerCount: initialBundles.length,
        availability: 'https://schema.org/InStock',
      },
    },
  };

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Top Viral Reels Bundles on Vaultzet Store',
    numberOfItems: Math.min(initialBundles.length, 30),
    itemListElement: initialBundles.slice(0, 30).map((b, idx) => {
      const productUrl = `${siteUrl}/product/${b.slug}`;
      const skipPrice = isGta6Identifier(b.slug);
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: productUrl,
        item: {
          '@type': 'Product',
          name: b.title,
          url: productUrl,
          image: toAbsoluteUrl(b.thumbnail, siteUrl),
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

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Shop All Reels Bundles', item: `${siteUrl}/shop` },
    ],
  };

  const shopFaqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'How many viral reels bundles are available in the Vaultzet Shop?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Vaultzet offers ${initialBundles.length} ready-to-upload viral reels bundles spanning ${canonicalCategories.length} niches including AI Reels, GTA 6 Gaming, Hindi Stories, Motivational, Spiritual & Devotional, ASMR, Luxury, Anime, and Business, starting from ₹${minPrice}.`,
        },
      },
      {
        '@type': 'Question',
        name: 'How do I receive my reels bundle after UPI payment?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Delivery is 100% automated and instant. Right after UPI, Google Pay, PhonePe, Paytm, or Card payment succeeds via Cashfree, your lifetime Google Drive link unlocks on screen and is emailed automatically.',
        },
      },
      {
        '@type': 'Question',
        name: 'Can I resell Vaultzet reels bundles to my own clients?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. Select the Reseller (Master Resell Rights) license on any bundle to resell it to your own customers and keep 100% of the profits, or launch your own automated store via vaultzet.shop/store-build.',
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(shopFaqJsonLd) }}
      />

      <ShopClient initialBundles={initialBundles} />

      {/* Server-Rendered Crawlable All-Categories Hub Directory */}
      <section
        aria-labelledby="shop-all-categories-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12"
      >
        <div className="rounded-3xl bg-white border border-zinc-200 p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="shop-all-categories-heading"
                className="text-lg sm:text-xl font-black text-zinc-950 tracking-tight"
              >
                Browse All {canonicalCategories.length} Viral Reels Bundle Categories
              </h2>
              <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                Jump straight into any dedicated 1080P watermark-free niche hub with instant Google Drive delivery.
              </p>
            </div>
            <Link
              href="/store-build"
              className="text-xs font-bold text-red-600 hover:text-red-700"
            >
              Launch Your Own Reels Store in 2 Days &rarr;
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {canonicalCategories.map((cat) => {
              const slug = canonicalizeCategorySlug(cat.slug, cat.name);
              return (
                <Link
                  key={slug}
                  href={`/category/${slug}`}
                  prefetch={false}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-zinc-50 text-zinc-700 border border-zinc-200 hover:bg-red-50 hover:text-red-700 hover:border-red-300 transition-colors"
                >
                  {cat.icon || '🔥'} {cat.name}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
