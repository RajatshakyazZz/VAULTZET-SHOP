/**
 * Comprehensive Google Analytics 4 / Google Tag Manager dataLayer utility.
 * Supports typed ecommerce events, URL parameter sanitization, and debug logging.
 */

export interface AnalyticsItem {
  item_id: string;
  item_name: string;
  item_category?: string;
  price: number;
  quantity?: number;
  item_variant?: string;
}

export type AnalyticsEventName =
  | 'page_view'
  | 'view_item_list'
  | 'select_item'
  | 'view_item'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'view_cart'
  | 'begin_checkout'
  | 'add_payment_info'
  | 'generate_lead'
  | 'purchase'
  | 'search'
  | 'scroll'
  | 'cta_click'
  | 'whatsapp_click'
  | 'view_promotion'
  | 'coupon_applied';

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    fbq?: ((...args: any[]) => void) & {
      callMethod?: (...args: any[]) => void;
      queue?: any[];
      push?: any;
      loaded?: boolean;
      version?: string;
    };
    _fbq?: any;
    __vzMetaPixelInited?: string;
    __vzInitedMetaPixels?: Record<string, boolean>;
    __vzKidsMetaPixelId?: string;
  }
}

export const PRIMARY_META_PIXEL_ID = (
  process.env.NEXT_PUBLIC_META_PIXEL_ID || '1715650960276913'
).trim();

/**
 * Routes and funnel states where the store's primary Meta Pixel is intentionally suppressed
 * (e.g., dedicated standalone /kids-sheet funnel awaiting its own separate pixel).
 */
export function isMetaPixelSuppressedPath(
  pathname?: string | null,
  search?: string | null
): boolean {
  const path = String(pathname || '').toLowerCase();
  const qs = String(search || '').toLowerCase();
  if (path.startsWith('/kids-sheet')) return true;
  if (
    (path.startsWith('/checkout') || path.startsWith('/order-success')) &&
    (qs.includes('kids-sheet') || qs.includes('rb-kids-sheet-15000'))
  ) {
    return true;
  }
  return false;
}

function isKidsSheetBrowserContext(payload?: Record<string, any>): boolean {
  if (payload?.isKidsSheetOrder === true || payload?.metaPixelId) return true;
  if (payload?.isKidsSheetOrder === false) return false;
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const qs = window.location.search.toLowerCase();
  if (path.startsWith('/kids-sheet')) return true;
  if (path.startsWith('/checkout') && (qs.includes('kids-sheet') || qs.includes('rb-kids-sheet-15000'))) {
    return true;
  }
  if (path.startsWith('/order-success')) {
    if (qs.includes('funnel=kids-sheet') || qs.includes('kids-sheet')) return true;
    try {
      const raw =
        sessionStorage.getItem('vaultzet_buynow_item') ||
        localStorage.getItem('vaultzet_buynow_item') ||
        localStorage.getItem('vaultzet_latest_order') ||
        sessionStorage.getItem('vaultzet_kids_pixel_id') ||
        localStorage.getItem('vaultzet_kids_pixel_id');
      if (raw) {
        const lower = raw.toLowerCase();
        if (
          lower.includes('rb-kids-sheet-15000') ||
          lower.includes('"kids-sheet"') ||
          lower.includes('"sourcefunnel":"kids-sheet"') ||
          /^\d{10,20}$/.test(raw.trim())
        ) {
          return true;
        }
      }
    } catch {}
  }
  return false;
}

function getStoredKidsMetaPixelId(): string {
  if (typeof window === 'undefined') return '';
  if (window.__vzKidsMetaPixelId) {
    return String(window.__vzKidsMetaPixelId).replace(/\D/g, '');
  }
  try {
    const raw =
      sessionStorage.getItem('vaultzet_kids_pixel_id') ||
      localStorage.getItem('vaultzet_kids_pixel_id') ||
      '';
    return String(raw).replace(/\D/g, '');
  } catch {
    return '';
  }
}

export function setKidsMetaPixelIdInBrowser(pixelId?: string | null): void {
  if (typeof window === 'undefined') return;
  const clean = String(pixelId || '').replace(/\D/g, '');
  window.__vzKidsMetaPixelId = clean;
  try {
    if (clean) {
      sessionStorage.setItem('vaultzet_kids_pixel_id', clean);
      localStorage.setItem('vaultzet_kids_pixel_id', clean);
    } else {
      sessionStorage.removeItem('vaultzet_kids_pixel_id');
      localStorage.removeItem('vaultzet_kids_pixel_id');
    }
  } catch {}
}

/**
 * Resolves which Meta Pixel ID should receive events for the active route/event.
 * Returns `''` when on the `/kids-sheet` funnel and no dedicated Pixel ID is configured yet,
 * preventing any events from reaching the main Vaultzet store pixel.
 */
function resolveTargetMetaPixelId(payload?: Record<string, any>): string {
  if (typeof window === 'undefined') return '';
  const explicit = String(payload?.metaPixelId || '').replace(/\D/g, '');
  if (explicit) return explicit;

  if (isKidsSheetBrowserContext(payload)) {
    return getStoredKidsMetaPixelId();
  }

  return PRIMARY_META_PIXEL_ID;
}

/**
 * Checks whether analytics debug mode is enabled via ?debug=1 query param or localStorage.
 */
export function isDebugMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('debug') === '1') return true;
    return localStorage.getItem('analytics_debug') === '1';
  } catch {
    return false;
  }
}

/**
 * Strips tracking parameters (utm_*, fbclid, gclid) from page_path while preserving clean path.
 */
export function sanitizePagePath(urlStr: string): { cleanPath: string; trackingParams: Record<string, string> } {
  try {
    const url = new URL(urlStr, 'https://www.vaultzet.shop');
    const trackingParams: Record<string, string> = {};
    const trackingKeys = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'utm_id',
      'campaign_id',
      'adset_id',
      'ad_id',
      'fbclid',
      'gclid',
    ];

    trackingKeys.forEach((key) => {
      const val = url.searchParams.get(key);
      if (val) {
        trackingParams[key] = val;
        url.searchParams.delete(key);
      }
    });

    return {
      cleanPath: url.pathname + (url.search ? url.search : ''),
      trackingParams,
    };
  } catch {
    return { cleanPath: urlStr, trackingParams: {} };
  }
}

const CUSTOM_META_EVENT_MAP: Record<string, string> = {
  scroll: 'ScrollDepth',
  view_item_list: 'ViewCategory',
  select_item: 'SelectBundle',
  view_cart: 'ViewCart',
  remove_from_cart: 'RemoveFromCart',
  cta_click: 'CtaClick',
  coupon_applied: 'CouponApplied',
  view_promotion: 'ViewPromotion',
};

function omitUndefined(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined && value !== null && value !== '') {
      result[key] = value;
    }
  }
  return result;
}

function readCookieValue(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  try {
    const prefix = `${name}=`;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length)).trim() || undefined;
      }
    }
  } catch {}
  return undefined;
}

/**
 * Captures the Blog article URL / slug when a visitor enters or buys from a /blog/[slug] guide
 * so checkout, Firestore orders, and Telegram alerts show the exact blog source URL.
 */
export function captureBlogSourceAttribution(blogSlug?: string, explicitUrl?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const pathname = window.location.pathname || '';
    const isBlogPath = pathname.startsWith('/blog/') && pathname.length > '/blog/'.length;
    const derivedSlug =
      String(blogSlug || '').trim() ||
      (isBlogPath ? pathname.replace(/^\/blog\//, '').split('/')[0] : '');

    if (!derivedSlug && !explicitUrl) return;

    const cleanSlug = derivedSlug.replace(/^\/+|\/+$/g, '');
    const cleanUrl =
      explicitUrl?.trim() ||
      (cleanSlug
        ? `${window.location.origin}/blog/${cleanSlug}`
        : `${window.location.origin}${pathname}`);

    sessionStorage.setItem('vaultzet_blog_source_url', cleanUrl);
    localStorage.setItem('vaultzet_blog_source_url', cleanUrl);
    if (cleanSlug) {
      sessionStorage.setItem('vaultzet_blog_source_slug', cleanSlug);
      localStorage.setItem('vaultzet_blog_source_slug', cleanSlug);
    }
    localStorage.setItem('vaultzet_blog_source_ts', String(Date.now()));
  } catch {}
}

/**
 * Captures Meta Click ID (fbclid -> _fbc), _fbp cookie, and landing URL across navigations
 * so attribution persists even if UPI payment switches between Instagram In-App Browser and Chrome.
 */
export function captureMetaAttributionParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    const fbclid = params.get('fbclid')?.trim();

    if (fbclid) {
      const existingFbc = readCookieValue('_fbc');
      if (!existingFbc || !existingFbc.endsWith(`.${fbclid}`)) {
        const fbcVal = `fb.1.${Date.now()}.${fbclid}`;
        try {
          localStorage.setItem('vaultzet_meta_fbc', fbcVal);
        } catch {}
        try {
          document.cookie = `_fbc=${encodeURIComponent(fbcVal)}; path=/; max-age=7776000; SameSite=Lax`;
        } catch {}
      } else {
        try {
          localStorage.setItem('vaultzet_meta_fbc', existingFbc);
        } catch {}
      }
    } else {
      const cookieFbc = readCookieValue('_fbc');
      if (cookieFbc) {
        try {
          localStorage.setItem('vaultzet_meta_fbc', cookieFbc);
        } catch {}
      }
    }

    const cookieFbp = readCookieValue('_fbp');
    if (cookieFbp) {
      try {
        localStorage.setItem('vaultzet_meta_fbp', cookieFbp);
      } catch {}
    }

    // Capture document referrer (if from external domain)
    if (document.referrer && !document.referrer.includes(window.location.hostname)) {
      try {
        localStorage.setItem('vaultzet_referrer', document.referrer);
        sessionStorage.setItem('vaultzet_referrer', document.referrer);
        
        // If arriving from Instagram/Google/Facebook without explicit UTMs, attribute to that referrer
        const refLower = document.referrer.toLowerCase();
        if (!params.get('utm_source')) {
          if (refLower.includes('instagram.com') || refLower.includes('l.instagram.com')) {
            localStorage.setItem('vaultzet_utm_source', 'instagram');
            sessionStorage.setItem('vaultzet_utm_source', 'instagram');
          } else if (refLower.includes('facebook.com') || refLower.includes('l.facebook.com')) {
            localStorage.setItem('vaultzet_utm_source', 'facebook');
            sessionStorage.setItem('vaultzet_utm_source', 'facebook');
          } else if (refLower.includes('google.')) {
            localStorage.setItem('vaultzet_utm_source', 'google_seo');
            sessionStorage.setItem('vaultzet_utm_source', 'google_seo');
          }
        }
      } catch {}
    }

    // Capture UTM & Meta ad tracking parameters across site navigation & external payment browser shifts
    const utmKeys = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'utm_id',
      'campaign_id',
      'adset_id',
      'ad_id',
    ];
    utmKeys.forEach((key) => {
      const val = params.get(key)?.trim();
      if (val) {
        try {
          localStorage.setItem(`vaultzet_${key}`, val);
          sessionStorage.setItem(`vaultzet_${key}`, val);
          localStorage.setItem(`vaultzet_${key}_ts`, String(Date.now()));
        } catch {}
      }
    });

    // Fallback aliases if explicit placement / adset_name / ad_name / campaign_name params are used
    const aliasMappings: Array<[string, string]> = [
      ['placement', 'utm_medium'],
      ['campaign_name', 'utm_campaign'],
      ['adset_name', 'utm_term'],
      ['ad_name', 'utm_content'],
    ];
    aliasMappings.forEach(([aliasParam, targetKey]) => {
      const aliasVal = params.get(aliasParam)?.trim();
      const targetAlreadySet = params.get(targetKey)?.trim();
      if (aliasVal && !targetAlreadySet) {
        try {
          localStorage.setItem(`vaultzet_${targetKey}`, aliasVal);
          sessionStorage.setItem(`vaultzet_${targetKey}`, aliasVal);
          localStorage.setItem(`vaultzet_${targetKey}_ts`, String(Date.now()));
        } catch {}
      }
    });

    // Persist landing URL in both sessionStorage and persistent localStorage
    const currentUrl = window.location.href;
    const currentPath = window.location.pathname || '';
    const isBlogArticlePage =
      currentPath.startsWith('/blog/') && currentPath.length > '/blog/'.length;

    if (isBlogArticlePage) {
      captureBlogSourceAttribution();
    }

    const hasExplicitCampaignParams = Boolean(
      fbclid ||
        params.get('utm_source') ||
        params.get('utm_campaign') ||
        params.get('utm_term') ||
        params.get('utm_content') ||
        params.get('ad_id') ||
        params.get('adset_id')
    );
    if (
      !sessionStorage.getItem('vaultzet_landing_url') ||
      hasExplicitCampaignParams ||
      (isBlogArticlePage && !sessionStorage.getItem('vaultzet_meta_fbc'))
    ) {
      sessionStorage.setItem('vaultzet_landing_url', currentUrl);
    }
    // Update landing URL if explicit campaign, click ID, external referrer, or new session
    const hasExternalRef = document.referrer && !document.referrer.includes(window.location.hostname);
    if (
      !localStorage.getItem('vaultzet_landing_url') ||
      hasExplicitCampaignParams ||
      hasExternalRef ||
      (isBlogArticlePage && !sessionStorage.getItem('vaultzet_meta_fbc'))
    ) {
      localStorage.setItem('vaultzet_landing_url', currentUrl);
      localStorage.setItem('vaultzet_landing_url_ts', String(Date.now()));
    }

    // Capture Meta Test Event Code if testing via Meta Events Manager
    const testCode = params.get('test_event_code')?.trim();
    if (testCode) {
      localStorage.setItem('vaultzet_meta_test_event_code', testCode);
      sessionStorage.setItem('vaultzet_meta_test_event_code', testCode);
    }
  } catch {}
}

/**
 * Retrieves preserved Meta and traffic attribution values (_fbp, _fbc, UTMs, referrer, landing URL) for server CAPI & Telegram alerts.
 */
export function getMetaAttributionData(): {
  fbp?: string;
  fbc?: string;
  eventSourceUrl?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  utmId?: string;
  campaignId?: string;
  adsetId?: string;
  adId?: string;
  testEventCode?: string;
  blogUrl?: string;
  blogSlug?: string;
} {
  if (typeof window === 'undefined') return {};
  captureMetaAttributionParams();
  let fbp = readCookieValue('_fbp');
  let fbc = readCookieValue('_fbc');
  let eventSourceUrl: string | undefined;
  let referrer: string | undefined;
  let utmSource: string | undefined;
  let utmMedium: string | undefined;
  let utmCampaign: string | undefined;
  let utmTerm: string | undefined;
  let utmContent: string | undefined;
  let utmId: string | undefined;
  let campaignId: string | undefined;
  let adsetId: string | undefined;
  let adId: string | undefined;
  let testEventCode: string | undefined;
  let blogUrl: string | undefined;
  let blogSlug: string | undefined;

  try {
    if (!fbp) fbp = localStorage.getItem('vaultzet_meta_fbp') || undefined;
    if (!fbc) fbc = localStorage.getItem('vaultzet_meta_fbc') || undefined;
    testEventCode =
      sessionStorage.getItem('vaultzet_meta_test_event_code') ||
      localStorage.getItem('vaultzet_meta_test_event_code') ||
      undefined;
    eventSourceUrl =
      sessionStorage.getItem('vaultzet_landing_url') ||
      localStorage.getItem('vaultzet_landing_url') ||
      window.location.href;
    referrer =
      sessionStorage.getItem('vaultzet_referrer') ||
      localStorage.getItem('vaultzet_referrer') ||
      (document.referrer && !document.referrer.includes(window.location.hostname) ? document.referrer : undefined) ||
      undefined;
    utmSource =
      sessionStorage.getItem('vaultzet_utm_source') ||
      localStorage.getItem('vaultzet_utm_source') ||
      undefined;

    // Discard stale localStorage UTMs older than 48h unless present in current session
    const utmTs = Number(localStorage.getItem('vaultzet_utm_source_ts') || 0);
    if (utmTs > 0 && Date.now() - utmTs > 48 * 60 * 60 * 1000 && !sessionStorage.getItem('vaultzet_utm_source')) {
      utmSource = undefined;
    }

    // If referrer is explicitly Instagram/Facebook, prefer referrer over stale external UTMs
    if (referrer) {
      const refLower = referrer.toLowerCase();
      if (refLower.includes('instagram.com') && (!utmSource || utmSource === 'chatgpt.com')) {
        utmSource = 'instagram';
      } else if (refLower.includes('facebook.com') && (!utmSource || utmSource === 'chatgpt.com')) {
        utmSource = 'facebook';
      }
    }
    utmMedium =
      sessionStorage.getItem('vaultzet_utm_medium') ||
      localStorage.getItem('vaultzet_utm_medium') ||
      undefined;
    utmCampaign =
      sessionStorage.getItem('vaultzet_utm_campaign') ||
      localStorage.getItem('vaultzet_utm_campaign') ||
      undefined;
    utmTerm =
      sessionStorage.getItem('vaultzet_utm_term') ||
      localStorage.getItem('vaultzet_utm_term') ||
      undefined;
    utmContent =
      sessionStorage.getItem('vaultzet_utm_content') ||
      localStorage.getItem('vaultzet_utm_content') ||
      undefined;
    utmId =
      sessionStorage.getItem('vaultzet_utm_id') ||
      localStorage.getItem('vaultzet_utm_id') ||
      undefined;
    campaignId =
      sessionStorage.getItem('vaultzet_campaign_id') ||
      localStorage.getItem('vaultzet_campaign_id') ||
      undefined;
    adsetId =
      sessionStorage.getItem('vaultzet_adset_id') ||
      localStorage.getItem('vaultzet_adset_id') ||
      undefined;
    adId =
      sessionStorage.getItem('vaultzet_ad_id') ||
      localStorage.getItem('vaultzet_ad_id') ||
      undefined;

    const blogTs = Number(localStorage.getItem('vaultzet_blog_source_ts') || 0);
    const blogCacheExpired =
      blogTs > 0 &&
      Date.now() - blogTs > 7 * 24 * 60 * 60 * 1000 &&
      !sessionStorage.getItem('vaultzet_blog_source_url');

    if (!blogCacheExpired) {
      blogUrl =
        sessionStorage.getItem('vaultzet_blog_source_url') ||
        localStorage.getItem('vaultzet_blog_source_url') ||
        undefined;
      blogSlug =
        sessionStorage.getItem('vaultzet_blog_source_slug') ||
        localStorage.getItem('vaultzet_blog_source_slug') ||
        undefined;
    }

    if (!blogUrl && eventSourceUrl && eventSourceUrl.toLowerCase().includes('/blog/')) {
      try {
        const parsed = new URL(eventSourceUrl, window.location.origin);
        if (parsed.pathname.startsWith('/blog/') && parsed.pathname.length > '/blog/'.length) {
          blogUrl = `${parsed.origin}${parsed.pathname}`;
          if (!blogSlug) {
            blogSlug = parsed.pathname.replace(/^\/blog\//, '').split('/')[0];
          }
        }
      } catch {}
    }
  } catch {}

  return omitUndefined({
    fbp,
    fbc,
    eventSourceUrl,
    referrer,
    utmSource,
    utmMedium,
    utmCampaign,
    utmTerm,
    utmContent,
    utmId,
    campaignId,
    adsetId,
    adId,
    testEventCode,
    blogUrl,
    blogSlug,
  });
}

/**
 * Ensures Meta Pixel queue stub and fbevents.js loader are synchronously ready for the
 * single primary pixel (1715650960276913), so early React mount events never get dropped.
 */
function ensureMetaPixelInitialized(targetPixelId: string = PRIMARY_META_PIXEL_ID): boolean {
  const cleanPixelId = String(targetPixelId || '').replace(/\D/g, '');
  if (typeof window === 'undefined' || !cleanPixelId) return false;

  if (typeof window.fbq !== 'function') {
    const n: any = function (...args: any[]) {
      if (n.callMethod) {
        n.callMethod.apply(n, args);
      } else {
        n.queue.push(args);
      }
    };
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    (n as any).disablePushState = true;
    window.fbq = n;

    if (typeof document !== 'undefined' && !document.querySelector('script[src*="fbevents.js"]')) {
      const t = document.createElement('script');
      t.async = true;
      t.src = 'https://connect.facebook.net/en_US/fbevents.js';
      (document.body || document.head || document.documentElement).appendChild(t);
    }
  }

  if (typeof window.fbq === 'function') {
    (window.fbq as any).disablePushState = true;
  }

  window.__vzInitedMetaPixels = window.__vzInitedMetaPixels || {};
  if (!window.__vzInitedMetaPixels[cleanPixelId] && typeof window.fbq === 'function') {
    window.__vzInitedMetaPixels[cleanPixelId] = true;
    if (cleanPixelId === PRIMARY_META_PIXEL_ID) {
      window.__vzMetaPixelInited = cleanPixelId;
    }
    window.fbq('init', cleanPixelId);
  }

  return true;
}

function buildMetaProductPayload(payload: Record<string, any>): Record<string, any> {
  const rawItems: any[] = Array.isArray(payload.items)
    ? payload.items
    : payload.item_id || payload.product_id
      ? [
          {
            item_id: payload.item_id || payload.product_id,
            item_name: payload.item_name || payload.product_name,
            item_category: payload.item_category || payload.category,
            price: payload.price ?? payload.value,
            quantity: payload.quantity ?? 1,
          },
        ]
      : [];

  const contents = rawItems
    .map((it) => ({
      id: String(it.item_id || it.id || ''),
      quantity: Number(it.quantity || 1),
      item_price: Number(it.price || 0),
    }))
    .filter((it) => it.id);

  const contentIds = contents.map((it) => it.id);
  const numItems =
    rawItems.reduce((sum, it) => sum + Number(it.quantity || 1), 0) ||
    (payload.num_items ? Number(payload.num_items) : undefined);

  const firstItem = rawItems[0];
  const contentName =
    rawItems.length === 1
      ? firstItem?.item_name
      : payload.item_name ||
        (rawItems.length > 1
          ? rawItems
              .map((it) => it.item_name)
              .filter(Boolean)
              .join(', ')
          : undefined);

  return omitUndefined({
    content_name: contentName,
    content_category: firstItem?.item_category || payload.item_category || payload.category,
    content_ids: contentIds.length > 0 ? contentIds : undefined,
    content_type: contentIds.length > 0 ? 'product' : undefined,
    contents: contents.length > 0 ? contents : undefined,
    num_items: numItems,
    value: Number(payload.value ?? firstItem?.price ?? 0) || 0,
    currency: payload.currency || 'INR',
  });
}

function forwardToGtag(event: AnalyticsEventName, payload: Record<string, any>): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag !== 'function') {
    window.gtag = function () {
      window.dataLayer = window.dataLayer || [];
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer.push(arguments);
    };
  }
  const { event: _ignored, ...params } = payload;
  window.gtag('event', event, params);
}

/**
 * Primary track function: safely pushes to window.dataLayer, forwards to GA4 gtag,
 * and delivers strictly to primary Meta Pixel (1715650960276913).
 */
export function track(event: AnalyticsEventName, payload: Record<string, any> = {}): void {
  if (typeof window === 'undefined') return;

  window.dataLayer = window.dataLayer || [];

  const eventPayload = {
    event,
    ...payload,
    timestamp: new Date().toISOString(),
  };

  window.dataLayer.push(eventPayload);
  forwardToGtag(event, payload);

  if (isDebugMode()) {
    console.log(`%c[Analytics DataLayer] ${event}`, 'color: #dc2626; font-weight: bold;', eventPayload);
  }

  bridgeToMetaPixel(event, payload);
}

function fireMetaStandardEvent(
  targetPixelId: string,
  eventName: string,
  data: Record<string, any>,
  eventId: string
): void {
  try {
    // Strictly target only the active pixel via trackSingle so primary & dedicated pixels never cross-fire or double-count
    window.fbq?.('trackSingle', targetPixelId, eventName, data, { eventID: eventId });
  } catch {}
}

function applyMetaAdvancedMatching(targetPixelId: string, customer?: Record<string, any>): void {
  if (!customer || typeof customer !== 'object') return;
  const email = String(customer.email || '').trim().toLowerCase();
  let phoneDigits = String(customer.phone || '').replace(/\D/g, '');
  if (phoneDigits.length === 10 && /^[6-9]/.test(phoneDigits)) {
    phoneDigits = `91${phoneDigits}`;
  }
  const fn = String(customer.fullName || '').trim().split(/\s+/)[0]?.toLowerCase() || '';
  const userData = omitUndefined({
    em: email || undefined,
    ph: phoneDigits || undefined,
    fn: fn || undefined,
    country: email || phoneDigits || fn ? 'in' : undefined,
  });
  if (Object.keys(userData).length > 0) {
    try {
      // Meta official Advanced Matching: re-init pixel with SHA-256 auto-hashed customer match keys (does not emit PageView)
      window.fbq?.('init', targetPixelId, userData);
    } catch {}
  }
}

/**
 * Maps storefront events to Meta Pixel standard & custom events targeted exclusively
 * at the active Pixel ID via trackSingle/trackSingleCustom.
 */
function bridgeToMetaPixel(event: AnalyticsEventName, payload: Record<string, any>): void {
  if (typeof window === 'undefined') return;
  const dynamicCfg = (window as any).__vzDynamicTracking;
  if (dynamicCfg) {
    if (dynamicCfg.metaPixelEnabled === false) return;
    const ev = event as string;
    const toggles = dynamicCfg.events || {};
    if (ev === 'page_view' && toggles.pageviews === false) return;
    if (ev === 'view_item' && toggles.viewContent === false) return;
    if (ev === 'add_to_cart' && toggles.addToCart === false) return;
    if (ev === 'begin_checkout' && toggles.initiateCheckout === false) return;
    if (ev === 'purchase' && toggles.purchase === false) return;
  } else {
    // Queue early browser events until dynamic tracking config loads (fallback timer flushes at 1500ms)
    const w = window as any;
    w.__vzPendingMetaEvents = w.__vzPendingMetaEvents || [];
    if (w.__vzPendingMetaEvents.length < 25) {
      w.__vzPendingMetaEvents.push(() => bridgeToMetaPixel(event, payload));
    }
    return;
  }

  const targetPixelId =
    (dynamicCfg?.metaPixelId && !isKidsSheetBrowserContext(payload) && !payload?.metaPixelId
      ? String(dynamicCfg.metaPixelId).replace(/\D/g, '')
      : '') || resolveTargetMetaPixelId(payload);
  if (!targetPixelId) return;
  if (!ensureMetaPixelInitialized(targetPixelId) || typeof window.fbq !== 'function') return;

  try {
    const eventName = event as string;
    switch (eventName) {
      case 'page_view': {
        const eventId = payload.event_id || `pv_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
        window.fbq(
          'trackSingle',
          targetPixelId,
          'PageView',
          omitUndefined({
            page_path: payload.page_path,
            page_title: payload.page_title,
          }),
          { eventID: eventId }
        );
        return;
      }
      case 'view_item': {
        const productData = buildMetaProductPayload(payload);
        const itemId = productData.content_ids?.[0] || 'prod';
        const eventId = payload.event_id || `vc_${itemId}_${Date.now()}`;
        fireMetaStandardEvent(targetPixelId, 'ViewContent', productData, eventId);
        return;
      }
      case 'add_to_cart': {
        const productData = buildMetaProductPayload(payload);
        const itemId = productData.content_ids?.[0] || 'cart';
        const eventId = payload.event_id || `atc_${itemId}_${Date.now()}`;
        fireMetaStandardEvent(targetPixelId, 'AddToCart', productData, eventId);
        return;
      }
      case 'begin_checkout': {
        const productData = buildMetaProductPayload(payload);
        const eventId = payload.event_id || `ic_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        fireMetaStandardEvent(targetPixelId, 'InitiateCheckout', productData, eventId);
        return;
      }
      case 'add_payment_info': {
        applyMetaAdvancedMatching(targetPixelId, payload.customer);
        const productData = buildMetaProductPayload(payload);
        const eventId = payload.event_id || `api_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        fireMetaStandardEvent(
          targetPixelId,
          'AddPaymentInfo',
          omitUndefined({
            ...productData,
            payment_type: payload.payment_type,
          }),
          eventId
        );
        return;
      }
      case 'generate_lead': {
        applyMetaAdvancedMatching(targetPixelId, payload.customer);
        const productData = buildMetaProductPayload(payload);
        const eventId = payload.event_id || `lead_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        fireMetaStandardEvent(targetPixelId, 'Lead', productData, eventId);
        return;
      }
      case 'purchase': {
        const orderId = payload.transaction_id || payload.order_id || '';
        const eventId = payload.event_id || (orderId ? `purchase_${orderId}` : `purchase_${Date.now()}`);
        applyMetaAdvancedMatching(targetPixelId, payload.customer);

        const fbData = omitUndefined({
          ...buildMetaProductPayload(payload),
          order_id: orderId || undefined,
        });

        fireMetaStandardEvent(targetPixelId, 'Purchase', fbData, eventId);
        return;
      }
      case 'search': {
        const eventId = payload.event_id || `search_${Date.now()}`;
        window.fbq(
          'trackSingle',
          targetPixelId,
          'Search',
          omitUndefined({
            search_string: payload.search_term,
          }),
          { eventID: eventId }
        );
        return;
      }
      case 'whatsapp_click': {
        const eventId = payload.event_id || `contact_${Date.now()}`;
        window.fbq(
          'trackSingle',
          targetPixelId,
          'Contact',
          omitUndefined({
            source: payload.source || payload.location || 'storefront',
          }),
          { eventID: eventId }
        );
        return;
      }
      default: {
        // Skip noisy engagement micro-events (ScrollDepth, CtaClick, ViewPromotion, etc.) from Meta Pixel / OpenBridge
        // so Events Manager stays clean and CAPI gateway avoids un-deduplicated custom event warnings; GA4 still tracks all of them.
        if (eventName === 'scroll' || eventName === 'cta_click' || eventName === 'view_promotion' || eventName === 'view_item_list') {
          return;
        }
        const customMetaName = CUSTOM_META_EVENT_MAP[eventName];
        if (!customMetaName) return;
        const { event_id, event: _ignored, metaPixelId: _m, isKidsSheetOrder: _k, ...rest } = payload;
        const eventId = event_id || `${eventName}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        window.fbq(
          'trackSingleCustom',
          targetPixelId,
          customMetaName,
          omitUndefined(rest),
          { eventID: eventId }
        );
      }
    }
  } catch (err) {
    if (isDebugMode()) {
      console.warn('[Meta Pixel Bridge Error]', err);
    }
  }
}
