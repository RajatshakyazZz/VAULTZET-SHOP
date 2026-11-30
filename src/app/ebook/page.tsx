import { Metadata } from 'next';
import { EBOOK_PRODUCT_ID, fetchEbookLandingConfig } from '@/lib/ebookLanding';
import EbookLandingClient from './EbookLandingClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const config = await fetchEbookLandingConfig();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}/ebook`;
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
      'vaultzet ebook',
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

export default async function EbookLandingPage() {
  const config = await fetchEbookLandingConfig();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}/ebook`;

  const bookProductJsonLd = {
    '@context': 'https://schema.org',
    '@type': ['Book', 'Product'],
    name: config.title,
    alternateName: config.hindiTitle,
    url: canonicalUrl,
    sku: EBOOK_PRODUCT_ID,
    bookFormat: 'EBook',
    inLanguage: ['hi', 'en'],
    description:
      '100 Non-Negotiable Rules For Men in Easy Hindi PDF & English PDF with simple explanations and real-life examples.',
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
