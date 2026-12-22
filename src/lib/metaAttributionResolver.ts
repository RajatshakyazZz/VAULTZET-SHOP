import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

const META_ID_REGEX = /^\d{10,}$/;
const NAME_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const nameCache = new Map<string, { name: string | null; cachedAt: number }>();

let cachedReadToken: string | null = null;
let readTokenCheckedAt = 0;

/**
 * Resolves any Meta Marketing / CAPI token available for Graph API object name lookups.
 */
async function getMetaGraphReadToken(): Promise<string> {
  const envToken = (
    process.env.META_MARKETING_API_TOKEN ||
    process.env.META_ADS_ACCESS_TOKEN ||
    process.env.META_ACCESS_TOKEN ||
    process.env.META_CAPI_ACCESS_TOKEN ||
    process.env.FACEBOOK_CONVERSIONS_API_TOKEN ||
    process.env.FB_CAPI_TOKEN ||
    ''
  ).trim();

  if (envToken) return envToken;

  if (cachedReadToken !== null && Date.now() - readTokenCheckedAt < 5 * 60 * 1000) {
    return cachedReadToken;
  }

  let firestoreToken = '';
  if (db) {
    try {
      const snap = await getDoc(doc(db, 'store_settings', 'meta_pixel'));
      if (snap.exists()) {
        const data = snap.data() || {};
        firestoreToken = String(
          data.marketing_token ||
            data.ads_read_token ||
            data.access_token ||
            data.capi_token ||
            ''
        ).trim();
      }
    } catch {
      // Non-blocking
    }
  }

  cachedReadToken = firestoreToken;
  readTokenCheckedAt = Date.now();
  return firestoreToken;
}

function getCachedName(id: string): string | null | undefined {
  const entry = nameCache.get(id);
  if (!entry) return undefined;
  if (Date.now() - entry.cachedAt > NAME_CACHE_TTL_MS) {
    nameCache.delete(id);
    return undefined;
  }
  return entry.name;
}

/**
 * Fetches human-readable Campaign / Ad Set / Ad names from Meta Graph API for numeric IDs,
 * failing open in <= 1.2s so payment notifications are never delayed.
 */
export async function resolveMetaAttributionNames(
  metaAttribution?: Record<string, any> | null
): Promise<Record<string, any> | null | undefined> {
  if (!metaAttribution || typeof metaAttribution !== 'object') {
    return metaAttribution;
  }

  const rawUrl = String(metaAttribution.eventSourceUrl || '').trim();
  let urlObj: URL | null = null;
  try {
    if (rawUrl) {
      urlObj = new URL(rawUrl, 'https://www.vaultzet.shop');
    }
  } catch {}

  const rawCampaign = String(
    metaAttribution.utmCampaign ||
      urlObj?.searchParams.get('utm_campaign') ||
      metaAttribution.campaignId ||
      urlObj?.searchParams.get('campaign_id') ||
      ''
  ).trim();
  const rawAdset = String(
    metaAttribution.utmTerm ||
      urlObj?.searchParams.get('utm_term') ||
      metaAttribution.adsetId ||
      urlObj?.searchParams.get('adset_id') ||
      ''
  ).trim();
  const rawAd = String(
    metaAttribution.utmContent ||
      urlObj?.searchParams.get('utm_content') ||
      metaAttribution.adId ||
      urlObj?.searchParams.get('ad_id') ||
      ''
  ).trim();

  const candidateIds = Array.from(
    new Set(
      [rawCampaign, rawAdset, rawAd].filter((val) => META_ID_REGEX.test(val))
    )
  );

  if (candidateIds.length === 0) {
    return metaAttribution;
  }

  const resolvedMap: Record<string, string> = {};
  const idsToFetch: string[] = [];

  for (const id of candidateIds) {
    const cached = getCachedName(id);
    if (cached === undefined) {
      idsToFetch.push(id);
    } else if (cached) {
      resolvedMap[id] = cached;
    }
  }

  if (idsToFetch.length > 0) {
    const token = await getMetaGraphReadToken();
    if (token) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1200);
      try {
        const endpoint = `https://graph.facebook.com/v19.0/?ids=${encodeURIComponent(
          idsToFetch.join(',')
        )}&fields=name&access_token=${encodeURIComponent(token)}`;
        const res = await fetch(endpoint, {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store',
        });
        if (res.ok) {
          const json = (await res.json()) as Record<string, { id?: string; name?: string }>;
          for (const id of idsToFetch) {
            const name = json?.[id]?.name ? String(json[id].name).trim() : null;
            nameCache.set(id, { name, cachedAt: Date.now() });
            if (name) resolvedMap[id] = name;
          }
        } else {
          for (const id of idsToFetch) {
            nameCache.set(id, { name: null, cachedAt: Date.now() });
          }
        }
      } catch {
        // Ignore network/permission failures so notifications remain fast
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  return {
    ...metaAttribution,
    ...(rawCampaign && resolvedMap[rawCampaign] ? { resolvedCampaignName: resolvedMap[rawCampaign] } : {}),
    ...(rawAdset && resolvedMap[rawAdset] ? { resolvedAdsetName: resolvedMap[rawAdset] } : {}),
    ...(rawAd && resolvedMap[rawAd] ? { resolvedAdName: resolvedMap[rawAd] } : {}),
  };
}
