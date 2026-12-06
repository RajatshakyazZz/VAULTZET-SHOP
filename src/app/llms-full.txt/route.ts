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

  const bundleSections = allBundles.map((b) => {
    const desc = String(b.shortDescription || b.description || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260);
    return `### ${b.title}
- URL: ${baseUrl}/product/${encodeURIComponent(b.slug)}
- Category: ${b.category || 'Reels Bundle'}
- Price: ₹${b.personalPrice} (Personal License) | ₹${b.resellerPrice || b.personalPrice * 2} (Reseller / Master Resell Rights)
- Contents: ${b.reelCount || 1000}+ items | Resolution: ${b.resolution || '1080P Full HD'} | Format: ${b.format || 'MP4'} | 100% Watermark-Free
- Summary: ${desc}`;
  });

  const md = `# VaultZet Store — Complete AI Catalog Reference

> Authoritative product and policy summary for ${baseUrl}

- Brand Name: VaultZet Store (Proprietor: Rajat Shakya)
- Country & Currency: India (INR ₹)
- Total Bundles: ${metrics.bundleCount} | Total Reels: ${metrics.totalReelsFormatted} | Categories: ${metrics.categoryCount}
- Checkout & Fulfillment: Cashfree Payment Gateway (UPI, GPay, PhonePe, Paytm, Cards) -> instant on-screen Google Drive link + automated email
- Licensing:
  - Personal License: Commercial creator use on Instagram Reels, YouTube Shorts, Facebook Reels
  - Reseller License: Includes Master Resell Rights (MRR) + built-in VaultZet Reseller Storefront (${baseUrl}/earn)
- Customer Support: support@vaultzet.shop | WhatsApp +91 7895317940
- Policies: ${baseUrl}/terms-and-conditions | ${baseUrl}/privacy-policy | ${baseUrl}/refund-policy

## Special Standalone Bundles

- [15,000+ Printable Kids Worksheets Bundle (Ages 2–7)](${baseUrl}/kids-sheet): Print-ready A4 PDF & activity sheets covering alphabets, numbers, tracing, coloring, phonics, and logic puzzles.
- [100 Non-Negotiable Rules For Men](${baseUrl}/100-non-negotiable-rules-for-men): Dual Hindi + English PDF lifestyle and mindset handbook.

## Complete Catalog (${allBundles.length} Bundles)

${bundleSections.join('\n\n')}
`;

  return new NextResponse(md, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
