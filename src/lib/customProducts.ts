import { BundleProduct } from '@/types';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { canonicalizeCategorySlug, cleanCategoryName } from '@/lib/categories';
import {
  isGta6ProductRecord,
  sanitizeLegacyGta6Text,
  VERIFIED_GTA6_RESOLUTION,
} from '@/lib/productResolution';

export function mapFirestoreDocToBundleProduct(data: any): BundleProduct {
  if (!data) data = {};
  const rawName = data.name ? String(data.name).trim() : '';
  const rawSlug = data.slug ? String(data.slug).trim() : '';
  const rawId = data.id ? String(data.id).trim() : '';

  // Look for an existing base product in BUNDLE_PRODUCTS to overlay updates
  const cleanSlug = rawSlug.toLowerCase();
  const cleanId = rawId.toLowerCase();
  const cleanIdNoPrefix = cleanId.replace(/^rb-/, '');

  const baseProd = BUNDLE_PRODUCTS.find(
    (b) =>
      (cleanSlug && b.slug.toLowerCase() === cleanSlug) ||
      (cleanId && b.id.toLowerCase() === cleanId) ||
      (cleanIdNoPrefix && b.id.toLowerCase().replace(/^rb-/, '') === cleanIdNoPrefix) ||
      (b.aliases && cleanSlug && b.aliases.some((a) => a.toLowerCase() === cleanSlug))
  );

  const is10LakhBundle =
    cleanId === 'rb-600k-premium-ai-reels' ||
    cleanSlug === '10-lakh-premium-ai-reels-bundle' ||
    cleanSlug === '600k-premium-ai-reels-bundle';

  const replaceLegacy600kText = (text: string) =>
    is10LakhBundle
      ? text.replace(/600,000\+/gi, '10 Lakh+').replace(/600K\+/gi, '10 Lakh+')
      : text;

  const remapRetired3dMediaUrl = (url: string) =>
    String(url || '')
      .replace(/\/3d-explainer-media\/airplane(-m\.webp|-loop\.mp4|\.mp4)/gi, '/3d-explainer-media/click-pen$1')
      .replace(/\/3d-explainer-media\/satellite(-m\.webp|-loop\.mp4|\.mp4)/gi, '/3d-explainer-media/bullet-train$1')
      .replace(/\/3d-explainer-media\/keyboard(-m\.webp|-loop\.mp4|\.mp4)/gi, '/3d-explainer-media/hydro-dam$1')
      .replace(/\/3d-explainer-media\/elevator(-m\.webp|-loop\.mp4|\.mp4)/gi, '/3d-explainer-media/wooden-bridge$1')
      .replace(/\/3d-explainer-media\/taipei-101(-m\.webp|-loop\.mp4|\.mp4)/gi, '/3d-explainer-media/galaxy-s25$1')
      .replace(/\/3d-explainer-media\/camera(-m\.webp|-loop\.mp4|\.mp4)/gi, '/3d-explainer-media/toaster$1')
      .replace(/\/3d-explainer-media\/laptop(-m\.webp|-loop\.mp4|\.mp4)/gi, '/3d-explainer-media/ship-of-theseus$1');

  const name = replaceLegacy600kText(rawName || baseProd?.title || 'Reels Bundle');
  const slug = is10LakhBundle
    ? '10-lakh-premium-ai-reels-bundle'
    : rawSlug ||
      baseProd?.slug ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '') ||
      'reels-bundle';

  const price =
    data.price != null
      ? Number(data.price)
      : data.sale_price != null
      ? Number(data.sale_price)
      : baseProd?.personalPrice != null
      ? baseProd.personalPrice
      : 99;

  const regularPrice =
    data.regular_price != null
      ? Number(data.regular_price)
      : baseProd?.personalOriginalPrice != null
      ? baseProd.personalOriginalPrice
      : price * 5;

  const resellerPrice =
    data.reseller_price != null
      ? Number(data.reseller_price)
      : baseProd?.resellerPrice != null
      ? baseProd.resellerPrice
      : price * 2;

  const resellerRegularPrice =
    data.reseller_regular_price != null
      ? Number(data.reseller_regular_price)
      : baseProd?.resellerOriginalPrice != null
      ? baseProd.resellerOriginalPrice
      : price * 10;

  const rawCats: string[] = (
    Array.isArray(data.categories) && data.categories.length > 0
      ? data.categories.map(String)
      : typeof data.categories === 'string' && data.categories.trim()
      ? [data.categories]
      : typeof data.category === 'string' && data.category.trim()
      ? [data.category]
      : baseProd?.categories && baseProd.categories.length > 0
      ? baseProd.categories
      : [baseProd?.category || 'Trending Reels']
  )
    .map((c: string) => cleanCategoryName(c))
    .filter(Boolean);

  const category = cleanCategoryName(rawCats[0] || baseProd?.category || 'Trending Reels') || 'Trending Reels';
  const explicitCategorySlug = String(
    data.categorySlug || data.category_slug || baseProd?.categorySlug || ''
  ).trim();
  const categorySlug =
    canonicalizeCategorySlug(explicitCategorySlug, category) ||
    canonicalizeCategorySlug(undefined, baseProd?.category) ||
    'trending-reels';
  const categorySlugs = Array.from(
    new Set(
      rawCats
        .map((c) => canonicalizeCategorySlug(undefined, c))
        .concat(categorySlug)
        .filter(Boolean)
    )
  );

  let tags: string[] = [];
  if (Array.isArray(data.tags) && data.tags.length > 0) {
    tags = data.tags.filter((t: any) => typeof t === 'string').map(replaceLegacy600kText);
  } else if (typeof data.tags === 'string' && data.tags.trim()) {
    tags = data.tags.split(',').map((t: string) => replaceLegacy600kText(t.trim())).filter(Boolean);
  } else if (baseProd?.tags) {
    tags = baseProd.tags.map(replaceLegacy600kText);
  }

  const rawGallery =
    data.gallery_images ||
    data.galleryImages ||
    data.preview_images ||
    data.previewImages ||
    data.preview_image_urls ||
    data.image_preview_urls ||
    data.preview_image_url ||
    data.image_previews ||
    data.images;

  let parsedGallery: string[] = [];
  if (Array.isArray(rawGallery) && rawGallery.length > 0) {
    parsedGallery = rawGallery
      .filter((img: any) => typeof img === 'string' && img.trim())
      .map((img: string) => img.trim());
  } else if (typeof rawGallery === 'string' && rawGallery.trim()) {
    parsedGallery = rawGallery
      .split(/[\n,]+/)
      .map((img: string) => img.trim())
      .filter(Boolean);
  }

  // Filter out any obsolete dummy mockup images
  parsedGallery = parsedGallery.filter(
    (img) => !img.includes('gta6-bundle-cover') && !img.includes('gta6-mockup-1')
  );

  const galleryImages = (
    parsedGallery.length > 0
      ? parsedGallery
      : (baseProd?.galleryImages || []).filter(
          (img) => !img.includes('gta6-bundle-cover') && !img.includes('gta6-mockup-1')
        )
  ).map((img) =>
    remapRetired3dMediaUrl(
      is10LakhBundle &&
        (img.includes('pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/file_00000000') ||
          img.trim() === '/10-lakh-ai-reels-banner.jpg')
        ? '/10-lakh-ai-reels-banner-vaultzet.jpg'
        : img
    )
  );

  const defaultFeatures = [
    'Direct Google Drive Instant Access',
    `${data.reel_count || baseProd?.reelCount || 1000}+ High Quality HD Viral Reels`,
    'No Watermark, Ready to Post',
    'Pre-added Trending Background Audio',
    'Full Reseller Commercial Rights Available',
    'Instant Lifetime Access & Free Updates',
  ];

  const defaultFaqs = [
    {
      question: 'How do I access this bundle after payment?',
      answer:
        'Instant Google Drive link is provided right after payment on the confirmation page and also sent to your Gmail.',
    },
    {
      question: 'Can I monetize or resell these reels?',
      answer:
        'Yes! With the Reseller Rights license, you can keep 100% of the profits and resell them anywhere.',
    },
    {
      question: 'Do these reels have any watermark?',
      answer:
        'No, all reels are completely clean, watermark-free, and rendered in 1080x1920 Full HD (9:16).',
    },
  ];

  const features = (
    Array.isArray(data.features) && data.features.length > 0
      ? data.features.filter((f: any) => typeof f === 'string')
      : baseProd?.features && baseProd.features.length > 0
      ? baseProd.features
      : defaultFeatures
  ).map(replaceLegacy600kText);

  const rawFaqs =
    Array.isArray(data.faqs) && data.faqs.length > 0
      ? data.faqs.filter((faq: any) => faq && typeof faq === 'object' && faq.question)
      : [];

  const mergedFaqs = (() => {
    const baseList = baseProd?.faqs && baseProd.faqs.length > 0 ? baseProd.faqs : [];
    if (rawFaqs.length === 0) {
      return baseList.length > 0 ? baseList : defaultFaqs;
    }
    const seen = new Set(
      rawFaqs.map((f: any) => String(f.question || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40))
    );
    const combined = [...rawFaqs];
    for (const bf of baseList) {
      const key = String(bf.question || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
      if (key && !seen.has(key)) {
        seen.add(key);
        combined.push(bf);
      }
    }
    return combined;
  })();
  const faqs = mergedFaqs;

  const baseFiles = baseProd?.files || [];
  const files = Array.isArray(data.files) && data.files.length > 0 ? data.files : baseFiles;

  return {
    id: String(data.id || baseProd?.id || slug),
    slug,
    title: name,
    shortDescription: replaceLegacy600kText(
      String(data.short_description || '') ||
        (typeof data.description === 'string' ? data.description.slice(0, 160) : '') ||
        baseProd?.shortDescription ||
        `Get instant access to ${data.reel_count || baseProd?.reelCount || 1000}+ viral reels ready to publish.`
    ),
    description: replaceLegacy600kText(
      String(data.description || data.short_description || baseProd?.description || '')
    ),
    category,
    categorySlug,
    reelCount:
      is10LakhBundle && Number(data.reel_count || 0) === 600000
        ? 1000000
        : Number(data.reel_count || baseProd?.reelCount || 1000),
    personalPrice: price,
    personalOriginalPrice: regularPrice,
    resellerPrice,
    resellerOriginalPrice: resellerRegularPrice,
    thumbnail: (() => {
      const rawThumb =
        String(data.featured_image || '') ||
        baseProd?.thumbnail ||
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600';
      if (
        is10LakhBundle &&
        (rawThumb.includes('pub-7dd56fa63f144135b2b12fcca47ce7d2.r2.dev/file_00000000') ||
          rawThumb.trim() === '/10-lakh-ai-reels-banner.jpg')
      ) {
        return '/10-lakh-ai-reels-banner-vaultzet.jpg';
      }
      return remapRetired3dMediaUrl(rawThumb);
    })(),
    galleryImages,
    previewVideoUrl: remapRetired3dMediaUrl(
      String(data.preview_video_url || data.previewVideoUrl || baseProd?.previewVideoUrl || '').trim()
    ),
    previewVideoUrls: Array.isArray(data.preview_video_urls) && data.preview_video_urls.length > 0
      ? data.preview_video_urls.map(String).map((u: string) => u.trim()).filter(Boolean)
      : typeof data.preview_video_urls === 'string' && data.preview_video_urls.trim()
      ? data.preview_video_urls.split(/[\n,]+/).map((u: string) => u.trim()).filter(Boolean)
      : typeof data.preview_video_url === 'string' && data.preview_video_url.includes('\n')
      ? data.preview_video_url.split('\n').map((u: string) => u.trim()).filter(Boolean)
      : baseProd?.previewVideoUrls || (baseProd?.previewVideoUrl ? [baseProd.previewVideoUrl] : []),
    previewVideoEnabled:
      typeof data.preview_video_enabled === 'boolean'
        ? data.preview_video_enabled
        : typeof data.previewVideoEnabled === 'boolean'
        ? data.previewVideoEnabled
        : typeof baseProd?.previewVideoEnabled === 'boolean'
        ? baseProd.previewVideoEnabled
        : isGta6ProductRecord({ id: rawId, slug, title: name }),
    stockRemaining: Number(data.stock_remaining != null ? data.stock_remaining : data.stockRemaining != null ? data.stockRemaining : baseProd?.stockRemaining || 73),
    stockTotal: Number(data.stock_total != null ? data.stock_total : data.stockTotal != null ? data.stockTotal : baseProd?.stockTotal || 100),
    tags,
    isHot: typeof data.is_hot === 'boolean' ? data.is_hot : Boolean(baseProd?.isHot),
    isTrending: typeof data.is_trending === 'boolean' ? data.is_trending : Boolean(baseProd?.isTrending),
    rating: Number(data.rating || baseProd?.rating || 5),
    reviewCount: Number(data.review_count || baseProd?.reviewCount || 443),
    resolution: String(data.resolution || baseProd?.resolution || '1080P Full HD (9:16)'),
    aspectRatio: '9:16 (Vertical Reel)',
    format: String(data.format || baseProd?.format || 'MP4'),
    audioIncluded: true,
    googleDriveLink: '', // Never expose real drive link in public client state
    features,
    faqs,
    // Strip private Drive/Mega download URLs from public storefront product payloads
    files: Array.isArray(files)
      ? files
          .filter((f: any) => f && typeof f === 'object')
          .map((f: any) => ({
            id: f.id,
            name: String(f.name || 'Included File'),
            file_url: '',
          }))
      : [],
    productType: data.product_type || data.productType || baseProd?.productType || 'reels_bundle',
    unitLabel: data.unit_label || data.unitLabel || baseProd?.unitLabel || '',
    formatLabel: data.format_label || data.formatLabel || baseProd?.formatLabel || '',
    specBadge: data.spec_badge || data.specBadge || baseProd?.specBadge || '',
    deliveryLabel: data.delivery_label || data.deliveryLabel || baseProd?.deliveryLabel || '',
    pricingPlans: Array.isArray(data.pricing_plans)
      ? data.pricing_plans
          .filter((pl: any) => pl && pl.name && Number(pl.price) >= 0)
          .map((pl: any) => ({
            id: String(pl.id || pl.name),
            name: String(pl.name),
            price: Number(pl.price),
            regular_price: pl.regular_price != null ? Number(pl.regular_price) : undefined,
            badge: pl.badge ? String(pl.badge) : undefined,
            description: pl.description ? String(pl.description) : undefined,
            features: Array.isArray(pl.features) ? pl.features.map(String) : undefined,
          }))
      : [],
    categories: rawCats,
    categorySlugs,
    createdAt: data.created_at || data.createdAt || baseProd?.createdAt,
    updatedAt: data.updated_at || data.updatedAt || data.created_at || data.createdAt || baseProd?.updatedAt,
  };
}

let cachedCustomProducts: BundleProduct[] | null = null;
let cachedDeletedSlugs = new Set<string>();
let lastFetchTime = 0;
let lastCustomProductsFetchFailed = false;

export function didLastCustomProductsFetchFail(): boolean {
  return lastCustomProductsFetchFailed;
}

export function isDummyProduct(p: Partial<BundleProduct> | null | undefined): boolean {
  if (!p) return true;
  const title = (p.title || '').trim().toLowerCase();
  const slug = (p.slug || '').trim().toLowerCase();
  const thumb = (p.thumbnail || '').trim().toLowerCase();
  const desc = (p.shortDescription || p.description || '').trim().toLowerCase();

  // Explicit dummy title check
  if (!title || title === 'reels bundle' || title === 'dummy' || title === 'test' || title === 'untitled') {
    return true;
  }

  // Explicit dummy slug check
  if (slug === 'reels-bundle' || slug.startsWith('reels-bundle-') || slug === 'dummy' || slug === 'test') {
    return true;
  }

  // Default placeholder thumbnail with generic title or missing description
  if (thumb.includes('photo-1618005182384-a83a8bd57fbe') && (title.includes('reels bundle') || !desc)) {
    return true;
  }

  return false;
}

/**
 * Bundles permanently removed from the store because they are unavailable
 * in the verified 117-bundle Master Access sheet. Blocking these identifiers
 * ensures legacy Firestore documents or browser localStorage caches cannot
 * resurrect removed products onto the live storefront.
 */
export const REMOVED_UNAVAILABLE_BUNDLE_IDENTIFIERS: ReadonlySet<string> = new Set([
  // 14 static unavailable bundles (IDs, stripped IDs, slugs, rb-slugs, duplicate doc IDs, and legacy aliases)
  'rb-dr-skeleton-500',
  'dr-skeleton-500',
  'rb-rb-dr-skeleton-500',
  '500-dr-skeleton-health-reels-bundle',
  'rb-500-dr-skeleton-health-reels-bundle',
  '500-dr-skeleton-health-reels-bundle-health-awareness-medical-story-videos',
  'dr-skeleton',

  'rb-influencer-girls-500',
  'influencer-girls-500',
  '500-ai-influencer-girls-reels-bundle',
  'rb-500-ai-influencer-girls-reels-bundle',
  '500-ai-influencer-girls-reels-bundle-virtual-influencer-ai-girl-videos',
  '2000-viral-ai-influencer-reel-bundle-trending-ai-influencer-style-content',
  'viral-influencer',

  'rb-1000-rust-restoration-reels-bundle',
  '1000-rust-restoration-reels-bundle',

  'rb-ai-motivational-reels-bundle',
  'ai-motivational-reels-bundle',

  'rb-mega-anime-reels-bundle',
  'mega-anime-reels-bundle',

  'rb-craft-reels-bundle',
  'craft-reels-bundle',

  'rb-zig-sharko-cartoon-reels-bundle',
  'zig-sharko-cartoon-reels-bundle',

  'rb-ai-islamic-reels-bundle',
  'ai-islamic-reels-bundle',

  'rb-ai-health-reels-bundle',
  'ai-health-reels-bundle',

  'rb-ai-fitness-reels-bundle',
  'ai-fitness-reels-bundle',

  'rb-mini-car-unboxing-reels-bundle',
  'mini-car-unboxing-reels-bundle',

  'rb-god-1000',
  'god-1000',
  'god-reels-bundle',
  'rb-god-reels-bundle',
  'god-reels',
  'bhakti-reels',

  'rb-baby-food-250',
  'baby-food-250',
  '250-baby-food-eating-reels-bundle',
  'rb-250-baby-food-eating-reels-bundle',
  '250-baby-food-eating-reels-bundle-cute-baby-food-eating-videos',
  'baby-food',
  'chini',
  'dudh-dahi-freezer',
  'pani-puri',
  'maa-ki-ladli-pani-puri',

  'rb-2000-viral-ai-influencer-reel-bundle',
  '2000-viral-ai-influencer-reel-bundle',

  // 2 orphaned Firestore-only non-PDF products
  'prod-1791906379848',
  'rb-prod-1791906379848',
  'prod-1792810811274',
  'rb-prod-1792810811274',
  '4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-upload',
  '4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-uploadq',
  'rb-4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-upload',
  'rb-4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-uploadq',

  'prod-1792845913891',
  'rb-prod-1792845913891',
  'baby-toddler-recipe-collection-120-healthy-indian-recipes-complete-ebook-website-access-vaultzet',
  'rb-baby-toddler-recipe-collection-120-healthy-indian-recipes-complete-ebook-website-access-vaultzet',
]);

function matchesRemovedKey(rawKey: string | null | undefined): boolean {
  const key = String(rawKey || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!key) return false;
  const norm = normalizeProductSlug(key).toLowerCase();
  const stripped = key.replace(/^rb-/, '');
  const normStripped = norm.replace(/^rb-/, '');
  return (
    REMOVED_UNAVAILABLE_BUNDLE_IDENTIFIERS.has(key) ||
    REMOVED_UNAVAILABLE_BUNDLE_IDENTIFIERS.has(norm) ||
    REMOVED_UNAVAILABLE_BUNDLE_IDENTIFIERS.has(stripped) ||
    REMOVED_UNAVAILABLE_BUNDLE_IDENTIFIERS.has(normStripped) ||
    REMOVED_UNAVAILABLE_BUNDLE_IDENTIFIERS.has(`rb-${stripped}`)
  );
}

export function isRemovedUnavailableBundle(
  input:
    | string
    | { id?: string; slug?: string; bundleId?: string; bundleSlug?: string; aliases?: string[] }
    | null
    | undefined
): boolean {
  if (!input) return false;
  if (typeof input === 'string') {
    return matchesRemovedKey(input);
  }
  if (
    matchesRemovedKey(input.id) ||
    matchesRemovedKey(input.slug) ||
    matchesRemovedKey(input.bundleId) ||
    matchesRemovedKey(input.bundleSlug)
  ) {
    return true;
  }
  if (Array.isArray(input.aliases) && input.aliases.some((alias) => matchesRemovedKey(alias))) {
    return true;
  }
  return false;
}

export function getDeletedSlugsSync(): Set<string> {
  const set = new Set<string>(cachedDeletedSlugs);
  REMOVED_UNAVAILABLE_BUNDLE_IDENTIFIERS.forEach((id) => set.add(id));
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('vaultzet_deleted_slugs');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((s) => {
            if (typeof s === 'string' && s) set.add(s.toLowerCase());
          });
        }
      }
    } catch {}
  }
  return set;
}

export function getLocalCustomProductsSync(): BundleProduct[] {
  if (typeof window === 'undefined') return [];
  const deleted = getDeletedSlugsSync();
  try {
    const raw = localStorage.getItem('vaultzet_custom_products');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map(mapFirestoreDocToBundleProduct)
        .filter(
          (p) =>
            !isRemovedUnavailableBundle(p) &&
            !deleted.has(p.slug.toLowerCase()) &&
            !deleted.has(p.id.toLowerCase()) &&
            !isDummyProduct(p)
        );
    }
  } catch {}
  return [];
}

export async function fetchCustomProducts(force = false): Promise<BundleProduct[]> {
  const now = Date.now();
  if (!force && cachedCustomProducts && now - lastFetchTime < 120_000) {
    return cachedCustomProducts;
  }

  const list: BundleProduct[] = [];
  const localList = getLocalCustomProductsSync();
  const slugMap = new Map<string, BundleProduct>();
  const deletedSet = getDeletedSlugsSync();

  const [{ getFirebaseDb }, { collection, getDocs }] = await Promise.all([
    import('@/lib/firebase'),
    import('firebase/firestore'),
  ]);
  const db = getFirebaseDb();

  if (db) {
    try {
      lastCustomProductsFetchFailed = false;
      const snap = await getDocs(collection(db, 'products'));
      const rawTrashedKeys = new Set<string>();
      snap.docs.forEach((d) => {
        const data = d.data();
        if (
          d.id === 'category-registry-v1' ||
          data.name === '[INTERNAL_CATEGORY_REGISTRY]' ||
          data.status === 'private'
        ) {
          return;
        }
        const rawSlug = String(data.slug || d.id || '').toLowerCase();
        const normSlug = normalizeProductSlug(rawSlug).toLowerCase();
        const rawTitle = (data.name || '').trim().toLowerCase();
        const isRemoved =
          isRemovedUnavailableBundle(d.id) ||
          isRemovedUnavailableBundle(rawSlug) ||
          isRemovedUnavailableBundle(normSlug) ||
          isRemovedUnavailableBundle(String(data.id || ''));
        const isDeleted = Boolean(data.is_deleted || data.status === 'trash' || data.status === 'draft' || isRemoved);
        const isDummy =
          !rawTitle ||
          rawTitle === 'reels bundle' ||
          rawTitle === 'dummy' ||
          rawTitle === 'test' ||
          rawSlug === 'reels-bundle' ||
          rawSlug.startsWith('reels-bundle-');

        if (isDeleted || isDummy) {
          rawTrashedKeys.add(d.id.toLowerCase());
          if (rawSlug) rawTrashedKeys.add(rawSlug);
          if (normSlug) rawTrashedKeys.add(normSlug);
        } else {
          const bundle = normalizeBundleProduct(mapFirestoreDocToBundleProduct({ id: d.id, ...data }));
          if (!isDummyProduct(bundle) && !isRemovedUnavailableBundle(bundle)) {
            const bundleSlug = bundle.slug.toLowerCase();
            const existing = slugMap.get(bundleSlug);
            if (!existing || (bundle.personalPrice && !existing.personalPrice)) {
              slugMap.set(bundleSlug, bundle);
            }
          }
        }
      });

      // Only mark a key as deleted when NO active published doc shares that slug/id
      const activeKeys = new Set<string>();
      slugMap.forEach((bundle) => {
        if (bundle.slug && !isRemovedUnavailableBundle(bundle.slug)) activeKeys.add(bundle.slug.toLowerCase());
        if (bundle.id && !isRemovedUnavailableBundle(bundle.id)) activeKeys.add(bundle.id.toLowerCase());
        (bundle.aliases || []).forEach((a) => {
          if (!isRemovedUnavailableBundle(a)) activeKeys.add(a.toLowerCase());
        });
      });

      activeKeys.forEach((k) => {
        if (!isRemovedUnavailableBundle(k)) {
          deletedSet.delete(k);
          cachedDeletedSlugs.delete(k);
        }
      });
      rawTrashedKeys.forEach((k) => {
        if (!activeKeys.has(k)) {
          deletedSet.add(k);
          cachedDeletedSlugs.add(k);
        }
      });
    } catch (e) {
      lastCustomProductsFetchFailed = true;
      console.warn('Error fetching custom products from Firestore:', e);
    }
  }

  // Add deduplicated Firestore bundles to list
  slugMap.forEach((bundle) => {
    list.push(bundle);
  });

  // Merge any local products not yet in Firestore (and not deleted)
  for (const lp of localList) {
    const lpSlug = lp.slug.toLowerCase();
    if (!slugMap.has(lpSlug) && !deletedSet.has(lpSlug) && !deletedSet.has(lp.id.toLowerCase())) {
      list.push(lp);
      slugMap.set(lpSlug, lp);
    }
  }

  // Persist to localStorage for client-side instant lookups across all components
  if (typeof window !== 'undefined' && list.length > 0) {
    try {
      localStorage.setItem('vaultzet_custom_products', JSON.stringify(list));
    } catch {}
  }

  cachedCustomProducts = list;
  lastFetchTime = now;
  return list;
}

export function getAllCatalogBundles(
  customProds: BundleProduct[],
  initialBundles: BundleProduct[] = [],
  deletedSlugs: Set<string> = getDeletedSlugsSync()
): BundleProduct[] {
  const validCustom = (customProds || []).filter(
    (p): p is BundleProduct =>
      Boolean(
        p &&
          typeof p.slug === 'string' &&
          !isDummyProduct(p) &&
          !isRemovedUnavailableBundle(p) &&
          !deletedSlugs.has(p.slug.toLowerCase()) &&
          !deletedSlugs.has(String(p.id || '').toLowerCase())
      )
  );

  // Map custom products by canonical slug and ID
  const customMap = new Map<string, BundleProduct>();
  const brandNewCustom: BundleProduct[] = [];

  // Index initial bundle identifiers & aliases to distinguish existing overrides from brand-new items
  const initialIdentifiers = new Set<string>();
  const identifierToBaseBundle = new Map<string, BundleProduct>();

  (initialBundles || []).forEach((b) => {
    const bSlug = (b.slug || '').toLowerCase();
    const bId = (b.id || '').toLowerCase();
    const bCleanId = bId.replace(/^rb-/, '');

    if (bSlug) {
      initialIdentifiers.add(bSlug);
      identifierToBaseBundle.set(bSlug, b);
    }
    if (bId) {
      initialIdentifiers.add(bId);
      identifierToBaseBundle.set(bId, b);
    }
    if (bCleanId) {
      initialIdentifiers.add(bCleanId);
      identifierToBaseBundle.set(bCleanId, b);
    }

    if (Array.isArray(b.aliases)) {
      b.aliases.forEach((alias) => {
        const cleanAlias = (alias || '').toLowerCase();
        if (cleanAlias) {
          initialIdentifiers.add(cleanAlias);
          initialIdentifiers.add(`rb-${cleanAlias}`);
          initialIdentifiers.add(cleanAlias.replace(/^rb-/, ''));
          identifierToBaseBundle.set(cleanAlias, b);
          identifierToBaseBundle.set(`rb-${cleanAlias}`, b);
          identifierToBaseBundle.set(cleanAlias.replace(/^rb-/, ''), b);
        }
      });
    }
  });

  const activeCustomSlugs = new Set(
    validCustom
      .map((cp) => normalizeProductSlug(cp.slug).toLowerCase())
      .filter(Boolean)
  );

  const primaryMatchedBaseIds = new Set<string>();
  const primaryMatchedBaseSlugs = new Set<string>();
  (initialBundles || []).forEach((b) => {
    if (b?.id) primaryMatchedBaseIds.add(String(b.id).toLowerCase());
    if (b?.slug) primaryMatchedBaseSlugs.add(b.slug.toLowerCase());
  });

  validCustom.forEach((cpRaw) => {
    const cp = normalizeBundleProduct(cpRaw);
    const slugKey = (cp.slug || '').toLowerCase();
    const idKey = String(cp.id || '').toLowerCase();
    const cleanIdKey = idKey.replace(/^rb-/, '');

    const baseBundle =
      identifierToBaseBundle.get(slugKey) ||
      identifierToBaseBundle.get(idKey) ||
      identifierToBaseBundle.get(cleanIdKey);

    const isExisting = Boolean(baseBundle);

    if (isExisting && baseBundle) {
      // Map every possible key of both cp and baseBundle to cp so lookup ALWAYS succeeds
      customMap.set(slugKey, cp);
      customMap.set(idKey, cp);
      customMap.set(cleanIdKey, cp);

      const baseSlug = (baseBundle.slug || '').toLowerCase();
      const baseId = (baseBundle.id || '').toLowerCase();
      const baseCleanId = baseId.replace(/^rb-/, '');

      if (baseSlug) customMap.set(baseSlug, cp);
      if (baseId) customMap.set(baseId, cp);
      if (baseCleanId) customMap.set(baseCleanId, cp);

      if (Array.isArray(baseBundle.aliases)) {
        baseBundle.aliases.forEach((a) => {
          const aLower = normalizeProductSlug(a || '').toLowerCase();
          if (aLower && !primaryMatchedBaseSlugs.has(aLower)) {
            customMap.set(aLower, cp);
            customMap.set(`rb-${aLower}`, cp);
            customMap.set(aLower.replace(/^rb-/, ''), cp);
          }
        });
      }
    } else {
      if (!brandNewCustom.some((b) => b.slug.toLowerCase() === slugKey || b.id.toLowerCase() === idKey)) {
        brandNewCustom.push(cp);
      }
    }
  });

  // Overlay custom updates in-place over initialBundles so curated order is preserved
  const updatedInitial = (initialBundles || [])
    .filter(
      (b) =>
        b &&
        typeof b.slug === 'string' &&
        !isRemovedUnavailableBundle(b) &&
        (activeCustomSlugs.has(b.slug.toLowerCase()) ||
          (!deletedSlugs.has(b.slug.toLowerCase()) &&
            !deletedSlugs.has(String(b.id || '').toLowerCase())))
    )
    .map((b) => {
      const slugKey = b.slug.toLowerCase();
      const idKey = String(b.id || '').toLowerCase();
      const cleanIdKey = idKey.replace(/^rb-/, '');

      let override = customMap.get(slugKey) || customMap.get(idKey) || customMap.get(cleanIdKey);
      if (!override && Array.isArray(b.aliases)) {
        for (const a of b.aliases) {
          const aLower = (a || '').toLowerCase();
          const candidate = customMap.get(aLower) || customMap.get(`rb-${aLower}`) || customMap.get(aLower.replace(/^rb-/, ''));
          if (candidate && candidate.slug.toLowerCase() === slugKey) {
            override = candidate;
            break;
          }
        }
      }

      if (override) {
        return normalizeBundleProduct({
          ...b,
          ...override,
          personalPrice: override.personalPrice,
          personalOriginalPrice: override.personalOriginalPrice,
          resellerPrice: override.resellerPrice,
          resellerOriginalPrice: override.resellerOriginalPrice,
          title: override.title || b.title,
          description: override.description || b.description,
          shortDescription: override.shortDescription || b.shortDescription,
        });
      }
      return normalizeBundleProduct(b);
    });

  // Filter out any dummy/unconfigured or permanently removed products
  const cleanBrandNew = brandNewCustom
    .map(normalizeBundleProduct)
    .filter((b) => !isDummyProduct(b) && !isRemovedUnavailableBundle(b));
  const merged = [...cleanBrandNew, ...updatedInitial].filter(
    (b) => !isDummyProduct(b) && !isRemovedUnavailableBundle(b)
  );

  // Pin GTA 6 (the #1 flagship trending bundle) to index 0
  const gtaIndex = merged.findIndex(
    (b) =>
      b.slug === '2000-gta-6-viral-reels-bundle' ||
      b.id === 'rb-2000-gta-6-viral-reels' ||
      (b.aliases && b.aliases.includes('gta-6-video-bundle'))
  );
  if (gtaIndex > 0) {
    const [gtaProd] = merged.splice(gtaIndex, 1);
    merged.unshift(gtaProd);
  }

  // Ensure Sheru Bhai is immediately next (index 1) if present
  const sheruIndex = merged.findIndex(
    (b) =>
      b.slug === '3000-sheru-bhai-mega-reel-bundle-pack' ||
      b.id === 'rb-sheru-bhai-3000'
  );
  if (sheruIndex > 1) {
    const [sheruProd] = merged.splice(sheruIndex, 1);
    merged.splice(1, 0, sheruProd);
  }

  const seenMergedSlugs = new Set<string>();
  return merged.filter((item) => {
    if (isDummyProduct(item) || isRemovedUnavailableBundle(item)) return false;
    const key = String(item.slug || '').toLowerCase();
    if (!key || seenMergedSlugs.has(key)) return false;
    seenMergedSlugs.add(key);
    return true;
  });
}

const PRODUCT_SLUG_REMAP: Record<string, string> = {
  '4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-uploadq':
    '4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-upload',
};

export function normalizeProductSlug(rawSlug: string): string {
  const trimmed = String(rawSlug || '').trim();
  const lower = trimmed.toLowerCase();
  if (PRODUCT_SLUG_REMAP[lower]) return PRODUCT_SLUG_REMAP[lower];
  return trimmed.replace(/-ready-to-uploadq$/i, '-ready-to-upload');
}

export function normalizeBundleProduct(product: BundleProduct): BundleProduct {
  const cleanSlug = normalizeProductSlug(product.slug);
  const isGta6 = isGta6ProductRecord({ id: product.id, slug: cleanSlug, title: product.title });
  const cleanUploadq = (val: string) =>
    val.replace(/\bUploadq\b/g, 'Upload').replace(/\bUltra HDq\b/gi, 'Ultra HD');
  const sanitizeText = (val: string) => {
    const step1 = cleanUploadq(val);
    return isGta6 ? sanitizeLegacyGta6Text(step1) : step1;
  };
  const cleanTitle = sanitizeText(String(product.title || ''));
  const cleanResolution = isGta6
    ? (/\b4k\b|2160|hdq/i.test(String(product.resolution || '')) || !product.resolution
        ? VERIFIED_GTA6_RESOLUTION
        : cleanUploadq(String(product.resolution)))
    : product.resolution
    ? cleanUploadq(String(product.resolution))
    : product.resolution;
  const cleanShortDesc = product.shortDescription
    ? sanitizeText(String(product.shortDescription))
    : product.shortDescription;
  const cleanDesc = product.description ? sanitizeText(String(product.description)) : product.description;
  const cleanFeatures = isGta6 && Array.isArray(product.features)
    ? product.features.map((f) => sanitizeText(String(f || '')))
    : product.features;
  const cleanTags = isGta6 && Array.isArray(product.tags)
    ? product.tags.map((t) => sanitizeText(String(t || '')))
    : product.tags;
  const cleanFiles = Array.isArray(product.files)
    ? product.files.map((f: any) =>
        f && typeof f === 'object'
          ? {
              ...f,
              ...(typeof f.name === 'string' ? { name: cleanUploadq(f.name) } : {}),
              ...(typeof f.file_name === 'string' ? { file_name: cleanUploadq(f.file_name) } : {}),
            }
          : f
      )
    : product.files;

  const hasUploadqFileChange =
    Array.isArray(product.files) &&
    product.files.some((f: any) =>
      typeof f?.name === 'string' && /\bUploadq\b/.test(f.name) ||
      typeof f?.file_name === 'string' && /\bUploadq\b/.test(f.file_name)
    );
  const hasFeatureOrTagChange =
    cleanFeatures !== product.features || cleanTags !== product.tags;

  if (
    cleanSlug === product.slug &&
    cleanTitle === product.title &&
    cleanResolution === product.resolution &&
    cleanShortDesc === product.shortDescription &&
    cleanDesc === product.description &&
    !hasUploadqFileChange &&
    !hasFeatureOrTagChange
  ) {
    return product;
  }

  return {
    ...product,
    slug: cleanSlug,
    title: cleanTitle,
    resolution: cleanResolution,
    shortDescription: cleanShortDesc,
    description: cleanDesc,
    features: cleanFeatures,
    tags: cleanTags,
    files: cleanFiles,
    aliases: Array.from(
      new Set([
        ...(product.aliases || []),
        ...(product.slug !== cleanSlug ? [product.slug] : []),
      ])
    ),
  };
}

const serverSingleProductCache = new Map<string, { product: BundleProduct | null; cachedAt: number }>();
const SERVER_SINGLE_CACHE_TTL = 30 * 1000; // 30 seconds

export async function fetchCustomProductBySlug(slug: string, forceLive = false): Promise<BundleProduct | null> {
  const clean = slug.trim().toLowerCase();
  const normalizedClean = normalizeProductSlug(clean).toLowerCase();
  if (isRemovedUnavailableBundle(clean) || isRemovedUnavailableBundle(normalizedClean)) {
    return null;
  }
  const legacyUploadqVariant =
    normalizedClean === '4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-upload'
      ? '4000-ready-to-upload-2d-3d-cartoon-videos-ready-to-uploadq'
      : null;
  const deletedSet = getDeletedSlugsSync();
  if (clean.includes('600k')) return null;
  if (!forceLive && deletedSet.has(clean) && deletedSet.has(normalizedClean)) return null;

  // 0. Fast in-memory server/client cache (bypassed if forceLive = true)
  if (!forceLive) {
    const memCached = serverSingleProductCache.get(normalizedClean) || serverSingleProductCache.get(clean);
    if (memCached && Date.now() - memCached.cachedAt < SERVER_SINGLE_CACHE_TTL) {
      return memCached.product;
    }
  }

  // Find corresponding base bundle in BUNDLE_PRODUCTS if one exists
  const baseProd = BUNDLE_PRODUCTS.find(
    (b) =>
      b.slug.toLowerCase() === normalizedClean ||
      b.slug.toLowerCase() === clean ||
      b.id.toLowerCase() === clean ||
      b.id.toLowerCase().replace(/^rb-/, '') === clean ||
      (b.aliases && b.aliases.some((a) => a.toLowerCase() === clean || a.toLowerCase() === normalizedClean || `rb-${a.toLowerCase()}` === clean || a.toLowerCase().replace(/^rb-/, '') === clean))
  );

  // 1. Check local cache (only if NOT forceLive)
  if (!forceLive) {
    const localList = getLocalCustomProductsSync();
    const local = localList.find((p) => {
      const pSlug = normalizeProductSlug(p.slug || '').toLowerCase();
      const rawPSlug = (p.slug || '').toLowerCase();
      const pId = (p.id || '').toLowerCase();
      const pCleanId = pId.replace(/^rb-/, '');
      if (deletedSet.has(pSlug) || deletedSet.has(rawPSlug) || deletedSet.has(pId)) return false;

      if (pSlug === normalizedClean || rawPSlug === clean || pId === clean || pCleanId === clean) return true;
      if (baseProd) {
        if (baseProd.slug.toLowerCase() === pSlug || baseProd.id.toLowerCase() === pId) return true;
        if (baseProd.aliases && baseProd.aliases.some((a) => a.toLowerCase() === pSlug || a.toLowerCase() === pId || `rb-${a.toLowerCase()}` === pId)) return true;
      }
      return false;
    });

    if (local) {
      const res = normalizeBundleProduct(
        baseProd
          ? {
              ...baseProd,
              ...local,
              personalPrice: local.personalPrice,
              personalOriginalPrice: local.personalOriginalPrice,
              resellerPrice: local.resellerPrice,
              resellerOriginalPrice: local.resellerOriginalPrice,
            }
          : local
      );
      serverSingleProductCache.set(normalizedClean, { product: res, cachedAt: Date.now() });
      return res;
    }
  }

  // 2. Query Firestore directly: check candidate doc IDs in parallel (including all aliases)
  const [{ getFirebaseDb }, { collection, getDocs, doc, getDoc }] = await Promise.all([
    import('@/lib/firebase'),
    import('firebase/firestore'),
  ]);
  const db = getFirebaseDb();

  if (db) {
    const firestore = db;
    const candidateIds = Array.from(
      new Set(
        [
          clean,
          normalizedClean,
          legacyUploadqVariant,
          `rb-${clean}`,
          `rb-${normalizedClean}`,
          clean.replace(/^rb-/, ''),
          baseProd?.id,
          baseProd?.slug,
          ...(baseProd?.aliases || []),
          ...(baseProd?.aliases || []).map((a) => `rb-${a}`),
          ...(baseProd?.aliases || []).map((a) => a.replace(/^rb-/, '')),
        ].filter((id): id is string => typeof id === 'string' && Boolean(id.trim()))
      )
    ).map((id) => id.toLowerCase());

    try {
      const candidateSnaps = await Promise.all(
        candidateIds.map((candId) => getDoc(doc(firestore, 'products', candId)).catch(() => null))
      );

      for (const snap of candidateSnaps) {
        if (snap && snap.exists()) {
          const data = snap.data();
          if (!data.is_deleted && data.status !== 'trash') {
            const mapped = mapFirestoreDocToBundleProduct({ id: snap.id, ...data });
            if (isRemovedUnavailableBundle(mapped) || isRemovedUnavailableBundle(snap.id)) {
              return null;
            }
            const finalResult = normalizeBundleProduct(
              baseProd
                ? {
                    ...baseProd,
                    ...mapped,
                    personalPrice: mapped.personalPrice,
                    personalOriginalPrice: mapped.personalOriginalPrice,
                    resellerPrice: mapped.resellerPrice,
                    resellerOriginalPrice: mapped.resellerOriginalPrice,
                  }
                : mapped
            );
            serverSingleProductCache.set(normalizedClean, { product: finalResult, cachedAt: Date.now() });

            // Sync updated product into client-side localStorage so other pages have fresh data
            if (typeof window !== 'undefined') {
              try {
                const raw = localStorage.getItem('vaultzet_custom_products');
                let list = raw ? JSON.parse(raw) : [];
                if (Array.isArray(list)) {
                  const idx = list.findIndex(
                    (p: any) =>
                      (p.slug && p.slug.toLowerCase() === clean) ||
                      (p.id && p.id.toLowerCase() === clean) ||
                      (baseProd && (p.slug?.toLowerCase() === baseProd.slug.toLowerCase() || p.id?.toLowerCase() === baseProd.id.toLowerCase()))
                  );
                  const storageItem = { ...finalResult, price: finalResult.personalPrice };
                  if (idx !== -1) {
                    list[idx] = { ...list[idx], ...storageItem };
                  } else {
                    list.unshift(storageItem);
                  }
                  localStorage.setItem('vaultzet_custom_products', JSON.stringify(list));
                }
              } catch {}
            }

            return finalResult;
          }
        }
      }
    } catch {}

    // 3. Fallback scan if candidate direct lookups didn't match
    try {
      const snap = await getDocs(collection(db, 'products'));
      for (const d of snap.docs) {
        const data = d.data();
        if (data.status === 'draft' || data.status === 'trash' || data.is_deleted) continue;
        const docId = d.id.toLowerCase();
        const rawDocSlug = String(data.slug || '').toLowerCase();
        const docSlug = normalizeProductSlug(rawDocSlug).toLowerCase();

        const isMatch =
          docSlug === normalizedClean ||
          rawDocSlug === clean ||
          docId === clean ||
          docId === normalizedClean ||
          docId === `rb-${clean}` ||
          docId === `rb-${normalizedClean}` ||
          clean === `rb-${rawDocSlug}` ||
          normalizedClean === `rb-${docSlug}` ||
          (baseProd && (
            docSlug === baseProd.slug.toLowerCase() ||
            docId === baseProd.id.toLowerCase() ||
            docId === `rb-${baseProd.slug.toLowerCase()}` ||
            (baseProd.aliases && baseProd.aliases.some((a) => a.toLowerCase() === rawDocSlug || a.toLowerCase() === docSlug || a.toLowerCase() === docId || `rb-${a.toLowerCase()}` === docId))
          ));

        if (isMatch) {
          const mapped = mapFirestoreDocToBundleProduct({ id: d.id, ...data });
          if (isRemovedUnavailableBundle(mapped) || isRemovedUnavailableBundle(d.id)) {
            return null;
          }
          const finalResult = normalizeBundleProduct(
            baseProd
              ? {
                  ...baseProd,
                  ...mapped,
                  personalPrice: mapped.personalPrice,
                  personalOriginalPrice: mapped.personalOriginalPrice,
                  resellerPrice: mapped.resellerPrice,
                  resellerOriginalPrice: mapped.resellerOriginalPrice,
                }
              : mapped
          );
          serverSingleProductCache.set(normalizedClean, { product: finalResult, cachedAt: Date.now() });

          if (typeof window !== 'undefined') {
            try {
              const raw = localStorage.getItem('vaultzet_custom_products');
              let list = raw ? JSON.parse(raw) : [];
              if (Array.isArray(list)) {
                const idx = list.findIndex(
                  (p: any) =>
                    (p.slug && p.slug.toLowerCase() === clean) ||
                    (p.id && p.id.toLowerCase() === clean) ||
                    (baseProd && (p.slug?.toLowerCase() === baseProd.slug.toLowerCase() || p.id?.toLowerCase() === baseProd.id.toLowerCase()))
                );
                const storageItem = { ...finalResult, price: finalResult.personalPrice };
                if (idx !== -1) {
                  list[idx] = { ...list[idx], ...storageItem };
                } else {
                  list.unshift(storageItem);
                }
                localStorage.setItem('vaultzet_custom_products', JSON.stringify(list));
              }
            } catch {}
          }

          return finalResult;
        }
      }
    } catch (e) {
      console.warn('Error fetching single custom product:', e);
    }
  }

  // If not in Firestore or local, but exists in BUNDLE_PRODUCTS
  if (baseProd && !deletedSet.has(baseProd.slug.toLowerCase()) && !deletedSet.has(baseProd.id.toLowerCase())) {
    serverSingleProductCache.set(clean, { product: baseProd, cachedAt: Date.now() });
    return baseProd;
  }

  return null;
}
