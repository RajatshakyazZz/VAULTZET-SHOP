import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  type Firestore,
} from 'firebase/firestore';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { db } from '@/lib/firebase';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import { isKidsSheetIdentifier } from '@/lib/kidsSheet';
import {
  cancelScheduledResendEmail,
  isSmtpPrimaryEmail,
  sendTransactionalEmail,
} from '@/lib/orderEmailDelivery';

export const RECOVERY_DELAY_MS = 5 * 60 * 1000; // 5 minutes
const DUPLICATE_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours per email + product
const STORE_BASE_URL = 'https://www.vaultzet.shop';
const SUPPORT_EMAIL = 'support@vaultzet.shop';
const SUPPORT_WHATSAPP_NUMBER = '917895317940';
const AUDIT_MODULE = 'AbandonedRecovery';
const AUDIT_ADMIN_EMAIL = 'recovery@vaultzet.shop';
// Backfill only pending/failed orders created after rollout (~2026-12-04T15:05:00Z = 1796396700000)
const ROLLOUT_FLOOR_MS = 1796396700000;

export type RecoveryTriggerReason =
  | 'lead_captured'
  | 'checkout_pending'
  | 'payment_failed'
  | 'payment_dropped';

export type RecoveryStatus =
  | 'scheduled'
  | 'processing'
  | 'sent'
  | 'converted'
  | 'skipped_duplicate'
  | 'skipped_invalid'
  | 'failed';

export type RecoveryDispatchMode = 'resend_scheduled' | 'queue_sweep';

export interface RecoveryOrderItem {
  id?: string;
  slug?: string;
  title: string;
  license?: 'personal' | 'reseller' | string;
  price?: number;
  isFreeBonus?: boolean;
}

export interface RecoveryOrderBump {
  id?: string;
  slug?: string;
  title: string;
  price?: number;
}

export interface ScheduleRecoveryInput {
  orderNumber?: string;
  customer: {
    fullName?: string;
    email: string;
    phone?: string;
  };
  items: RecoveryOrderItem[];
  orderBump?: RecoveryOrderBump | null;
  orderBumps?: RecoveryOrderBump[];
  totalAmount: number;
  triggerReason: RecoveryTriggerReason;
  failureReason?: string;
  sourceFunnel?: string;
  resellerSlug?: string;
  couponCode?: string;
  sourcePageUrl?: string;
  delayMs?: number;
}

export interface AbandonedRecoveryRecord {
  id: string;
  kind: 'abandoned_recovery';
  recoveryStatus: RecoveryStatus;
  status: string;
  mode: RecoveryDispatchMode;
  resendEmailId?: string | null;
  allResendIds?: string[];
  orderNumber: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: RecoveryOrderItem[];
  orderBump: RecoveryOrderBump | null;
  orderBumps: RecoveryOrderBump[];
  totalAmount: number;
  productKey: string;
  primaryProductTitle: string;
  productKind: 'kids-sheet' | 'ebook' | 'reels';
  checkoutUrl: string;
  productPageUrl: string;
  sourceFunnel: string;
  resellerSlug: string | null;
  couponCode: string | null;
  triggerReason: RecoveryTriggerReason;
  failureReason: string | null;
  createdAtMs: number;
  dueAtMs: number;
  sentAtMs?: number | null;
  sentAt?: string | null;
  convertedAt?: string | null;
  provider?: string | null;
  messageId?: string | null;
  error?: string | null;
  attemptCount?: number;
  updatedAt: string;
}

// Warm-instance in-memory guard to collapse back-to-back calls (e.g. form blur + instant Pay click)
const inMemoryScheduledGuard = new Map<string, { dueAtMs: number; rid?: string | null }>();

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeRecoverableEmail(raw: unknown): string {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean || clean.length < 5 || clean.length > 160) return '';
  if (clean.includes('entering email') || clean.endsWith('@example.com')) return '';
  const emailRegex = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
  if (!emailRegex.test(clean)) return '';
  const [localPart] = clean.split('@');
  const blockedLocals = new Set([
    'test', 'testing', 'abc', 'abcd', 'abcde', 'xyz', 'fake', 'demo', 'asdf', 'asdfg', 'qwerty', 'sample', 'example',
  ]);
  if (!localPart || localPart.length < 2 || blockedLocals.has(localPart)) return '';
  return clean;
}

export function normalizeIndianPhone(raw: unknown): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length > 10) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length > 10) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

function stableShortHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = ((h2 << 5) + h2 + ch) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function getIstDayKey(tsMs: number = Date.now()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(tsMs));
  } catch {
    return new Date(tsMs).toISOString().slice(0, 10);
  }
}

function sanitizeSafeStoreUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    const u = new URL(String(rawUrl).trim());
    if (!/^(https?:)$/i.test(u.protocol)) return '';
    if (!u.hostname.includes('vaultzet.shop') && !u.hostname.includes('localhost')) return '';
    const path = u.pathname || '/';
    if (
      path.startsWith('/checkout') ||
      path.startsWith('/ebook/checkout') ||
      path.startsWith('/order-success') ||
      path.startsWith('/ebook/success') ||
      path.startsWith('/admin')
    ) {
      return '';
    }
    const cleanParams = new URLSearchParams();
    u.searchParams.forEach((val, key) => {
      const k = key.toLowerCase();
      if (['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'r', 'coupon'].includes(k)) {
        cleanParams.set(key, val);
      }
    });
    const qs = cleanParams.toString();
    return `${STORE_BASE_URL}${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return '';
  }
}

function resolveCanonicalSlugForItem(item?: RecoveryOrderItem, sourceFunnel?: string): string {
  const rawSlug = String(item?.slug || '').trim().toLowerCase();
  const rawId = String(item?.id || '').trim().toLowerCase();
  const rawTitle = String(item?.title || '').trim().toLowerCase();

  if (sourceFunnel === 'ebook' || isEbookProductIdentifier(rawSlug) || isEbookProductIdentifier(rawId)) {
    return '100-non-negotiable-rules-for-men';
  }
  if (sourceFunnel === 'kids-sheet' || isKidsSheetIdentifier(rawSlug) || isKidsSheetIdentifier(rawId)) {
    return 'kids-sheet';
  }

  const matched = BUNDLE_PRODUCTS.find(
    (b) =>
      (rawSlug && b.slug.toLowerCase() === rawSlug) ||
      (rawId && (b.id.toLowerCase() === rawId || b.slug.toLowerCase() === rawId)) ||
      (rawTitle && b.title.toLowerCase() === rawTitle)
  );
  if (matched?.slug) return matched.slug;

  if (rawSlug && rawSlug !== 'bundle') return rawSlug;
  if (rawId && rawId !== 'bundle' && !rawId.startsWith('rb-')) return rawId;
  if (rawId && rawId !== 'bundle') return rawId;
  return '';
}

function detectProductKind(
  items: RecoveryOrderItem[],
  sourceFunnel?: string
): 'kids-sheet' | 'ebook' | 'reels' {
  if (
    sourceFunnel === 'kids-sheet' ||
    items.some(
      (i) =>
        isKidsSheetIdentifier(i?.id || i?.slug || i?.title) ||
        /kids.*sheet|worksheet/i.test(String(i?.title || ''))
    )
  ) {
    return 'kids-sheet';
  }
  if (
    sourceFunnel === 'ebook' ||
    items.some(
      (i) =>
        isEbookProductIdentifier(i?.id || i?.slug || i?.title) ||
        /non-negotiable rules|ebook/i.test(String(i?.title || ''))
    )
  ) {
    return 'ebook';
  }
  return 'reels';
}

function computeProductKey(
  items: RecoveryOrderItem[],
  sourceFunnel?: string,
  resellerSlug?: string
): string {
  if (resellerSlug) {
    return `reseller_${resellerSlug.trim().toLowerCase()}`;
  }
  const slugs = (items || [])
    .filter((i) => !i?.isFreeBonus)
    .map((i) => {
      const slug = resolveCanonicalSlugForItem(i, sourceFunnel);
      if (slug) return slug;
      return String(i?.title || 'bundle')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 48);
    })
    .filter(Boolean)
    .sort();

  const unique = Array.from(new Set(slugs));
  return unique.length > 0 ? unique.join('__') : sourceFunnel || 'store-bundle';
}

export function buildRecoveryUrls(input: {
  items: RecoveryOrderItem[];
  sourceFunnel?: string;
  resellerSlug?: string;
  couponCode?: string;
  sourcePageUrl?: string;
}): {
  checkoutUrl: string;
  productPageUrl: string;
  resolvedFunnel: string;
} {
  const paidItems = (input.items || []).filter((i) => !i?.isFreeBonus);
  const primary = paidItems[0] || input.items?.[0];
  const productKind = detectProductKind(paidItems.length > 0 ? paidItems : input.items || [], input.sourceFunnel);
  const couponQs = input.couponCode?.trim()
    ? `&coupon=${encodeURIComponent(input.couponCode.trim().toUpperCase())}`
    : '';
  const safeOriginPage = sanitizeSafeStoreUrl(input.sourcePageUrl);

  if (input.resellerSlug?.trim()) {
    const cleanReseller = encodeURIComponent(input.resellerSlug.trim());
    return {
      checkoutUrl: `${STORE_BASE_URL}/checkout?r=${cleanReseller}&mode=buynow${couponQs}`,
      productPageUrl: safeOriginPage || `${STORE_BASE_URL}/r/${cleanReseller}`,
      resolvedFunnel: 'reseller',
    };
  }

  if (productKind === 'ebook') {
    return {
      checkoutUrl: `${STORE_BASE_URL}/ebook/checkout`,
      productPageUrl: safeOriginPage || `${STORE_BASE_URL}/100-non-negotiable-rules-for-men`,
      resolvedFunnel: 'ebook',
    };
  }

  if (productKind === 'kids-sheet') {
    return {
      checkoutUrl: `${STORE_BASE_URL}/checkout?product=kids-sheet&mode=buynow&funnel=kids-sheet${couponQs}`,
      productPageUrl: `${STORE_BASE_URL}/kids-sheet`,
      resolvedFunnel: 'kids-sheet',
    };
  }

  const slug = resolveCanonicalSlugForItem(primary, input.sourceFunnel);
  const licenseQs = primary?.license === 'reseller' ? '&license=reseller' : '';

  if (slug) {
    return {
      checkoutUrl: `${STORE_BASE_URL}/checkout?product=${encodeURIComponent(slug)}&mode=buynow${licenseQs}${couponQs}`,
      productPageUrl: safeOriginPage || `${STORE_BASE_URL}/product/${encodeURIComponent(slug)}`,
      resolvedFunnel: 'store',
    };
  }

  const fallbackCouponQs = input.couponCode?.trim()
    ? `?coupon=${encodeURIComponent(input.couponCode.trim().toUpperCase())}`
    : '';

  return {
    checkoutUrl: `${STORE_BASE_URL}/checkout${fallbackCouponQs}`,
    productPageUrl: safeOriginPage || STORE_BASE_URL,
    resolvedFunnel: 'store',
  };
}

// =========================================================================
// Audit-Log Backed Durable Storage (Works on live vaultzet-5873e rules!)
// =========================================================================

function serializeCompactDetails(rec: AbandonedRecoveryRecord, extraErr?: string): string {
  const activeErr = extraErr || rec.error || null;
  const primaryBump =
    rec.orderBumps && rec.orderBumps.length > 0
      ? rec.orderBumps[0]
      : rec.orderBump || null;

  const basePayload: Record<string, any> = {
    k: rec.id,
    st: rec.recoveryStatus,
    md: rec.mode,
    rid: rec.resendEmailId || null,
    on: rec.orderNumber || null,
    em: rec.customerEmail,
    ph: rec.customerPhone || '',
    nm: (rec.customerName || 'Friend').slice(0, 40),
    pr: (rec.primaryProductTitle || 'VaultZet Bundle').slice(0, 68),
    pk: (rec.productKey || '').slice(0, 56),
    pkd: rec.productKind,
    amt: Math.round(Number(rec.totalAmount || 0)),
    cu: (rec.checkoutUrl || STORE_BASE_URL).slice(0, 140),
    pu: (rec.productPageUrl || STORE_BASE_URL).slice(0, 110),
    tr: rec.triggerReason,
    fr: rec.failureReason ? rec.failureReason.slice(0, 48) : null,
    bp: primaryBump
      ? { t: String(primaryBump.title || '').slice(0, 45), p: Math.round(Number(primaryBump.price || 0)) }
      : null,
    cAt: rec.createdAtMs,
    dAt: rec.dueAtMs,
    sAt: rec.sentAtMs || null,
    err: activeErr ? String(activeErr).slice(0, 75) : null,
  };

  let encoded = JSON.stringify(basePayload);
  if (encoded.length > 940) {
    delete basePayload.bp;
    basePayload.fr = null;
    basePayload.pr = String(basePayload.pr).slice(0, 42);
    encoded = JSON.stringify(basePayload);
  }
  if (encoded.length > 940) {
    delete basePayload.pu;
    delete basePayload.err;
    encoded = JSON.stringify(basePayload);
  }
  return encoded.slice(0, 990);
}

async function appendRecoveryAuditLog(
  action: string,
  rec: AbandonedRecoveryRecord,
  extraErr?: string
): Promise<boolean> {
  if (!db) return false;
  try {
    await addDoc(collection(db as Firestore, 'admin_audit_logs'), {
      adminEmail: AUDIT_ADMIN_EMAIL,
      action: action.slice(0, 90),
      module: AUDIT_MODULE,
      details: serializeCompactDetails(rec, extraErr),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err: any) {
    console.warn(`[AbandonedRecovery] admin_audit_logs write failed (${action}):`, err?.message || err);
    return false;
  }
}

const ACTION_PRIORITY: Record<string, number> = {
  RECOVERY_LINK_ORDER: 1,
  RECOVERY_SCHEDULED_QUEUE: 2,
  RECOVERY_SCHEDULED_RESEND: 3,
  RECOVERY_FAILED: 4,
  RECOVERY_SKIPPED: 5,
  RECOVERY_SENT: 6,
  RECOVERY_CONVERTED: 7,
};

async function loadRecoveryStateMap(): Promise<Map<string, AbandonedRecoveryRecord>> {
  const stateMap = new Map<string, AbandonedRecoveryRecord>();
  if (!db) return stateMap;

  try {
    const snap = await getDocs(
      query(collection(db as Firestore, 'admin_audit_logs'), where('module', '==', AUDIT_MODULE))
    );

    const parsedEvents: Array<{ tsMs: number; prio: number; action: string; p: Record<string, any> }> = [];
    for (const d of snap.docs) {
      const data = d.data() || {};
      if (typeof data.details !== 'string' || !data.details.startsWith('{')) continue;
      let p: Record<string, any>;
      try {
        p = JSON.parse(data.details);
      } catch {
        continue;
      }
      if (!p?.k || !p?.em) continue;
      const tsMs =
        typeof data.createdAt?.toMillis === 'function'
          ? data.createdAt.toMillis()
          : Number(p.sAt || p.cAt || 0);
      const action = String(data.action || '');
      parsedEvents.push({
        tsMs,
        prio: ACTION_PRIORITY[action] || 1,
        action,
        p,
      });
    }

    parsedEvents.sort((a, b) => (a.tsMs !== b.tsMs ? a.tsMs - b.tsMs : a.prio - b.prio));

    for (const ev of parsedEvents) {
      const p = ev.p;
      const key = String(p.k);
      const prev = stateMap.get(key);
      const ridSet = new Set<string>(prev?.allResendIds || []);
      if (p.rid && typeof p.rid === 'string') ridSet.add(p.rid);

      const status = (p.st || prev?.recoveryStatus || 'scheduled') as RecoveryStatus;
      const primaryTitle = String(p.pr || prev?.primaryProductTitle || 'VaultZet Bundle');
      const amt = Number(p.amt ?? prev?.totalAmount ?? 0);
      const bump = p.bp && p.bp.t ? { title: String(p.bp.t), price: Number(p.bp.p || 0) } : prev?.orderBump || null;
      const itemPrice = Math.max(0, amt - Number(bump?.price || 0));

      const merged: AbandonedRecoveryRecord = {
        id: key,
        kind: 'abandoned_recovery',
        recoveryStatus: status,
        status,
        mode: (p.md || prev?.mode || 'queue_sweep') as RecoveryDispatchMode,
        resendEmailId: p.rid || prev?.resendEmailId || null,
        allResendIds: Array.from(ridSet),
        orderNumber: p.on || prev?.orderNumber || null,
        customerName: String(p.nm || prev?.customerName || 'Friend'),
        customerEmail: String(p.em || prev?.customerEmail || ''),
        customerPhone: String(p.ph || prev?.customerPhone || ''),
        items:
          prev?.items && prev.items.length > 0
            ? prev.items
            : [{ title: primaryTitle, license: 'personal', price: itemPrice }],
        orderBump: bump,
        orderBumps: bump ? [bump] : [],
        totalAmount: amt,
        productKey: String(p.pk || prev?.productKey || ''),
        primaryProductTitle: primaryTitle,
        productKind: (p.pkd || prev?.productKind || 'reels') as 'kids-sheet' | 'ebook' | 'reels',
        checkoutUrl: String(p.cu || prev?.checkoutUrl || STORE_BASE_URL),
        productPageUrl: String(p.pu || prev?.productPageUrl || STORE_BASE_URL),
        sourceFunnel: prev?.sourceFunnel || (p.pkd === 'kids-sheet' ? 'kids-sheet' : p.pkd === 'ebook' ? 'ebook' : 'store'),
        resellerSlug: prev?.resellerSlug || null,
        couponCode: prev?.couponCode || null,
        triggerReason: (p.tr || prev?.triggerReason || 'lead_captured') as RecoveryTriggerReason,
        failureReason: p.fr || prev?.failureReason || null,
        createdAtMs: prev?.createdAtMs ? Math.min(prev.createdAtMs, Number(p.cAt || prev.createdAtMs)) : Number(p.cAt || ev.tsMs || Date.now()),
        dueAtMs: prev?.dueAtMs && status === 'scheduled' ? Math.min(prev.dueAtMs, Number(p.dAt || prev.dueAtMs)) : Number(p.dAt || prev?.dueAtMs || Date.now()),
        sentAtMs: p.sAt ? Number(p.sAt) : prev?.sentAtMs || null,
        sentAt: p.sAt ? new Date(Number(p.sAt)).toISOString() : prev?.sentAt || null,
        convertedAt: status === 'converted' ? new Date(ev.tsMs || Date.now()).toISOString() : prev?.convertedAt || null,
        provider: (p.md === 'resend_scheduled' || p.rid) ? 'resend' : prev?.provider || null,
        messageId: p.rid || prev?.messageId || null,
        error: p.err || null,
        attemptCount: prev?.attemptCount || 0,
        updatedAt: new Date(ev.tsMs || Date.now()).toISOString(),
      };

      stateMap.set(key, merged);
    }
  } catch (err) {
    console.warn('[AbandonedRecovery] Could not read audit recovery state:', err);
  }

  return stateMap;
}

function getOrderTimestampMs(orderData: Record<string, any>): number {
  if (typeof orderData?.createdAt?.toMillis === 'function') {
    return orderData.createdAt.toMillis();
  }
  if (orderData?.timestampIso) {
    const parsed = new Date(String(orderData.timestampIso)).getTime();
    if (!isNaN(parsed)) return parsed;
  }
  return 0;
}

async function hasCustomerAlreadyPurchased(rec: {
  orderNumber?: string | null;
  customerEmail?: string;
  customerPhone?: string;
  productKey?: string;
  createdAtMs: number;
}): Promise<boolean> {
  if (!db) return false;
  const firestoreDb = db as Firestore;
  const windowFloorMs = rec.createdAtMs - 15 * 60 * 1000;

  try {
    if (rec.orderNumber) {
      const directSnap = await getDoc(doc(firestoreDb, 'orders', rec.orderNumber));
      if (directSnap.exists() && String(directSnap.data()?.status || '').toLowerCase() === 'completed') {
        return true;
      }
    }

    if (rec.customerEmail) {
      const emailSnap = await getDocs(
        query(collection(firestoreDb, 'orders'), where('customer.email', '==', rec.customerEmail))
      );
      for (const orderDoc of emailSnap.docs) {
        const od = orderDoc.data() || {};
        if (String(od.status || '').toLowerCase() !== 'completed') continue;
        const orderTs = getOrderTimestampMs(od);
        const orderKey = computeProductKey(
          Array.isArray(od.items) ? od.items : [],
          od.source_funnel,
          od.reseller_slug
        );
        if (orderTs >= windowFloorMs || (rec.productKey && orderKey === rec.productKey)) {
          return true;
        }
      }
    }

    const phone10 = normalizeIndianPhone(rec.customerPhone);
    if (phone10.length === 10) {
      const phoneSnap = await getDocs(
        query(collection(firestoreDb, 'orders'), where('customer.phone', '==', phone10))
      );
      for (const orderDoc of phoneSnap.docs) {
        const od = orderDoc.data() || {};
        if (String(od.status || '').toLowerCase() !== 'completed') continue;
        const orderTs = getOrderTimestampMs(od);
        if (orderTs >= windowFloorMs) {
          return true;
        }
      }
    }
  } catch (err) {
    console.warn('[AbandonedRecovery] Purchase check warning:', err);
  }

  return false;
}

export function buildRecoveryEmailSubject(rec: AbandonedRecoveryRecord): string {
  const shortTitle =
    rec.primaryProductTitle.length > 42
      ? `${rec.primaryProductTitle.slice(0, 39)}...`
      : rec.primaryProductTitle;
  const priceLabel = `₹${Math.round(rec.totalAmount)}`;

  if (rec.triggerReason === 'payment_failed' || rec.triggerReason === 'payment_dropped') {
    return `⚠️ Payment incomplete? Complete ${shortTitle} (${priceLabel}) in 10 sec`;
  }
  return `⏳ Waiting in your cart: ${shortTitle} (${priceLabel}) — Instant Access`;
}

export function generateAbandonedRecoveryEmailHtml(rec: AbandonedRecoveryRecord): string {
  const firstName = escapeHtml(
    rec.customerName && rec.customerName !== 'Friend' && rec.customerName !== 'Checkout Visitor'
      ? rec.customerName.split(/\s+/)[0]
      : 'There'
  );
  const priceStr = `₹${Math.round(rec.totalAmount).toLocaleString('en-IN')}`;
  const productTitleSafe = escapeHtml(rec.primaryProductTitle);
  const checkoutUrlSafe = escapeHtml(rec.checkoutUrl || STORE_BASE_URL);
  const productPageUrlSafe = escapeHtml(rec.productPageUrl || rec.checkoutUrl || STORE_BASE_URL);

  const isFailedPayment =
    rec.triggerReason === 'payment_failed' || rec.triggerReason === 'payment_dropped';

  const heroBadge = isFailedPayment
    ? '⚠️ PAYMENT DID NOT COMPLETE'
    : '⏳ INSTANT ACCESS RESERVED';
  const heroHeading = isFailedPayment
    ? 'Finish Your Order in 10 Seconds'
    : 'Your Bundle Is Ready To Unlock!';
  const heroSub = isFailedPayment
    ? 'No money was deducted on an incomplete attempt — your direct checkout link is ready below.'
    : 'You left just one click away from instant lifetime Google Drive delivery.';

  const leadParagraph = isFailedPayment
    ? `We noticed your recent payment attempt for <strong>${productTitleSafe}</strong> did not complete${
        rec.failureReason ? ` (${escapeHtml(rec.failureReason)})` : ''
      }. Don&apos;t worry — your order summary is saved so you don&apos;t have to fill everything again.`
    : `You recently started unlocking <strong>${productTitleSafe}</strong> on VaultZet Store, and we saved your direct buying link before the current offer expires.`;

  const valueBulletPoints =
    rec.productKind === 'kids-sheet'
      ? [
          'Instant Lifetime Google Drive PDF Folder (Playgroup to Class 1 / Ages 2–7)',
          'Print cleanly from any phone or home printer — zero watermark',
          '10-second secure UPI / GPay / PhonePe / Card checkout',
        ]
      : rec.productKind === 'ebook'
        ? [
            'Instant Google Drive Delivery — Hindi PDF + English PDF Included',
            'Clean mobile-friendly reading format for lifetime access',
            'Takes less than 10 seconds with UPI / GPay / PhonePe',
          ]
        : [
            'Instant Lifetime Google Drive Link right on screen + inbox',
            '100% HD Watermark-Free Ready-to-Post Files',
            '10-second fast UPI / GPay / PhonePe / Card payment',
          ];

  const itemsListHtml = rec.items
    .filter((i) => !i.isFreeBonus)
    .map(
      (it) => `
      <tr>
        <td style="padding: 8px 0; border-bottom: 1px dashed #1e293b; font-size: 13px; color: #e2e8f0; font-weight: 600;">
          ✓ ${escapeHtml(it.title)}
          <span style="display: inline-block; margin-left: 6px; font-size: 10px; font-weight: 700; color: #38bdf8; text-transform: uppercase;">${escapeHtml(
            it.license || 'personal'
          )}</span>
        </td>
        <td align="right" style="padding: 8px 0; border-bottom: 1px dashed #1e293b; font-size: 13px; color: #ffffff; font-weight: 800;">
          ₹${Math.round(Number(it.price || 0))}
        </td>
      </tr>
    `
    )
    .join('');

  const bumpsHtml = (rec.orderBumps?.length ? rec.orderBumps : rec.orderBump ? [rec.orderBump] : [])
    .map(
      (b) => `
      <tr>
        <td style="padding: 8px 0; border-bottom: 1px dashed #1e293b; font-size: 13px; color: #fcd34d; font-weight: 600;">
          🎁 Add-On: ${escapeHtml(b.title)}
        </td>
        <td align="right" style="padding: 8px 0; border-bottom: 1px dashed #1e293b; font-size: 13px; color: #fde68a; font-weight: 800;">
          ₹${Math.round(Number(b.price || 0))}
        </td>
      </tr>
    `
    )
    .join('');

  const waHelpMsg = `Hi VaultZet Team! Need quick help completing my order (${rec.primaryProductTitle} - ${priceStr}${
    rec.orderNumber ? ` | Ref #${rec.orderNumber}` : ''
  }).`;
  const waHelpUrl = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(waHelpMsg)}`;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(buildRecoveryEmailSubject(rec))}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #060913; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f8fafc; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #060913; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #0c1222; border: 1px solid #1e293b; border-radius: 18px; overflow: hidden; box-shadow: 0 18px 44px rgba(0,0,0,0.65);">
          <tr>
            <td style="background: linear-gradient(135deg, #1e1b4b 0%, #0f172a 55%, #3b0764 100%); padding: 32px 24px; text-align: center; border-bottom: 1px solid #1e293b;">
              <div style="display: inline-block; background-color: rgba(225, 29, 72, 0.16); border: 1px solid rgba(251, 113, 133, 0.45); padding: 5px 14px; border-radius: 999px; margin-bottom: 12px;">
                <span style="font-size: 11px; font-weight: 800; color: #fda4af; letter-spacing: 1px;">
                  ${heroBadge}
                </span>
              </div>
              <h1 style="margin: 0; font-size: 25px; font-weight: 900; color: #ffffff; letter-spacing: -0.4px; line-height: 1.25;">
                ${heroHeading}
              </h1>
              <p style="margin: 10px 0 0 0; font-size: 13px; color: #cbd5e1; line-height: 1.5;">
                ${heroSub}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 26px 22px;">
              <p style="margin: 0 0 12px 0; font-size: 16px; font-weight: 700; color: #ffffff;">
                Hi ${firstName}, 👋
              </p>
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.65; color: #cbd5e1;">
                ${leadParagraph}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 22px;">
                <tr>
                  <td align="center" style="border-radius: 12px; background: linear-gradient(90deg, #e11d48 0%, #be123c 100%); box-shadow: 0 8px 22px rgba(225, 29, 72, 0.4);">
                    <a href="${checkoutUrlSafe}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 16px; font-weight: 900; color: #ffffff; text-decoration: none; padding: 16px 20px; border-radius: 12px; text-align: center;">
                      ⚡ Complete My Order Now (${priceStr}) &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #111827; border: 1px solid #1e293b; border-radius: 14px; margin-bottom: 20px;">
                <tr>
                  <td style="padding: 18px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.7px; padding-bottom: 10px;">
                          Your Saved Selection ${rec.orderNumber ? `(#${escapeHtml(rec.orderNumber)})` : ''}
                        </td>
                        <td align="right" style="padding-bottom: 10px;">
                          <span style="display: inline-block; background-color: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.4); color: #fcd34d; font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 6px;">
                            PENDING • ${priceStr}
                          </span>
                        </td>
                      </tr>
                    </table>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      ${itemsListHtml}
                      ${bumpsHtml}
                      <tr>
                        <td style="padding-top: 12px; font-size: 14px; font-weight: 800; color: #ffffff;">
                          Total Payable Today
                        </td>
                        <td align="right" style="padding-top: 12px; font-size: 18px; font-weight: 900; color: #4ade80;">
                          ${priceStr}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 12px; margin-bottom: 22px;">
                <tr>
                  <td style="padding: 16px 18px;">
                    <div style="font-size: 12px; font-weight: 800; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 8px;">
                      What Happens Right After Payment:
                    </div>
                    ${valueBulletPoints
                      .map(
                        (pt) =>
                          `<div style="font-size: 13px; color: #cbd5e1; line-height: 1.55; margin-bottom: 4px;">✅ ${escapeHtml(
                            pt
                          )}</div>`
                      )
                      .join('')}
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="padding-bottom: 10px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius: 10px; background-color: #0f172a; border: 1px solid #38bdf8;">
                          <a href="${productPageUrlSafe}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 13px; font-weight: 700; color: #38bdf8; text-decoration: none; padding: 12px 16px; border-radius: 10px; text-align: center;">
                            🌐 View Product Page &amp; Details &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius: 10px; background-color: rgba(34, 197, 94, 0.08); border: 1px solid rgba(34, 197, 94, 0.45);">
                          <a href="${escapeHtml(waHelpUrl)}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 13px; font-weight: 700; color: #4ade80; text-decoration: none; padding: 11px 16px; border-radius: 10px; text-align: center;">
                            💬 UPI / Payment Issue? Chat on WhatsApp &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <p style="margin: 16px 0 0 0; font-size: 11px; color: #64748b; text-align: center; word-break: break-all;">
                Direct Buying Link: <a href="${checkoutUrlSafe}" target="_blank" style="color: #94a3b8; text-decoration: underline;">${checkoutUrlSafe}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #070b14; padding: 18px 22px; border-top: 1px solid #1e293b; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 12px; color: #94a3b8;">
                Need support? Email <a href="mailto:${SUPPORT_EMAIL}" style="color: #38bdf8; text-decoration: none;">${SUPPORT_EMAIL}</a> or WhatsApp <strong>+91 78953 17940</strong>
              </p>
              <p style="margin: 0; font-size: 11px; color: #475569;">
                VaultZet Digital Store • Secure Cashfree Gateway (UPI, GPay, PhonePe, Cards)
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

let inProcessRecoveryTimer: ReturnType<typeof setTimeout> | null = null;
let inProcessRecoveryTargetMs = 0;

function armInProcessRecoverySweep(dueAtMs: number): void {
  const delayMs = Math.max(15_000, dueAtMs - Date.now() + 4_000);
  const runAtMs = Date.now() + delayMs;
  if (inProcessRecoveryTimer && inProcessRecoveryTargetMs <= runAtMs) {
    return;
  }
  if (inProcessRecoveryTimer) {
    clearTimeout(inProcessRecoveryTimer);
  }
  inProcessRecoveryTargetMs = runAtMs;
  inProcessRecoveryTimer = setTimeout(() => {
    inProcessRecoveryTimer = null;
    inProcessRecoveryTargetMs = 0;
    processDueAbandonedRecoveries({ maxBatch: 15 }).catch(() => {});
  }, delayMs);
  if (typeof (inProcessRecoveryTimer as any)?.unref === 'function') {
    (inProcessRecoveryTimer as any).unref();
  }
}

/**
 * Schedules a 5-minute automated follow-up email using Hostinger SMTP queue_sweep
 * or Resend native `scheduled_at`, with durable tracking in Firestore `admin_audit_logs`.
 */
export async function scheduleAbandonedRecovery(input: ScheduleRecoveryInput): Promise<{
  scheduled: boolean;
  mode?: RecoveryDispatchMode;
  outboxId?: string;
  resendId?: string | null;
  dueAtMs?: number;
  reason?: string;
}> {
  const cleanEmail = normalizeRecoverableEmail(input.customer?.email);
  if (!cleanEmail) {
    return { scheduled: false, reason: 'Invalid or incomplete email' };
  }

  const cleanPhone = normalizeIndianPhone(input.customer?.phone);
  const cleanName =
    String(input.customer?.fullName || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 90) || 'Friend';

  const items: RecoveryOrderItem[] = Array.isArray(input.items)
    ? input.items
        .filter((it) => it && typeof it === 'object' && String(it.title || '').trim())
        .slice(0, 10)
        .map((it) => ({
          id: it.id ? String(it.id).slice(0, 80) : undefined,
          slug: it.slug ? String(it.slug).slice(0, 100) : undefined,
          title: String(it.title).trim().slice(0, 140),
          license: it.license === 'reseller' ? 'reseller' : 'personal',
          price: Math.max(0, Number(it.price || 0)),
          isFreeBonus: Boolean(it.isFreeBonus),
        }))
    : [];

  if (items.length === 0) {
    return { scheduled: false, reason: 'No checkout items attached' };
  }

  const totalAmount = Math.max(1, Math.round(Number(input.totalAmount || 0)));
  const productKey = computeProductKey(items, input.sourceFunnel, input.resellerSlug);
  const productKind = detectProductKind(items, input.sourceFunnel);
  const primaryProductTitle =
    items.find((i) => !i.isFreeBonus)?.title || items[0]?.title || 'VaultZet Digital Bundle';
  const { checkoutUrl, productPageUrl, resolvedFunnel } = buildRecoveryUrls({
    items,
    sourceFunnel: input.sourceFunnel,
    resellerSlug: input.resellerSlug,
    couponCode: input.couponCode,
    sourcePageUrl: input.sourcePageUrl,
  });

  const nowMs = Date.now();
  const delayMs =
    typeof input.delayMs === 'number' && Number.isFinite(input.delayMs) && input.delayMs >= 0
      ? input.delayMs
      : RECOVERY_DELAY_MS;
  const dayKey = getIstDayKey(nowMs).replace(/-/g, '');
  const outboxKey = `rec_${dayKey}_${stableShortHash(`${cleanEmail}::${productKey}`)}`;

  const cleanOrderBump =
    input.orderBump && input.orderBump.title
      ? {
          id: input.orderBump.id ? String(input.orderBump.id).slice(0, 80) : undefined,
          slug: input.orderBump.slug ? String(input.orderBump.slug).slice(0, 100) : undefined,
          title: String(input.orderBump.title).trim().slice(0, 140),
          price: Math.max(0, Number(input.orderBump.price || 0)),
        }
      : null;

  const cleanBumps =
    Array.isArray(input.orderBumps) && input.orderBumps.length > 0
      ? input.orderBumps
          .filter((b) => b && b.title)
          .slice(0, 6)
          .map((b) => ({
            id: b.id ? String(b.id).slice(0, 80) : undefined,
            slug: b.slug ? String(b.slug).slice(0, 100) : undefined,
            title: String(b.title).trim().slice(0, 140),
            price: Math.max(0, Number(b.price || 0)),
          }))
      : cleanOrderBump
        ? [cleanOrderBump]
        : [];

  const draftRecord: AbandonedRecoveryRecord = {
    id: outboxKey,
    kind: 'abandoned_recovery',
    recoveryStatus: 'scheduled',
    status: 'scheduled',
    mode: 'resend_scheduled',
    resendEmailId: null,
    orderNumber: input.orderNumber?.trim() || null,
    customerName: cleanName,
    customerEmail: cleanEmail,
    customerPhone: cleanPhone,
    items,
    orderBump: cleanOrderBump,
    orderBumps: cleanBumps,
    totalAmount,
    productKey,
    primaryProductTitle,
    productKind,
    checkoutUrl,
    productPageUrl,
    sourceFunnel: resolvedFunnel,
    resellerSlug: input.resellerSlug?.trim() || null,
    couponCode: input.couponCode?.trim() || null,
    triggerReason: input.triggerReason,
    failureReason: input.failureReason?.trim() || null,
    createdAtMs: nowMs,
    dueAtMs: nowMs + delayMs,
    attemptCount: 0,
    updatedAt: new Date(nowMs).toISOString(),
  };

  // 1. Live purchase guard — do not schedule if buyer already paid
  const alreadyBought = await hasCustomerAlreadyPurchased(draftRecord);
  if (alreadyBought) {
    return { scheduled: false, outboxId: outboxKey, reason: 'Already purchased' };
  }

  // 2. Load current recovery ledger from Firestore audit logs
  const stateMap = await loadRecoveryStateMap();
  const existing = stateMap.get(outboxKey);

  // 24h anti-spam across keys for same email + product
  for (const [, entry] of stateMap.entries()) {
    if (
      entry.customerEmail === cleanEmail &&
      entry.productKey === productKey &&
      entry.recoveryStatus === 'sent' &&
      nowMs - Number(entry.sentAtMs || 0) < DUPLICATE_COOLDOWN_MS
    ) {
      return {
        scheduled: false,
        outboxId: outboxKey,
        reason: 'Recovery email already sent within last 24h',
      };
    }
  }

  if (existing) {
    if (
      existing.recoveryStatus === 'converted' &&
      ((input.orderNumber && existing.orderNumber === input.orderNumber) ||
        nowMs - existing.createdAtMs < 30 * 60 * 1000)
    ) {
      return { scheduled: false, outboxId: outboxKey, reason: 'Order already converted' };
    }

    if (
      existing.recoveryStatus === 'sent' &&
      nowMs - Number(existing.sentAtMs || existing.createdAtMs) < DUPLICATE_COOLDOWN_MS
    ) {
      return { scheduled: false, outboxId: outboxKey, reason: 'Already sent in last 24h' };
    }

    if (existing.recoveryStatus === 'scheduled') {
      const isFailureUpgrade =
        (input.triggerReason === 'payment_failed' || input.triggerReason === 'payment_dropped') &&
        existing.triggerReason !== 'payment_failed' &&
        existing.triggerReason !== 'payment_dropped' &&
        existing.dueAtMs - nowMs > 45_000;

      if (!isFailureUpgrade) {
        // Already scheduled — just attach orderNumber metadata if newly available
        if (input.orderNumber?.trim() && existing.orderNumber !== input.orderNumber.trim()) {
          await appendRecoveryAuditLog('RECOVERY_LINK_ORDER', {
            ...existing,
            orderNumber: input.orderNumber.trim(),
            customerName: cleanName !== 'Friend' ? cleanName : existing.customerName,
            customerPhone: cleanPhone || existing.customerPhone,
            totalAmount,
          });
        }
        return {
          scheduled: true,
          mode: existing.mode,
          outboxId: outboxKey,
          resendId: existing.resendEmailId || null,
          dueAtMs: existing.dueAtMs,
          reason: 'Already scheduled',
        };
      }

      // Cancel generic cart email in Resend and replace with payment_failed copy cleanly
      if (existing.resendEmailId) {
        await cancelScheduledResendEmail(existing.resendEmailId).catch(() => {});
      }
      draftRecord.createdAtMs = existing.createdAtMs;
      draftRecord.dueAtMs = Math.max(nowMs + 2 * 60 * 1000, existing.dueAtMs);
    }
  }

  // Warm-instance concurrent debounce check (prevents double Resend POST in parallel calls <20s apart)
  const memHit = inMemoryScheduledGuard.get(outboxKey);
  if (
    memHit &&
    memHit.dueAtMs > nowMs &&
    input.triggerReason !== 'payment_failed' &&
    input.triggerReason !== 'payment_dropped'
  ) {
    return {
      scheduled: true,
      mode: 'resend_scheduled',
      outboxId: outboxKey,
      resendId: memHit.rid || null,
      dueAtMs: memHit.dueAtMs,
      reason: 'Scheduled in active instance',
    };
  }

  // Reserve slot in warm memory immediately before network calls
  inMemoryScheduledGuard.set(outboxKey, { dueAtMs: draftRecord.dueAtMs, rid: null });

  // 3. When using Hostinger SMTP directly, enqueue for 5-min sweep without calling Resend API
  if (isSmtpPrimaryEmail()) {
    draftRecord.mode = 'queue_sweep';
    draftRecord.resendEmailId = null;
    draftRecord.provider = 'hostinger_smtp';
    draftRecord.error = null;
    await appendRecoveryAuditLog('RECOVERY_SCHEDULED_QUEUE', draftRecord);
    armInProcessRecoverySweep(draftRecord.dueAtMs);

    return {
      scheduled: true,
      mode: 'queue_sweep',
      outboxId: outboxKey,
      resendId: null,
      dueAtMs: draftRecord.dueAtMs,
      reason: 'Scheduled for Hostinger SMTP 5-min sweep',
    };
  }

  // 4. Otherwise schedule directly inside Resend API using native `scheduled_at` (T + 5m)
  const scheduledAtIso = new Date(draftRecord.dueAtMs).toISOString();
  const subject = buildRecoveryEmailSubject(draftRecord);
  const html = generateAbandonedRecoveryEmailHtml(draftRecord);

  const resendRes = await sendTransactionalEmail({
    to: cleanEmail,
    recipientName: cleanName,
    subject,
    html,
    contextLabel: 'AbandonedRecoverySchedule',
    forceResend: true,
    scheduledAt: scheduledAtIso,
  });

  if (resendRes.success && resendRes.messageId) {
    draftRecord.mode = 'resend_scheduled';
    draftRecord.resendEmailId = resendRes.messageId;
    draftRecord.messageId = resendRes.messageId;
    draftRecord.provider = 'resend';
    inMemoryScheduledGuard.set(outboxKey, {
      dueAtMs: draftRecord.dueAtMs,
      rid: resendRes.messageId,
    });
    await appendRecoveryAuditLog('RECOVERY_SCHEDULED_RESEND', draftRecord);

    return {
      scheduled: true,
      mode: 'resend_scheduled',
      outboxId: outboxKey,
      resendId: resendRes.messageId,
      dueAtMs: draftRecord.dueAtMs,
    };
  }

  // 5. Fallback to queue_sweep if Resend scheduled_at wasn't available
  draftRecord.mode = 'queue_sweep';
  draftRecord.resendEmailId = null;
  draftRecord.error = resendRes.error || 'Scheduled API unavailable';
  await appendRecoveryAuditLog('RECOVERY_SCHEDULED_QUEUE', draftRecord, resendRes.error);
  armInProcessRecoverySweep(draftRecord.dueAtMs);

  return {
    scheduled: true,
    mode: 'queue_sweep',
    outboxId: outboxKey,
    resendId: null,
    dueAtMs: draftRecord.dueAtMs,
    reason: resendRes.error,
  };
}

/**
 * Cancels scheduled Resend recovery emails & marks matching entries converted on payment success.
 */
export async function markAbandonedRecoveryConverted(params: {
  orderNumber?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
}): Promise<number> {
  const cleanOrderId = String(params.orderNumber || '').trim();
  const cleanEmail = String(params.customerEmail || '').trim().toLowerCase();
  const cleanPhone = normalizeIndianPhone(params.customerPhone);
  if (!cleanOrderId && !cleanEmail && !cleanPhone) return 0;

  let canceledCount = 0;
  try {
    const stateMap = await loadRecoveryStateMap();
    const nowIso = new Date().toISOString();

    for (const [key, rec] of stateMap.entries()) {
      if (rec.recoveryStatus !== 'scheduled') continue;

      const emailMatch = cleanEmail && rec.customerEmail === cleanEmail;
      const orderMatch = cleanOrderId && rec.orderNumber === cleanOrderId;
      const phoneMatch =
        cleanPhone && cleanPhone.length === 10 && normalizeIndianPhone(rec.customerPhone) === cleanPhone;

      if (emailMatch || orderMatch || phoneMatch) {
        const ridsToCancel = Array.from(
          new Set([...(rec.allResendIds || []), rec.resendEmailId].filter(Boolean) as string[])
        );
        for (const rid of ridsToCancel) {
          await cancelScheduledResendEmail(rid).catch(() => {});
        }
        inMemoryScheduledGuard.delete(key);

        await appendRecoveryAuditLog('RECOVERY_CONVERTED', {
          ...rec,
          recoveryStatus: 'converted',
          status: 'converted',
          convertedAt: nowIso,
          updatedAt: nowIso,
        });
        canceledCount++;
      }
    }
  } catch (err) {
    console.warn('[AbandonedRecovery] Failed to cancel converted recovery:', err);
  }

  return canceledCount;
}

export interface ProcessRecoveriesResult {
  checked: number;
  sent: number;
  converted: number;
  skippedDuplicate: number;
  failed: number;
  remainingScheduled: number;
  details: Array<{
    outboxId: string;
    email: string;
    product: string;
    outcome: 'sent' | 'converted' | 'skipped_duplicate' | 'failed';
    error?: string;
  }>;
}

/**
 * Processes due recovery jobs:
 * 1) Sweeps fallback `queue_sweep` records whose 5-min window has elapsed.
 * 2) Finalizes expired `resend_scheduled` records (verifying purchase vs marking sent).
 * 3) Scans recent live `orders` (5m..90m old pending/failed after rollout) as a safety net.
 */
export async function processDueAbandonedRecoveries(options?: {
  forceRunNow?: boolean;
  maxBatch?: number;
}): Promise<ProcessRecoveriesResult> {
  const result: ProcessRecoveriesResult = {
    checked: 0,
    sent: 0,
    converted: 0,
    skippedDuplicate: 0,
    failed: 0,
    remainingScheduled: 0,
    details: [],
  };

  if (!db) return result;
  const firestoreDb = db as Firestore;
  const forceRunNow = Boolean(options?.forceRunNow);
  const maxBatch = Math.min(40, Math.max(1, Number(options?.maxBatch || 20)));
  const nowMs = Date.now();

  try {
    const stateMap = await loadRecoveryStateMap();

    // 1. Safety-net discovery of recent pending/failed orders missed by client/after() hooks
    try {
      const lookbackFloorMs = Math.max(ROLLOUT_FLOOR_MS, nowMs - 2 * 60 * 60 * 1000);
      const ordSnap = await getDocs(
        query(collection(firestoreDb, 'orders'), where('status', 'in', ['pending', 'failed']))
      );
      for (const odDoc of ordSnap.docs) {
        const od = odDoc.data() || {};
        const st = String(od.status || '').toLowerCase();
        if (st !== 'pending' && st !== 'failed') continue;
        const tsMs = getOrderTimestampMs(od);
        if (tsMs < lookbackFloorMs) continue;
        if (!forceRunNow && nowMs - tsMs < RECOVERY_DELAY_MS) continue;

        const cleanEmail = normalizeRecoverableEmail(od.customer?.email);
        if (!cleanEmail) continue;

        const items: RecoveryOrderItem[] = Array.isArray(od.items) ? od.items : [];
        const productKey = computeProductKey(items, od.source_funnel, od.reseller_slug);
        const dayKey = getIstDayKey(tsMs).replace(/-/g, '');
        const key = `rec_${dayKey}_${stableShortHash(`${cleanEmail}::${productKey}`)}`;

        if (stateMap.has(key)) continue;

        const primaryProductTitle =
          items.find((i) => !i.isFreeBonus)?.title || items[0]?.title || 'VaultZet Digital Bundle';
        const { checkoutUrl, productPageUrl, resolvedFunnel } = buildRecoveryUrls({
          items,
          sourceFunnel: od.source_funnel,
          resellerSlug: od.reseller_slug,
          couponCode: od.applied_coupon?.code,
        });

        stateMap.set(key, {
          id: key,
          kind: 'abandoned_recovery',
          recoveryStatus: 'scheduled',
          status: 'scheduled',
          mode: 'queue_sweep',
          resendEmailId: null,
          orderNumber: String(od.orderNumber || odDoc.id),
          customerName: String(od.customer?.fullName || 'Customer'),
          customerEmail: cleanEmail,
          customerPhone: normalizeIndianPhone(od.customer?.phone),
          items,
          orderBump: od.orderBump || null,
          orderBumps: Array.isArray(od.orderBumps) ? od.orderBumps : [],
          totalAmount: Math.max(1, Number(od.totalAmount || 0)),
          productKey,
          primaryProductTitle,
          productKind: detectProductKind(items, od.source_funnel),
          checkoutUrl,
          productPageUrl,
          sourceFunnel: resolvedFunnel,
          resellerSlug: od.reseller_slug || null,
          couponCode: od.applied_coupon?.code || null,
          triggerReason: st === 'failed' ? 'payment_failed' : 'checkout_pending',
          failureReason: st === 'failed' ? 'PAYMENT_INCOMPLETE' : null,
          createdAtMs: tsMs,
          dueAtMs: tsMs + RECOVERY_DELAY_MS,
          updatedAt: new Date(tsMs).toISOString(),
        });
      }
    } catch {
      // Ignore backfill read errors
    }

    const dueCandidates: AbandonedRecoveryRecord[] = [];
    for (const rec of stateMap.values()) {
      if (rec.recoveryStatus !== 'scheduled') continue;
      if (forceRunNow || rec.dueAtMs <= nowMs) {
        dueCandidates.push(rec);
      } else {
        result.remainingScheduled++;
      }
    }

    dueCandidates.sort((a, b) => a.dueAtMs - b.dueAtMs);
    const batch = dueCandidates.slice(0, maxBatch);
    result.remainingScheduled += Math.max(0, dueCandidates.length - batch.length);

    for (const rec of batch) {
      result.checked++;

      const alreadyBought = await hasCustomerAlreadyPurchased(rec);
      if (alreadyBought) {
        if (rec.resendEmailId) {
          await cancelScheduledResendEmail(rec.resendEmailId).catch(() => {});
        }
        await appendRecoveryAuditLog('RECOVERY_CONVERTED', {
          ...rec,
          recoveryStatus: 'converted',
          status: 'converted',
          convertedAt: new Date().toISOString(),
        });
        result.converted++;
        result.details.push({
          outboxId: rec.id,
          email: rec.customerEmail,
          product: rec.primaryProductTitle,
          outcome: 'converted',
        });
        continue;
      }

      // If Resend Cloud already holds scheduled email & time elapsed naturally (not forceRunNow)
      if (rec.mode === 'resend_scheduled' && rec.resendEmailId && !forceRunNow) {
        if (nowMs >= rec.dueAtMs + 45_000) {
          await appendRecoveryAuditLog('RECOVERY_SENT', {
            ...rec,
            recoveryStatus: 'sent',
            status: 'sent',
            sentAtMs: rec.dueAtMs,
            sentAt: new Date(rec.dueAtMs).toISOString(),
            provider: 'resend',
            messageId: rec.resendEmailId,
          });
          result.sent++;
          result.details.push({
            outboxId: rec.id,
            email: rec.customerEmail,
            product: rec.primaryProductTitle,
            outcome: 'sent',
          });
        } else {
          result.remainingScheduled++;
        }
        continue;
      }

      // Check 24h same email+product dedup
      let duplicateSent = false;
      for (const other of stateMap.values()) {
        if (
          other.id !== rec.id &&
          other.customerEmail === rec.customerEmail &&
          other.productKey === rec.productKey &&
          other.recoveryStatus === 'sent' &&
          Number(other.sentAtMs || 0) >= nowMs - DUPLICATE_COOLDOWN_MS
        ) {
          duplicateSent = true;
          break;
        }
      }

      if (duplicateSent) {
        await appendRecoveryAuditLog('RECOVERY_SKIPPED', {
          ...rec,
          recoveryStatus: 'skipped_duplicate',
          status: 'skipped_duplicate',
        });
        result.skippedDuplicate++;
        result.details.push({
          outboxId: rec.id,
          email: rec.customerEmail,
          product: rec.primaryProductTitle,
          outcome: 'skipped_duplicate',
        });
        continue;
      }

      // Admin force-sending an already scheduled Resend mail -> cancel future copy first
      if (forceRunNow && rec.resendEmailId) {
        await cancelScheduledResendEmail(rec.resendEmailId).catch(() => {});
      }

      const emailRes = await sendTransactionalEmail({
        to: rec.customerEmail,
        recipientName: rec.customerName || 'Friend',
        subject: buildRecoveryEmailSubject(rec),
        html: generateAbandonedRecoveryEmailHtml(rec),
        contextLabel: 'AbandonedRecoverySweep',
        forceResend: false,
      });

      if (emailRes.success) {
        const sentMs = Date.now();
        await appendRecoveryAuditLog('RECOVERY_SENT', {
          ...rec,
          recoveryStatus: 'sent',
          status: 'sent',
          sentAtMs: sentMs,
          sentAt: new Date(sentMs).toISOString(),
          provider: emailRes.provider || 'hostinger_smtp',
          messageId: emailRes.messageId || null,
          error: null,
        });
        result.sent++;
        result.details.push({
          outboxId: rec.id,
          email: rec.customerEmail,
          product: rec.primaryProductTitle,
          outcome: 'sent',
        });
      } else {
        await appendRecoveryAuditLog(
          'RECOVERY_FAILED',
          {
            ...rec,
            recoveryStatus: 'failed',
            status: 'failed',
            error: emailRes.error || 'Email delivery failed',
          },
          emailRes.error
        );
        result.failed++;
        result.details.push({
          outboxId: rec.id,
          email: rec.customerEmail,
          product: rec.primaryProductTitle,
          outcome: 'failed',
          error: emailRes.error,
        });
      }
    }
  } catch (err) {
    console.error('[AbandonedRecovery] Sweep failed:', err);
  }

  return result;
}

export interface AbandonedRecoveryStats {
  scheduled: number;
  dueNow: number;
  sent: number;
  converted: number;
  failed: number;
  total: number;
  recent: Array<{
    id: string;
    customerEmail: string;
    customerName: string;
    primaryProductTitle: string;
    totalAmount: number;
    recoveryStatus: RecoveryStatus;
    triggerReason: RecoveryTriggerReason;
    dueAtMs: number;
    sentAt: string | null;
    checkoutUrl: string;
    updatedAt: string;
  }>;
}

export async function fetchAbandonedRecoveryStats(): Promise<AbandonedRecoveryStats> {
  const stats: AbandonedRecoveryStats = {
    scheduled: 0,
    dueNow: 0,
    sent: 0,
    converted: 0,
    failed: 0,
    total: 0,
    recent: [],
  };

  try {
    const stateMap = await loadRecoveryStateMap();
    const nowMs = Date.now();
    const list: AbandonedRecoveryStats['recent'] = [];

    for (const data of stateMap.values()) {
      const status = data.recoveryStatus;
      stats.total++;
      if (status === 'scheduled') {
        stats.scheduled++;
        if (data.dueAtMs <= nowMs) {
          stats.dueNow++;
        }
      } else if (status === 'sent') {
        stats.sent++;
      } else if (status === 'converted') {
        stats.converted++;
      } else if (status === 'failed') {
        stats.failed++;
      }

      list.push({
        id: data.id,
        customerEmail: data.customerEmail,
        customerName: data.customerName,
        primaryProductTitle: data.primaryProductTitle,
        totalAmount: data.totalAmount,
        recoveryStatus: status,
        triggerReason: data.triggerReason,
        dueAtMs: data.dueAtMs,
        sentAt: data.sentAt || null,
        checkoutUrl: data.checkoutUrl,
        updatedAt: data.updatedAt,
      });
    }

    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    stats.recent = list.slice(0, 12);
  } catch (err) {
    console.warn('[AbandonedRecovery] Stats read warning:', err);
  }

  return stats;
}
