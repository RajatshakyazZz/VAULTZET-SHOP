import type { Metadata } from 'next';
import KidsSheetLandingClient from './KidsSheetLandingClient';
import { KIDS_SHEET_HERO_IMAGE, KIDS_SHEET_PRODUCT } from '@/lib/kidsSheet';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: '15,000+ Printable Kids Worksheets Bundle (Ages 2–7) | Vaultzet Store',
  description:
    'Get 15,000+ printable kids worksheets for Playgroup, Nursery, LKG, UKG & Class 1 (ages 2 to 7). Instant digital PDF & ZIP download at ₹199 one-time. Print at home anytime.',
  alternates: {
    canonical: 'https://www.vaultzet.shop/kids-sheet',
  },
  openGraph: {
    type: 'website',
    url: 'https://www.vaultzet.shop/kids-sheet',
    title: '15,000+ Printable Kids Worksheets Bundle — Playgroup to Class 1',
    description:
      'A neat printable worksheet set for Playgroup, Nursery, LKG, UKG & Class 1. Download in minutes, print at home, and keep kids happily busy without screens.',
    siteName: 'Vaultzet Store',
    locale: 'en_IN',
    images: [
      {
        url: KIDS_SHEET_HERO_IMAGE,
        width: 1200,
        height: 900,
        alt: '15,000+ Printable Kids Worksheets Bundle Box Preview',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '15,000+ Printable Kids Worksheets Bundle — ₹199',
    description:
      'Playgroup to Class 1 printable activity sheets for ages 2–7. Instant digital download + 2 free bonus packs.',
    images: [KIDS_SHEET_HERO_IMAGE],
  },
};

export default function KidsSheetPage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: KIDS_SHEET_PRODUCT.title,
    image: [KIDS_SHEET_HERO_IMAGE],
    description: KIDS_SHEET_PRODUCT.shortDescription,
    brand: {
      '@type': 'Brand',
      name: 'Vaultzet Store',
    },
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}/kids-sheet`,
      priceCurrency: 'INR',
      price: '199',
      availability: 'https://schema.org/InStock',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <KidsSheetLandingClient />
    </>
  );
}
