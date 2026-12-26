import type { Metadata } from 'next';
import StoreBuildClient from './StoreBuildClient';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(
  /\/+$/,
  ''
);
const PAGE_URL = `${SITE_URL}/store-build`;
const OG_IMAGE = `${SITE_URL}/store-build/og-store-build.jpg`;

export const metadata: Metadata = {
  title: {
    absolute:
      'Digital Product Store Build in ₹2,000 | Free 1-Year .shop/.store Domain, Hosting & CRM Admin Panel',
  },
  description:
    'Get your own ready-to-sell digital product & reels bundle store built in just 2 days for ₹2,000. Includes 1-Year Free Hosting, Free .shop or .store Domain, All Products Free Setup, Your Own Payment Gateway & Easy CRM Admin Panel.',
  keywords: [
    'digital product store build india',
    'digital product website in 2000 rupees',
    'reels bundle website banwaye',
    'reels bundle store development india',
    'ready made digital downloads store india',
    'ecommerce website with free domain and hosting india',
    'create reels bundle selling website',
    'digital store with admin panel and crm dashboard',
    'cashfree payment gateway website setup india',
    '2 day website delivery india',
    'shop domain free website build',
    'store domain free digital store',
    'vaultzet studio store build',
    'custom digital storefront agency india',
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
    title: 'Launch Your Own Digital Store in 2 Days for ₹2,000 — Free 1-Year Domain & Hosting',
    description:
      'Turnkey digital storefront delivered in 48 hours: Free 1-Year Hosting & .shop/.store Domain, All Products Free Setup, Your Own Payment Gateway & Easy CRM Admin Panel.',
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'VaultZet Studio — ₹2,000 Digital Product Store Build with Free Domain, Hosting & CRM Admin Panel',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Get Your Own Digital Product Store Built in 2 Days — ₹2,000 All-Inclusive',
    description:
      'Includes Free 1-Year Hosting, Free .shop/.store Domain, All Products Free Setup, Own Payment Gateway & CRM Admin Dashboard.',
    images: [OG_IMAGE],
  },
};

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Service',
      '@id': `${PAGE_URL}/#service`,
      name: 'Turnkey Digital Product & Reels Bundle Store Build',
      serviceType: 'E-Commerce & Digital Store Development',
      url: PAGE_URL,
      image: OG_IMAGE,
      description:
        'Complete custom digital product storefront delivered in 2 days for ₹2,000 including 1-year free hosting, free .shop or .store domain, all products free setup, your own payment gateway integration, and an easy-to-use CRM Admin Panel.',
      provider: {
        '@type': 'Organization',
        name: 'VaultZet Studio',
        url: SITE_URL,
        telephone: '+91-7895317940',
      },
      areaServed: ['IN', 'Worldwide'],
      offers: {
        '@type': 'Offer',
        url: PAGE_URL,
        priceCurrency: 'INR',
        price: '2000',
        availability: 'https://schema.org/InStock',
        description:
          'One-time ₹2,000 complete store build with 1-year free hosting, 1-year free .shop or .store domain, all products free setup, own payment gateway, and CRM Admin Panel.',
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: SITE_URL,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Store Build Service',
          item: PAGE_URL,
        },
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Does ₹2,000 really include both 1-year hosting and a .shop or .store domain?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. The ₹2,000 one-time build fee covers complete storefront development, all products free setup, CRM admin panel, payment gateway setup, 1 full year of hosting, and 1 full year of your chosen .shop or .store domain with zero hidden charges.',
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

export default function StoreBuildPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <StoreBuildClient />
    </>
  );
}
