import { db } from '@/lib/firebase';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { BUNDLE_PRODUCTS, isSheruBhaiIdentifier } from '@/data/bundles';
import {
  buildSignedSkillDownloadUrl,
  extractSkillFileId,
  isDirectSkillDownloadUrl,
  pickPrimaryDeliveryUrl,
  sortFilesDirectSkillFirst,
} from '@/lib/skillFileUrl';
import {
  EBOOK_PRODUCT_ID,
  EBOOK_BUMP_PRODUCT_ID,
  DEFAULT_EBOOK_LANDING_CONFIG,
  buildEbookDriveFiles,
} from '@/lib/ebookLanding';
import {
  KIDS_SHEET_BUMP_PRODUCT_ID,
  fetchKidsSheetLandingConfig,
} from '@/lib/kidsSheet';

function isValidDeliveryUrl(raw?: string | null): boolean {
  const clean = String(raw || '').trim();
  return /^(https?:\/\/|vaultzet-skill:\/\/)/i.test(clean);
}

export function attachOrderDownloadTokensToItems<
  T extends {
    googleDriveLink?: string;
    files?: Array<{ id?: string; name: string; file_url: string }>;
    isDirectDownload?: boolean;
  }
>(items: T[], orderId: string, token: string, siteUrl?: string): T[] {
  if (!Array.isArray(items) || !orderId || !token) return items;
  const rewrite = (url?: string): string => {
    const clean = String(url || '').trim();
    const fileId = extractSkillFileId(clean);
    if (!fileId) return clean;
    return buildSignedSkillDownloadUrl({ fileId, orderId, token, siteUrl });
  };

  return items.map((item) => {
    let hasDirect = Boolean(item.isDirectDownload || extractSkillFileId(item.googleDriveLink));
    const rewrittenFiles = Array.isArray(item.files)
      ? item.files.map((f) => {
          const fid = extractSkillFileId(f.file_url);
          if (fid) hasDirect = true;
          return {
            ...f,
            file_url: fid ? buildSignedSkillDownloadUrl({ fileId: fid, orderId, token, siteUrl }) : f.file_url,
          };
        })
      : item.files;

    const nextFiles = Array.isArray(rewrittenFiles)
      ? sortFilesDirectSkillFirst(rewrittenFiles)
      : rewrittenFiles;
    const rewrittenPrimary = rewrite(item.googleDriveLink);
    const prioritizedPrimary = pickPrimaryDeliveryUrl(nextFiles || [], rewrittenPrimary);

    return {
      ...item,
      googleDriveLink: prioritizedPrimary,
      files: nextFiles,
      ...(hasDirect ? { isDirectDownload: true } : {}),
    };
  });
}

export interface ResolvedProductFiles {
  primaryLink: string;
  files: Array<{ id?: string; name: string; file_url: string }>;
}

const PRODUCTS_CACHE_TTL_MS = 120_000;
let cachedProductDocs: Array<{ id: string; data: Record<string, any> }> | null = null;
let cachedProductDocsAt = 0;
let inflightProductDocsPromise: Promise<Array<{ id: string; data: Record<string, any> }>> | null = null;

async function getCachedFirestoreProductDocs(): Promise<Array<{ id: string; data: Record<string, any> }>> {
  if (!db) return [];
  const now = Date.now();
  if (cachedProductDocs && now - cachedProductDocsAt < PRODUCTS_CACHE_TTL_MS) {
    return cachedProductDocs;
  }
  if (!inflightProductDocsPromise) {
    inflightProductDocsPromise = getDocs(collection(db, 'products'))
      .then((snap) => {
        const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() || {} }));
        cachedProductDocs = docs;
        cachedProductDocsAt = Date.now();
        return docs;
      })
      .finally(() => {
        inflightProductDocsPromise = null;
      });
  }
  return inflightProductDocsPromise;
}

export function appendSheruBonusesIfNeeded(
  item: { id?: string; slug?: string; title?: string },
  files: Array<{ id?: string; name: string; file_url: string }>
): Array<{ id?: string; name: string; file_url: string }> {
  const isSheru =
    isSheruBhaiIdentifier(item.id) ||
    isSheruBhaiIdentifier(item.slug) ||
    isSheruBhaiIdentifier(item.title);
  if (!isSheru) return files;

  const result = [...files];
  const hasUrlPart = (needle: string) =>
    result.some((f) => String(f.file_url || '').includes(needle));

  if (!hasUrlPart('1CksKkU1ERAuhD9hgBZNP7xP9g068mG-c')) {
    result.push({
      id: 'bonus-snake-ulti',
      name: '🎁 FREE Bonus #1: 500+ Snake Ulti Duniya AI Reels Bundle',
      file_url: 'https://drive.google.com/drive/folders/1CksKkU1ERAuhD9hgBZNP7xP9g068mG-c?usp=sharing',
    });
  }

  if (!hasUrlPart('1yuOoZ2f7P3tdj8ubF_J-hLEkts0jXmW3')) {
    result.push({
      id: 'bonus-stickman-2500',
      name: '🎁 FREE Bonus #2: 2500+ Stickman Animation Reels Bundle',
      file_url: 'https://drive.google.com/drive/folders/1yuOoZ2f7P3tdj8ubF_J-hLEkts0jXmW3?usp=sharing',
    });
  }

  if (!hasUrlPart('1DaIU_BeG5NCj6TfbxABFT_ORhJRcjAid')) {
    result.push({
      id: 'bonus-master-mega',
      name: '🎁 FREE Bonus #3: 10,000+ Ultimate Mega Reels Bundle Pack',
      file_url: 'https://drive.google.com/drive/folders/1DaIU_BeG5NCj6TfbxABFT_ORhJRcjAid?usp=sharing',
    });
  }

  return result;
}

export async function resolveDriveFilesForProduct(
  item: {
    id?: string;
    slug?: string;
    title?: string;
    planId?: string;
  },
  visitedKeys: Set<string> = new Set()
): Promise<ResolvedProductFiles> {
  const cleanId = String(item.id || '').trim();
  const cleanSlug = String(item.slug || '').trim().toLowerCase();
  const cleanTitle = String(item.title || '').trim().toLowerCase();
  const cleanPlanId = String(item.planId || '').trim().toLowerCase();

  const guardKey = `${cleanId.toLowerCase()}|${cleanSlug}`;
  if (guardKey !== '|' && visitedKeys.has(guardKey)) {
    return { primaryLink: '', files: [] };
  }
  const nextVisited = new Set(visitedKeys);
  if (guardKey !== '|') nextVisited.add(guardKey);

  // 0a. Server-only private custom order bump Drive link & linked product resolver
  if (typeof window === 'undefined' && (cleanId || cleanSlug)) {
    try {
      const { getOrderBumpPrivateLinks, getPublicGrowthOffers } = await import('@/lib/growthSuiteStore');
      const privateLinks = await getOrderBumpPrivateLinks();
      const matchedPrivateUrl =
        (cleanId && privateLinks[cleanId]) ||
        (cleanSlug &&
          Object.entries(privateLinks).find(([k]) => k.toLowerCase() === cleanSlug)?.[1]) ||
        (cleanId &&
          Object.entries(privateLinks).find(([k]) => k.toLowerCase() === cleanId.toLowerCase())?.[1]) ||
        '';

      if (matchedPrivateUrl && /^https?:\/\//i.test(matchedPrivateUrl)) {
        return {
          primaryLink: matchedPrivateUrl,
          files: [
            {
              id: cleanId || cleanSlug || 'custom-bump',
              name: `${item.title || 'Bonus Offer'} (Google Drive)`,
              file_url: matchedPrivateUrl,
            },
          ],
        };
      }

      const offers = await getPublicGrowthOffers();
      const matchingRule = (offers.bumpRules || []).find(
        (r) =>
          (cleanId && r.id.toLowerCase() === cleanId.toLowerCase()) ||
          (cleanSlug && r.id.toLowerCase() === cleanSlug)
      );
      if (matchingRule?.linkedProductSlug) {
        const linkedKey = matchingRule.linkedProductSlug.trim().toLowerCase();
        if (linkedKey && linkedKey !== cleanSlug && linkedKey !== cleanId.toLowerCase()) {
          return resolveDriveFilesForProduct(
            {
              id: matchingRule.linkedProductSlug,
              slug: matchingRule.linkedProductSlug,
              title: matchingRule.title || item.title,
            },
            nextVisited
          );
        }
      }
    } catch {}
  }

  // 0b. Dedicated Kids Sheet Bump Offer resolution (delivered strictly when bump was purchased)
  if (cleanId === KIDS_SHEET_BUMP_PRODUCT_ID || cleanSlug === KIDS_SHEET_BUMP_PRODUCT_ID) {
    const kidsCfg = await fetchKidsSheetLandingConfig();
    const bumpUrl = (kidsCfg.bumpDriveUrl || kidsCfg.primaryDriveUrl || '').trim();
    if (bumpUrl) {
      return {
        primaryLink: bumpUrl,
        files: [
          {
            id: KIDS_SHEET_BUMP_PRODUCT_ID,
            name: `🎁 ${kidsCfg.bumpTitle || 'Kids Worksheets Bonus Add-On'} (Google Drive)`,
            file_url: bumpUrl,
          },
        ],
      };
    }
  }

  // 1. Check Firestore products collection directly
  const docLookupKey = cleanSlug || cleanId;
  if (db && docLookupKey) {
    try {
      const snap = await getDoc(doc(db, 'products', docLookupKey));
      if (snap.exists()) {
        const data = snap.data();
        // Check course multi-tier plan drive_link_override first
        if (cleanPlanId && Array.isArray(data.pricing_plans)) {
          const matchedPlan = data.pricing_plans.find(
            (pl: any) =>
              String(pl?.id || '').trim().toLowerCase() === cleanPlanId ||
              String(pl?.name || '').trim().toLowerCase() === cleanPlanId
          );
          const planDrive = String(matchedPlan?.drive_link_override || '').trim();
          if (planDrive && /^https?:\/\//i.test(planDrive)) {
            return {
              primaryLink: planDrive,
              files: [
                {
                  id: `${docLookupKey}-${cleanPlanId}`,
                  name: `${item.title || data.name || 'Course'} — ${matchedPlan?.name || 'Plan Access'}`,
                  file_url: planDrive,
                },
              ],
            };
          }
        }
        const rawFilesList: any[] = Array.isArray(data.files) && data.files.length > 0
          ? data.files
              .filter((f: any) => f && (f.file_url || f.url))
              .map((f: any, idx: number) => ({
                id: f.id || `file-${idx + 1}`,
                name: f.name || `Drive File ${idx + 1}`,
                file_url: f.file_url || f.url,
              }))
          : [];

        const rawPrimaryFallback = data.google_drive_link || data.googleDriveLink || '';
        if (
          isValidDeliveryUrl(rawPrimaryFallback) &&
          !rawFilesList.some((f) => f.file_url === rawPrimaryFallback)
        ) {
          rawFilesList.push({
            id: 'primary-link',
            name: `${item.title || data.name || 'Digital Download'}`,
            file_url: rawPrimaryFallback,
          });
        }

        const filesList = sortFilesDirectSkillFirst(rawFilesList);
        const primaryLink = pickPrimaryDeliveryUrl(filesList, rawPrimaryFallback);

        if (filesList.length > 0 || isValidDeliveryUrl(primaryLink)) {
          const finalFiles = appendSheruBonusesIfNeeded(
            item,
            filesList.length > 0
              ? filesList
              : [{ name: `${item.title || 'Digital Download'}`, file_url: primaryLink }]
          );
          return {
            primaryLink: pickPrimaryDeliveryUrl(finalFiles, primaryLink),
            files: finalFiles,
          };
        }
      }
    } catch (e) {
      console.warn('Error reading product doc for drive link:', e);
    }
  }

  // 2. Search cached Firestore products collection by id, title or slug
  if (db) {
    try {
      const productDocs = await getCachedFirestoreProductDocs();
      for (const d of productDocs) {
        const data = d.data;
        const matchesDocId = Boolean(cleanId && (d.id === cleanId || data.id === cleanId));
        const matchesName = data.name && data.name.toLowerCase() === cleanTitle;
        const matchesSlug =
          data.slug &&
          (data.slug === cleanId ||
            (cleanSlug && data.slug.toLowerCase() === cleanSlug) ||
            cleanTitle.includes(data.slug));
        if (matchesDocId || matchesName || matchesSlug) {
          const rawFilesList: any[] = Array.isArray(data.files) && data.files.length > 0
            ? data.files
                .filter((f: any) => f && (f.file_url || f.url))
                .map((f: any, idx: number) => ({
                  id: f.id || `file-${idx + 1}`,
                  name: f.name || `Drive File ${idx + 1}`,
                  file_url: f.file_url || f.url,
                }))
            : [];

          const rawPrimaryFallback = data.google_drive_link || data.googleDriveLink || '';
          if (
            isValidDeliveryUrl(rawPrimaryFallback) &&
            !rawFilesList.some((f) => f.file_url === rawPrimaryFallback)
          ) {
            rawFilesList.push({
              id: 'primary-link',
              name: `${data.name || item.title || 'Digital Download'}`,
              file_url: rawPrimaryFallback,
            });
          }

          const filesList = sortFilesDirectSkillFirst(rawFilesList);
          const primaryLink = pickPrimaryDeliveryUrl(filesList, rawPrimaryFallback);

          if (filesList.length > 0 || isValidDeliveryUrl(primaryLink)) {
            const finalFiles = appendSheruBonusesIfNeeded(
              item,
              filesList.length > 0
                ? filesList
                : [{ name: `${data.name || item.title || 'Digital Download'}`, file_url: primaryLink }]
            );
            return {
              primaryLink: pickPrimaryDeliveryUrl(finalFiles, primaryLink),
              files: finalFiles,
            };
          }
        }
      }
    } catch (e) {
      console.warn('Error scanning Firestore products for drive link:', e);
    }
  }

  // 3. Fallback to Ebook standalone funnel defaults before store bundles
  if (cleanId === EBOOK_PRODUCT_ID || cleanSlug === EBOOK_PRODUCT_ID) {
    const ebookFiles = buildEbookDriveFiles(DEFAULT_EBOOK_LANDING_CONFIG);
    return {
      primaryLink: ebookFiles[0]?.file_url || DEFAULT_EBOOK_LANDING_CONFIG.hindiPdfUrl,
      files: ebookFiles,
    };
  }
  if (cleanId === EBOOK_BUMP_PRODUCT_ID || cleanSlug === EBOOK_BUMP_PRODUCT_ID) {
    return {
      primaryLink: DEFAULT_EBOOK_LANDING_CONFIG.bumpDriveLink,
      files: [
        {
          id: 'ebook-bump-library',
          name: DEFAULT_EBOOK_LANDING_CONFIG.bumpTitle,
          file_url: DEFAULT_EBOOK_LANDING_CONFIG.bumpDriveLink,
        },
      ],
    };
  }

  // 4. Fallback to internal catalog
  const matched = BUNDLE_PRODUCTS.find(
    (b) =>
      b.id === cleanId ||
      b.slug === cleanId ||
      (cleanSlug && b.slug.toLowerCase() === cleanSlug) ||
      b.title.toLowerCase() === cleanTitle ||
      (cleanTitle && cleanTitle.includes(b.slug))
  );

  const matchedLink = matched?.googleDriveLink || 'https://drive.google.com/drive/folders/vaultzet-master-access';
  const matchedFiles = appendSheruBonusesIfNeeded(
    item,
    Array.isArray(matched?.files) && matched.files.length > 0
      ? matched.files
      : [{ name: `${matched?.title || item.title || 'Reels Bundle'} Google Drive Access`, file_url: matchedLink }]
  );

  return {
    primaryLink: matchedLink,
    files: matchedFiles,
  };
}

const BUMP_ID_TO_SLUG: Record<string, string> = {
  'rb-2000-gta-6-viral-reels': '2000-gta-6-viral-reels-bundle',
  'rb-snake-ulti-500': '500-snake-ulti-duniya-ai-reels-bundle',
  'rb-hot-girls-reels-bundle': 'hot-girls-reels-bundle',
  'rb-twisted-3200': '3200-ultimate-twisted-world-reel-bundle',
  'rb-1000-ulti-pulti-duniya-ulti-duniya-reverse-world-ai-reels-bundle':
    '1000-ulti-pulti-duniya-ulti-duniya-reverse-world-ai-reels-bundle',
  'rb-upcoming-gym-animated': '1000-animated-gym-workout-reels-bundle',
  'order-bump-course': 'viral-reels-masterclass',
  [EBOOK_BUMP_PRODUCT_ID]: EBOOK_BUMP_PRODUCT_ID,
  [KIDS_SHEET_BUMP_PRODUCT_ID]: KIDS_SHEET_BUMP_PRODUCT_ID,
};

export function resolveOrderBumpSlug(bump: any): string {
  if (bump?.slug) return String(bump.slug);
  const bumpId = String(bump?.id || '').trim();
  if (BUMP_ID_TO_SLUG[bumpId]) return BUMP_ID_TO_SLUG[bumpId];
  const lower = bumpId.toLowerCase();
  if (lower.includes('gta')) return '2000-gta-6-viral-reels-bundle';
  if (lower.includes('snake')) return '500-snake-ulti-duniya-ai-reels-bundle';
  return bumpId || '3000-sheru-bhai-mega-reel-bundle-pack';
}

/**
 * Expands any attached order bump(s) and resolves Drive links + multi-file entries for every item.
 */
export async function expandAndResolveOrderItems(
  rawItemsInput: any[],
  orderBump?: any | null,
  orderBumps?: any[] | null
): Promise<
  Array<{
    id: string;
    slug?: string;
    title: string;
    license: string;
    price: number;
    thumbnail: string;
    resolution: string;
    format: string;
    isFreeBonus: boolean;
    googleDriveLink: string;
    files: Array<{ id?: string; name: string; file_url: string }>;
  }>
> {
  const baseItems =
    Array.isArray(rawItemsInput) && rawItemsInput.length > 0
      ? rawItemsInput.map((it) => ({ ...it }))
      : [{ id: 'bundle', title: 'Viral Reels Bundle', license: 'personal', price: 0 }];

  const bumpList: any[] =
    Array.isArray(orderBumps) && orderBumps.length > 0
      ? orderBumps
      : orderBump
      ? [orderBump]
      : [];

  for (const b of bumpList) {
    if (!b) continue;
    const bumpId = String(b.id || b.slug || 'rb-sheru-bhai-3000').trim();
    const bumpSlug = resolveOrderBumpSlug(b);
    const bumpTitle = b.title || 'Bonus Reel Bundle';
    const alreadyPresent = baseItems.some(
      (it: any) => (bumpId && it.id === bumpId) || (bumpSlug && it.slug === bumpSlug)
    );
    if (!alreadyPresent) {
      baseItems.push({
        id: bumpId,
        slug: bumpSlug,
        title: bumpTitle,
        license: 'personal',
        price: Number(b.discountPrice || b.offerPrice || b.price || 0),
        thumbnail: b.thumbnail || '',
      });
    }
  }

  let productDocs: Array<{ id: string; data: Record<string, any> }> = [];
  if (db) {
    try {
      productDocs = await getCachedFirestoreProductDocs();
    } catch {}
  }

  return Promise.all(
    baseItems.map(async (it: any) => {
      const cleanId = String(it.id || '').trim().toLowerCase();
      const cleanSlug = String(it.slug || '').trim().toLowerCase();
      const cleanTitle = String(it.title || '').trim().toLowerCase();

      const staticMatch = BUNDLE_PRODUCTS.find(
        (b) =>
          (cleanId && b.id.toLowerCase() === cleanId) ||
          (cleanSlug && b.slug.toLowerCase() === cleanSlug) ||
          (cleanTitle && b.title.toLowerCase() === cleanTitle)
      );
      const dbMatch = productDocs.find(
        (d) =>
          (cleanId && (d.id.toLowerCase() === cleanId || String(d.data.id || '').toLowerCase() === cleanId)) ||
          (cleanSlug && String(d.data.slug || '').toLowerCase() === cleanSlug) ||
          (cleanTitle && String(d.data.name || '').toLowerCase() === cleanTitle)
      )?.data;

      const resolvedThumbnail =
        String(it.thumbnail || '').trim() ||
        String(staticMatch?.thumbnail || '').trim() ||
        String(dbMatch?.featured_image || '').trim() ||
        '/og-banner.webp';
      const resolvedResolution =
        String(it.resolution || '').trim() ||
        String(dbMatch?.resolution || '').trim() ||
        String(staticMatch?.resolution || '').trim() ||
        '1080P Full HD';
      const resolvedFormat =
        String(it.format || '').trim() ||
        String(dbMatch?.format || '').trim() ||
        String(staticMatch?.format || '').trim() ||
        'MP4';
      const isFreeBonus = Boolean(it.isFreeBonus);

      const existingFiles: Array<{ id?: string; name: string; file_url: string }> = Array.isArray(it.files)
        ? it.files
            .filter((f: any) => f && isValidDeliveryUrl(String(f.file_url || f.url || '')))
            .map((f: any, idx: number) => ({
              id: f.id || `file-${idx + 1}`,
              name: f.name || `${it.title || 'Bundle'} File ${idx + 1}`,
              file_url: String(f.file_url || f.url),
            }))
        : [];

      const existingDirect =
        typeof it.googleDriveLink === 'string' &&
        isValidDeliveryUrl(it.googleDriveLink) &&
        !it.googleDriveLink.includes('/my-order')
          ? it.googleDriveLink
          : '';

      const dbHasDirectSkill = Boolean(
        dbMatch &&
          (isDirectSkillDownloadUrl(dbMatch.google_drive_link) ||
            (Array.isArray(dbMatch.files) &&
              dbMatch.files.some((f: any) => isDirectSkillDownloadUrl(f?.file_url || f?.url))))
      );
      const existingHasDirectSkill =
        isDirectSkillDownloadUrl(existingDirect) ||
        existingFiles.some((f) => isDirectSkillDownloadUrl(f.file_url));

      if (existingFiles.length > 0 && existingDirect && (!dbHasDirectSkill || existingHasDirectSkill)) {
        const sortedExisting = sortFilesDirectSkillFirst(existingFiles);
        const primaryExisting = pickPrimaryDeliveryUrl(sortedExisting, existingDirect);
        return {
          id: String(it.id || it.slug || 'bundle'),
          slug: it.slug,
          title: String(it.title || 'Viral Reels Bundle'),
          license: String(it.license || 'personal'),
          price: Number(it.price || 0),
          thumbnail: resolvedThumbnail,
          resolution: resolvedResolution,
          format: resolvedFormat,
          isFreeBonus,
          googleDriveLink: primaryExisting,
          files: sortedExisting,
        };
      }

      const resolved = await resolveDriveFilesForProduct({
        id: it.id,
        slug: it.slug,
        title: it.title,
        planId: it.planId,
      });

      const mergedRaw: Array<{ id?: string; name: string; file_url: string }> = [];
      const seenUrls = new Set<string>();
      const sourceFiles =
        dbHasDirectSkill || existingFiles.length === 0
          ? [...resolved.files, ...existingFiles]
          : existingFiles;
      for (const f of sourceFiles) {
        const u = String(f?.file_url || '').trim();
        if (!u || seenUrls.has(u)) continue;
        seenUrls.add(u);
        mergedRaw.push(f);
      }
      const mergedFiles = sortFilesDirectSkillFirst(mergedRaw);
      const primaryUrl = pickPrimaryDeliveryUrl(
        mergedFiles,
        resolved.primaryLink || existingDirect || ''
      );

      return {
        id: String(it.id || it.slug || 'bundle'),
        slug: it.slug,
        title: String(it.title || 'Viral Reels Bundle'),
        license: String(it.license || 'personal'),
        price: Number(it.price || 0),
        thumbnail: resolvedThumbnail,
        resolution: resolvedResolution,
        format: resolvedFormat,
        isFreeBonus,
        googleDriveLink: primaryUrl,
        files:
          mergedFiles.length > 0
            ? mergedFiles
            : primaryUrl
            ? [{ name: `${it.title || 'Bundle'} Google Drive Access`, file_url: primaryUrl }]
            : [],
      };
    })
  );
}
