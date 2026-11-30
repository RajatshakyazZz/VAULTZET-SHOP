import { Metadata } from 'next';
import { fetchEbookLandingConfig } from '@/lib/ebookLanding';
import EbookLandingClient from './EbookLandingClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const config = await fetchEbookLandingConfig();
  return {
    title: `${config.title} — 3-in-1 Instant Edition`,
    description: config.heroSubheadline,
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      title: config.title,
      description: config.heroSubheadline,
      type: 'website',
      ...(config.featuredImage ? { images: [{ url: config.featuredImage }] } : {}),
    },
  };
}

export default async function EbookLandingPage() {
  const config = await fetchEbookLandingConfig();
  return <EbookLandingClient config={config} />;
}
