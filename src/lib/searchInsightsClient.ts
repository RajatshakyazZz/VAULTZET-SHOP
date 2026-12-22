'use client';

import {
  MAX_SEARCH_QUERY_LENGTH,
  isExplicitTestQuery,
  isSensitiveOrPiiQuery,
  normalizeSearchQuery,
  type SearchSurface,
  type SearchTrigger,
} from '@/lib/searchInsightsShared';

export const SEARCH_INSIGHTS_ENABLED = false;

const CONSENT_STORAGE_KEY = 'vaultzet_cookie_consent_v1';
const ANON_SESSION_STORAGE_KEY = 'vz_search_anon_sid_v1';
const HANDOFF_STORAGE_KEY = 'vz_search_handoff_v1';
const EXPLICIT_SUBMIT_STORAGE_KEY = 'vz_search_explicit_v1';
const LAST_SHOP_TRACKED_STORAGE_KEY = 'vz_shop_last_tracked_v1';

export interface SearchHandoffState {
  normQuery: string;
  eventId: string | null;
  alreadyLogged: boolean;
  explicitSubmit: boolean;
  ts: number;
}

export interface ExplicitSearchMarker {
  normQuery: string;
  ts: number;
}

export interface LastShopTrackedState {
  normQuery: string;
  eventId: string;
  ts: number;
}

function generateRandomId(prefix: string, bytesCount = 10): string {
  try {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint8Array(bytesCount);
      window.crypto.getRandomValues(buf);
      const hex = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${prefix}_${hex}`;
    }
  } catch {}
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function createSearchEventId(): string {
  return generateRandomId('srch', 10);
}

/**
 * Checks whether current browser session belongs to admin previews or explicit test mode.
 */
export function isSearchTrackingExcludedContext(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const path = (window.location.pathname || '').toLowerCase();
    const host = (window.location.hostname || '').toLowerCase();
    const qs = new URLSearchParams(window.location.search);

    if (
      path.startsWith('/admin') ||
      path.startsWith('/broad') ||
      host.startsWith('adminp.') ||
      qs.has('preview') ||
      qs.has('vz_test') ||
      qs.has('test_event_code')
    ) {
      return true;
    }

    if (
      localStorage.getItem('rb_portal_api_key') ||
      localStorage.getItem('vaultzet_admin_key_cache')
    ) {
      return true;
    }
  } catch {}
  return false;
}

/**
 * Uses a short-lived anonymous sessionStorage ID ONLY when existing cookie consent allows analytics.
 * Never fingerprints visitors.
 */
export function getPermittedSearchSession(): {
  sessionPermitted: boolean;
  sessionId: string | null;
} {
  if (!SEARCH_INSIGHTS_ENABLED || typeof window === 'undefined') {
    return { sessionPermitted: false, sessionId: null };
  }

  try {
    const consent = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (consent !== 'all') {
      return { sessionPermitted: false, sessionId: null };
    }

    let sid = sessionStorage.getItem(ANON_SESSION_STORAGE_KEY);
    if (!sid || !/^[a-zA-Z0-9_-]{12,80}$/.test(sid)) {
      sid = generateRandomId('vzs', 12);
      sessionStorage.setItem(ANON_SESSION_STORAGE_KEY, sid);
    }
    return { sessionPermitted: true, sessionId: sid };
  } catch {
    return { sessionPermitted: false, sessionId: null };
  }
}

export function clearPermittedSearchSession(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(ANON_SESSION_STORAGE_KEY);
  } catch {}
}

function postNonBlockingJson(endpoint: string, payload: Record<string, any>): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(payload);

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([serialized], { type: 'application/json' });
      const queued = navigator.sendBeacon(endpoint, blob);
      if (queued) return;
    }
  } catch {}

  try {
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: serialized,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export function sendSearchEventNonBlocking(params: {
  eventId?: string;
  query: string;
  resultCount: number;
  surface: SearchSurface;
  trigger: SearchTrigger;
}): { sent: boolean; eventId: string | null; normQuery: string } {
  if (!SEARCH_INSIGHTS_ENABLED) {
    return { sent: false, eventId: null, normQuery: '' };
  }
  const normQuery = normalizeSearchQuery(params.query);
  if (
    !normQuery ||
    normQuery.length > MAX_SEARCH_QUERY_LENGTH ||
    isSearchTrackingExcludedContext() ||
    isSensitiveOrPiiQuery(normQuery) ||
    isExplicitTestQuery(normQuery)
  ) {
    return { sent: false, eventId: null, normQuery };
  }

  const safeResultCount = Number.isInteger(params.resultCount)
    ? Math.max(0, params.resultCount)
    : 0;
  const eventId = params.eventId || createSearchEventId();
  const { sessionPermitted, sessionId } = getPermittedSearchSession();

  postNonBlockingJson('/api/analytics/search', {
    eventId,
    query: normQuery,
    resultCount: safeResultCount,
    surface: params.surface,
    trigger: params.trigger,
    sessionPermitted,
    sessionId,
  });

  return { sent: true, eventId, normQuery };
}

export function sendSearchClickNonBlocking(params: {
  searchEventId: string | null | undefined;
  productId: string;
  productSlug?: string;
}): void {
  if (!SEARCH_INSIGHTS_ENABLED) return;
  if (!params.searchEventId || !params.productId || isSearchTrackingExcludedContext()) {
    return;
  }

  postNonBlockingJson('/api/analytics/search/click', {
    searchEventId: params.searchEventId,
    productId: String(params.productId).slice(0, 120),
    productSlug: params.productSlug ? String(params.productSlug).slice(0, 140) : undefined,
  });
}

export function setSearchHandoff(state: SearchHandoffState): void {
  if (!SEARCH_INSIGHTS_ENABLED || typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function consumeSearchHandoff(expectedNormQuery: string): SearchHandoffState | null {
  if (!SEARCH_INSIGHTS_ENABLED || typeof window === 'undefined' || !expectedNormQuery) return null;
  try {
    const raw = sessionStorage.getItem(HANDOFF_STORAGE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(HANDOFF_STORAGE_KEY);
    const parsed = JSON.parse(raw) as SearchHandoffState;
    if (
      parsed &&
      parsed.normQuery === expectedNormQuery &&
      Date.now() - Number(parsed.ts || 0) < 20_000
    ) {
      return parsed;
    }
  } catch {}
  return null;
}

export function markExplicitShopSearch(normQuery: string): void {
  if (!SEARCH_INSIGHTS_ENABLED || typeof window === 'undefined' || !normQuery) return;
  try {
    const payload: ExplicitSearchMarker = { normQuery, ts: Date.now() };
    sessionStorage.setItem(EXPLICIT_SUBMIT_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

export function consumeExplicitShopSearch(expectedNormQuery: string): boolean {
  if (!SEARCH_INSIGHTS_ENABLED || typeof window === 'undefined' || !expectedNormQuery) return false;
  try {
    const raw = sessionStorage.getItem(EXPLICIT_SUBMIT_STORAGE_KEY);
    if (!raw) return false;
    sessionStorage.removeItem(EXPLICIT_SUBMIT_STORAGE_KEY);
    const parsed = JSON.parse(raw) as ExplicitSearchMarker;
    return (
      Boolean(parsed) &&
      parsed.normQuery === expectedNormQuery &&
      Date.now() - Number(parsed.ts || 0) < 20_000
    );
  } catch {
    return false;
  }
}

export function getLastShopTrackedSearch(): LastShopTrackedState | null {
  if (!SEARCH_INSIGHTS_ENABLED || typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(LAST_SHOP_TRACKED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastShopTrackedState;
    if (
      parsed &&
      parsed.normQuery &&
      parsed.eventId &&
      Date.now() - Number(parsed.ts || 0) < 30 * 60 * 1000
    ) {
      return parsed;
    }
  } catch {}
  return null;
}

export function setLastShopTrackedSearch(state: LastShopTrackedState | null): void {
  if (!SEARCH_INSIGHTS_ENABLED || typeof window === 'undefined') return;
  try {
    if (!state) {
      sessionStorage.removeItem(LAST_SHOP_TRACKED_STORAGE_KEY);
    } else {
      sessionStorage.setItem(LAST_SHOP_TRACKED_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {}
}
