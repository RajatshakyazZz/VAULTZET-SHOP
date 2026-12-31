import type { Metadata } from 'next';
import StoreBuildClient, { type StoreBuildProductItem } from './StoreBuildClient';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';

export const revalidate = 300;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(
  /\/+$/,
  ''
);
const PAGE_URL = `${SITE_URL}/store-build`;
const OG_IMAGE = `${SITE_URL}/store-build/og-store-build.jpg`;
const LOGO_URL = `${SITE_URL}/logo.png`;

export const metadata: Metadata = {
  title: {
    absolute:
      'Digital Product Store Build at ₹1,999 (60% OFF) | Free 1-Year .shop/.store Domain, Hosting & CRM Panel — VaultZet Studio',
  },
  description:
    'Launch your own ready-to-sell digital product & reels bundle store in 2 days for ₹1,999 (60% OFF from ₹4,999). Includes 1-Year Free Hosting, Free .shop or .store Domain, 120+ Products Free Setup, Your Own Payment Gateway & Easy CRM Admin Panel.',
  keywords: [
    'digital product store build 1999',
    'reels bundle website in 1999 rupees',
    'reels bundle website banwaye india',
    'digital store development agency india',
    'ready made digital downloads store 1999',
    'ecommerce website with free domain and hosting india',
    'create reels bundle selling website india',
    'digital product store with admin panel and crm',
    'cashfree razorpay payment gateway website setup',
    '2 day website delivery india',
    'free shop domain website build india',
    'free store domain digital storefront',
    'vaultzet studio store build',
    '60 percent off ecommerce store build india',
  ],
  alternates: {
    canonical: PAGE_URL,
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
    locale: 'en_IN',
    url: PAGE_URL,
    siteName: 'VaultZet Studio',
    title: 'Launch Your Own Digital Store in 2 Days — ₹1,999 (60% OFF from ₹4,999)',
    description:
      'Complete digital storefront delivered in 48 hours: Free 1-Year Hosting & .shop/.store Domain, All Products Free Setup, Your Own Payment Gateway & Easy CRM Admin Panel.',
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'VaultZet Studio — Digital Product Store Build at ₹1,999 (60% OFF) with Live Storefront, Free Domain, Hosting & CRM Admin Panel',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Get Your Digital Product Store Built in 2 Days — ₹1,999 (60% OFF)',
    description:
      'Cut price ₹4,999 → Sale ₹1,999 (60% OFF). Includes Free 1-Year Hosting, Free .shop/.store Domain, All Products Free Setup, Own Payment Gateway & CRM Admin Dashboard.',
    images: [OG_IMAGE],
  },
};

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#studio`,
      name: 'VaultZet Studio',
      url: PAGE_URL,
      logo: {
        '@type': 'ImageObject',
        url: LOGO_URL,
      },
      email: 'support@vaultzet.shop',
    },
    {
      '@type': 'Service',
      '@id': `${PAGE_URL}/#service`,
      name: 'Turnkey Digital Product & Reels Bundle Store Build (60% OFF)',
      serviceType: 'E-Commerce & Digital Store Development',
      url: PAGE_URL,
      image: [
        OG_IMAGE,
        `${SITE_URL}/store-build/store-homepage-screenshot.webp`,
        `${SITE_URL}/store-build/admin-dashboard-screenshot.webp`,
      ],
      description:
        'Complete custom digital product storefront delivered in 2 days for ₹1,999 (60% OFF regular ₹4,999) including 1-year free hosting, free .shop or .store domain, all products free setup, your own payment gateway integration, and an easy-to-use CRM Admin Panel.',
      provider: {
        '@id': `${SITE_URL}/#studio`,
      },
      areaServed: ['IN', 'Worldwide'],
      offers: {
        '@type': 'Offer',
        url: PAGE_URL,
        priceCurrency: 'INR',
        price: '1999',
        priceSpecification: [
          {
            '@type': 'UnitPriceSpecification',
            price: '1999',
            priceCurrency: 'INR',
            priceType: 'https://schema.org/SalePrice',
          },
          {
            '@type': 'UnitPriceSpecification',
            price: '4999',
            priceCurrency: 'INR',
            priceType: 'https://schema.org/ListPrice',
          },
        ],
        availability: 'https://schema.org/InStock',
        description:
          'Limited-time 60% OFF one-time ₹1,999 (regular ₹4,999) complete store build with 1-year free hosting, 1-year free .shop or .store domain, all products free setup, own payment gateway, and CRM Admin Panel.',
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'VaultZet',
          item: SITE_URL,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Digital Store Build (₹1,999 — 60% OFF)',
          item: PAGE_URL,
        },
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Does ₹1,999 really include both 1-year hosting and a .shop or .store domain?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. At ₹1,999 (60% OFF from ₹4,999), the one-time build fee covers complete storefront development, all products free setup, CRM admin panel, payment gateway setup, 1 full year of hosting, and 1 full year of your chosen .shop or .store domain with zero hidden charges.',
          },
        },
        {
          '@type': 'Question',
          name: 'How fast will my digital product store be delivered?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Your entire digital product store is built, loaded with products, tested end-to-end, and handed over live within 2 days (48 hours).',
          },
        },
        {
          '@type': 'Question',
          name: 'Will customer payments go directly into my own bank account?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. We connect your own payment gateway (Cashfree, Razorpay, or UPI) directly to your store so 100% of your sales revenue settles straight into your bank account.',
          },
        },
        {
          '@type': 'Question',
          name: 'Do I need coding or technical skills to run the Admin Panel?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No coding is required. The CRM & Admin Panel lets you add products, update prices, manage coupons, view revenue analytics, and track orders effortlessly from mobile or desktop.',
          },
        },
        {
          '@type': 'Question',
          name: 'Can I sell Reels Bundles, Ebooks, Courses, Templates, or Printable Worksheets?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. The store supports all digital download products including reels bundles, Canva templates, printable kids worksheets, ebooks, and courses with instant automated delivery.',
          },
        },
      ],
    },
  ],
};

async function loadIncludedProducts(): Promise<StoreBuildProductItem[]> {
  let catalog = BUNDLE_PRODUCTS;
  try {
    const custom = await fetchCustomProducts(false).catch(() => []);
    if (Array.isArray(custom) && custom.length > 0) {
      catalog = getAllCatalogBundles(custom, BUNDLE_PRODUCTS);
    }
  } catch {
    catalog = BUNDLE_PRODUCTS;
  }

  const seen = new Set<string>();
  const compact: StoreBuildProductItem[] = [];
  for (const item of catalog) {
    if (!item || item.isUpcoming) continue;
    const slug = String(item.slug || item.id || '').trim().toLowerCase();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);

    const cover = String(item.thumbnail || item.galleryImages?.[0] || '').trim();
    compact.push({
      id: String(item.id || slug),
      slug,
      title: String(item.title || 'Digital Reels Bundle').trim(),
      category: String(item.category || 'Viral Reels').trim(),
      reelCount: Math.max(0, Number(item.reelCount) || 0),
      thumbnail: cover,
      price: Math.max(0, Number(item.personalPrice) || 99),
    });
  }

  return compact;
}

export default async function StoreBuildPage() {
  const includedProducts = await loadIncludedProducts();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <StoreBuildClient includedProducts={includedProducts} />
    </>
  );
}
