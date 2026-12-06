import type { BundleProduct } from '@/types';

export const VERIFIED_GTA6_RESOLUTION = '1080P Full HD';

/**
 * Normalizes a single product-level `resolution` string into a compact card badge
 * without altering existing labels on other products (`1080P` vs `HD`).
 */
export function getCardResolutionBadge(resolution?: string): '4K' | '1080P' | 'HD' {
  const res = String(resolution || '').trim();
  if (!res) return 'HD';
  if (/\b4k\b|2160/i.test(res)) return '4K';
  if (/1080/i.test(res)) return '1080P';
  return 'HD';
}

/**
 * Formats the product-level `resolution` value for product-page specs and hero badges.
 */
export function getSpecResolutionLabel(resolution?: string): string {
  const res = String(resolution || '').trim();
  if (!res) return VERIFIED_GTA6_RESOLUTION;
  if (/hd|4k|720|1080|pdf/i.test(res)) return res;
  return `${res} Full HD`;
}

/**
 * Formats the product-level `resolution` value for popup / highlight callouts.
 */
export function getModalResolutionLabel(resolution?: string): string {
  const res = String(resolution || '').trim();
  if (!res) return '1080P Full HD Reels';
  if (/\b4k\b|2160/i.test(res)) return '4K Ultra HD Reels';
  if (/hd|720|1080/i.test(res)) return `${res} Reels`;
  return `${res} Full HD Reels`;
}

export function isGta6ProductRecord(
  product?: Partial<Pick<BundleProduct, 'id' | 'slug' | 'title'>> | null
): boolean {
  if (!product) return false;
  const hay = `${product.id || ''} ${product.slug || ''} ${product.title || ''}`.toLowerCase();
  return (
    hay.includes('2000-gta-6') ||
    hay.includes('gta-6-viral-reels') ||
    hay.includes('rb-2000-gta-6')
  );
}

/**
 * Matches standalone /product/<gta6-slug> routes so global store chrome can switch
 * cleanly into the uncluttered landing-page layout while preserving the exact URL.
 */
export function isGta6ProductPathname(pathname?: string | null): boolean {
  if (!pathname || !pathname.startsWith('/product/')) return false;
  const slug = pathname.slice('/product/'.length).split('/')[0]?.trim().toLowerCase() || '';
  if (!slug) return false;
  return (
    slug === '2000-gta-6-viral-reels-bundle' ||
    slug === 'gta-6-reels-bundle' ||
    slug === 'gta-6-viral-reels' ||
    slug === '2000-gta-6-reels' ||
    slug === 'gta-6-video-bundle' ||
    slug === 'gta6-video-bundle' ||
    slug === 'gta-6-reel-bundle' ||
    slug === 'gta6-reel-bundle' ||
    slug === 'gta-6' ||
    slug === 'gta6' ||
    slug === 'gta-vi' ||
    slug === 'gta-vi-reels' ||
    slug === 'rb-2000-gta-6-viral-reels' ||
    slug.includes('gta-6') ||
    slug.includes('gta6')
  );
}

/**
 * Cleans legacy unverified 4K claims on the GTA 6 product when older cached/Firestore records
 * have not yet been synced, keeping local preview and live spec fields consistent.
 */
export function sanitizeLegacyGta6Text(value: string): string {
  return String(value || '')
    .replace(/4K\s*\/\s*1080P\s*Ultra\s*HDq?/gi, VERIFIED_GTA6_RESOLUTION)
    .replace(/4K\s*&\s*1080P\s*60FPS\s*Ultra\s*HD/gi, `${VERIFIED_GTA6_RESOLUTION} (30–60FPS)`)
    .replace(/True\s*4K\s*&\s*1080P\s*60FPS\s*Ultra\s*HD/gi, 'Crystal Clear 1080P Full HD (30–60FPS)')
    .replace(/4K\s*&\s*1080P/gi, VERIFIED_GTA6_RESOLUTION)
    .replace(/\b4K\s*Full\s*HD\b/gi, VERIFIED_GTA6_RESOLUTION)
    .replace(/\b4K\s*Ultra\s*HD\b/gi, VERIFIED_GTA6_RESOLUTION)
    .replace(/\b4K\s*No\s*Watermark\b/gi, '1080P Full HD No Watermark')
    .replace(/\b4K\s*9:16\b/gi, '1080P 9:16')
    .replace(/\b4K\s*Vertical\b/gi, '1080P Full HD Vertical')
    .replace(/\b4K\s*clips\b/gi, '1080P Full HD clips')
    .replace(/\bGTA\s*6\s*4K\b/gi, 'GTA 6 1080P Full HD')
    .replace(/\b4K\b/g, '1080P Full HD');
}
