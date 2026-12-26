import {
  initialSummary,
  initialProducts,
  initialOrders,
  initialCustomers,
  initialCoupons,
  initialContent,
  initialBranding,
  initialSiteMode,
  initialStoreSetup,
  initialMetaPixel,
  initialWhatsappButton,
  initialWebhooks,
  initialWebhookLogs,
  initialPlugins,
  initialThemes,
  initialConnectorStatus,
  initialDnpMeta,
  initialMmc,
  initialRankMath,
  initialLiteSpeed,
  initialCategories,
  initialReels,
} from './mockData';
import {
  DailySummary,
  Product,
  CategoryItem,
  Order,
  Customer,
  Coupon,
  ContentItem,
  StoreBranding,
  SiteModeConfig,
  StoreSetupConfig,
  MetaPixelConfig,
  WhatsappButtonConfig,
  WebhookConfig,
  WebhookLogEntry,
  WpPlugin,
  WpTheme,
  ConnectorStatus,
  DnpMetaConfig,
  MmcAnalyticsConfig,
  RankMathConfig,
  LiteSpeedConfig,
  OrderSyncParams,
  DownloadableFileTokenResponse,
  ReelItem,
} from './types';
import { db, logAdminAction } from '../lib/firebase';
import {
  EBOOK_PRODUCT_ID,
  EBOOK_BUMP_PRODUCT_ID,
  DEFAULT_EBOOK_LANDING_CONFIG,
  EbookLandingConfig,
  parseEbookLandingFromDocs,
  serializeEbookConfigDescription,
} from '../lib/ebookLanding';
import {
  KIDS_SHEET_PRODUCT_ID,
  KIDS_SHEET_SLUG,
  KIDS_SHEET_HERO_IMAGE,
  DEFAULT_KIDS_SHEET_CONFIG,
  type KidsSheetLandingConfig,
  parseKidsSheetConfigFromDoc,
  serializeKidsSheetConfig,
  syncKidsSheetPriceInCopy,
} from '../lib/kidsSheetLanding';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  where,
} from 'firebase/firestore';

function getStoreApiBase(): string {
  const configured = import.meta.env.VITE_STORE_API_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return 'http://localhost:3000';
  }
  return 'https://www.vaultzet.shop';
}

function isExpiredSessionToken(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed.startsWith('vz_sess.')) return false;
  const parts = trimmed.split('.');
  if (parts.length !== 3) return true;
  const expUnix = Number(parts[1]);
  // Treat tokens expiring within 60s as expired
  return !Number.isFinite(expUnix) || expUnix <= Math.floor(Date.now() / 1000) + 60;
}

/**
 * Recursively strips undefined keys and normalizes payloads so Firestore setDoc/updateDoc
 * never throws "Unsupported field value: undefined".
 */
export function sanitizePayload<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => (typeof item === 'object' && item !== null ? sanitizePayload(item) : item)) as unknown as T;
  }
  if (typeof input === 'object' && !(input instanceof Date)) {
    const clean: any = {};
    for (const [key, val] of Object.entries(input)) {
      if (val !== undefined) {
        clean[key] = typeof val === 'object' && val !== null ? sanitizePayload(val) : val;
      }
    }
    return clean as T;
  }
  return input;
}

const ORDERS_MEMORY_CACHE_MS = 25_000;
const DELETED_IDS_CACHE_MS = 60_000;
const ORDERS_STORAGE_FALLBACK_KEY = 'vaultzet_orders_fallback_v1';

class PortalApiClient {
  private apiKey: string | null = null;
  private ordersCache: Order[] | null = null;
  private ordersCacheAt = 0;
  private inflightOrdersPromise: Promise<Order[]> | null = null;
  private deletedIdsCache: Set<string> | null = null;
  private deletedIdsCacheAt = 0;
  private inflightDeletedIdsPromise: Promise<Set<string>> | null = null;
  private lastOrdersFallbackWarning: string | null = null;

  constructor() {
    this.apiKey = localStorage.getItem('rb_portal_api_key');
  }

  invalidateOrdersCache() {
    this.ordersCache = null;
    this.ordersCacheAt = 0;
    this.deletedIdsCache = null;
    this.deletedIdsCacheAt = 0;
  }

  getOrdersFallbackWarning(): string | null {
    return this.lastOrdersFallbackWarning;
  }

  setApiKey(key: string) {
    this.apiKey = key;
    localStorage.setItem('rb_portal_api_key', key);
  }

  getApiKey(): string | null {
    return this.apiKey;
  }

  clearApiKey() {
    this.apiKey = null;
    localStorage.removeItem('rb_portal_api_key');
  }

  getStoreApiBase(): string {
    return getStoreApiBase();
  }

  getAdminHeaders(extraKey?: string): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-vaultzet-portal': '1',
    };

    const rawCached =
      typeof window !== 'undefined'
        ? (window.localStorage.getItem('vaultzet_admin_key_cache') || '').trim()
        : '';
    const cachedCandidate =
      rawCached.startsWith('vz_sess.') && !isExpiredSessionToken(rawCached) ? rawCached : '';

    const rawApiKey =
      this.apiKey && this.apiKey.startsWith('vz_sess.')
        ? this.apiKey.trim()
        : '';
    const apiKeyCandidate =
      rawApiKey && !isExpiredSessionToken(rawApiKey) ? rawApiKey : '';

    const extraTrimmed = extraKey?.trim() || '';
    const extraCandidate =
      extraTrimmed.startsWith('vz_sess.') && !isExpiredSessionToken(extraTrimmed)
        ? extraTrimmed
        : '';

    const resolvedKey = extraCandidate || cachedCandidate || apiKeyCandidate;

    if (resolvedKey) {
      headers['x-admin-key'] = resolvedKey;
    }
    return headers;
  }

  async ensureFreshAdminSession(preferredKey?: string): Promise<string | null> {
    const rawCached =
      typeof window !== 'undefined'
        ? (window.localStorage.getItem('vaultzet_admin_key_cache') || '').trim()
        : '';
    const candidate = [preferredKey?.trim() || '', rawCached, this.apiKey?.trim() || ''].find(
      (tok) => tok.startsWith('vz_sess.') && !isExpiredSessionToken(tok)
    );
    if (!candidate) return null;

    try {
      const res = await fetch(`${getStoreApiBase()}/api/admin/session`, {
        method: 'GET',
        headers: { 'x-admin-key': candidate, 'x-vaultzet-portal': '1' },
      });
      if (res.ok) {
        return candidate;
      }
    } catch {
      // ignore network errors during silent check
    }
    return null;
  }

  // ==========================================
  // AUTH
  // ==========================================
  async verifyKey(key: string): Promise<{ valid: boolean; user?: string; role?: string }> {
    const cleaned = String(key || '').trim();
    if (!cleaned || !cleaned.startsWith('vz_sess.') || isExpiredSessionToken(cleaned)) {
      return { valid: false };
    }

    try {
      const res = await fetch(`${getStoreApiBase()}/api/admin/session`, {
        method: 'GET',
        headers: { 'x-admin-key': cleaned, 'x-vaultzet-portal': '1' },
      });
      if (res.ok) {
        this.setApiKey(cleaned);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('vaultzet_admin_key_cache', cleaned);
        }
        return { valid: true, user: 'Vaultzet Administrator', role: 'SuperAdmin' };
      }
    } catch {
      // ignore network error
    }
    return { valid: false };
  }

  async login(credentials: { username: string; password?: string }): Promise<any> {
    const mockKey = `rb_live_${Date.now()}`;
    this.setApiKey(mockKey);
    return { success: true, key: mockKey, user: credentials.username, role: 'SuperAdmin' };
  }

  // ==========================================
  // 1. DASHBOARD & SUMMARY (Aggregated from real Firestore orders)
  // ==========================================
  async getDailySummary(): Promise<DailySummary> {
    const orders = await this.getOrders();
    const paidOrders = orders.filter((o) => o.status === 'completed');
    const totalSales = paidOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const pendingOrders = orders.filter(
      (o) => o.status === 'pending' || o.status === 'processing' || o.status === 'failed'
    );
    const refundedOrders = orders.filter((o) => o.status === 'refunded');
    const uniqueCustomerEmails = new Set(paidOrders.map((o) => o.customer.email).filter(Boolean));

    // Dynamically aggregate top selling bundles ONLY from COMPLETED (paid) orders
    // Fixes free-bonus (₹0) revenue inflation & accounts for discounts + order bumps
    const bundleSalesMap = new Map<string, { id: string | number; name: string; sales_count: number; revenue: number }>();
    paidOrders.forEach((o) => {
      const combinedItems = [
        ...(o.items || []).map((it) => ({
          key: String(it.product_id || it.name),
          id: it.product_id || it.name,
          name: it.name || 'Viral Reels Bundle',
          rawPrice: Math.max(0, Number(it.total ?? it.subtotal ?? 0)),
        })),
        ...((o.order_bumps || []).map((b, idx) => ({
          key: String(b.id || b.slug || b.title || `bump-${idx}`),
          id: b.id || b.slug || `bump-${idx}`,
          name: b.title || 'Order Bump Add-on',
          rawPrice: Math.max(0, Number(b.price ?? 0)),
        }))),
      ];
      if (combinedItems.length === 0) return;

      const rawSum = combinedItems.reduce((s, item) => s + item.rawPrice, 0);
      const orderNetTotal = Math.max(0, Number(o.total || 0));

      combinedItems.forEach((entry) => {
        let lineRev = 0;
        if (rawSum > 0) {
          lineRev = (entry.rawPrice / rawSum) * orderNetTotal;
        } else if (combinedItems.length === 1) {
          lineRev = orderNetTotal;
        }

        if (!bundleSalesMap.has(entry.key)) {
          bundleSalesMap.set(entry.key, {
            id: entry.id,
            name: entry.name,
            sales_count: 1,
            revenue: lineRev,
          });
        } else {
          const existing = bundleSalesMap.get(entry.key)!;
          existing.sales_count += 1;
          existing.revenue += lineRev;
        }
      });
    });

    const topSellingBundles = Array.from(bundleSalesMap.values())
      .filter((b) => b.sales_count > 0)
      .map((b) => ({ ...b, revenue: Math.round(b.revenue) }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);

    // Multi-day trend for the last 7 days in IST
    const dailyMap = new Map<string, { revenue: number; orders: number }>();
    paidOrders.forEach((o) => {
      const d = new Date(o.date_created);
      if (isNaN(d.getTime())) return;
      const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
      if (!dailyMap.has(key)) {
        dailyMap.set(key, { revenue: Number(o.total || 0), orders: 1 });
      } else {
        const item = dailyMap.get(key)!;
        item.revenue += Number(o.total || 0);
        item.orders += 1;
      }
    });

    const now = new Date();
    const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
    const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(yesterdayDate);

    const sevenDayTrend: Array<{ date: string; revenue: number; orders: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const cur = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(cur);
      const dayData = dailyMap.get(key) || { revenue: 0, orders: 0 };
      const isToday = key === todayKey;
      const isYesterday = key === yesterdayKey;
      const displayDate = isToday
        ? 'Today'
        : isYesterday
        ? 'Yesterday'
        : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }).format(cur);
      sevenDayTrend.push({
        date: displayDate,
        revenue: dayData.revenue,
        orders: dayData.orders,
      });
    }

    return {
      sales: totalSales,
      orders: paidOrders.length,
      customers: uniqueCustomerEmails.size,
      pending_orders: pendingOrders.length,
      refunded_orders: refundedOrders.length,
      gross_revenue: totalSales,
      net_revenue: totalSales,
      average_order_value: paidOrders.length > 0 ? Math.round(totalSales / paidOrders.length) : 0,
      currency: 'INR',
      currency_symbol: '₹',
      revenue_trend: sevenDayTrend,
      top_selling_bundles: topSellingBundles,
      site_mode: 'LIVE',
      connector_status: {
        version: '2.0.0',
        latest_version: '2.0.0',
        update_available: false,
        last_checked: new Date().toISOString(),
      },
    };
  }

  // ==========================================
  // 2. PRODUCTS (Direct Firestore)
  // ==========================================
  async getProducts(): Promise<Product[]> {
    let localCustomProds: Product[] = [];
    let localDeletedSlugs = new Set<string>();
    if (typeof window !== 'undefined') {
      try {
        localCustomProds = JSON.parse(localStorage.getItem('vaultzet_custom_products') || '[]');
      } catch (e) {}
      try {
        const delRaw = localStorage.getItem('vaultzet_deleted_slugs');
        if (delRaw) {
          const parsed = JSON.parse(delRaw);
          if (Array.isArray(parsed)) {
            parsed.forEach((s) => localDeletedSlugs.add(String(s).toLowerCase()));
          }
        }
      } catch (e) {}
    }

    if (db) {
      try {
        const snap = await getDocs(collection(db, 'products'));
        if (!snap.empty) {
          const dbProds: Product[] = [];
          const dbIdSet = new Set<string>();
          const dbSlugSet = new Set<string>();

          snap.docs.forEach((d) => {
            const data = d.data();
            const id = String(d.id);
            const slug = String(data.slug || id).toLowerCase();
            const isDeleted = Boolean(data.is_deleted || data.status === 'trash');

            dbIdSet.add(id);
            if (slug) dbSlugSet.add(slug);

            if (isDeleted) {
              localDeletedSlugs.add(id.toLowerCase());
              if (slug) localDeletedSlugs.add(slug);
            } else {
              const normalizedData: Record<string, any> = { id: d.id, ...data };
              if (
                id === 'rb-600k-premium-ai-reels' ||
                slug === '600k-premium-ai-reels-bundle'
              ) {
                normalizedData.slug = '10-lakh-premium-ai-reels-bundle';
                dbSlugSet.add('10-lakh-premium-ai-reels-bundle');
                if (typeof normalizedData.name === 'string') {
                  normalizedData.name = normalizedData.name
                    .replace(/600,000\+/gi, '10 Lakh+')
                    .replace(/600K\+/gi, '10 Lakh+');
                }
                if (Number(normalizedData.reel_count) === 600000) {
                  normalizedData.reel_count = 1000000;
                }
              }
              dbProds.push(normalizedData as Product);
            }
          });

          // Sync back deleted slugs into localStorage
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('vaultzet_deleted_slugs', JSON.stringify(Array.from(localDeletedSlugs)));
            } catch {}
          }

          const uncommittedLocal = localCustomProds.filter(
            (lp) =>
              !dbIdSet.has(String(lp.id)) &&
              (!lp.slug || !dbSlugSet.has(lp.slug.toLowerCase())) &&
              !localDeletedSlugs.has(String(lp.id).toLowerCase()) &&
              (!lp.slug || !localDeletedSlugs.has(lp.slug.toLowerCase()))
          );

          const combined = [...uncommittedLocal, ...dbProds].filter(
            (p) =>
              !p.is_deleted &&
              p.status !== 'trash' &&
              !localDeletedSlugs.has(String(p.id).toLowerCase()) &&
              (!p.slug || !localDeletedSlugs.has(p.slug.toLowerCase()))
          );

          const combinedIdSet = new Set(combined.map((p) => String(p.id)));
          const combinedSlugSet = new Set(combined.map((p) => p.slug?.toLowerCase()).filter(Boolean));

          const missing = initialProducts.filter(
            (p) =>
              !combinedIdSet.has(String(p.id)) &&
              (!p.slug || !combinedSlugSet.has(p.slug.toLowerCase())) &&
              !dbIdSet.has(String(p.id)) &&
              (!p.slug || !dbSlugSet.has(p.slug.toLowerCase())) &&
              !localDeletedSlugs.has(String(p.id).toLowerCase()) &&
              (!p.slug || !localDeletedSlugs.has(p.slug.toLowerCase()))
          );
          return [...missing, ...combined];
        } else {
          // Auto-seed initial clean products into Firestore
          for (const prod of initialProducts) {
            await setDoc(doc(db, 'products', String(prod.id)), prod);
          }
          return [...localCustomProds, ...initialProducts];
        }
      } catch (e) {
        console.warn('Firestore products fetch error:', e);
      }
    }

    // Merge in-memory with any stored in localStorage
    const idSet = new Set(initialProducts.map((p) => String(p.id)));
    const missingLocal = localCustomProds.filter(
      (lp) => !idSet.has(String(lp.id)) && !localDeletedSlugs.has(String(lp.id).toLowerCase())
    );
    return [...missingLocal, ...initialProducts].filter(
      (p) =>
        !localDeletedSlugs.has(String(p.id).toLowerCase()) &&
        (!p.slug || !localDeletedSlugs.has(p.slug.toLowerCase()))
    );
  }

  async createProduct(productData: Partial<Product>): Promise<Product> {
    const prodId = productData.id ? String(productData.id) : `prod-${Date.now()}`;
    const name = productData.name?.trim() || 'New Reels Bundle';
    const slug =
      productData.slug?.trim() ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');

    const newProduct: Product = {
      id: prodId,
      name,
      slug,
      price: Number(productData.price || 99),
      regular_price: Number(productData.regular_price || 999),
      reseller_price: Number(
        productData.reseller_price || (productData.price ? Number(productData.price) * 2 : 199)
      ),
      reseller_regular_price: Number(
        productData.reseller_regular_price ||
          (productData.regular_price ? Number(productData.regular_price) * 2 : 1999)
      ),
      sale_price: Number(productData.price || 99),
      stock_status: productData.stock_status || 'instock',
      status: productData.status || 'publish',
      categories: productData.categories?.length ? productData.categories : ['Trending Reels'],
      reel_count: Number(productData.reel_count || 1000),
      format: productData.format || 'MP4',
      resolution: productData.resolution || '1080P Full HD (9:16)',
      featured_image:
        productData.featured_image ||
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600',
      preview_video_url: productData.preview_video_url || '',
      preview_video_urls: Array.isArray(productData.preview_video_urls)
        ? productData.preview_video_urls
        : undefined,
      preview_video_enabled:
        typeof productData.preview_video_enabled === 'boolean'
          ? productData.preview_video_enabled
          : true,
      gallery_images: productData.gallery_images || [],
      short_description: productData.short_description || '',
      description: productData.description || '',
      features: productData.features || [],
      google_drive_link: productData.google_drive_link || '',
      tags: productData.tags || [],
      is_hot: Boolean(productData.is_hot),
      is_trending: Boolean(productData.is_trending),
      rating: Number(productData.rating || 4.9),
      review_count: Number(productData.review_count || 350),
      downloadable: true,
      downloads_count: 0,
      created_at: new Date().toISOString(),
      files: productData.files || [],
    };

    const cleanPayload = sanitizePayload(newProduct);

    if (db) {
      try {
        await setDoc(doc(db, 'products', prodId), cleanPayload);
        if (slug && slug !== prodId) {
          try {
            await setDoc(doc(db, 'products', slug), cleanPayload);
          } catch {}
        }
      } catch (e) {
        console.warn('Firestore product creation error:', e);
      }
    }

    // Add to in-memory list
    initialProducts.unshift(cleanPayload);

    // Save in localStorage cache so it survives reloads immediately
    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('vaultzet_custom_products') || '[]');
        const filtered = stored.filter((p: any) => String(p.id) !== prodId && p.slug !== slug);
        filtered.unshift(cleanPayload);
        localStorage.setItem('vaultzet_custom_products', JSON.stringify(filtered));

        // Ensure it is removed from deleted slugs
        const deletedSlugs = JSON.parse(localStorage.getItem('vaultzet_deleted_slugs') || '[]');
        const updatedDel = deletedSlugs.filter((s: string) => s !== prodId && s !== slug);
        localStorage.setItem('vaultzet_deleted_slugs', JSON.stringify(updatedDel));
      } catch (e) {
        // ignore
      }
    }

    // Dispatch Instant Telegram Alert via Authenticated Storefront API (no bot token in browser)
    try {
      await fetch(`${getStoreApiBase()}/api/telegram/notify`, {
        method: 'POST',
        headers: this.getAdminHeaders(),
        body: JSON.stringify({
          event: 'product_added',
          data: {
            id: String(newProduct.id),
            name: newProduct.name,
            slug: newProduct.slug,
            price: Number(newProduct.price || 0),
            regular_price: Number(newProduct.regular_price || 0),
            categories: newProduct.categories || [],
            reel_count: Number(newProduct.reel_count || 1000),
            resolution: newProduct.resolution || '1080P HD',
            googleDriveLink: newProduct.google_drive_link || newProduct.files?.[0]?.file_url || '',
          },
        }),
      });
    } catch (tgErr) {
      console.warn('Telegram product upload alert error:', tgErr);
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'CREATE_PRODUCT',
      module: 'Products',
      details: `Created new product #${prodId}: ${newProduct.name} (₹${newProduct.price})`,
    });

    return newProduct;
  }

  async deleteProduct(productId: string | number, slug?: string): Promise<boolean> {
    const idStr = String(productId);
    const slugStr = slug ? String(slug).toLowerCase() : '';

    // Collect Hostinger-hosted image URLs belonging to this product BEFORE deleting from Firestore
    const mediaUrlsToClean = new Set<string>();
    const collectUrls = (record: any) => {
      if (!record || typeof record !== 'object') return;
      const singleKeys = ['featured_image', 'thumbnail'];
      for (const k of singleKeys) {
        if (typeof record[k] === 'string' && record[k].trim()) {
          mediaUrlsToClean.add(record[k].trim());
        }
      }
      const previewSingleKeys = ['preview_video_url', 'previewVideoUrl'];
      for (const k of previewSingleKeys) {
        if (typeof record[k] === 'string' && record[k].trim()) {
          for (const part of String(record[k]).split(/[\n,]+/)) {
            if (part.trim()) mediaUrlsToClean.add(part.trim());
          }
        }
      }
      const listKeys = ['images', 'gallery_images', 'galleryImages', 'preview_video_urls', 'previewVideoUrls'];
      for (const k of listKeys) {
        if (!Array.isArray(record[k])) continue;
        for (const item of record[k]) {
          if (typeof item === 'string' && item.trim()) {
            mediaUrlsToClean.add(item.trim());
          } else if (item && typeof item === 'object' && typeof item.src === 'string' && item.src.trim()) {
            mediaUrlsToClean.add(item.src.trim());
          }
        }
      }
    };

    const existingMem = initialProducts.find(
      (p) => String(p.id) === idStr || (slugStr && p.slug?.toLowerCase() === slugStr)
    );
    collectUrls(existingMem);

    if (db) {
      try {
        const docRef = doc(db, 'products', idStr);
        const existingSnap = await getDoc(docRef).catch(() => null);
        if (existingSnap?.exists()) {
          collectUrls(existingSnap.data());
        }
        if (slugStr && slugStr !== idStr) {
          const slugSnap = await getDoc(doc(db, 'products', slugStr)).catch(() => null);
          if (slugSnap?.exists()) {
            collectUrls(slugSnap.data());
          }
        }

        // Mark as trash in Firestore so it's recognized as deleted by storefront & portal
        await setDoc(
          docRef,
          {
            id: idStr,
            name: '[DELETED]',
            price: 0,
            status: 'trash',
            is_deleted: true,
            deleted_at: new Date().toISOString(),
          },
          { merge: true }
        );

        if (slugStr && slugStr !== idStr) {
          try {
            await setDoc(
              doc(db, 'products', slugStr),
              {
                id: slugStr,
                name: '[DELETED]',
                price: 0,
                status: 'trash',
                is_deleted: true,
                deleted_at: new Date().toISOString(),
              },
              { merge: true }
            );
          } catch {}
        }

        // If it's a newly created custom doc, also delete it
        if (idStr.startsWith('prod-')) {
          try {
            await deleteDoc(docRef);
          } catch {}
        }
      } catch (e) {
        console.warn('Firestore product delete error:', e);
      }
    }

    const idx = initialProducts.findIndex(
      (p) => String(p.id) === idStr || (slugStr && p.slug?.toLowerCase() === slugStr)
    );
    if (idx !== -1) {
      initialProducts.splice(idx, 1);
    }

    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('vaultzet_custom_products') || '[]');
        const targetLocal = stored.find(
          (p: any) => String(p.id) === idStr || (slugStr && p.slug?.toLowerCase() === slugStr)
        );
        collectUrls(targetLocal);
        const filtered = stored.filter(
          (p: any) => String(p.id) !== idStr && (!slugStr || p.slug?.toLowerCase() !== slugStr)
        );
        localStorage.setItem('vaultzet_custom_products', JSON.stringify(filtered));

        const deletedSlugs = JSON.parse(localStorage.getItem('vaultzet_deleted_slugs') || '[]');
        const set = new Set(deletedSlugs);
        set.add(idStr.toLowerCase());
        if (slugStr) set.add(slugStr);
        localStorage.setItem('vaultzet_deleted_slugs', JSON.stringify(Array.from(set)));
      } catch (e) {
        // ignore
      }
    }

    // Delete this product's unused Hostinger-hosted images ONLY on explicit product deletion
    if (mediaUrlsToClean.size > 0) {
      try {
        const { deleteProductMediaFromHostinger } = await import('../lib/hostingerMedia');
        await deleteProductMediaFromHostinger({
          productId: idStr,
          slug: slugStr,
          urls: Array.from(mediaUrlsToClean),
        });
      } catch {}
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'DELETE_PRODUCT',
      module: 'Products',
      details: `Deleted product #${productId} (${slugStr || idStr})`,
    });

    return true;
  }

  async updateProduct(product: Partial<Product> & { id: string | number }): Promise<Product> {
    const prodId = String(product.id);
    const existing: Partial<Product> = initialProducts.find((p) => String(p.id) === prodId) || {};
    const merged: Product = {
      ...existing,
      ...product,
      id: prodId,
      name: (product.name || existing.name || 'Reels Bundle').trim(),
      price: Number(product.price ?? existing.price ?? 99),
    } as Product;

    const cleanPayload = sanitizePayload(merged);

    if (db) {
      try {
        const docRef = doc(db, 'products', prodId);
        await setDoc(docRef, cleanPayload, { merge: true });
        const relatedIds = new Set<string>();
        if (merged.slug) {
          relatedIds.add(merged.slug);
          relatedIds.add(`rb-${merged.slug}`);
          relatedIds.add(merged.slug.replace(/^rb-/, ''));
        }
        if (prodId) {
          relatedIds.add(prodId);
          relatedIds.add(`rb-${prodId}`);
          relatedIds.add(prodId.replace(/^rb-/, ''));
        }
        for (const relId of relatedIds) {
          if (relId && relId !== prodId) {
            try {
              await setDoc(doc(db, 'products', relId), cleanPayload, { merge: true });
            } catch {}
          }
        }
      } catch (e) {
        console.warn('Firestore product update error:', e);
      }
    }

    const idx = initialProducts.findIndex((p) => String(p.id) === prodId);
    if (idx !== -1) {
      initialProducts[idx] = { ...initialProducts[idx], ...cleanPayload };
    } else {
      initialProducts.unshift(cleanPayload);
    }

    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('vaultzet_custom_products') || '[]');
        const existingIdx = stored.findIndex((p: any) => String(p.id) === prodId || (p.slug && p.slug === merged.slug));
        if (existingIdx !== -1) {
          stored[existingIdx] = { ...stored[existingIdx], ...cleanPayload };
        } else {
          stored.unshift(cleanPayload);
        }
        localStorage.setItem('vaultzet_custom_products', JSON.stringify(stored));
      } catch (e) {
        // ignore
      }
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_PRODUCT',
      module: 'Products',
      details: `Updated bundle #${prodId}: ${cleanPayload.name} (₹${cleanPayload.price})`,
    });

    return cleanPayload;
  }

  async getDownloadableProducts(): Promise<Product[]> {
    return this.getProducts();
  }

  async getDownloadableFiles(productId: string | number) {
    const prods = await this.getProducts();
    return prods.find((p) => String(p.id) === String(productId))?.files || [];
  }

  async generateFileToken(fileId: string): Promise<DownloadableFileTokenResponse> {
    const token = `dtoken_${Math.random().toString(36).substring(2, 12)}`;
    return {
      token,
      download_url: `https://vaultzet-shop.vercel.app/api/stream/${token}`,
      expires_in_minutes: 60,
    };
  }

  // ==========================================
  // 3. ORDERS (Direct Realtime Firestore + Deleted Tombstone Sync with Telegram Bot)
  // ==========================================
  private async getDeletedOrderIds(forceRefresh = false): Promise<Set<string>> {
    const now = Date.now();
    if (!forceRefresh && this.deletedIdsCache && now - this.deletedIdsCacheAt < DELETED_IDS_CACHE_MS) {
      return this.deletedIdsCache;
    }
    if (this.inflightDeletedIdsPromise) {
      return this.inflightDeletedIdsPromise;
    }

    this.inflightDeletedIdsPromise = (async () => {
      const deletedSet = new Set<string>();
      if (typeof window !== 'undefined') {
        try {
          const localDeleted = JSON.parse(localStorage.getItem('vaultzet_deleted_order_ids') || '[]');
          if (Array.isArray(localDeleted)) {
            localDeleted.forEach((id) => deletedSet.add(String(id)));
          }
        } catch {}
      }

      if (db) {
        try {
          const [metaPixelSnap, dnpMetaSnap] = await Promise.all([
            getDoc(doc(db, 'store_settings', 'meta_pixel')),
            getDoc(doc(db, 'store_settings', 'dnp_meta')),
          ]);
          for (const snap of [metaPixelSnap, dnpMetaSnap]) {
            if (snap.exists()) {
              const data = snap.data();
              if (data?.maintenance_message) {
                try {
                  const parsed = JSON.parse(data.maintenance_message);
                  if (Array.isArray(parsed)) {
                    parsed.forEach((id) => deletedSet.add(String(id)));
                  }
                } catch {}
              }
            }
          }
        } catch {}
      }

      this.deletedIdsCache = deletedSet;
      this.deletedIdsCacheAt = Date.now();
      return deletedSet;
    })().finally(() => {
      this.inflightDeletedIdsPromise = null;
    });

    return this.inflightDeletedIdsPromise;
  }

  private async markOrderIdsAsDeleted(idsToAdd: string[]): Promise<void> {
    const currentSet = await this.getDeletedOrderIds();
    idsToAdd.forEach((id) => {
      if (id) currentSet.add(String(id));
    });

    this.deletedIdsCache = currentSet;
    this.deletedIdsCacheAt = Date.now();
    // Keep latest 40 IDs so JSON.stringify is always valid JSON under 990 chars
    const arr = Array.from(currentSet).slice(-40);
    const serialized = JSON.stringify(arr);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('vaultzet_deleted_order_ids', serialized);
      } catch {}
    }

    if (db) {
      try {
        await setDoc(
          doc(db, 'store_settings', 'meta_pixel'),
          { maintenance_message: serialized },
          { merge: true }
        );
      } catch {}
      try {
        await setDoc(
          doc(db, 'store_settings', 'dnp_meta'),
          { maintenance_message: serialized },
          { merge: true }
        );
      } catch {}
    }
  }

  private loadCachedOrdersFallback(deletedIds: Set<string>): Order[] | null {
    if (this.ordersCache && this.ordersCache.length > 0) {
      return this.ordersCache.filter(
        (o) => !deletedIds.has(String(o.id)) && !deletedIds.has(String(o.order_number))
      );
    }
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(ORDERS_STORAGE_FALLBACK_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.filter(
              (o: Order) => !deletedIds.has(String(o.id)) && !deletedIds.has(String(o.order_number))
            );
          }
        }
      } catch {}
    }
    return null;
  }

  async getOrders(forceRefresh = false): Promise<Order[]> {
    const now = Date.now();
    if (!forceRefresh && this.ordersCache && now - this.ordersCacheAt < ORDERS_MEMORY_CACHE_MS) {
      return this.ordersCache;
    }
    if (!forceRefresh && this.inflightOrdersPromise) {
      return this.inflightOrdersPromise;
    }

    const fetchPromise = (async (): Promise<Order[]> => {
      const deletedIds = await this.getDeletedOrderIds(forceRefresh);

      if (db) {
        try {
          const auditResentIds = new Set<string>();
          try {
            const auditSnap = await getDocs(
              query(collection(db, 'admin_audit_logs'), where('action', '==', 'RESEND_ORDER_DELIVERY'))
            );
            auditSnap.forEach((docSnap) => {
              const details = String(docSnap.data().details || '');
              const m = details.match(/order=([^\s|]+)/);
              if (m?.[1]) auditResentIds.add(m[1].trim());
            });
          } catch {}

          const snap = await getDocs(collection(db, 'orders'));
          const activeOrders: Order[] = [];

          for (const d of snap.docs) {
            const data = d.data();
            const docId = String(d.id);
            const orderNum = String(data.orderNumber || d.id);
            const rawStatus = String(data.status || 'pending').toLowerCase();

            // Skip internal system sync & test records stored in orders collection
            if (
              orderNum.startsWith('VZ-TEST') ||
              orderNum.startsWith('VZ-SYNC') ||
              orderNum.startsWith('VZ-DEL') ||
              orderNum.startsWith('VZ-LISTING') ||
              docId.includes('TEST') ||
              String(data.paymentMethod || '').startsWith('system_sync') ||
              String(data.customer?.email || '').toLowerCase().includes('sync@')
            ) {
              continue;
            }

            // If marked deleted in localStorage or meta_pixel, ensure Firestore status is 'cancelled' so Telegram Bot stays 100% in sync
            if (deletedIds.has(docId) || deletedIds.has(orderNum)) {
              if (rawStatus !== 'cancelled') {
                updateDoc(doc(db, 'orders', docId), { status: 'cancelled' }).catch(() => {});
              }
              continue;
            }

            if (rawStatus === 'cancelled') {
              continue;
            }

            const rawAttr = data.meta_attribution || data.metaAttribution || {};
            const metaAttribution =
              rawAttr && typeof rawAttr === 'object'
                ? {
                    utmSource: rawAttr.utmSource || rawAttr.utm_source || undefined,
                    utmMedium: rawAttr.utmMedium || rawAttr.utm_medium || undefined,
                    utmCampaign: rawAttr.utmCampaign || rawAttr.utm_campaign || undefined,
                    utmTerm: rawAttr.utmTerm || rawAttr.utm_term || undefined,
                    utmContent: rawAttr.utmContent || rawAttr.utm_content || undefined,
                    fbc: rawAttr.fbc || undefined,
                    fbp: rawAttr.fbp || undefined,
                    eventSourceUrl: rawAttr.eventSourceUrl || rawAttr.event_source_url || undefined,
                    referrer: rawAttr.referrer || undefined,
                  }
                : undefined;

            const rawBumps = Array.isArray(data.orderBumps)
              ? data.orderBumps
              : data.orderBump
              ? [data.orderBump]
              : [];
            const mappedBumps = rawBumps
              .filter((b: any) => b && typeof b === 'object')
              .map((b: any) => ({
                id: b.id ? String(b.id) : undefined,
                slug: b.slug ? String(b.slug) : undefined,
                title: String(b.title || b.name || 'Order Bump Add-on'),
                price: Number(b.price ?? 0),
              }));

            activeOrders.push({
              id: docId,
              order_number: orderNum,
              status: (rawStatus as Order['status']) || 'pending',
              total: Number(data.totalAmount || 0),
              currency: 'INR',
              customer: {
                id: data.customer?.email || 'c-unknown',
                first_name:
                  data.customer?.fullName?.split(' ')[0] ||
                  data.customer?.fullName ||
                  'Customer',
                last_name: data.customer?.fullName?.split(' ').slice(1).join(' ') || '',
                email: data.customer?.email || '',
                phone: data.customer?.phone || '',
              },
              items: (data.items || []).map((it: any) => {
                const itemPrice = Number(it.price ?? it.total ?? 0);
                return {
                  product_id: it.id,
                  name: it.title || it.name || 'Digital Bundle',
                  quantity: Number(it.quantity || 1),
                  subtotal: itemPrice,
                  total: itemPrice,
                  license: it.license === 'reseller' ? 'reseller' : 'personal',
                };
              }),
              payment_method: data.paymentMethod || 'UPI / Instant QR',
              transaction_id: data.transactionId || `UPI-${docId.slice(0, 8)}`,
              date_created: (() => {
                if (data.timestampIso && !isNaN(new Date(data.timestampIso).getTime())) {
                  return new Date(data.timestampIso).toISOString();
                }
                if (data.createdAt?.toDate && typeof data.createdAt.toDate === 'function') {
                  try {
                    const d = data.createdAt.toDate();
                    if (!isNaN(d.getTime())) return d.toISOString();
                  } catch {}
                }
                if (data.createdAt instanceof Date && !isNaN(data.createdAt.getTime())) {
                  return data.createdAt.toISOString();
                }
                if (typeof data.createdAt === 'string' && !isNaN(new Date(data.createdAt).getTime())) {
                  return new Date(data.createdAt).toISOString();
                }
                if (typeof data.createdAt === 'number' && !isNaN(new Date(data.createdAt).getTime())) {
                  return new Date(data.createdAt).toISOString();
                }
                if (data.created_at?.toDate && typeof data.created_at.toDate === 'function') {
                  try {
                    const d = data.created_at.toDate();
                    if (!isNaN(d.getTime())) return d.toISOString();
                  } catch {}
                }
                if (typeof data.created_at === 'string' && !isNaN(new Date(data.created_at).getTime())) {
                  return new Date(data.created_at).toISOString();
                }
                if (data.date_created && !isNaN(new Date(data.date_created).getTime())) {
                  return new Date(data.date_created).toISOString();
                }
                if (data.date && !isNaN(new Date(data.date).getTime())) {
                  return new Date(data.date).toISOString();
                }
                return '2025-01-01T00:00:00.000Z';
              })(),
              google_drive_sent:
                rawStatus === 'completed' ||
                data.email_delivery_status === 'delivered' ||
                auditResentIds.has(orderNum) ||
                auditResentIds.has(docId),
              discount_amount: Number(data.discountAmount ?? data.discount_amount ?? 0) || 0,
              coupon_code: data.appliedCoupon || data.applied_coupon || data.couponCode || undefined,
              source_funnel: data.source_funnel || data.sourceFunnel || undefined,
              cf_payment_id: data.cfPaymentId || data.cf_payment_id || undefined,
              security_tamper_flag: Boolean(data.security_tamper_flag || data.securityTamperFlag),
              purchase_event_status: data.purchase_event_status || undefined,
              ga4_purchase_status: data.ga4_purchase_status || undefined,
              email_delivery_status: data.email_delivery_status || undefined,
              email_delivery_provider: data.email_delivery_provider || undefined,
              reseller_slug: data.reseller_slug || undefined,
              reseller_name: data.reseller_name || undefined,
              reseller_earning: data.reseller_earning !== undefined ? Number(data.reseller_earning) : undefined,
              order_bumps: mappedBumps.length > 0 ? mappedBumps : undefined,
              meta_attribution: metaAttribution,
            } as Order);
          }

          activeOrders.sort(
            (a, b) => new Date(b.date_created).getTime() - new Date(a.date_created).getTime()
          );

          this.ordersCache = activeOrders;
          this.ordersCacheAt = Date.now();
          this.lastOrdersFallbackWarning = null;
          if (typeof window !== 'undefined') {
            try {
              window.localStorage.setItem(
                ORDERS_STORAGE_FALLBACK_KEY,
                JSON.stringify(activeOrders.slice(0, 600))
              );
            } catch {}
          }

          return activeOrders;
        } catch (e: any) {
          const rawMsg = String(e?.message || e || 'Firestore unavailable');
          const isQuota =
            rawMsg.toLowerCase().includes('quota') ||
            rawMsg.toLowerCase().includes('resource_exhausted') ||
            rawMsg.toLowerCase().includes('resource-exhausted');
          this.lastOrdersFallbackWarning = isQuota
            ? 'Firebase Firestore daily read quota temporarily exceeded (Spark tier). Showing last synced snapshot.'
            : `Firestore sync error (${rawMsg}). Showing cached snapshot if available.`;
          console.warn('Firestore orders fetch error:', e);
        }
      }

      const cachedFallback = this.loadCachedOrdersFallback(deletedIds);
      if (cachedFallback) {
        return cachedFallback;
      }

      return initialOrders.filter(
        (o) => !deletedIds.has(String(o.id)) && !deletedIds.has(String(o.order_number))
      );
    })();

    this.inflightOrdersPromise = fetchPromise;
    try {
      return await fetchPromise;
    } finally {
      if (this.inflightOrdersPromise === fetchPromise) {
        this.inflightOrdersPromise = null;
      }
    }
  }

  async syncOrders(params?: OrderSyncParams): Promise<{ orders: Order[]; count: number }> {
    const orders = await this.getOrders(true);
    return { orders, count: orders.length };
  }

  async updateOrderStatus(orderId: string | number, status: Order['status']): Promise<Order> {
    const idStr = String(orderId);
    this.invalidateOrdersCache();
    if (db) {
      await updateDoc(doc(db, 'orders', idStr), { status });
    }
    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_ORDER_STATUS',
      module: 'Orders',
      details: `Order #${orderId} changed to ${status}`,
    });
    return { id: idStr, status } as Order;
  }

  async resendOrder(
    orderId: string | number,
    options?: { overrideEmail?: string; markCompleted?: boolean; adminKey?: string }
  ): Promise<{
    success: boolean;
    message: string;
    recipient?: string;
    newStatus?: string;
    messageId?: string;
  }> {
    const idStr = String(orderId).trim();
    const payload = JSON.stringify({
      orderId: idStr,
      overrideEmail: options?.overrideEmail?.trim() || undefined,
      markCompleted: options?.markCompleted !== undefined ? options.markCompleted : true,
      forceResend: true,
    });

    let response = await fetch(`${getStoreApiBase()}/api/admin/orders/resend-email`, {
      method: 'POST',
      headers: this.getAdminHeaders(options?.adminKey),
      body: payload,
    });

    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession(options?.adminKey);
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/admin/orders/resend-email`, {
          method: 'POST',
          headers: this.getAdminHeaders(refreshed),
          body: payload,
        });
      }
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `Failed to send delivery email (HTTP ${response.status})`);
    }
    this.invalidateOrdersCache();

    const providerLabel =
      data.provider === 'hostinger_smtp' ? 'Hostinger SMTP' : data.provider || 'Email';

    return {
      success: true,
      message: `Mail sent via ${providerLabel} to ${data.recipient}${
        data.newStatus === 'completed' ? ' (Marked Completed)' : ''
      }`,
      recipient: data.recipient,
      newStatus: data.newStatus,
      messageId: data.messageId,
    };
  }

  async runRecoverySweep(options?: { force?: boolean; process?: boolean }): Promise<{
    success: boolean;
    checked?: number;
    sent?: number;
    converted?: number;
    remainingScheduled?: number;
    stats?: {
      scheduled: number;
      dueNow: number;
      sent: number;
      converted: number;
      failed: number;
      total: number;
    };
  }> {
    const qs = new URLSearchParams({ stats: '1' });
    if (options?.force) qs.set('force', '1');
    if (options?.process === false) qs.set('process', '0');

    let response = await fetch(`${getStoreApiBase()}/api/recovery/process?${qs.toString()}`, {
      method: options?.process === false ? 'GET' : 'POST',
      headers: this.getAdminHeaders(),
    });

    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession();
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/recovery/process?${qs.toString()}`, {
          method: options?.process === false ? 'GET' : 'POST',
          headers: this.getAdminHeaders(refreshed),
        });
      }
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `Failed to sweep recovery queue (HTTP ${response.status})`);
    }
    return data;
  }

  async getWhatsappDeliveryConfig(): Promise<{
    success: boolean;
    envStatus: {
      metaTokenConfigured: boolean;
      phoneNumberIdConfigured: boolean;
      phoneNumberIdPreview: string;
      webhookConfigured: boolean;
      ready: boolean;
    };
    settings: {
      autoDeliveryEnabled: boolean;
      provider: 'meta_cloud_api' | 'custom_webhook';
      templateName: string;
      templateLang: string;
      deliveryMode: 'template' | 'text';
      customClosingNote: string;
      supportContactLine: string;
    };
    recommendedTemplate: {
      name: string;
      category: string;
      language: string;
      bodyText: string;
    };
    logs: Array<{
      id: string;
      orderNumber: string;
      recipient: string;
      customerName: string;
      status: 'sent' | 'failed';
      provider: string;
      messageId: string | null;
      error: string | null;
      timestamp: string;
    }>;
  }> {
    let response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
      method: 'GET',
      headers: this.getAdminHeaders(),
    });
    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession();
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
          method: 'GET',
          headers: this.getAdminHeaders(refreshed),
        });
      }
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `Failed to load WhatsApp API config (HTTP ${response.status})`);
    }
    return data;
  }

  async saveWhatsappDeliveryConfig(settings: Record<string, any>): Promise<any> {
    let response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
      method: 'PATCH',
      headers: this.getAdminHeaders(),
      body: JSON.stringify(settings),
    });
    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession();
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
          method: 'PATCH',
          headers: this.getAdminHeaders(refreshed),
          body: JSON.stringify(settings),
        });
      }
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `Save failed (HTTP ${response.status})`);
    }
    return data;
  }

  async testWhatsappDelivery(phone: string, customerName?: string): Promise<any> {
    let response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
      method: 'POST',
      headers: this.getAdminHeaders(),
      body: JSON.stringify({ action: 'test', phone, customerName: customerName || 'Rajat' }),
    });
    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession();
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
          method: 'POST',
          headers: this.getAdminHeaders(refreshed),
          body: JSON.stringify({ action: 'test', phone, customerName: customerName || 'Rajat' }),
        });
      }
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `WhatsApp test failed (HTTP ${response.status})`);
    }
    return data;
  }

  async sendOrderWhatsapp(orderId: string | number, overridePhone?: string): Promise<any> {
    let response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
      method: 'POST',
      headers: this.getAdminHeaders(),
      body: JSON.stringify({
        action: 'resend_order',
        orderId: String(orderId).trim(),
        overridePhone: overridePhone?.trim() || undefined,
      }),
    });
    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession();
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/admin/whatsapp-delivery`, {
          method: 'POST',
          headers: this.getAdminHeaders(refreshed),
          body: JSON.stringify({
            action: 'resend_order',
            orderId: String(orderId).trim(),
            overridePhone: overridePhone?.trim() || undefined,
          }),
        });
      }
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `WhatsApp dispatch failed (HTTP ${response.status})`);
    }
    return data;
  }

  // ==========================================
  // SEARCH INSIGHTS (Admin Analytics)
  // ==========================================
  async getSearchInsights(params: {
    preset: '7d' | '30d' | 'custom';
    startDate?: string;
    endDate?: string;
    tab: 'top' | 'no_results' | 'no_clicks';
    q?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    page?: number;
    pageSize?: number;
  }): Promise<any> {
    const qs = new URLSearchParams({
      preset: params.preset,
      tab: params.tab,
      page: String(params.page || 1),
      pageSize: String(params.pageSize || 20),
    });
    if (params.preset === 'custom' && params.startDate && params.endDate) {
      qs.set('startDate', params.startDate);
      qs.set('endDate', params.endDate);
    }
    if (params.q && params.q.trim()) qs.set('q', params.q.trim());
    if (params.sortBy) qs.set('sortBy', params.sortBy);
    if (params.sortDir) qs.set('sortDir', params.sortDir);

    const response = await fetch(`${getStoreApiBase()}/api/admin/search-insights?${qs.toString()}`, {
      method: 'GET',
      headers: this.getAdminHeaders(),
      cache: 'no-store',
    });

    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('portal:unauthorized'));
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `Failed to load Search Insights (HTTP ${response.status})`);
    }
    return data;
  }

  async updateSearchInsightTag(params: {
    term: string;
    tag: 'new_bundle_idea' | 'needs_better_keywords' | 'ignore' | null;
  }): Promise<{ success: boolean; term: string; tag: string | null; updatedAt: string }> {
    const response = await fetch(`${getStoreApiBase()}/api/admin/search-insights`, {
      method: 'PATCH',
      headers: this.getAdminHeaders(),
      body: JSON.stringify(params),
    });

    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('portal:unauthorized'));
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || `Failed to update search tag (HTTP ${response.status})`);
    }
    return data;
  }

  async verifyOrderCashfree(
    orderId: string | number,
    syncIfPaid = true
  ): Promise<{
    success: boolean;
    paid: boolean;
    orderNumber: string;
    cashfreeStatus?: string;
    orderAmount?: number;
    error?: string;
  }> {
    const payload = JSON.stringify({
      action: 'verify_cashfree',
      orderId: String(orderId).trim(),
      syncIfPaid,
    });

    let response = await fetch(`${getStoreApiBase()}/api/admin/orders`, {
      method: 'PATCH',
      headers: this.getAdminHeaders(),
      body: payload,
    });

    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession();
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/admin/orders`, {
          method: 'PATCH',
          headers: this.getAdminHeaders(refreshed),
          body: payload,
        });
      }
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || (!data?.success && !data?.paid)) {
      throw new Error(data?.error || `Cashfree check failed (HTTP ${response.status})`);
    }
    this.invalidateOrdersCache();
    if (data?.updateError) {
      throw new Error(`Paid on Cashfree (${data.orderNumber}), but Firestore update failed: ${data.updateError}`);
    }
    return data;
  }

  async reconcilePendingCashfree(limit = 30): Promise<{
    success: boolean;
    checked: number;
    reconciledCount: number;
    reconciledOrderNumbers: string[];
    stillPendingCount: number;
    updateErrors: Array<{ orderNumber: string; error: string }>;
    error?: string;
  }> {
    const payload = JSON.stringify({
      action: 'reconcile_pending',
      limit,
    });

    let response = await fetch(`${getStoreApiBase()}/api/admin/orders`, {
      method: 'PATCH',
      headers: this.getAdminHeaders(),
      body: payload,
    });

    if (response.status === 401) {
      const refreshed = await this.ensureFreshAdminSession();
      if (refreshed) {
        response = await fetch(`${getStoreApiBase()}/api/admin/orders`, {
          method: 'PATCH',
          headers: this.getAdminHeaders(refreshed),
          body: payload,
        });
      }
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Cashfree pending sync failed (HTTP ${response.status})`);
    }
    this.invalidateOrdersCache();
    return data;
  }

  async deleteOrder(orderId: string | number): Promise<{ success: boolean; message: string }> {
    const idStr = String(orderId);
    const idsToPurge = [idStr];

    // 1. Mark status as 'cancelled' in Firestore (and attempt deleteDoc) so Telegram Bot and Admin Panel immediately hide it
    if (db) {
      try {
        await updateDoc(doc(db, 'orders', idStr), { status: 'cancelled' });
      } catch {}
      try {
        await deleteDoc(doc(db, 'orders', idStr));
      } catch {}

      try {
        const snap = await getDocs(
          query(collection(db, 'orders'), where('orderNumber', '==', idStr))
        );
        for (const d of snap.docs) {
          const data = d.data();
          idsToPurge.push(d.id);
          if (data.orderNumber) idsToPurge.push(String(data.orderNumber));
          try {
            await updateDoc(doc(db, 'orders', d.id), { status: 'cancelled' });
          } catch {}
          try {
            await deleteDoc(doc(db, 'orders', d.id));
          } catch {}
        }
      } catch {}
    }
    this.invalidateOrdersCache();

    // 2. Persist tombstone IDs in Firestore (store_settings/meta_pixel) + localStorage
    await this.markOrderIdsAsDeleted(idsToPurge);

    // 3. Remove from in-memory fallback list if present
    for (let i = initialOrders.length - 1; i >= 0; i--) {
      if (
        String(initialOrders[i].id) === idStr ||
        String(initialOrders[i].order_number) === idStr
      ) {
        initialOrders.splice(i, 1);
      }
    }

    // 4. Remove from local storage cache if stored
    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('vaultzet_orders') || '[]');
        const filtered = stored.filter(
          (o: any) =>
            String(o.id) !== idStr && o.orderNumber !== idStr && o.order_number !== idStr
        );
        localStorage.setItem('vaultzet_orders', JSON.stringify(filtered));
      } catch (e) {
        // ignore
      }
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'DELETE_ORDER',
      module: 'Orders',
      details: `Permanently deleted order #${orderId} and purged its metrics from Dashboard & Telegram Bot`,
    });

    return {
      success: true,
      message: `Order #${orderId} permanently deleted from both Admin Panel and Telegram Bot.`,
    };
  }

  async deleteAllOrders(): Promise<{ success: boolean; message: string }> {
    const currentOrders = await this.getOrders();
    const allIds: string[] = [];

    for (const o of currentOrders) {
      allIds.push(String(o.id));
      if (o.order_number) allIds.push(String(o.order_number));
      if (db) {
        try {
          await updateDoc(doc(db, 'orders', String(o.id)), { status: 'cancelled' });
        } catch {}
        try {
          await deleteDoc(doc(db, 'orders', String(o.id)));
        } catch {}
      }
    }

    await this.markOrderIdsAsDeleted(allIds);
    initialOrders.length = 0;

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('vaultzet_orders', '[]');
      } catch {}
    }

    return {
      success: true,
      message: 'All orders and revenue stats have been cleared from Admin Panel and Telegram Bot.',
    };
  }

  // ==========================================
  // 4. CUSTOMERS (Aggregated from real Firestore orders)
  // ==========================================
  async getCustomers(): Promise<Customer[]> {
    const orders = await this.getOrders();
    const paidOrders = orders.filter((o) => o.status === 'completed');
    const customerMap = new Map<string, Customer>();

    paidOrders.forEach((o) => {
      const email = o.customer.email;
      if (!email) return;
      if (!customerMap.has(email)) {
        customerMap.set(email, {
          id: o.customer.id || email,
          name: `${o.customer.first_name} ${o.customer.last_name}`.trim(),
          email: o.customer.email,
          phone: o.customer.phone,
          orders_count: 1,
          total_spent: o.total,
          last_order_date: o.date_created,
          status: 'active',
        });
      } else {
        const existing = customerMap.get(email)!;
        existing.orders_count += 1;
        existing.total_spent += o.total;
        if (new Date(o.date_created) > new Date(existing.last_order_date || '')) {
          existing.last_order_date = o.date_created;
        }
      }
    });

    return Array.from(customerMap.values());
  }

  async getCustomerOrders(customerId: string | number): Promise<Order[]> {
    const orders = await this.getOrders();
    return orders.filter((o) => o.customer.email === customerId || o.customer.id === customerId);
  }

  // ==========================================
  // 5. COUPONS (Direct Firestore)
  // ==========================================
  async getCoupons(): Promise<Coupon[]> {
    // 1. Try server API endpoint first
    try {
      const res = await fetch(`${getStoreApiBase()}/api/admin/coupons`, {
        headers: this.getAdminHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data?.coupons) && data.coupons.length > 0) {
          return data.coupons;
        }
      }
    } catch (e) {
      console.warn('Server coupon API fetch fallback:', e);
    }

    // 2. Direct Firestore fallback
    if (db) {
      try {
        const snap = await getDocs(collection(db, 'coupons'));
        if (!snap.empty) {
          return snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as Coupon))
            .filter((c: any) => c.code !== '[DELETED]' && c.description !== '[DELETED]');
        } else {
          for (const c of initialCoupons) {
            await setDoc(doc(db, 'coupons', String(c.id)), c);
          }
          return initialCoupons;
        }
      } catch (e) {
        console.warn('Firestore coupons fetch error:', e);
      }
    }
    return initialCoupons;
  }

  async couponAction(action: 'create' | 'update' | 'delete' | 'toggle', coupon: any): Promise<any> {
    const couponId = String(coupon.id || coupon.code);

    // 1. Send to server endpoint
    try {
      if (action === 'delete') {
        await fetch(`${getStoreApiBase()}/api/admin/coupons?id=${encodeURIComponent(couponId)}`, {
          method: 'DELETE',
          headers: this.getAdminHeaders(),
        });
      } else {
        await fetch(`${getStoreApiBase()}/api/admin/coupons`, {
          method: 'POST',
          headers: this.getAdminHeaders(),
          body: JSON.stringify(coupon),
        });
      }
    } catch (e) {
      console.warn('Server coupon API action fallback:', e);
    }

    // 2. Direct Firestore soft-tombstone + best-effort hard delete
    if (db) {
      try {
        if (action === 'delete') {
          await setDoc(
            doc(db, 'coupons', couponId),
            {
              id: couponId,
              code: '[DELETED]',
              discount_type: 'fixed_cart',
              amount: 0,
              is_active: false,
              description: '[DELETED]',
            },
            { merge: true }
          );
          try {
            await deleteDoc(doc(db, 'coupons', couponId));
          } catch {}
        } else {
          await setDoc(doc(db, 'coupons', couponId), coupon, { merge: true });
        }
      } catch (e) {
        console.warn('Firestore coupon action error:', e);
      }
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: `COUPON_${action.toUpperCase()}`,
      module: 'Coupons',
      details: `${action} coupon: ${coupon.code || couponId}`,
    });
    return { success: true, action, coupon };
  }

  // ==========================================
  // 6. CONTENT & REELS
  // ==========================================
  async getContent(): Promise<ContentItem[]> {
    return initialContent;
  }

  private getDeletedCategoriesFromStorage(): Set<string> {
    const set = new Set<string>();
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('vaultzet_deleted_categories');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((k) => set.add(String(k).toLowerCase()));
          }
        }
      } catch {}
    }
    return set;
  }

  private async persistCategoriesRegistry(categories: CategoryItem[], deletedSlugsList?: string[]): Promise<void> {
    if (!db) return;
    const cleanList = categories.map((c) => ({
      id: c.id || c.slug,
      name: c.name,
      slug: c.slug,
      count: Number(c.count || 0),
      icon: c.icon || '✨',
      bg: c.bg || '#f4ebff',
      border: c.border || '#e9d5ff',
      iconColor: c.iconColor || '#7c3aed',
      description: c.description || '',
      created_at: c.created_at || new Date().toISOString(),
      is_custom: true,
      is_deleted: Boolean(c.is_deleted),
    }));

    const delSet = this.getDeletedCategoriesFromStorage();
    if (Array.isArray(deletedSlugsList)) {
      deletedSlugsList.forEach((s) => delSet.add(String(s).toLowerCase()));
    }
    const finalDeletedSlugs = Array.from(delSet);

    const payloadData = {
      categories: cleanList,
      deleted_slugs: finalDeletedSlugs,
    };
    const payloadJson = JSON.stringify(payloadData);

    // 1. Guaranteed Registry doc in products collection
    try {
      await setDoc(
        doc(db, 'products', 'category-registry-v1'),
        {
          id: 'category-registry-v1',
          name: '[INTERNAL_CATEGORY_REGISTRY]',
          price: 0,
          status: 'private',
          description: payloadJson,
          categories: ['_category_registry'],
          created_at: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Error saving category registry to products:', e);
    }

    // 2. Secondary backup in store_settings/branding
    try {
      await setDoc(
        doc(db, 'store_settings', 'branding'),
        {
          maintenance_message: payloadJson,
          last_updated: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Error saving category registry to branding:', e);
    }
  }

  async getCategories(): Promise<CategoryItem[]> {
    let localCustomCats: CategoryItem[] = [];
    const localDeletedCats = this.getDeletedCategoriesFromStorage();

    if (typeof window !== 'undefined') {
      try {
        localCustomCats = JSON.parse(localStorage.getItem('vaultzet_custom_categories') || '[]');
      } catch {}
      try {
        const raw = localStorage.getItem('vaultzet_deleted_categories');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((k) => localDeletedCats.add(String(k).toLowerCase()));
          }
        }
      } catch {}
    }

    const customCatsMap = new Map<string, CategoryItem>();

    // 1. Try reading from products/category-registry-v1
    if (db) {
      try {
        const regSnap = await getDoc(doc(db, 'products', 'category-registry-v1'));
        if (regSnap.exists()) {
          const data = regSnap.data();
          if (data && typeof data.description === 'string' && data.description.trim()) {
            const parsed = JSON.parse(data.description);
            let items: any[] = [];
            if (Array.isArray(parsed)) {
              items = parsed;
            } else if (parsed && typeof parsed === 'object') {
              if (Array.isArray(parsed.deleted_slugs)) {
                parsed.deleted_slugs.forEach((s: string) => localDeletedCats.add(String(s).toLowerCase()));
              }
              if (Array.isArray(parsed.categories)) {
                items = parsed.categories;
              }
            }
            items.forEach((c: any) => {
              const slug = String(c.slug || c.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || '').toLowerCase();
              const id = String(c.id || slug).toLowerCase();
              if (c && c.name && !c.is_deleted && !localDeletedCats.has(slug) && !localDeletedCats.has(id)) {
                customCatsMap.set(slug, {
                  ...c,
                  id: c.id || slug,
                  slug,
                  is_custom: true,
                });
              }
            });
          }
        }
      } catch {}

      // 2. Try reading from store_settings/branding
      if (customCatsMap.size === 0) {
        try {
          const brandSnap = await getDoc(doc(db, 'store_settings', 'branding'));
          if (brandSnap.exists()) {
            const bData = brandSnap.data();
            if (bData && typeof bData.maintenance_message === 'string' && bData.maintenance_message.trim()) {
              const parsed = JSON.parse(bData.maintenance_message);
              let items: any[] = [];
              if (Array.isArray(parsed)) {
                items = parsed;
              } else if (parsed && typeof parsed === 'object') {
                if (Array.isArray(parsed.deleted_slugs)) {
                  parsed.deleted_slugs.forEach((s: string) => localDeletedCats.add(String(s).toLowerCase()));
                }
                if (Array.isArray(parsed.categories)) {
                  items = parsed.categories;
                }
              }
              items.forEach((c: any) => {
                const slug = String(c.slug || c.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || '').toLowerCase();
                const id = String(c.id || slug).toLowerCase();
                if (c && c.name && !c.is_deleted && !localDeletedCats.has(slug) && !localDeletedCats.has(id) && !customCatsMap.has(slug)) {
                  customCatsMap.set(slug, {
                    ...c,
                    id: c.id || slug,
                    slug,
                    is_custom: true,
                  });
                }
              });
            }
          }
        } catch {}
      }

      // 3. Try reading from direct categories collection
      try {
        const snap = await getDocs(collection(db, 'categories'));
        snap.docs.forEach((d) => {
          const data = d.data();
          const id = d.id.toLowerCase();
          const slug = String(data.slug || id).toLowerCase();
          const isDel = Boolean(data.is_deleted || data.name === '[DELETED]');
          if (isDel) {
            localDeletedCats.add(id);
            localDeletedCats.add(slug);
            customCatsMap.delete(slug);
          } else if (!localDeletedCats.has(id) && !localDeletedCats.has(slug) && !customCatsMap.has(slug)) {
            customCatsMap.set(slug, {
              id: d.id,
              ...(data as any),
              name: String(data.name || id),
              slug: String(data.slug || id),
              count: Number(data.count || 0),
              is_custom: true,
            } as CategoryItem);
          }
        });
      } catch {}
    }

    // 4. Merge any local categories
    localCustomCats.forEach((c) => {
      const slug = String(c.slug || '').toLowerCase();
      const id = String(c.id || slug).toLowerCase();
      if (c && c.name && !c.is_deleted && !localDeletedCats.has(slug) && !localDeletedCats.has(id) && !customCatsMap.has(slug)) {
        customCatsMap.set(slug, {
          ...c,
          is_custom: true,
        });
      }
    });

    const customList = Array.from(customCatsMap.values());
    customList.sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return timeB - timeA;
    });

    if (typeof window !== 'undefined' && customList.length > 0) {
      try {
        localStorage.setItem('vaultzet_custom_categories', JSON.stringify(customList));
      } catch {}
    }

    const customSlugs = new Set(customList.map((c) => c.slug.toLowerCase()));
    const missingInitial = initialCategories.filter(
      (c) => !customSlugs.has(c.slug.toLowerCase()) && !localDeletedCats.has(c.slug.toLowerCase())
    );

    // Combine custom categories FIRST, then initial categories
    return [...customList, ...missingInitial];
  }

  async createCategory(catData: Partial<CategoryItem>): Promise<CategoryItem> {
    const name = catData.name?.trim() || 'New Category';
    const slug =
      catData.slug?.trim() ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
    const catId = catData.id || slug;

    // Helper for auto-generating icon if none supplied
    const autoEmoji = (() => {
      const n = name.toLowerCase();
      if (n.includes('ai') || n.includes('robot')) return '🤖';
      if (n.includes('story') || n.includes('history')) return '📖';
      if (n.includes('aesthetic') || n.includes('glow')) return '✨';
      if (n.includes('entertain') || n.includes('movie')) return '🎬';
      if (n.includes('comedy') || n.includes('funny') || n.includes('joke')) return '🎭';
      if (n.includes('animal') || n.includes('dog') || n.includes('cat')) return '🐾';
      if (n.includes('animat') || n.includes('anime')) return '🎨';
      if (n.includes('fit') || n.includes('gym')) return '💪';
      if (n.includes('game') || n.includes('gaming')) return '🎮';
      if (n.includes('diy') || n.includes('craft')) return '🛠️';
      if (n.includes('crypto') || n.includes('money') || n.includes('finance') || n.includes('wealth')) return '💰';
      if (n.includes('luxury') || n.includes('car')) return '🏎️';
      if (n.includes('tech') || n.includes('code')) return '💻';
      if (n.includes('music') || n.includes('song')) return '🎵';
      if (n.includes('fashion') || n.includes('style')) return '👗';
      if (n.includes('spiritual') || n.includes('god')) return '🙏';
      return '✨';
    })();

    const newCat: CategoryItem = {
      id: catId,
      name,
      slug,
      count: Number(catData.count || 0),
      icon: catData.icon || autoEmoji,
      bg: catData.bg || '#f4ebff',
      border: catData.border || '#e9d5ff',
      iconColor: catData.iconColor || '#7c3aed',
      description: catData.description || `Browse high quality ${name} for viral social media growth.`,
      created_at: new Date().toISOString(),
      is_custom: true,
    };

    const cleanPayload = sanitizePayload(newCat);

    // 1. Get current custom categories list
    let currentCustom: CategoryItem[] = [];
    if (typeof window !== 'undefined') {
      try {
        currentCustom = JSON.parse(localStorage.getItem('vaultzet_custom_categories') || '[]');
      } catch {}
    }
    const updatedCustom = [cleanPayload, ...currentCustom.filter((c: any) => c.slug !== slug && c.id !== catId)];

    // 2. Persist to Firestore Registry (products + store_settings)
    await this.persistCategoriesRegistry(updatedCustom);

    // 3. Attempt direct write to categories collection (if rules allow it)
    if (db) {
      try {
        await setDoc(doc(db, 'categories', catId), cleanPayload);
        if (slug && slug !== catId) {
          try {
            await setDoc(doc(db, 'categories', slug), cleanPayload);
          } catch {}
        }
      } catch (e) {
        // Direct write handled gracefully
      }
    }

    // 4. Update memory & localStorage
    initialCategories.unshift(cleanPayload);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('vaultzet_custom_categories', JSON.stringify(updatedCustom));

        const delCats = JSON.parse(localStorage.getItem('vaultzet_deleted_categories') || '[]');
        const updatedDel = delCats.filter((k: string) => k !== slug && k !== catId);
        localStorage.setItem('vaultzet_deleted_categories', JSON.stringify(updatedDel));
      } catch (e) {}
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'CREATE_CATEGORY',
      module: 'Products',
      details: `Created new category: ${cleanPayload.name} (${cleanPayload.slug})`,
    });

    return cleanPayload;
  }

  async updateCategory(catData: Partial<CategoryItem> & { id?: string; slug?: string }): Promise<CategoryItem> {
    const key = (catData.id || catData.slug || '').toLowerCase();
    const cleanPayload = sanitizePayload(catData);

    let currentCustom: CategoryItem[] = [];
    if (typeof window !== 'undefined') {
      try {
        currentCustom = JSON.parse(localStorage.getItem('vaultzet_custom_categories') || '[]');
      } catch {}
    }

    const exIdx = currentCustom.findIndex((c: any) => c.slug?.toLowerCase() === key || c.id?.toLowerCase() === key);
    if (exIdx !== -1) {
      currentCustom[exIdx] = { ...currentCustom[exIdx], ...cleanPayload, is_custom: true };
    } else {
      currentCustom.unshift({ ...cleanPayload, is_custom: true } as CategoryItem);
    }

    await this.persistCategoriesRegistry(currentCustom);

    if (db && key) {
      try {
        await setDoc(doc(db, 'categories', key), cleanPayload, { merge: true });
      } catch (e) {}
    }

    const idx = initialCategories.findIndex((c) => c.id?.toLowerCase() === key || c.slug?.toLowerCase() === key);
    if (idx !== -1) {
      initialCategories[idx] = { ...initialCategories[idx], ...cleanPayload };
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('vaultzet_custom_categories', JSON.stringify(currentCustom));
      } catch {}
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_CATEGORY',
      module: 'Products',
      details: `Updated category: ${catData.name || key}`,
    });

    return cleanPayload as CategoryItem;
  }

  async deleteCategory(categoryIdOrSlug: string): Promise<boolean> {
    const key = String(categoryIdOrSlug || '').toLowerCase().trim();
    if (!key) return false;

    // 1. Add to persistent deleted category set
    const delCats = this.getDeletedCategoriesFromStorage();
    delCats.add(key);

    // 2. Remove from active custom categories
    let currentCustom: CategoryItem[] = [];
    if (typeof window !== 'undefined') {
      try {
        currentCustom = JSON.parse(localStorage.getItem('vaultzet_custom_categories') || '[]');
      } catch {}
    }

    const updatedCustom = currentCustom.filter(
      (c: any) => (c.id || '').toLowerCase() !== key && (c.slug || '').toLowerCase() !== key
    );

    // 3. Persist updated custom categories + deleted_slugs to cloud registry
    await this.persistCategoriesRegistry(updatedCustom, Array.from(delCats));

    // 4. Try Firestore direct categories collection if accessible
    if (db) {
      try {
        await setDoc(
          doc(db, 'categories', key),
          { id: key, slug: key, name: '[DELETED]', is_deleted: true, deleted_at: new Date().toISOString() },
          { merge: true }
        );
        await deleteDoc(doc(db, 'categories', key));
      } catch (e) {}
    }

    // 5. Purge from in-memory initialCategories
    for (let i = initialCategories.length - 1; i >= 0; i--) {
      const c = initialCategories[i];
      if (
        (c.id && c.id.toLowerCase() === key) ||
        (c.slug && c.slug.toLowerCase() === key)
      ) {
        initialCategories.splice(i, 1);
      }
    }

    // 6. Update local storage
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('vaultzet_custom_categories', JSON.stringify(updatedCustom));
        localStorage.setItem('vaultzet_deleted_categories', JSON.stringify(Array.from(delCats)));
      } catch (e) {}
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'DELETE_CATEGORY',
      module: 'Products',
      details: `Permanently deleted category: ${key}`,
    });

    return true;
  }

  async uploadMedia(file: File): Promise<{ url: string; id: string }> {
    // Generate object URL or clean simulated asset upload
    const objectUrl = URL.createObjectURL(file);
    return {
      url: objectUrl,
      id: `media-${Date.now()}`,
    };
  }

  parseVideoUrl(url: string): { videoType: 'youtube' | 'direct'; youtubeId?: string; embedUrl?: string } {
    if (!url) return { videoType: 'direct' };
    const trimmed = url.trim();
    const ytRegex = /(?:youtube\.com\/(?:shorts\/|watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const match = trimmed.match(ytRegex);
    if (match && match[1]) {
      const ytId = match[1];
      return {
        videoType: 'youtube',
        youtubeId: ytId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&loop=1&playlist=${ytId}&controls=1&modestbranding=1&playsinline=1&rel=0`,
      };
    }
    return { videoType: 'direct' };
  }

  async getReels(): Promise<ReelItem[]> {
    let localCustomReels: ReelItem[] = [];
    let localDeletedReels = new Set<string>();

    if (typeof window !== 'undefined') {
      try {
        localCustomReels = JSON.parse(localStorage.getItem('vaultzet_custom_reels') || '[]');
      } catch {}
      try {
        const raw = localStorage.getItem('vaultzet_deleted_reels');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((k) => localDeletedReels.add(String(k).toLowerCase()));
          }
        }
      } catch {}
    }

    if (db) {
      try {
        const snap = await getDocs(collection(db, 'reels'));
        if (!snap.empty) {
          const dbReels: ReelItem[] = [];
          const dbIdSet = new Set<string>();

          snap.docs.forEach((d) => {
            const data = d.data();
            const id = d.id.toLowerCase();
            const isDel = Boolean(data.is_deleted || data.title === '[DELETED]');
            if (isDel) {
              localDeletedReels.add(id);
            } else {
              dbReels.push({ id: d.id, ...data } as ReelItem);
              dbIdSet.add(d.id);
            }
          });

          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('vaultzet_deleted_reels', JSON.stringify(Array.from(localDeletedReels)));
            } catch {}
          }

          const combined = [...localCustomReels, ...dbReels].filter(
            (r) =>
              !r.is_deleted &&
              r.title !== '[DELETED]' &&
              !localDeletedReels.has(String(r.id).toLowerCase())
          );
          const combinedIds = new Set(combined.map((r) => String(r.id)));

          const missing = initialReels.filter(
            (r) =>
              !combinedIds.has(String(r.id)) &&
              !dbIdSet.has(String(r.id)) &&
              !localDeletedReels.has(String(r.id).toLowerCase())
          );
          return [...missing, ...combined];
        }
      } catch (e) {
        console.warn('Firestore reels fetch error:', e);
      }
    }

    const reelIdSet = new Set(initialReels.map((r) => String(r.id)));
    const uncommittedLocal = localCustomReels.filter(
      (r) => !reelIdSet.has(String(r.id)) && !localDeletedReels.has(String(r.id).toLowerCase())
    );
    return [...uncommittedLocal, ...initialReels].filter(
      (r) => !localDeletedReels.has(String(r.id).toLowerCase())
    );
  }

  async createReel(reelData: Partial<ReelItem>): Promise<ReelItem> {
    const id = reelData.id || `reel-${Date.now()}`;
    const url = reelData.videoUrl?.trim() || '';
    const parsed = this.parseVideoUrl(url);

    let poster = reelData.poster?.trim() || '';
    if (!poster && parsed.youtubeId) {
      poster = `https://img.youtube.com/vi/${parsed.youtubeId}/hqdefault.jpg`;
    } else if (!poster) {
      poster = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80';
    }

    const newReel: ReelItem = {
      id,
      title: reelData.title?.trim() || 'Viral Video Reel',
      videoUrl: url,
      videoType: parsed.videoType,
      youtubeId: parsed.youtubeId,
      poster,
      category: reelData.category?.trim() || 'AI Reels',
      bundleId: reelData.bundleId,
      bundleSlug: reelData.bundleSlug,
      bundleTitle: reelData.bundleTitle,
      bundlePrice: reelData.bundlePrice,
      bundleOriginalPrice: reelData.bundleOriginalPrice,
      reelCount: reelData.reelCount,
      order: reelData.order ?? 0,
      likes: reelData.likes ?? Math.floor(Math.random() * 2000 + 500),
      views: reelData.views ?? Math.floor(Math.random() * 10000 + 1200),
      isActive: reelData.isActive ?? true,
      createdAt: new Date().toISOString(),
    };

    const cleanPayload = sanitizePayload(newReel);

    if (db) {
      try {
        await setDoc(doc(db, 'reels', id), cleanPayload);
      } catch (e) {
        console.warn('Firestore reel creation error:', e);
      }
    }

    initialReels.unshift(cleanPayload);

    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('vaultzet_custom_reels') || '[]');
        const filtered = stored.filter((r: any) => String(r.id) !== id);
        filtered.unshift(cleanPayload);
        localStorage.setItem('vaultzet_custom_reels', JSON.stringify(filtered));

        const delReels = JSON.parse(localStorage.getItem('vaultzet_deleted_reels') || '[]');
        const updatedDel = delReels.filter((k: string) => k !== id);
        localStorage.setItem('vaultzet_deleted_reels', JSON.stringify(updatedDel));
      } catch (e) {
        // ignore
      }
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'CREATE_REEL',
      module: 'Content & Reels',
      details: `Created new reel #${id}: ${cleanPayload.title} (${cleanPayload.videoType})`,
    });

    return cleanPayload;
  }

  async updateReel(id: string, updates: Partial<ReelItem>): Promise<ReelItem> {
    const cleanPayload = sanitizePayload(updates);

    if (db) {
      try {
        await setDoc(doc(db, 'reels', id), cleanPayload, { merge: true });
      } catch (e) {
        console.warn('Firestore reel update error:', e);
      }
    }

    const idx = initialReels.findIndex((r) => r.id === id);
    if (idx !== -1) {
      initialReels[idx] = { ...initialReels[idx], ...cleanPayload };
    }

    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('vaultzet_custom_reels') || '[]');
        const updated = stored.map((r: ReelItem) => (r.id === id ? { ...r, ...cleanPayload } : r));
        localStorage.setItem('vaultzet_custom_reels', JSON.stringify(updated));
      } catch (e) {
        // ignore
      }
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_REEL',
      module: 'Content & Reels',
      details: `Updated reel #${id}`,
    });

    return { id, ...cleanPayload } as ReelItem;
  }

  async deleteReel(id: string): Promise<boolean> {
    const idKey = String(id).toLowerCase();
    if (db) {
      try {
        await setDoc(
          doc(db, 'reels', id),
          { id, is_deleted: true, title: '[DELETED]', deleted_at: new Date().toISOString() },
          { merge: true }
        );
        await deleteDoc(doc(db, 'reels', id));
      } catch (e) {
        console.warn('Firestore reel delete error:', e);
      }
    }

    const idx = initialReels.findIndex((r) => String(r.id).toLowerCase() === idKey);
    if (idx !== -1) {
      initialReels.splice(idx, 1);
    }

    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('vaultzet_custom_reels') || '[]');
        const filtered = stored.filter((r: ReelItem) => String(r.id).toLowerCase() !== idKey);
        localStorage.setItem('vaultzet_custom_reels', JSON.stringify(filtered));

        const delReels = JSON.parse(localStorage.getItem('vaultzet_deleted_reels') || '[]');
        const set = new Set(delReels.map((k: string) => String(k).toLowerCase()));
        set.add(idKey);
        localStorage.setItem('vaultzet_deleted_reels', JSON.stringify(Array.from(set)));
      } catch (e) {
        // ignore
      }
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'DELETE_REEL',
      module: 'Content & Reels',
      details: `Deleted reel #${id}`,
    });

    return true;
  }

  // ==========================================
  // PERSISTENCE HELPERS (LocalStorage + Cloud Dual-Sync)
  // ==========================================
  private getSavedSetting<T>(key: string, defaultValue: T): T {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(`vaultzet_setting_${key}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (typeof defaultValue === 'object' && defaultValue !== null && !Array.isArray(defaultValue)) {
            return { ...defaultValue, ...parsed };
          }
          return parsed;
        }
      } catch (e) {
        console.warn(`localStorage read error for ${key}:`, e);
      }
    }
    return defaultValue;
  }

  private saveSettingLocally<T>(key: string, value: T): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`vaultzet_setting_${key}`, JSON.stringify(value));
      } catch (e) {
        console.warn(`localStorage write error for ${key}:`, e);
      }
    }
  }

  // ==========================================
  // 7. BRANDING
  // ==========================================
  async getBranding(): Promise<StoreBranding> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'branding'));
        if (snap.exists()) {
          const data = snap.data() as StoreBranding;
          this.saveSettingLocally('branding', data);
          return data;
        }
      } catch (e) {
        console.warn('Firestore branding fetch error, using local cache:', e);
      }
    }
    return this.getSavedSetting('branding', initialBranding);
  }

  async updateBranding(branding: StoreBranding): Promise<StoreBranding> {
    const clean = sanitizePayload(branding);
    this.saveSettingLocally('branding', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'branding'), clean, { merge: true });
        if (clean.store_name) {
          await setDoc(doc(db, 'store_settings', 'general'), { store_name: clean.store_name }, { merge: true });
        }
      } catch (e) {
        console.warn('Firestore updateBranding error:', e);
      }
    }
    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_BRANDING',
      module: 'Branding',
      details: `Updated store branding & name to "${clean.store_name}"`,
    });
    return clean;
  }

  // ==========================================
  // 8. SITE MODE
  // ==========================================
  async getSiteMode(): Promise<SiteModeConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'site_mode'));
        if (snap.exists()) {
          const data = snap.data() as SiteModeConfig;
          this.saveSettingLocally('site_mode', data);
          return data;
        }
      } catch (e) {
        console.warn('Firestore site_mode fetch error, using local cache:', e);
      }
    }
    return this.getSavedSetting('site_mode', initialSiteMode);
  }

  async updateSiteMode(config: SiteModeConfig): Promise<SiteModeConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('site_mode', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'site_mode'), clean, { merge: true });
      } catch (e) {
        console.warn('Firestore updateSiteMode error:', e);
      }
    }
    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_SITE_MODE',
      module: 'Site Mode',
      details: `Switched mode to ${clean.mode}`,
    });
    return clean;
  }

  async setSiteMode(config: SiteModeConfig): Promise<SiteModeConfig> {
    return this.updateSiteMode(config);
  }

  // ==========================================
  // 9. STORE SETUP
  // ==========================================
  async getStoreSetup(): Promise<StoreSetupConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'general'));
        if (snap.exists()) {
          const data = snap.data() as StoreSetupConfig;
          this.saveSettingLocally('general', data);
          return data;
        }
      } catch (e) {
        console.warn('Firestore general config fetch error, using local cache:', e);
      }
    }
    return this.getSavedSetting('general', initialStoreSetup);
  }

  async updateStoreSetup(config: StoreSetupConfig): Promise<StoreSetupConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('general', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'general'), clean, { merge: true });
        if (clean.store_name) {
          await setDoc(doc(db, 'store_settings', 'branding'), { store_name: clean.store_name }, { merge: true });
        }
      } catch (e) {
        console.warn('Firestore updateStoreSetup error:', e);
      }
    }
    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_STORE_SETUP',
      module: 'Store Setup',
      details: `Updated store name to "${clean.store_name}" and checkout parameters`,
    });
    return clean;
  }

  // ==========================================
  // 10. META PIXEL
  // ==========================================
  async getMetaPixel(): Promise<MetaPixelConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'meta_pixel'));
        if (snap.exists()) {
          const data = snap.data() as MetaPixelConfig;
          this.saveSettingLocally('meta_pixel', data);
          return data;
        }
      } catch (e) {
        console.warn('Firestore meta_pixel fetch error, using local cache:', e);
      }
    }
    return this.getSavedSetting('meta_pixel', initialMetaPixel);
  }

  async updateMetaPixel(config: MetaPixelConfig): Promise<MetaPixelConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('meta_pixel', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'meta_pixel'), clean, { merge: true });
      } catch (e) {
        console.warn('Firestore updateMetaPixel error:', e);
      }
    }
    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_META_PIXEL',
      module: 'Meta Pixel',
      details: `Updated Pixel ID: ${clean.pixel_id}`,
    });
    return clean;
  }

  // ==========================================
  // 11. WHATSAPP BUTTON
  // ==========================================
  async getWhatsappButton(): Promise<WhatsappButtonConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'whatsapp'));
        if (snap.exists()) {
          const data = snap.data() as WhatsappButtonConfig;
          this.saveSettingLocally('whatsapp', data);
          return data;
        }
      } catch (e) {
        console.warn('Firestore whatsapp fetch error, using local cache:', e);
      }
    }
    return this.getSavedSetting('whatsapp', initialWhatsappButton);
  }

  async updateWhatsappButton(config: WhatsappButtonConfig): Promise<WhatsappButtonConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('whatsapp', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'whatsapp'), clean, { merge: true });
      } catch (e) {
        console.warn('Firestore updateWhatsapp error:', e);
      }
    }
    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_WHATSAPP',
      module: 'WhatsApp Button',
      details: `Updated support phone to ${clean.phone_number}`,
    });
    return clean;
  }

  // ==========================================
  // 12. WEBHOOKS & LOGS
  // ==========================================
  async getWebhookSettings(): Promise<WebhookConfig> {
    return initialWebhooks;
  }

  async updateWebhookSettings(config: WebhookConfig): Promise<WebhookConfig> {
    return sanitizePayload(config);
  }

  async getWebhookLogs(): Promise<WebhookLogEntry[]> {
    return initialWebhookLogs;
  }

  async clearWebhookLogs(): Promise<{ success: boolean }> {
    return { success: true };
  }

  async retryWebhook(logId: string): Promise<{ success: boolean; status_code: number }> {
    return { success: true, status_code: 200 };
  }

  async testWebhookTrigger(event: string): Promise<any> {
    return { success: true, event, delivered_at: new Date().toISOString() };
  }

  // ==========================================
  // 13 & 14. PLUGINS & THEMES
  // ==========================================
  async getPlugins(): Promise<WpPlugin[]> {
    return initialPlugins;
  }

  async pluginAction(action: 'install' | 'activate' | 'deactivate' | 'update', pluginFile: string): Promise<any> {
    return { success: true, action, plugin_file: pluginFile };
  }

  async getThemes(): Promise<WpTheme[]> {
    return initialThemes;
  }

  async themeAction(action: 'activate' | 'update', slug: string): Promise<any> {
    return { success: true, action, slug };
  }

  // ==========================================
  // 15. CONNECTOR ENGINE
  // ==========================================
  async getConnectorStatus(): Promise<ConnectorStatus> {
    return initialConnectorStatus;
  }

  async updateConnector(): Promise<any> {
    return { success: true, message: 'Cloud Engine is up to date' };
  }

  // ==========================================
  // 16. SETTINGS & INTEGRATIONS
  // ==========================================
  async getCashfreeDiagnostics(): Promise<{
    configured: boolean;
    appId: string;
    secretKey: string;
    environment: string;
    apiVersion: string;
    returnUrl: string;
    source: string;
    instructions?: string;
  }> {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('vaultzet_setting_cashfree');
      } catch {}
    }
    const res = await fetch(`${getStoreApiBase()}/api/payment/cashfree/diagnostics`, {
      method: 'GET',
      headers: this.getAdminHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Cashfree diagnostics unavailable (HTTP ${res.status})`);
    }
    return res.json();
  }

  async getDnpMetaConfig(): Promise<DnpMetaConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'dnp_meta'));
        if (snap.exists()) {
          const data = snap.data() as DnpMetaConfig;
          this.saveSettingLocally('dnp_meta', data);
          return data;
        }
      } catch {}
    }
    return this.getSavedSetting('dnp_meta', initialDnpMeta);
  }

  async updateDnpMetaConfig(config: DnpMetaConfig): Promise<DnpMetaConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('dnp_meta', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'dnp_meta'), clean, { merge: true });
      } catch {}
    }
    return clean;
  }

  async getMmcConfig(): Promise<MmcAnalyticsConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'mmc_analytics'));
        if (snap.exists()) {
          const data = snap.data() as MmcAnalyticsConfig;
          this.saveSettingLocally('mmc_analytics', data);
          return data;
        }
      } catch {}
    }
    return this.getSavedSetting('mmc_analytics', initialMmc);
  }

  async updateMmcConfig(config: MmcAnalyticsConfig): Promise<MmcAnalyticsConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('mmc_analytics', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'mmc_analytics'), clean, { merge: true });
      } catch {}
    }
    return clean;
  }

  async getRankMathConfig(): Promise<RankMathConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'rankmath_seo'));
        if (snap.exists()) {
          const data = snap.data() as RankMathConfig;
          this.saveSettingLocally('rankmath_seo', data);
          return data;
        }
      } catch {}
    }
    return this.getSavedSetting('rankmath_seo', initialRankMath);
  }

  async updateRankMathConfig(config: RankMathConfig): Promise<RankMathConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('rankmath_seo', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'rankmath_seo'), clean, { merge: true });
      } catch {}
    }
    return clean;
  }

  async getLiteSpeedConfig(): Promise<LiteSpeedConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'store_settings', 'litespeed_cache'));
        if (snap.exists()) {
          const data = snap.data() as LiteSpeedConfig;
          this.saveSettingLocally('litespeed_cache', data);
          return data;
        }
      } catch {}
    }
    return this.getSavedSetting('litespeed_cache', initialLiteSpeed);
  }

  async updateLiteSpeedConfig(config: LiteSpeedConfig): Promise<LiteSpeedConfig> {
    const clean = sanitizePayload(config);
    this.saveSettingLocally('litespeed_cache', clean);
    if (db) {
      try {
        await setDoc(doc(db, 'store_settings', 'litespeed_cache'), clean, { merge: true });
      } catch {}
    }
    return clean;
  }

  async purgeLiteSpeedCache(): Promise<{ success: boolean }> {
    return { success: true };
  }

  async getEbookLandingConfig(): Promise<EbookLandingConfig> {
    if (db) {
      try {
        const [mainSnap, bumpSnap] = await Promise.all([
          getDoc(doc(db, 'products', EBOOK_PRODUCT_ID)).catch(() => null),
          getDoc(doc(db, 'products', EBOOK_BUMP_PRODUCT_ID)).catch(() => null),
        ]);
        const mainData = mainSnap && mainSnap.exists() ? mainSnap.data() : null;
        const bumpData = bumpSnap && bumpSnap.exists() ? bumpSnap.data() : null;
        if (mainData || bumpData) {
          const parsed = parseEbookLandingFromDocs(mainData, bumpData);
          this.saveSettingLocally('ebook_landing_config', parsed);
          return parsed;
        }
      } catch (e) {
        console.warn('Error loading Ebook landing config from Firestore:', e);
      }
    }
    return this.getSavedSetting('ebook_landing_config', DEFAULT_EBOOK_LANDING_CONFIG);
  }

  async saveEbookLandingConfig(config: EbookLandingConfig): Promise<EbookLandingConfig> {
    const cleanPrice = Math.max(1, Number(config.price || 199));
    const cleanRegPrice = Math.max(cleanPrice, Number(config.regularPrice || 399));
    const cleanBumpPrice = Math.max(1, Number(config.bumpPrice || 499));
    const cleanBumpRegPrice = Math.max(cleanBumpPrice, Number(config.bumpRegularPrice || 999));

    const normalized: EbookLandingConfig = {
      ...config,
      audiobookUrl: '',
      bumpEnabled: false,
      price: cleanPrice,
      regularPrice: cleanRegPrice,
      bumpPrice: cleanBumpPrice,
      bumpRegularPrice: cleanBumpRegPrice,
    };

    const mainPayload = sanitizePayload({
      id: EBOOK_PRODUCT_ID,
      slug: EBOOK_PRODUCT_ID,
      name: normalized.title.slice(0, 240) || DEFAULT_EBOOK_LANDING_CONFIG.title,
      price: cleanPrice,
      regular_price: cleanRegPrice,
      sale_price: cleanPrice,
      reseller_price: cleanPrice,
      reseller_regular_price: cleanRegPrice,
      status: 'private',
      stock_status: normalized.enabled ? 'instock' : 'outofstock',
      categories: ['Ebooks'],
      reel_count: 100,
      format: 'Hindi PDF + English PDF',
      resolution: String(normalized.totalSizeLabel || 'Hindi PDF + English PDF').slice(0, 95),
      featured_image: normalized.featuredImage.slice(0, 990),
      gallery_images: normalized.galleryImages.slice(0, 50),
      google_drive_link: normalized.hindiPdfUrl.slice(0, 990),
      short_description: normalized.heroSubheadline.slice(0, 4900),
      description: serializeEbookConfigDescription(normalized),
      features: normalized.heroBullets.slice(0, 50),
      faqs: normalized.faqs.slice(0, 50),
      downloadable: true,
      rating: Number(normalized.ratingValue || 4.9),
      files: [
        normalized.hindiPdfUrl
          ? {
              id: 'ebook-hindi-pdf',
              name: '📕 Hindi Edition PDF — 100 Non-Negotiable Rules For Men',
              file_url: normalized.hindiPdfUrl,
            }
          : null,
        normalized.englishPdfUrl
          ? {
              id: 'ebook-english-pdf',
              name: '📘 English Edition PDF — 100 Non-Negotiable Rules For Men',
              file_url: normalized.englishPdfUrl,
            }
          : null,
      ].filter(Boolean),
    });

    this.saveSettingLocally('ebook_landing_config', normalized);

    if (db) {
      await setDoc(doc(db, 'products', EBOOK_PRODUCT_ID), mainPayload, { merge: true });
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_EBOOK_LANDING',
      module: 'Ebook Landing',
      details: `Updated /ebook landing (${normalized.enabled ? 'LIVE' : 'PAUSED'}, ₹${cleanPrice})`,
    });

    return normalized;
  }

  async getKidsSheetLandingConfig(): Promise<KidsSheetLandingConfig> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'products', KIDS_SHEET_PRODUCT_ID)).catch(() => null);
        const data = snap && snap.exists() ? snap.data() : null;
        if (data) {
          const parsed = parseKidsSheetConfigFromDoc(data);
          this.saveSettingLocally('kids_sheet_landing_config', parsed);
          return parsed;
        }
      } catch (e) {
        console.warn('Error loading Kids Sheet landing config from Firestore:', e);
      }
    }
    return this.getSavedSetting('kids_sheet_landing_config', DEFAULT_KIDS_SHEET_CONFIG);
  }

  async saveKidsSheetLandingConfig(
    config: KidsSheetLandingConfig
  ): Promise<KidsSheetLandingConfig> {
    const cleanPrice = Math.max(1, Number(config.price || 199));
    const cleanRegPrice = Math.max(cleanPrice, Number(config.regularPrice || 1999));
    const cleanBumpPrice = Math.max(1, Number(config.bumpPrice || 49));
    const cleanBumpOrig = Math.max(
      cleanBumpPrice,
      Number(config.bumpOriginalPrice || 499)
    );
    const prevConfig = this.getSavedSetting(
      'kids_sheet_landing_config',
      DEFAULT_KIDS_SHEET_CONFIG
    );
    const baseNormalized: KidsSheetLandingConfig = {
      ...config,
      price: cleanPrice,
      regularPrice: cleanRegPrice,
      bumpEnabled: Boolean(config.bumpEnabled),
      bumpPrice: cleanBumpPrice,
      bumpOriginalPrice: cleanBumpOrig,
      dedicatedMetaPixelId: String(config.dedicatedMetaPixelId || '').replace(/\D/g, ''),
    };
    const normalized =
      prevConfig.price !== cleanPrice
        ? syncKidsSheetPriceInCopy(baseNormalized, prevConfig.price, cleanPrice)
        : baseNormalized;

    const primaryDriveUrl = String(normalized.primaryDriveUrl || '').trim();
    const extraFiles = Array.isArray(normalized.extraDriveFiles)
      ? normalized.extraDriveFiles.filter((f) => f && String(f.file_url || '').trim())
      : [];

    const files = [
      primaryDriveUrl
        ? {
            id: 'kids-sheet-main-pack',
            name: '📚 15,000+ Printable Kids Worksheets Bundle (Google Drive)',
            file_url: primaryDriveUrl,
          }
        : null,
      ...extraFiles.map((f, idx) => ({
        id: f.id || `kids-sheet-extra-${idx + 1}`,
        name: String(f.name || `Bonus / Pack #${idx + 1}`).slice(0, 200),
        file_url: String(f.file_url).trim().slice(0, 990),
      })),
    ].filter(Boolean);

    const galleryImages = [
      normalized.heroImageUrl,
      ...normalized.gallerySamples.map((s) => s.imageUrl),
      ...normalized.carouselSamples.map((s) => s.imageUrl),
    ]
      .filter((u) => typeof u === 'string' && u.trim())
      .slice(0, 50);

    const payload = sanitizePayload({
      id: KIDS_SHEET_PRODUCT_ID,
      slug: KIDS_SHEET_SLUG,
      name: String(normalized.title || DEFAULT_KIDS_SHEET_CONFIG.title).slice(0, 240),
      price: cleanPrice,
      regular_price: cleanRegPrice,
      sale_price: cleanPrice,
      reseller_price: cleanPrice,
      reseller_regular_price: cleanRegPrice,
      status: 'publish',
      stock_status: normalized.enabled ? 'instock' : 'outofstock',
      categories: ['Kids Learning & Printables'],
      reel_count: 15000,
      format: String(normalized.fileFormatBadge || '1 PDF, 5 ZIP').slice(0, 95),
      resolution: 'Print-Ready A4 PDF',
      featured_image: String(normalized.heroImageUrl || KIDS_SHEET_HERO_IMAGE).slice(0, 990),
      gallery_images: galleryImages,
      google_drive_link: primaryDriveUrl.slice(0, 990),
      googleDriveLink: primaryDriveUrl.slice(0, 990),
      short_description: String(
        normalized.heroLead || DEFAULT_KIDS_SHEET_CONFIG.heroLead
      ).slice(0, 4900),
      description: serializeKidsSheetConfig({
        ...normalized,
        primaryDriveUrl,
        extraDriveFiles: extraFiles,
      }),
      features: normalized.insideItems.slice(0, 50),
      faqs: normalized.faqs.slice(0, 50).map((f) => ({
        question: String(f.q || '').trim(),
        answer: String(f.a || '').trim(),
      })),
      downloadable: true,
      is_hot: true,
      is_trending: true,
      rating: 4.9,
      review_count: 3000,
      tags: ['PRINTABLE PDF', '15,000+ SHEETS', 'AGES 2-7', 'NO SCREEN TIME'],
      files: files.slice(0, 50),
    });

    this.saveSettingLocally('kids_sheet_landing_config', normalized);

    if (db) {
      await setDoc(doc(db, 'products', KIDS_SHEET_PRODUCT_ID), payload, { merge: true });
    }

    await logAdminAction({
      adminEmail: 'admin@vaultzet.shop',
      action: 'UPDATE_KIDS_SHEET_LANDING',
      module: 'Kids Sheet Landing',
      details: `Updated /kids-sheet (${normalized.enabled ? 'LIVE' : 'PAUSED'}, ₹${cleanPrice})`,
    });

    return normalized;
  }
}

export const portalApi = new PortalApiClient();
