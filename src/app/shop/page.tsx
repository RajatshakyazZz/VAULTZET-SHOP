import type { Metadata } from 'next';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import ShopClient from './ShopClient';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  return {
    title: 'Shop All 130+ Viral Reels Bundles (Instant Google Drive Access)',
    description:
      'Browse and download 130+ high-retention AI reels, meme packs, devotional reels, and faceless Shorts bundles with instant Google Drive delivery.',
    alternates: {
      canonical: `${siteUrl}/shop`,
    },
  };
}

export default async function ShopPage() {
  let customProducts: Awaited<ReturnType<typeof fetchCustomProducts>> = [];
  try {
    customProducts = await fetchCustomProducts();
  } catch (e) {
    console.warn('ShopPage SSR fetch fallback:', e);
  }

  const initialBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  return <ShopClient initialBundles={initialBundles} />;
}
