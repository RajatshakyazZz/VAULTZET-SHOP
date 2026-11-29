import type { Metadata } from 'next';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import ShopClient from './ShopClient';

export const revalidate = 3600;

interface ShopPageProps {
  searchParams?: Promise<{
    page?: string;
    s?: string;
    q?: string;
    sort?: string;
  }>;
}

function parsePositivePage(raw?: string): number {
  const n = Number.parseInt(String(raw || '1'), 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

export async function generateMetadata({ searchParams }: ShopPageProps): Promise<Metadata> {
  const sp = (await searchParams) || {};
  const page = parsePositivePage(sp.page);
  const query = String(sp.s || sp.q || '').trim();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalPath = page > 1 && !query ? `/shop?page=${page}` : '/shop';

  return {
    title:
      query
        ? `Search: "${query}" — All Reels Bundles`
        : page > 1
        ? `All Reels Bundles — Page ${page} | Vaultzet`
        : 'Shop All 130+ Viral Reels Bundles (Instant Google Drive Access)',
    description:
      'Browse and download 130+ high-retention AI reels, meme packs, devotional reels, and faceless Shorts bundles with instant Google Drive delivery.',
    alternates: {
      canonical: `${siteUrl}${canonicalPath}`,
    },
    ...(query ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const sp = (await searchParams) || {};
  const initialPage = parsePositivePage(sp.page);
  const initialSearchQuery = String(sp.s || sp.q || '').trim();
  const rawSort = String(sp.sort || 'popular');
  const initialSort =
    rawSort === 'price-low' || rawSort === 'price-high' || rawSort === 'reels' ? rawSort : 'popular';

  let customProducts: Awaited<ReturnType<typeof fetchCustomProducts>> = [];
  try {
    customProducts = await fetchCustomProducts();
  } catch (e) {
    console.warn('ShopPage SSR fetch fallback:', e);
  }

  const initialBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  return (
    <ShopClient
      initialBundles={initialBundles}
      initialPage={initialPage}
      initialSearchQuery={initialSearchQuery}
      initialSort={initialSort}
    />
  );
}
