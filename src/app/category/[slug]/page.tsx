import { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  FolderOpen,
  ShieldCheck,
  ArrowRight,
  TrendingUp,
  HelpCircle,
  Sparkles,
  Layers,
  Award,
} from 'lucide-react';
import {
  COMPETITOR_CATEGORIES,
  fetchCustomCategories,
  productMatchesCategory,
  canonicalizeCategorySlug,
} from '@/lib/categories';
import { BUNDLE_PRODUCTS, isGta6Identifier } from '@/data/bundles';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import { getCategorySeoProfile, type CategoryLiveStats } from '@/lib/categorySeoContent';
import CategoryProductsList from './CategoryProductsList';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return COMPETITOR_CATEGORIES.map((c) => ({
    slug: c.slug,
  }));
}

function toAbsoluteImageUrl(src: string | undefined, siteUrl: string): string {
  if (!src) return `${siteUrl}/og-banner.webp`;
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  return `${siteUrl}${src.startsWith('/') ? '' : '/'}${src}`;
}

function computeCategoryStats(products: any[]): CategoryLiveStats {
  const bundleCount = products.length;
  const totalReels = products.reduce((sum, p) => sum + (Number(p?.reelCount) || 500), 0);
  const prices = products
    .map((p) => Number(p?.personalPrice))
    .filter((v) => Number.isFinite(v) && v > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 49;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 499;
  return { bundleCount, totalReels, minPrice, maxPrice };
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const cleanSlug = slug.toLowerCase().trim();
  const canonicalTarget = canonicalizeCategorySlug(cleanSlug);
  const [allCategories, customProducts] = await Promise.all([
    fetchCustomCategories().catch(() => COMPETITOR_CATEGORIES),
    fetchCustomProducts().catch(() => []),
  ]);

  const category = allCategories.find(
    (c) =>
      c.slug.toLowerCase() === cleanSlug ||
      c.slug.toLowerCase() === canonicalTarget ||
      (c.aliases && c.aliases.includes(cleanSlug))
  );

  if (!category) {
    return {
      title: 'Category Not Found',
      robots: { index: false, follow: true },
    };
  }

  const allBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  const matched = allBundles.filter((p) => productMatchesCategory(p, category.slug, allCategories));
  const stats = computeCategoryStats(matched.length > 0 ? matched : allBundles.slice(0, 8));
  const seo = getCategorySeoProfile(category.slug, category.name, stats);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}/category/${category.slug}`;
  const featuredImg = toAbsoluteImageUrl(matched[0]?.thumbnail, siteUrl);

  return {
    title: seo.metaTitle,
    description: seo.metaDescription,
    keywords: seo.keywords,
    alternates: {
      canonical: canonicalUrl,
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
      type: 'website',
      url: canonicalUrl,
      title: `${seo.metaTitle} | Vaultzet`,
      description: seo.metaDescription,
      siteName: 'Vaultzet - Reel Bundle Store',
      locale: 'en_IN',
      images: [
        {
          url: featuredImg,
          width: 1200,
          height: 630,
          alt: `${category.name} Reels Bundles Collection – Vaultzet Store`,
        },
        ...(featuredImg !== `${siteUrl}/og-banner.webp`
          ? [
              {
                url: `${siteUrl}/og-banner.webp`,
                width: 1200,
                height: 630,
                alt: 'Vaultzet - India’s #1 Viral Reels Bundle Store',
              },
            ]
          : []),
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${seo.metaTitle} | Vaultzet`,
      description: seo.metaDescription,
      images: [featuredImg],
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const cleanSlug = slug.toLowerCase().trim();
  const canonicalTarget = canonicalizeCategorySlug(cleanSlug);
  const [allCategories, customProducts] = await Promise.all([
    fetchCustomCategories().catch(() => COMPETITOR_CATEGORIES),
    fetchCustomProducts().catch(() => []),
  ]);

  const category = allCategories.find(
    (c) =>
      c.slug.toLowerCase() === cleanSlug ||
      c.slug.toLowerCase() === canonicalTarget ||
      (c.aliases && c.aliases.includes(cleanSlug))
  );

  if (!category) {
    notFound();
  }

  if (cleanSlug !== category.slug.toLowerCase()) {
    permanentRedirect(`/category/${category.slug}`);
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}/category/${category.slug}`;

  const allBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  const matchingProducts = allBundles.filter((p) =>
    productMatchesCategory(p, category.slug, allCategories)
  );
  const displayProducts = matchingProducts.length > 0 ? matchingProducts : allBundles.slice(0, 8);

  const stats = computeCategoryStats(displayProducts);
  const seo = getCategorySeoProfile(category.slug, category.name, stats);
  const isGaming = category.slug.toLowerCase() === 'gaming-reels';

  // Deduplicated canonical category directory (ensuring every category hub gets internal links)
  const seenDirectorySlugs = new Set<string>();
  const allDirectoryCategories = allCategories.filter((c) => {
    const s = canonicalizeCategorySlug(c.slug, c.name);
    if (!s || s.endsWith('-amp') || seenDirectorySlugs.has(s)) return false;
    seenDirectorySlugs.add(s);
    return true;
  });

  const relatedCategories = seo.relatedSlugs
    .map((rs) => allDirectoryCategories.find((c) => c.slug.toLowerCase() === rs.toLowerCase()))
    .filter((c): c is NonNullable<typeof c> => Boolean(c && c.slug !== category.slug));

  // 1. Structured Data: CollectionPage + OfferCatalog + AggregateOffer
  const collectionPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#collection`,
    url: canonicalUrl,
    name: seo.h1,
    description: seo.intro,
    inLanguage: 'en-IN',
    isPartOf: {
      '@id': `${siteUrl}/#website`,
    },
    about: {
      '@type': 'Thing',
      name: `${category.name} Viral Reels Bundles`,
    },
    mainEntity: {
      '@type': 'OfferCatalog',
      name: `${category.name} Reels Bundles Catalog`,
      numberOfItems: displayProducts.length,
      ...(!isGaming
        ? {
            offers: {
              '@type': 'AggregateOffer',
              priceCurrency: 'INR',
              lowPrice: stats.minPrice,
              highPrice: stats.maxPrice,
              offerCount: displayProducts.length,
              availability: 'https://schema.org/InStock',
            },
          }
        : {}),
    },
  };

  // 2. Structured Data: ItemList with rich Product nodes
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${category.name} Reels Bundles`,
    numberOfItems: displayProducts.length,
    itemListElement: displayProducts.slice(0, 24).map((p, idx) => {
      const productUrl = `${siteUrl}/product/${p.slug}`;
      const skipPrice = isGta6Identifier(p.slug);
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: productUrl,
        item: {
          '@type': 'Product',
          name: p.title,
          url: productUrl,
          image: toAbsoluteImageUrl(p.thumbnail, siteUrl),
          description:
            (p.shortDescription || p.description || `${p.title} – 1080P HD watermark-free reels bundle with instant Google Drive access.`)
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 200),
          brand: {
            '@type': 'Brand',
            name: 'Vaultzet',
          },
          ...(!skipPrice && p.personalPrice
            ? {
                offers: {
                  '@type': 'Offer',
                  priceCurrency: 'INR',
                  price: p.personalPrice,
                  availability: 'https://schema.org/InStock',
                  url: productUrl,
                },
              }
            : {}),
        },
      };
    }),
  };

  // 3. Structured Data: BreadcrumbList
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Shop',
        item: `${siteUrl}/shop`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: category.name,
        item: canonicalUrl,
      },
    ],
  };

  // 4. Structured Data: FAQPage
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: seo.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  return (
    <>
      {/* Structured Data: CollectionPage, ItemList, Breadcrumbs, FAQs */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionPageJsonLd) }}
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="py-6 sm:py-10 bg-transparent min-h-screen text-zinc-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">

          {/* Breadcrumb Navigation */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
            <Link href="/" className="hover:text-red-600 transition-colors">Home</Link>
            <span>/</span>
            <Link href="/shop" className="hover:text-red-600 transition-colors">Shop</Link>
            <span>/</span>
            <span className="text-slate-900 font-bold">{category.name}</span>
          </nav>

          {/* Hero Hub Header with Live Stats & Original Niche Editorial */}
          <header className="rounded-3xl p-6 sm:p-10 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white border border-red-500/30 shadow-lg space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black bg-red-600/20 text-red-300 border border-red-500/30 uppercase tracking-wider">
              <span>{category.icon || '🔥'}</span>
              <span>{seo.eyebrow}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight">
              {seo.h1}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
              {seo.intro}
            </p>

            {/* Live Collection Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Curated Packs</div>
                <div className="text-lg sm:text-xl font-black text-white mt-0.5">{stats.bundleCount} Bundles</div>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Total Ready Clips</div>
                <div className="text-lg sm:text-xl font-black text-amber-300 mt-0.5">
                  {stats.totalReels.toLocaleString('en-IN')}+ Reels
                </div>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                  {isGaming ? 'Video Quality' : 'Starts From'}
                </div>
                <div className="text-lg sm:text-xl font-black text-emerald-400 mt-0.5">
                  {isGaming ? '1080P 60FPS HD' : `₹${stats.minPrice} One-Time`}
                </div>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Fulfillment</div>
                <div className="text-lg sm:text-xl font-black text-rose-400 mt-0.5">Instant Drive</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold text-slate-200">
              <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
                <FolderOpen className="w-4 h-4 text-red-400" />
                Google Drive Lifetime Access
              </span>
              <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                100% Watermark-Free · 1080P HD
              </span>
              <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
                <TrendingUp className="w-4 h-4 text-rose-400" />
                Commercial &amp; Master Resell Rights
              </span>
            </div>
          </header>

          {/* Products Grid */}
          <section className="space-y-6">
            <div className="flex items-end justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                  Available {category.name} Bundles ({displayProducts.length})
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Explore high-retention packs. Click any bundle to inspect clip previews, specs, or unlock instantly with UPI.
                </p>
              </div>
              <Link
                href="/shop"
                className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1 shrink-0"
              >
                <span>View all shop bundles</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <CategoryProductsList
              products={displayProducts}
              categoryName={category.name}
            />
          </section>

          {/* Niche Creator Growth Playbook + Why Vaultzet Beats Resellers */}
          <section className="rounded-3xl p-6 sm:p-8 bg-white border border-slate-200/90 shadow-xs space-y-6">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 border border-red-200/60 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-lg sm:text-2xl font-black text-slate-950 tracking-tight">
                  {category.name} Creator Growth &amp; Monetization Playbook (2026)
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  How top Indian faceless theme pages turn {category.name} into consistent followers and revenue.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {seo.playbook.map((card) => (
                <article
                  key={card.badge}
                  className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2"
                >
                  <div className="text-[11px] font-black uppercase tracking-wider text-red-600">
                    {card.badge}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-950">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {card.body}
                  </p>
                </article>
              ))}
            </div>

            {/* Why Vaultzet vs Random Resellers */}
            <div className="rounded-2xl bg-slate-950 text-white p-5 sm:p-6 space-y-3 border border-slate-800">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                <Award className="w-4 h-4" />
                <span>Why Creators Choose Vaultzet Over Random Telegram Resellers</span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-[13px] text-slate-200">
                {seo.comparisonPoints.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 5 Niche-Specific FAQs (AEO / People Also Ask Optimized) */}
          <section className="rounded-3xl p-6 sm:p-8 bg-white border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-red-50 text-red-600 border border-red-200/60 flex items-center justify-center">
                <HelpCircle className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-slate-950 tracking-tight">
                  Frequently Asked Questions About {category.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Direct answers on video formats, watermark-free rights, instant UPI delivery, and reselling.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {seo.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 ${
                    idx === seo.faqs.length - 1 && seo.faqs.length % 2 === 1 ? 'md:col-span-2' : ''
                  }`}
                >
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {faq.q}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {faq.a}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Semantically Related Reels Niches Cluster */}
          {relatedCategories.length > 0 && (
            <section className="p-6 rounded-3xl bg-white border border-slate-200/90 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-black text-slate-950 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-red-600" />
                  <span>Related Viral Reels Niches for {category.name} Creators</span>
                </h2>
                <Link
                  href="/shop"
                  className="text-xs font-bold text-red-600 hover:text-red-700"
                >
                  Full Catalog &rarr;
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                {relatedCategories.map((rel) => (
                  <Link
                    key={rel.slug}
                    href={`/category/${rel.slug}`}
                    className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-red-400 hover:bg-red-50/60 text-xs font-bold text-slate-800 hover:text-red-700 transition-all flex items-center gap-1.5"
                  >
                    <span>{rel.icon || '🔥'}</span>
                    <span className="truncate">{rel.name}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Complete Crawlable All-Categories Directory (Zero Orphaned Category Hubs) */}
          <section className="p-6 rounded-3xl bg-white border border-slate-200/90 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900">
                Explore All {allDirectoryCategories.length} Reels Bundle Categories on Vaultzet:
              </h3>
              <Link
                href="/store-build"
                className="text-xs font-bold text-red-600 hover:text-red-700"
              >
                Want your own reels store? Launch in 2 days &rarr;
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {allDirectoryCategories.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/category/${cat.slug}`}
                  prefetch={false}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                    cat.slug === category.slug
                      ? 'bg-red-600 text-white border-red-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                  }`}
                >
                  {cat.icon || '✨'} {cat.name}
                </Link>
              ))}
              <Link
                href="/shop"
                className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors"
              >
                Browse All Bundles in Shop &rarr;
              </Link>
            </div>
          </section>

        </div>
      </div>
    </>
  );
}
