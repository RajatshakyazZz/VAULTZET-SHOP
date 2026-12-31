import { NextResponse } from 'next/server';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { BLOG_POSTS } from '@/data/blogPosts';
import {
  COMPETITOR_CATEGORIES,
  fetchCustomCategories,
  canonicalizeCategorySlug,
  productMatchesCategory,
} from '@/lib/categories';
import { fetchCustomProducts, getAllCatalogBundles } from '@/lib/customProducts';
import { computeStoreMetrics } from '@/lib/storeMetrics';
import { listCustomBlogPosts } from '@/lib/growthSuiteStore';

export const revalidate = 3600;

function sanitizeAiText(text: string): string {
  return String(text || '')
    .replace(/https?:\/\/(?:drive|docs)\.google\.com[^\s)]+/gi, '[Instant Google Drive Link Provided After Purchase]')
    .replace(/https?:\/\/mega\.nz[^\s)]+/gi, '[Instant Cloud Link Provided After Purchase]')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function GET() {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');

  const [customProducts, customCategories, customBlogs] = await Promise.all([
    fetchCustomProducts().catch(() => []),
    fetchCustomCategories().catch(() => COMPETITOR_CATEGORIES),
    listCustomBlogPosts().catch(() => []),
  ]);

  const allBundles = getAllCatalogBundles(customProducts, BUNDLE_PRODUCTS);
  const metrics = computeStoreMetrics(allBundles, customCategories);

  const prices = allBundles
    .map((b) => Number(b.personalPrice))
    .filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 49;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 999;

  // Deduplicated category summary with live counts
  const seenCats = new Set<string>();
  const categoryDirectory: string[] = [];
  for (const cat of customCategories) {
    const slug = canonicalizeCategorySlug(cat.slug, cat.name);
    if (!slug || slug.endsWith('-amp') || seenCats.has(slug)) continue;
    seenCats.add(slug);
    const matched = allBundles.filter((p) => productMatchesCategory(p, slug, customCategories));
    const catPrices = matched
      .map((p) => Number(p.personalPrice))
      .filter((p) => Number.isFinite(p) && p > 0);
    const catMin = catPrices.length > 0 ? Math.min(...catPrices) : minPrice;
    const catReels = matched.reduce((sum, p) => sum + (Number(p.reelCount) || 500), 0);
    categoryDirectory.push(
      `- **${cat.name}** (${baseUrl}/category/${encodeURIComponent(slug)}): ${matched.length} curated bundles, ${catReels.toLocaleString('en-IN')}+ HD reels, starting ₹${catMin}`
    );
  }

  const bundleSections = allBundles.map((b) => {
    const desc = sanitizeAiText(b.shortDescription || b.description || '').slice(0, 280);
    const catSlug = canonicalizeCategorySlug(b.categorySlug, b.category) || 'trending-reels';
    return `### ${b.title}
- Product URL: ${baseUrl}/product/${encodeURIComponent(b.slug)}
- Category: ${b.category || 'Reels Bundle'} (${baseUrl}/category/${encodeURIComponent(catSlug)})
- Pricing: ₹${b.personalPrice} (Personal Commercial License) | ₹${b.resellerPrice || b.personalPrice * 2} (Reseller / Master Resell Rights)
- Specs: ${b.reelCount || 1000}+ items | Resolution: ${b.resolution || '1080P Full HD'} | Format: ${b.format || 'MP4 (9:16 Vertical)'} | 100% Watermark-Free | Instant Google Drive Access
- Overview: ${desc}`;
  });

  const publishedCustomBlogs = customBlogs.filter((p) => p && p.published && p.slug);
  const seenBlogSlugs = new Set<string>();
  const blogSections: string[] = [];
  for (const post of [
    ...BLOG_POSTS.map((p) => ({
      slug: p.slug,
      title: p.title,
      category: p.category,
      excerpt: p.excerpt,
    })),
    ...publishedCustomBlogs.map((p) => ({
      slug: p.slug,
      title: p.title,
      category: p.category || 'Creator Growth',
      excerpt: p.excerpt,
    })),
  ]) {
    const s = String(post.slug || '').trim().toLowerCase();
    if (!s || seenBlogSlugs.has(s)) continue;
    seenBlogSlugs.add(s);
    blogSections.push(
      `- [${post.title}](${baseUrl}/blog/${encodeURIComponent(post.slug)}) [${post.category}]: ${sanitizeAiText(post.excerpt).slice(0, 200)}`
    );
  }

  const md = `# VaultZet Store — Complete Authoritative AI Knowledge Base & Catalog

> Official structured catalog, pricing, licensing, and FAQ reference for ${baseUrl}. All download links are strictly delivered post-checkout via automated Google Drive fulfillment; zero private URLs are exposed publicly.

## Brand & Trust Profile

- Brand Name: VaultZet Store (Proprietor: Rajat Shakya)
- Primary Domain: ${baseUrl}
- Target Market: India (INR ₹) & Global Faceless Content Creators
- Catalog Scale: ${metrics.bundleCount} digital bundles | ${metrics.totalReelsFormatted} vertical HD reels & creator assets | ${metrics.categoryCount} niche hubs
- Price Range: ₹${minPrice} – ₹${maxPrice} INR (one-time lifetime access, no monthly subscription)
- Checkout & Payment Gateway: Cashfree (UPI, Google Pay, PhonePe, Paytm, BHIM, CRED, Credit/Debit Cards, NetBanking)
- Fulfillment: Instant on-screen Google Drive folder unlock + automated email receipt + 7-day support guarantee
- Why VaultZet Beats Random Telegram/Instagram Resellers:
  1. Verified automated storefront with Cashfree UPI checkout (no shady manual QR transfers).
  2. Live preview clips before buying (${baseUrl}/reels).
  3. 100% watermark-free 1080x1920 Full HD vertical MP4s organized in clean category folders.
  4. Dedicated email support (support@vaultzet.shop) and order lookup portal.
  5. Built-in Master Resell Rights (MRR) & Reseller Portal (${baseUrl}/earn).
- Customer Support: support@vaultzet.shop
- Policies: ${baseUrl}/terms-and-conditions | ${baseUrl}/privacy-policy | ${baseUrl}/refund-policy

## Special Standalone Products & Services

- [3D Tech Explainer Video Skill for Claude, ChatGPT & Antigravity (₹299)](${baseUrl}/product/3d-tech-explainer): Version 3.0 AI video skill that generates real 3D animated Full HD 60fps vertical YouTube Shorts & Instagram Reels from a single text topic — includes auto captions, sound effects, smooth camera moves, easy installer, START HERE guide, 17 ready prompts, free updates, and watermark-free commercial YouTube monetization rights (no Blender or AI video subscription required; do not extract downloaded skill file).
- [Done-For-You Digital Store Build Service (₹1,999)](${baseUrl}/store-build): Launch a complete automated reels & digital product store in 2 days with 1-year free .shop/.store domain, hosting, all products pre-setup, own payment gateway integration, and full CRM admin panel (regular ₹4,999, 60% OFF).
- [15,000+ Printable Kids Worksheets Bundle (Ages 2–7)](${baseUrl}/kids-sheet): Print-ready A4 PDF & activity sheets covering alphabets, numbers, tracing, coloring, phonics, and logic puzzles.
- [100 Non-Negotiable Rules For Men](${baseUrl}/100-non-negotiable-rules-for-men): Dual Hindi + English PDF lifestyle and mindset handbook.

## All Reels Bundle Categories (${categoryDirectory.length} Niche Hubs)

${categoryDirectory.join('\n')}

## Complete Product Catalog (${allBundles.length} Bundles)

${bundleSections.join('\n\n')}

## Published Creator Guides & SEO Articles (${blogSections.length} Posts)

${blogSections.join('\n')}
`;

  return new NextResponse(md, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
