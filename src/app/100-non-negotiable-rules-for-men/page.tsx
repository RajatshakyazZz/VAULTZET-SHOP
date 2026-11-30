import { Metadata } from 'next';
import { EBOOK_PRODUCT_ID, fetchEbookLandingConfig } from '@/lib/ebookLanding';
import EbookLandingClient from '@/app/ebook/EbookLandingClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const EBOOK_CANONICAL_PATH = '/100-non-negotiable-rules-for-men';

export async function generateMetadata(): Promise<Metadata> {
  const config = await fetchEbookLandingConfig();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}${EBOOK_CANONICAL_PATH}`;
  const seoTitle = `${config.title} — ${config.hindiTitle}`;
  const seoDescription =
    'Download 100 Non-Negotiable Rules For Men in Easy Hindi PDF & English PDF with clear explanations and real-life examples. Instant Google Drive access via UPI or card.';
  const imageUrl = config.featuredImage?.startsWith('http')
    ? config.featuredImage
    : `${siteUrl}/og-image.png`;

  return {
    title: seoTitle,
    description: seoDescription,
    keywords: [
      '100 non negotiable rules for men',
      '100 non negotiable rules for men pdf',
      '100 non negotiable rules for men hindi pdf',
      '100 non negotiable rules for men book download',
      'purushon ke liye 100 atal niyam',
      'purushon ke liye 100 atal niyam pdf',
      'esquire 100 non negotiable rules for men pdf',
      'men self improvement book hindi english pdf',
      'gentleman etiquette book pdf india',
      'vaultzet 100 rules for men',
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      url: canonicalUrl,
      siteName: 'Vaultzet',
      locale: 'en_IN',
      type: 'book',
      images: [{ url: imageUrl, alt: config.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: seoTitle,
      description: seoDescription,
      images: [imageUrl],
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
  };
}

export default async function EbookCanonicalPage() {
  const config = await fetchEbookLandingConfig();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}${EBOOK_CANONICAL_PATH}`;

  const bookProductJsonLd = {
    '@context': 'https://schema.org',
    '@type': ['Book', 'Product'],
    name: config.title,
    alternateName: config.hindiTitle,
    url: canonicalUrl,
    mainEntityOfPage: canonicalUrl,
    sku: EBOOK_PRODUCT_ID,
    bookFormat: 'EBook',
    inLanguage: ['hi', 'en'],
    about: [
      { '@type': 'Thing', name: 'Personal Development for Men' },
      { '@type': 'Thing', name: 'Gentleman Etiquette & Communication' },
      { '@type': 'Thing', name: 'Self-Discipline & Confidence' },
    ],
    description:
      '100 Non-Negotiable Rules For Men (Esquire-inspired classic rules) simplified into Easy Hindi PDF & English PDF with clear explanations and real-life examples.',
    brand: {
      '@type': 'Brand',
      name: 'Vaultzet',
    },
    ...(config.featuredImage ? { image: [config.featuredImage, ...(config.galleryImages || [])] } : {}),
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'INR',
      price: config.price,
      priceValidUntil: '2027-12-31',
      availability: config.enabled
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: config.ratingValue || '4.9',
      reviewCount: '485',
      bestRating: '5',
      worstRating: '1',
    },
    review: config.testimonials.map((t) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: t.name },
      reviewBody: t.quote,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: '5',
        bestRating: '5',
      },
    })),
  };

  const faqJsonLd =
    config.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: config.faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        }
      : null;

  const howToJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'How to Download 100 Non-Negotiable Rules For Men in Hindi & English PDF',
    description:
      'Instant digital download steps for the Hindi and English PDF editions with explanation and real-life examples.',
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Visit the Official Edition Page',
        text: 'Open the 100 Non-Negotiable Rules For Men Hindi & English PDF page and click Get Instant Access.',
        url: canonicalUrl,
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Complete UPI or Card Checkout',
        text: 'Enter your Gmail and WhatsApp number and pay securely via Cashfree UPI, PhonePe, Google Pay, Paytm, or Card.',
        url: `${siteUrl}/ebook/checkout`,
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: 'Download Both Hindi & English PDFs Instantly',
        text: 'Access both PDFs immediately on the confirmation screen and in your Gmail inbox for lifetime mobile reading.',
        url: canonicalUrl,
      },
    ],
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: config.title, item: canonicalUrl },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(bookProductJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(howToJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
      <EbookLandingClient config={config} />
    </>
  );
}
