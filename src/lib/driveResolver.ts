import { db } from '@/lib/firebase';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { BUNDLE_PRODUCTS, isSheruBhaiIdentifier } from '@/data/bundles';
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

export async function resolveDriveFilesForProduct(item: {
  id?: string;
  slug?: string;
  title?: string;
}): Promise<ResolvedProductFiles> {
  const cleanId = String(item.id || '').trim();
  const cleanSlug = String(item.slug || '').trim().toLowerCase();
  const cleanTitle = String(item.title || '').trim().toLowerCase();

  // 0. Dedicated Kids Sheet Bump Offer resolution (delivered strictly when bump was purchased)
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
        const filesList: any[] = Array.isArray(data.files) && data.files.length > 0
          ? data.files
              .filter((f: any) => f && (f.file_url || f.url))
              .map((f: any, idx: number) => ({
                id: f.id || `file-${idx + 1}`,
                name: f.name || `Drive File ${idx + 1}`,
                file_url: f.file_url || f.url,
              }))
          : [];

        const primaryLink =
          filesList[0]?.file_url ||
          data.google_drive_link ||
          data.googleDriveLink ||
          '';

        if (filesList.length > 0 || (primaryLink && primaryLink.startsWith('http'))) {
          const finalFiles = appendSheruBonusesIfNeeded(
            item,
            filesList.length > 0
              ? filesList
              : [{ name: `${item.title || 'Reels Bundle'} Google Drive Access`, file_url: primaryLink }]
          );
          return {
            primaryLink: primaryLink || finalFiles[0]?.file_url,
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
          const filesList: any[] = Array.isArray(data.files) && data.files.length > 0
            ? data.files
                .filter((f: any) => f && (f.file_url || f.url))
                .map((f: any, idx: number) => ({
                  id: f.id || `file-${idx + 1}`,
                  name: f.name || `Drive File ${idx + 1}`,
                  file_url: f.file_url || f.url,
                }))
            : [];

          const primaryLink =
            filesList[0]?.file_url ||
            data.google_drive_link ||
            data.googleDriveLink ||
            '';

          if (filesList.length > 0 || (primaryLink && primaryLink.startsWith('http'))) {
            const finalFiles = appendSheruBonusesIfNeeded(
              item,
              filesList.length > 0
                ? filesList
                : [{ name: `${data.name || item.title || 'Reels Bundle'} Google Drive Access`, file_url: primaryLink }]
            );
            return {
              primaryLink: primaryLink || finalFiles[0]?.file_url,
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
        price: Number(b.discountPrice || b.price || 0),
      });
    }
  }

  return Promise.all(
    baseItems.map(async (it: any) => {
      const existingFiles: Array<{ id?: string; name: string; file_url: string }> = Array.isArray(it.files)
        ? it.files
            .filter((f: any) => f && /^https?:\/\//i.test(String(f.file_url || f.url || '')))
            .map((f: any, idx: number) => ({
              id: f.id || `file-${idx + 1}`,
              name: f.name || `${it.title || 'Bundle'} File ${idx + 1}`,
              file_url: String(f.file_url || f.url),
            }))
        : [];

      const existingDirect =
        typeof it.googleDriveLink === 'string' &&
        /^https?:\/\//i.test(it.googleDriveLink) &&
        !it.googleDriveLink.includes('/my-order')
          ? it.googleDriveLink
          : '';

      if (existingFiles.length > 0 && existingDirect) {
        return {
          id: String(it.id || it.slug || 'bundle'),
          slug: it.slug,
          title: String(it.title || 'Viral Reels Bundle'),
          license: String(it.license || 'personal'),
          price: Number(it.price || 0),
          googleDriveLink: existingDirect || existingFiles[0].file_url,
          files: existingFiles,
        };
      }

      const resolved = await resolveDriveFilesForProduct({
        id: it.id,
        slug: it.slug,
        title: it.title,
      });

      const mergedFiles =
        existingFiles.length > 0 ? existingFiles : resolved.files;
      const primaryUrl =
        existingFiles[0]?.file_url ||
        existingDirect ||
        resolved.primaryLink ||
        mergedFiles[0]?.file_url ||
        '';

      return {
        id: String(it.id || it.slug || 'bundle'),
        slug: it.slug,
        title: String(it.title || 'Viral Reels Bundle'),
        license: String(it.license || 'personal'),
        price: Number(it.price || 0),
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
