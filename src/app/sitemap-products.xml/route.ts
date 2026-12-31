import { NextResponse } from 'next/server';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import { getProductLastmod } from '@/lib/sitemapDates';

export const revalidate = 3600;

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');

  let customProducts: Awaited<ReturnType<typeof fetchCustomProducts>> = [];
  try {
    customProducts = await fetchCustomProducts();
  } catch (e) {
    console.error('Sitemap products fetch failed:', e);
  }

  const allProducts = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  const seenSlugs = new Set<string>();
  const urls: string[] = [];

  for (const p of allProducts) {
    const slug = String(p.slug || '').trim();
    if (!slug || seenSlugs.has(slug.toLowerCase())) continue;
    seenSlugs.add(slug.toLowerCase());

    const rawThumb = String(p.thumbnail || '').trim();
    const imageLoc = rawThumb
      ? rawThumb.startsWith('http://') || rawThumb.startsWith('https://')
        ? rawThumb
        : `${baseUrl}${rawThumb.startsWith('/') ? '' : '/'}${rawThumb}`
      : '';
    const imageBlock = imageLoc
      ? `\n    <image:image>\n      <image:loc>${escapeXml(imageLoc)}</image:loc>\n      <image:title>${escapeXml(p.title || slug)}</image:title>\n    </image:image>`
      : '';

    const isPriorityFlagship = slug.includes('gta') || slug === '3d-tech-explainer';
    urls.push(`  <url>
    <loc>${baseUrl}/product/${encodeURIComponent(slug)}</loc>
    <lastmod>${getProductLastmod(slug, p.updatedAt, p.createdAt)}</lastmod>
    <changefreq>${isPriorityFlagship ? 'daily' : 'weekly'}</changefreq>
    <priority>${isPriorityFlagship ? '1.0' : p.isHot || p.isTrending ? '0.9' : '0.8'}</priority>${imageBlock}
  </url>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
