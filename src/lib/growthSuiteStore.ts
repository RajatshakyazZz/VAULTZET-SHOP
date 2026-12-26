/**
 * Server-only storage layer for Vaultzet Store's Pro Seller Suite.
 *
 * Strictly separates PUBLIC docs (`store_settings/growth_offers`,
 * `store_settings/legal_faq_content`, `store_settings/seo_verification`)
 * from PRIVATE server-only docs (`growth_private/*`).
 *
 * Persists primarily to Cloud Firestore with an AES-256-GCM encrypted local
 * fallback file so private secrets remain protected even if Firestore rules
 * deny unauthenticated client-SDK writes before rules deployment.
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  DEFAULT_EMAIL_TEMPLATE_CONFIG,
  DEFAULT_GST_SETTINGS,
  DEFAULT_LEGAL_FAQ_CONTENT,
  DEFAULT_PUBLIC_GROWTH_OFFERS,
  sanitizePublicGrowthConfig,
  type CustomBlogPost,
  type EmailTemplateConfig,
  type GstInvoiceSettings,
  type LegalFaqContentConfig,
  type PublicGrowthOffersConfig,
  type SeoVerificationConfig,
  type UrlRedirectRule,
} from '@/lib/growthSuiteShared';

export interface AdminSecuritySettings {
  otpEnabled: boolean;
  otpRecipientEmail: string;
  updatedAt?: string;
}

export interface TelegramExtraSettings {
  extraAdminChatIds: string[];
  updatedAt?: string;
}

export interface LeadMagnetPrivateSettings {
  freebieDriveUrl: string;
  freebieTitle: string;
  emailSubject: string;
  updatedAt?: string;
}

export interface FlashSaleBackupDoc {
  items: Array<{ id: string; slug: string; price: number; regular_price: number }>;
  createdAt: string;
}

export interface OrderBumpPrivateLinksDoc {
  links: Record<string, string>;
  updatedAt?: string;
}

export interface TrackingSecretsDoc {
  capiToken: string;
  updatedAt?: string;
}

export interface DynamicTrackingConfig {
  enabled: boolean;
  pixel_id: string;
  test_event_code: string;
  ga4_measurement_id: string;
  track_pageviews: boolean;
  track_view_content: boolean;
  track_add_to_cart: boolean;
  track_initiate_checkout: boolean;
  track_purchase: boolean;
  updated_at?: string;
}

export interface StoreLeadRecord {
  id: string;
  email: string;
  phone?: string;
  name?: string;
  source: string;
  pagePath?: string;
  createdAt: string;
}

export interface AdSpendLogRecord {
  id: string;
  dateIst: string;
  platform: string;
  campaign: string;
  amountInr: number;
  notes?: string;
  createdAt: string;
}

export interface InfluencerCodeRecord {
  id: string;
  creatorName: string;
  handle: string;
  code: string;
  discountType: 'percent' | 'fixed_cart';
  discountAmount: number;
  commissionPercent: number;
  payoutInfo: string;
  active: boolean;
  createdAt: string;
}

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { value: any; expiresAt: number }>();

function getCache<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

function setCache(key: string, value: any): void {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function invalidateGrowthSuiteCache(prefix?: string): void {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const k of cache.keys()) {
    if (k.startsWith(prefix)) cache.delete(k);
  }
}

// ---------- Encrypted Private Fallback Store (AES-256-GCM, Server-Only via getBuiltinModule) ----------
function getNodeModule(name: 'fs' | 'path' | 'crypto'): any | null {
  if (typeof window !== 'undefined') return null;
  try {
    const proc = process as any;
    if (typeof proc.getBuiltinModule === 'function') {
      return proc.getBuiltinModule(name) || null;
    }
  } catch {}
  return null;
}

function getVaultFilePath(): string | null {
  const fsMod = getNodeModule('fs');
  const pathMod = getNodeModule('path');
  if (!fsMod || !pathMod) return null;
  const preferredDir = pathMod.join(process.cwd(), '.data');
  try {
    if (!fsMod.existsSync(preferredDir)) fsMod.mkdirSync(preferredDir, { recursive: true });
    return pathMod.join(preferredDir, 'growth-private.enc.json');
  } catch {
    return '/tmp/vaultzet-growth-private.enc.json';
  }
}

function getVaultKey(): Buffer | null {
  const cryptoMod = getNodeModule('crypto');
  if (!cryptoMod) return null;
  const seed = [
    process.env.ADMIN_KEY,
    process.env.ADMIN_SECRET,
    process.env.ADMIN_API_KEY,
    process.env.ADMIN_PASSWORD,
    process.env.CASHFREE_SECRET_KEY,
  ]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean)
    .join('|');
  const g = globalThis as typeof globalThis & { __vzVaultEphemeralSeed?: string };
  if (!seed && !g.__vzVaultEphemeralSeed) {
    g.__vzVaultEphemeralSeed = cryptoMod.randomBytes(32).toString('hex');
  }
  return cryptoMod
    .createHash('sha256')
    .update(`vaultzet-private-vault-v1:${seed || g.__vzVaultEphemeralSeed}`)
    .digest()
    .subarray(0, 32);
}

function readLocalVault(): Record<string, any> {
  try {
    const fsMod = getNodeModule('fs');
    const cryptoMod = getNodeModule('crypto');
    const filePath = getVaultFilePath();
    const key = getVaultKey();
    if (!fsMod || !cryptoMod || !filePath || !key) return {};
    if (!fsMod.existsSync(filePath)) return {};
    const raw = JSON.parse(fsMod.readFileSync(filePath, 'utf8'));
    if (!raw?.iv || !raw?.tag || !raw?.data) return {};
    const decipher = cryptoMod.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(raw.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(raw.tag, 'base64'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(raw.data, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(dec.toString('utf8'));
  } catch {
    return {};
  }
}

function writeLocalVault(data: Record<string, any>): void {
  try {
    const fsMod = getNodeModule('fs');
    const cryptoMod = getNodeModule('crypto');
    const filePath = getVaultFilePath();
    const key = getVaultKey();
    if (!fsMod || !cryptoMod || !filePath || !key) return;
    const iv = cryptoMod.randomBytes(12);
    const cipher = cryptoMod.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([
      cipher.update(Buffer.from(JSON.stringify(data), 'utf8')),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    fsMod.writeFileSync(
      filePath,
      JSON.stringify({
        iv: iv.toString('base64'),
        tag: tag.toString('base64'),
        data: enc.toString('base64'),
      }),
      { mode: 0o600 }
    );
  } catch {
    // Non-fatal on read-only serverless FS; in-memory cache still holds value during warm instance
  }
}

async function readPrivateDoc<T>(docId: string, fallback: T): Promise<T> {
  const cacheKey = `priv:${docId}`;
  const cached = getCache<T>(cacheKey);
  if (cached !== undefined) return cached;

  if (db) {
    try {
      const snap = await getDoc(doc(db as Firestore, 'growth_private', docId));
      if (snap.exists()) {
        const val = { ...fallback, ...(snap.data() as any) } as T;
        setCache(cacheKey, val);
        return val;
      }
    } catch {
      // Fallback to encrypted local vault when rules block unauthenticated server SDK
    }
  }

  const vault = readLocalVault();
  const localVal = vault[`growth_private/${docId}`];
  const resolved = localVal ? ({ ...fallback, ...localVal } as T) : fallback;
  setCache(cacheKey, resolved);
  return resolved;
}

async function writePrivateDoc<T extends Record<string, any>>(docId: string, data: T): Promise<void> {
  const payload = { ...data, updatedAt: new Date().toISOString() };
  let wroteRemote = false;

  if (db) {
    try {
      await setDoc(doc(db as Firestore, 'growth_private', docId), payload, { merge: true });
      wroteRemote = true;
    } catch {
      wroteRemote = false;
    }
  }

  if (!wroteRemote) {
    const vault = readLocalVault();
    vault[`growth_private/${docId}`] = {
      ...(vault[`growth_private/${docId}`] || {}),
      ...payload,
    };
    writeLocalVault(vault);
  }

  setCache(`priv:${docId}`, payload);
}

async function readPublicSettingDoc<T>(docId: string, fallback: T): Promise<T> {
  const cacheKey = `pub:${docId}`;
  const cached = getCache<T>(cacheKey);
  if (cached !== undefined) return cached;

  if (db) {
    try {
      const snap = await getDoc(doc(db as Firestore, 'store_settings', docId));
      if (snap.exists()) {
        const val = { ...fallback, ...(snap.data() as any) } as T;
        setCache(cacheKey, val);
        return val;
      }
    } catch {
      // fall through
    }
  }

  const vault = readLocalVault();
  const localVal = vault[`store_settings/${docId}`];
  const resolved = localVal ? ({ ...fallback, ...localVal } as T) : fallback;
  setCache(cacheKey, resolved);
  return resolved;
}

async function writePublicSettingDoc<T extends Record<string, any>>(
  docId: string,
  data: T
): Promise<void> {
  const payload = { ...data, updatedAt: new Date().toISOString() };
  let wroteRemote = false;

  if (db) {
    try {
      await setDoc(doc(db as Firestore, 'store_settings', docId), payload, { merge: true });
      wroteRemote = true;
    } catch {
      wroteRemote = false;
    }
  }

  if (!wroteRemote) {
    const vault = readLocalVault();
    vault[`store_settings/${docId}`] = {
      ...(vault[`store_settings/${docId}`] || {}),
      ...payload,
    };
    writeLocalVault(vault);
  }

  setCache(`pub:${docId}`, payload);
}

// ---------- Public Settings Helpers ----------
export async function getPublicGrowthOffers(): Promise<PublicGrowthOffersConfig> {
  const raw = await readPublicSettingDoc<PublicGrowthOffersConfig>(
    'growth_offers',
    DEFAULT_PUBLIC_GROWTH_OFFERS
  );
  return sanitizePublicGrowthConfig(raw);
}

export async function savePublicGrowthOffers(
  next: PublicGrowthOffersConfig
): Promise<PublicGrowthOffersConfig> {
  const sanitized = sanitizePublicGrowthConfig(next);
  await writePublicSettingDoc('growth_offers', sanitized);
  invalidateGrowthSuiteCache('pub:growth_offers');
  return sanitized;
}

export async function getLegalFaqContent(): Promise<LegalFaqContentConfig> {
  return readPublicSettingDoc<LegalFaqContentConfig>(
    'legal_faq_content',
    DEFAULT_LEGAL_FAQ_CONTENT
  );
}

export async function saveLegalFaqContent(
  next: LegalFaqContentConfig
): Promise<LegalFaqContentConfig> {
  const payload: LegalFaqContentConfig = {
    faqs: Array.isArray(next.faqs) ? next.faqs.slice(0, 100) : [],
    privacyOverride: String(next.privacyOverride || '').slice(0, 30000),
    refundOverride: String(next.refundOverride || '').slice(0, 30000),
    termsOverride: String(next.termsOverride || '').slice(0, 30000),
    updatedAt: new Date().toISOString(),
  };
  await writePublicSettingDoc('legal_faq_content', payload);
  invalidateGrowthSuiteCache('pub:legal_faq_content');
  return payload;
}

export async function getSeoVerificationConfig(): Promise<SeoVerificationConfig> {
  return readPublicSettingDoc<SeoVerificationConfig>('seo_verification', {
    google: '',
    bing: '',
  });
}

export async function saveSeoVerificationConfig(
  next: SeoVerificationConfig
): Promise<SeoVerificationConfig> {
  const payload: SeoVerificationConfig = {
    google: String(next.google || '').trim().slice(0, 180),
    bing: String(next.bing || '').trim().slice(0, 180),
    updatedAt: new Date().toISOString(),
  };
  await writePublicSettingDoc('seo_verification', payload);
  invalidateGrowthSuiteCache('pub:seo_verification');
  return payload;
}

const DEFAULT_TRACKING_CONFIG: DynamicTrackingConfig = {
  enabled: true,
  pixel_id: (process.env.NEXT_PUBLIC_META_PIXEL_ID || '1715650960276913').trim(),
  test_event_code: '',
  ga4_measurement_id: (process.env.NEXT_PUBLIC_GA4_ID || 'G-7RMXL2RZ4J').trim(),
  track_pageviews: true,
  track_view_content: true,
  track_add_to_cart: true,
  track_initiate_checkout: true,
  track_purchase: true,
};

export async function getDynamicTrackingConfig(): Promise<DynamicTrackingConfig> {
  const raw = await readPublicSettingDoc<any>('meta_pixel', DEFAULT_TRACKING_CONFIG);
  return {
    enabled: raw.enabled !== false,
    pixel_id: String(raw.pixel_id || raw.meta_pixel_id || DEFAULT_TRACKING_CONFIG.pixel_id).trim(),
    test_event_code: String(raw.test_event_code || '').trim(),
    ga4_measurement_id: String(
      raw.ga4_measurement_id || DEFAULT_TRACKING_CONFIG.ga4_measurement_id
    ).trim(),
    track_pageviews: raw.track_pageviews !== false,
    track_view_content: raw.track_view_content !== false,
    track_add_to_cart: raw.track_add_to_cart !== false,
    track_initiate_checkout: raw.track_initiate_checkout !== false,
    track_purchase: raw.track_purchase !== false,
    updated_at: raw.updated_at || raw.updatedAt,
  };
}

export async function saveDynamicTrackingConfig(
  next: Partial<DynamicTrackingConfig> & { capi_token?: string }
): Promise<DynamicTrackingConfig> {
  const current = await getDynamicTrackingConfig();
  const payload: DynamicTrackingConfig = {
    enabled: next.enabled ?? current.enabled,
    pixel_id: String(next.pixel_id ?? current.pixel_id).replace(/\D/g, '').slice(0, 32),
    test_event_code: String(next.test_event_code ?? current.test_event_code).trim().slice(0, 64),
    ga4_measurement_id: String(next.ga4_measurement_id ?? current.ga4_measurement_id)
      .trim()
      .toUpperCase()
      .slice(0, 32),
    track_pageviews: next.track_pageviews ?? current.track_pageviews,
    track_view_content: next.track_view_content ?? current.track_view_content,
    track_add_to_cart: next.track_add_to_cart ?? current.track_add_to_cart,
    track_initiate_checkout: next.track_initiate_checkout ?? current.track_initiate_checkout,
    track_purchase: next.track_purchase ?? current.track_purchase,
    updated_at: new Date().toISOString(),
  };

  await writePublicSettingDoc('meta_pixel', payload);

  if (typeof next.capi_token === 'string' && !next.capi_token.includes('••')) {
    await writePrivateDoc<TrackingSecretsDoc>('tracking_secrets', {
      capiToken: next.capi_token.trim(),
    });
  }

  invalidateGrowthSuiteCache('pub:meta_pixel');
  invalidateGrowthSuiteCache('priv:tracking_secrets');
  return payload;
}

export async function getTrackingCapiToken(): Promise<string> {
  const priv = await readPrivateDoc<TrackingSecretsDoc>('tracking_secrets', { capiToken: '' });
  if (priv.capiToken) return priv.capiToken.trim();

  const envToken = (
    process.env.META_CAPI_ACCESS_TOKEN ||
    process.env.META_ACCESS_TOKEN ||
    process.env.FACEBOOK_CONVERSIONS_API_TOKEN ||
    process.env.FB_CAPI_TOKEN ||
    ''
  ).trim();
  if (envToken) return envToken;

  // Backward-compatibility check in store_settings/meta_pixel
  if (db) {
    try {
      const snap = await getDoc(doc(db as Firestore, 'store_settings', 'meta_pixel'));
      if (snap.exists()) {
        const data = snap.data();
        const legacy = String(data?.capi_token || data?.access_token || '').trim();
        if (legacy) return legacy;
      }
    } catch {}
  }
  return '';
}

// ---------- Private Server-Only Helpers ----------
export async function getOrderBumpPrivateLinks(): Promise<Record<string, string>> {
  const docData = await readPrivateDoc<OrderBumpPrivateLinksDoc>('order_bumps_links', {
    links: {},
  });
  return docData.links && typeof docData.links === 'object' ? docData.links : {};
}

export async function saveOrderBumpPrivateLinks(links: Record<string, string>): Promise<void> {
  await writePrivateDoc<OrderBumpPrivateLinksDoc>('order_bumps_links', { links });
  invalidateGrowthSuiteCache('priv:order_bumps_links');
}

export async function getLeadMagnetPrivateSettings(): Promise<LeadMagnetPrivateSettings> {
  return readPrivateDoc<LeadMagnetPrivateSettings>('lead_magnet', {
    freebieDriveUrl: '',
    freebieTitle: 'Vaultzet 25 FREE Viral Reels Pack',
    emailSubject: 'Here is your FREE Vaultzet Reels Starter Pack!',
  });
}

export async function saveLeadMagnetPrivateSettings(
  next: LeadMagnetPrivateSettings
): Promise<LeadMagnetPrivateSettings> {
  const payload: LeadMagnetPrivateSettings = {
    freebieDriveUrl: String(next.freebieDriveUrl || '').trim(),
    freebieTitle: String(next.freebieTitle || 'Vaultzet Free Starter Pack').trim().slice(0, 120),
    emailSubject: String(next.emailSubject || 'Your FREE Vaultzet Starter Pack').trim().slice(0, 160),
    updatedAt: new Date().toISOString(),
  };
  await writePrivateDoc('lead_magnet', payload);
  invalidateGrowthSuiteCache('priv:lead_magnet');
  return payload;
}

export async function getFlashSaleBackup(): Promise<FlashSaleBackupDoc | null> {
  const docData = await readPrivateDoc<FlashSaleBackupDoc | { items: [] }>('flash_sale_backup', {
    items: [],
  });
  if (!docData || !Array.isArray(docData.items) || docData.items.length === 0) return null;
  return docData as FlashSaleBackupDoc;
}

export async function saveFlashSaleBackup(backup: FlashSaleBackupDoc | null): Promise<void> {
  await writePrivateDoc('flash_sale_backup', {
    items: backup?.items || [],
    createdAt: backup?.createdAt || '',
  });
  invalidateGrowthSuiteCache('priv:flash_sale_backup');
}

export async function getEmailTemplateConfig(): Promise<EmailTemplateConfig> {
  return readPrivateDoc<EmailTemplateConfig>('email_templates', DEFAULT_EMAIL_TEMPLATE_CONFIG);
}

export async function saveEmailTemplateConfig(
  next: Partial<EmailTemplateConfig>
): Promise<EmailTemplateConfig> {
  const current = await getEmailTemplateConfig();
  const merged: EmailTemplateConfig = {
    ...DEFAULT_EMAIL_TEMPLATE_CONFIG,
    ...current,
    ...next,
    updatedAt: new Date().toISOString(),
  };
  await writePrivateDoc('email_templates', merged);
  invalidateGrowthSuiteCache('priv:email_templates');
  return merged;
}

export async function getGstSettings(): Promise<GstInvoiceSettings> {
  return readPrivateDoc<GstInvoiceSettings>('gst_settings', DEFAULT_GST_SETTINGS);
}

export async function saveGstSettings(
  next: Partial<GstInvoiceSettings>
): Promise<GstInvoiceSettings> {
  const current = await getGstSettings();
  const merged: GstInvoiceSettings = {
    businessName: String(next.businessName ?? current.businessName).trim().slice(0, 140),
    gstin: String(next.gstin ?? current.gstin).trim().toUpperCase().slice(0, 20),
    address: String(next.address ?? current.address).trim().slice(0, 300),
    stateCode: String(next.stateCode ?? current.stateCode).trim().slice(0, 12),
    gstRatePercent: Math.min(28, Math.max(0, Number(next.gstRatePercent ?? current.gstRatePercent))),
    invoicePrefix: String(next.invoicePrefix ?? current.invoicePrefix).trim().toUpperCase().slice(0, 12) || 'VZ',
    showTaxBreakdown: Boolean(next.showTaxBreakdown ?? current.showTaxBreakdown),
    updatedAt: new Date().toISOString(),
  };
  await writePrivateDoc('gst_settings', merged);
  invalidateGrowthSuiteCache('priv:gst_settings');
  return merged;
}

export async function getAdminSecuritySettings(): Promise<AdminSecuritySettings> {
  return readPrivateDoc<AdminSecuritySettings>('admin_security', {
    otpEnabled: false,
    otpRecipientEmail: '',
  });
}

export async function saveAdminSecuritySettings(
  next: Partial<AdminSecuritySettings>
): Promise<AdminSecuritySettings> {
  const current = await getAdminSecuritySettings();
  const merged: AdminSecuritySettings = {
    otpEnabled: Boolean(next.otpEnabled ?? current.otpEnabled),
    otpRecipientEmail: String(next.otpRecipientEmail ?? current.otpRecipientEmail)
      .trim()
      .toLowerCase()
      .slice(0, 160),
    updatedAt: new Date().toISOString(),
  };
  await writePrivateDoc('admin_security', merged);
  invalidateGrowthSuiteCache('priv:admin_security');
  return merged;
}

export async function getTelegramExtraSettings(): Promise<TelegramExtraSettings> {
  return readPrivateDoc<TelegramExtraSettings>('telegram_settings', {
    extraAdminChatIds: [],
  });
}

export async function saveTelegramExtraSettings(
  extraAdminChatIds: string[]
): Promise<TelegramExtraSettings> {
  const cleaned = Array.from(
    new Set(
      extraAdminChatIds
        .map((id) => String(id || '').trim())
        .filter((id) => /^-?\d{5,18}$/.test(id))
    )
  ).slice(0, 20);
  const payload: TelegramExtraSettings = {
    extraAdminChatIds: cleaned,
    updatedAt: new Date().toISOString(),
  };
  await writePrivateDoc('telegram_settings', payload);
  invalidateGrowthSuiteCache('priv:telegram_settings');
  return payload;
}

// ---------- Operational Collections (Firestore + Local Vault Fallback) ----------
async function listCollection<T extends { id: string }>(colName: string): Promise<T[]> {
  if (db) {
    try {
      const snap = await getDocs(collection(db as Firestore, colName));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as T));
    } catch {
      // Fallback below
    }
  }
  const vault = readLocalVault();
  const arr = vault[`col/${colName}`];
  return Array.isArray(arr) ? (arr as T[]) : [];
}

async function upsertCollectionDoc<T extends { id: string }>(
  colName: string,
  item: T
): Promise<T> {
  if (db) {
    try {
      await setDoc(doc(db as Firestore, colName, item.id), item, { merge: true });
      return item;
    } catch {
      // Fallback below
    }
  }
  const vault = readLocalVault();
  const arr: T[] = Array.isArray(vault[`col/${colName}`]) ? vault[`col/${colName}`] : [];
  const idx = arr.findIndex((x) => x.id === item.id);
  if (idx >= 0) arr[idx] = { ...arr[idx], ...item };
  else arr.unshift(item);
  vault[`col/${colName}`] = arr;
  writeLocalVault(vault);
  return item;
}

async function removeCollectionDoc(colName: string, id: string): Promise<void> {
  if (db) {
    try {
      await deleteDoc(doc(db as Firestore, colName, id));
      return;
    } catch {
      // Fallback below
    }
  }
  const vault = readLocalVault();
  const arr: any[] = Array.isArray(vault[`col/${colName}`]) ? vault[`col/${colName}`] : [];
  vault[`col/${colName}`] = arr.filter((x) => x.id !== id);
  writeLocalVault(vault);
}

export const listStoreLeads = () => listCollection<StoreLeadRecord>('store_leads');
export const saveStoreLead = (lead: StoreLeadRecord) => upsertCollectionDoc('store_leads', lead);
export const deleteStoreLead = (id: string) => removeCollectionDoc('store_leads', id);

export const listAdSpendLogs = () => listCollection<AdSpendLogRecord>('ad_spend_logs');
export const saveAdSpendLog = (log: AdSpendLogRecord) => upsertCollectionDoc('ad_spend_logs', log);
export const deleteAdSpendLog = (id: string) => removeCollectionDoc('ad_spend_logs', id);

export const listInfluencerCodes = () => listCollection<InfluencerCodeRecord>('influencer_codes');
export const saveInfluencerCode = (inf: InfluencerCodeRecord) =>
  upsertCollectionDoc('influencer_codes', inf);
export const deleteInfluencerCode = (id: string) => removeCollectionDoc('influencer_codes', id);

export const listCustomBlogPosts = () => listCollection<CustomBlogPost>('blog_posts');
export const saveCustomBlogPost = (post: CustomBlogPost) => upsertCollectionDoc('blog_posts', post);
export const deleteCustomBlogPost = (id: string) => removeCollectionDoc('blog_posts', id);

export const listUrlRedirects = () => listCollection<UrlRedirectRule>('url_redirects');
export const saveUrlRedirect = (rule: UrlRedirectRule) => upsertCollectionDoc('url_redirects', rule);
export const deleteUrlRedirect = (id: string) => removeCollectionDoc('url_redirects', id);

export async function incrementRedirectHit(rule: UrlRedirectRule): Promise<void> {
  const nextHits = (Number(rule.hits) || 0) + 1;
  if (db) {
    try {
      await updateDoc(doc(db as Firestore, 'url_redirects', rule.id), { hits: nextHits });
      return;
    } catch {}
  }
  await upsertCollectionDoc('url_redirects', { ...rule, hits: nextHits });
}
