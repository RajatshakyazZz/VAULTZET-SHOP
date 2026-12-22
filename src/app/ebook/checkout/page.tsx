import { Metadata } from 'next';
import { fetchEbookLandingConfig } from '@/lib/ebookLanding';
import EbookCheckoutClient from './EbookCheckoutClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const config = await fetchEbookLandingConfig();
  return {
    title: `Secure Checkout — ${config.title}`,
    description: 'Complete secure Cashfree UPI / Card payment for instant 3-in-1 Google Drive access.',
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function EbookCheckoutPage() {
  const config = await fetchEbookLandingConfig();
  return <EbookCheckoutClient config={config} />;
}
