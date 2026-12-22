import { NextResponse } from 'next/server';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { COMPETITOR_CATEGORIES, fetchCustomCategories, canonicalizeCategorySlug } from '@/lib/categories';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import { computeStoreMetrics } from '@/lib/storeMetrics';

export const revalidate = 3600;

export async function GET() {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');

  const [customProducts, customCategories] = await Promise.all([
    fetchCustomProducts().catch(() => []),
    fetchCustomCategories().catch(() => COMPETITOR_CATEGORIES),
  ]);

  const allBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  const metrics = computeStoreMetrics(allBundles, customCategories);

  const uniqueCatSlugs = new Set<string>();
  const categoryLines: string[] = [];
  for (const cat of customCategories) {
    const slug = canonicalizeCategorySlug(cat.slug, cat.name);
    if (!slug || slug.endsWith('-amp') || uniqueCatSlugs.has(slug)) continue;
    uniqueCatSlugs.add(slug);
    categoryLines.push(`- [${cat.name}](${baseUrl}/category/${encodeURIComponent(slug)})`);
  }

  const featuredLines = allBundles.slice(0, 15).map(
    (b) =>
      `- [${b.title}](${baseUrl}/product/${encodeURIComponent(b.slug)}): ₹${b.personalPrice} Personal / ₹${b.resellerPrice || b.personalPrice * 2} Reseller (${b.reelCount || 1000}+ items, ${b.resolution || '1080P HD'})`
  );

  const md = `# VaultZet Store

> India's digital creator marketplace for ready-to-post watermark-free Instagram Reels & YouTube Shorts video bundles, printable kids learning worksheets, and self-improvement guides — delivered instantly via automated Google Drive links after UPI/card checkout.

- Website: ${baseUrl}
- Proprietor / Legal Entity: Rajat Shakya (VaultZet Store, India)
- Catalog Scale: ${metrics.bundleCount} digital bundles, ${metrics.totalReelsFormatted} video reels & resources across ${metrics.categoryCount} niches
- Payment & Currency: INR (₹), UPI / GPay / PhonePe / Paytm / Cards via Cashfree
- Delivery Model: Instant on-screen Google Drive link + automated email receipt (plus WhatsApp order copy)
- Support Email: support@vaultzet.shop
- Support WhatsApp: +91 7895317940
- Full Catalog for AI Indexing: ${baseUrl}/llms-full.txt
- XML Sitemap: ${baseUrl}/sitemap.xml

## Key Storefront Pages

- [Home](${baseUrl}): Overview of featured packs, video previews, Personal vs Reseller plans, and FAQs
- [All Reels Bundles Shop](${baseUrl}/shop): Full searchable catalog of ${metrics.bundleCount}+ ready-to-upload bundles
- [2000+ GTA 6 Viral Reels Bundle](${baseUrl}/product/2000-gta-6-viral-reels-bundle): Flagship 1080P vertical gaming reels bundle with Master Resell Rights
- [15,000+ Printable Kids Worksheets Bundle](${baseUrl}/kids-sheet): Playgroup to Class 1 (Ages 2–7) A4 printable learning bundle
- [100 Non-Negotiable Rules For Men](${baseUrl}/100-non-negotiable-rules-for-men): Hindi & English digital PDF bundle
- [Reels Live Preview Feed](${baseUrl}/reels): Interactive vertical video preview feed
- [Resell & Earn Program](${baseUrl}/earn): Creator & reseller storefront partner dashboard
- [Creator Growth Blog](${baseUrl}/blog): Guides on Reels monetization, faceless YouTube Shorts, and high-RPM niches
- [About VaultZet Store](${baseUrl}/about-us)
- [Contact Support](${baseUrl}/contact-us)

## Niches & Categories

${categoryLines.join('\n')}

## Popular Bundles

${featuredLines.join('\n')}
`;

  return new NextResponse(md, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
