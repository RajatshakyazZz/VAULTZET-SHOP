import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { db } from '@/lib/firebase';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import { isKidsSheetIdentifier } from '@/lib/kidsSheet';
import { sendTransactionalEmail } from '@/lib/orderEmailDelivery';

export const RECOVERY_DELAY_MS = 5 * 60 * 1000; // 5 minutes
const DUPLICATE_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours per email + product
const STORE_BASE_URL = 'https://www.vaultzet.shop';
const SUPPORT_EMAIL = 'support@vaultzet.shop';
const SUPPORT_WHATSAPP_NUMBER = '917895317940';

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
    // Strip tracking bloat & ensure no email/phone accidentally stored in URL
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

/**
 * Schedules or refreshes a 5-minute delayed abandoned recovery email in `notification_outbox`.
 * Idempotent per (customerEmail + productKey + IST day) so typing, Pay click, and drop return
 * enrich the exact same recovery job rather than double-emailing the customer.
 */
export async function scheduleAbandonedRecovery(input: ScheduleRecoveryInput): Promise<{
  scheduled: boolean;
  outboxId?: string;
  dueAtMs?: number;
  reason?: string;
}> {
  if (!db) {
    return { scheduled: false, reason: 'Firestore unavailable' };
  }

  const cleanEmail = normalizeRecoverableEmail(input.customer?.email);
  if (!cleanEmail) {
    return { scheduled: false, reason: 'Invalid or incomplete email' };
  }

  const cleanPhone = normalizeIndianPhone(input.customer?.phone);
  const cleanName = String(input.customer?.fullName || '')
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
  const dayKey = getIstDayKey(nowMs);
  const outboxId = `abandoned_rec_${dayKey.replace(/-/g, '')}_${stableShortHash(
    `${cleanEmail}::${productKey}`
  )}`;

  const docRef = doc(db, 'notification_outbox', outboxId);

  try {
    const outcome = await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      const existing = snap.exists() ? (snap.data() as Partial<AbandonedRecoveryRecord>) : null;

      if (existing?.recoveryStatus === 'converted') {
        if (
          (input.orderNumber && existing.orderNumber === input.orderNumber) ||
          nowMs - Number(existing.createdAtMs || 0) < 30 * 60 * 1000
        ) {
          return { scheduled: false, reason: 'Already converted' };
        }
      }

      const sentTimestampMs = existing?.sentAtMs
        ? Number(existing.sentAtMs)
        : existing?.updatedAt
          ? new Date(existing.updatedAt).getTime() || 0
          : 0;

      if (
        existing?.recoveryStatus === 'sent' &&
        sentTimestampMs > 0 &&
        nowMs - sentTimestampMs < DUPLICATE_COOLDOWN_MS
      ) {
        return { scheduled: false, reason: 'Recovery mail already sent in last 24h' };
      }

      if (existing?.recoveryStatus === 'processing') {
        const processingAgeMs = nowMs - (existing.updatedAt ? new Date(existing.updatedAt).getTime() || nowMs : nowMs);
        if (processingAgeMs < 90_000) {
          return { scheduled: false, reason: 'Already processing' };
        }
      }

      const preservedCreatedAt = existing?.createdAtMs ? Number(existing.createdAtMs) : nowMs;
      // Preserve earliest due time if already scheduled so typing extra details does not reset the 5m countdown
      const nextDueAtMs =
        existing?.recoveryStatus === 'scheduled' && existing?.dueAtMs
          ? Math.min(Number(existing.dueAtMs), nowMs + delayMs)
          : nowMs + delayMs;

      const cleanOrderBump =
        input.orderBump && input.orderBump.title
          ? {
              id: input.orderBump.id ? String(input.orderBump.id).slice(0, 80) : undefined,
              slug: input.orderBump.slug ? String(input.orderBump.slug).slice(0, 100) : undefined,
              title: String(input.orderBump.title).trim().slice(0, 140),
              price: Math.max(0, Number(input.orderBump.price || 0)),
            }
          : existing?.orderBump || null;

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
          : existing?.orderBumps || [];

      const recordPayload: Record<string, any> = {
        id: outboxId,
        kind: 'abandoned_recovery',
        recoveryStatus: 'scheduled',
        status: 'scheduled',
        orderNumber: input.orderNumber?.trim() || existing?.orderNumber || null,
        customerName:
          cleanName !== 'Friend'
            ? cleanName
            : existing?.customerName && existing.customerName !== 'Friend'
              ? existing.customerName
              : 'Friend',
        customerEmail: cleanEmail,
        customerPhone: cleanPhone || existing?.customerPhone || '',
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
        resellerSlug: input.resellerSlug?.trim() || existing?.resellerSlug || null,
        couponCode: input.couponCode?.trim() || existing?.couponCode || null,
        triggerReason:
          input.triggerReason === 'payment_failed' || input.triggerReason === 'payment_dropped'
            ? input.triggerReason
            : existing?.triggerReason === 'payment_failed' ||
                existing?.triggerReason === 'payment_dropped'
              ? existing.triggerReason
              : input.triggerReason,
        failureReason: input.failureReason?.trim() || existing?.failureReason || null,
        createdAtMs: preservedCreatedAt,
        dueAtMs: nextDueAtMs,
        attemptCount: existing?.attemptCount || 0,
        updatedAt: new Date(nowMs).toISOString(),
      };

      tx.set(docRef, recordPayload, { merge: true });
      return { scheduled: true, outboxId, dueAtMs: nextDueAtMs };
    });

    return outcome;
  } catch (err: any) {
    console.warn('[AbandonedRecovery] Schedule failed:', err?.message || err);
    return { scheduled: false, reason: err?.message || 'Schedule exception' };
  }
}

/**
 * Cancels scheduled recovery emails whenever an order for that customer / orderNumber completes.
 */
export async function markAbandonedRecoveryConverted(params: {
  orderNumber?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
}): Promise<number> {
  if (!db) return 0;

  const cleanOrderId = String(params.orderNumber || '').trim();
  const cleanEmail = String(params.customerEmail || '').trim().toLowerCase();
  const cleanPhone = normalizeIndianPhone(params.customerPhone);
  if (!cleanOrderId && !cleanEmail && !cleanPhone) return 0;

  let updated = 0;
  try {
    const q = query(
      collection(db, 'notification_outbox'),
      where('recoveryStatus', '==', 'scheduled')
    );
    const snap = await getDocs(q);

    for (const d of snap.docs) {
      const data = d.data() as Partial<AbandonedRecoveryRecord>;
      if (data.kind !== 'abandoned_recovery') continue;

      const emailMatch = cleanEmail && String(data.customerEmail || '').toLowerCase() === cleanEmail;
      const orderMatch = cleanOrderId && String(data.orderNumber || '') === cleanOrderId;
      const phoneMatch =
        cleanPhone &&
        cleanPhone.length === 10 &&
        normalizeIndianPhone(data.customerPhone) === cleanPhone;

      if (emailMatch || orderMatch || phoneMatch) {
        await updateDoc(doc(db, 'notification_outbox', d.id), {
          recoveryStatus: 'converted',
          status: 'converted',
          convertedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
        updated++;
      }
    }
  } catch (err) {
    console.warn('[AbandonedRecovery] Failed to mark converted:', err);
  }

  return updated;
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

async function hasCustomerAlreadyPurchased(rec: AbandonedRecoveryRecord): Promise<boolean> {
  if (!db) return false;
  const firestoreDb = db as Firestore;
  const windowFloorMs = rec.createdAtMs - 15 * 60 * 1000;

  try {
    // 1. Direct orderNumber check
    if (rec.orderNumber) {
      const directSnap = await getDoc(doc(firestoreDb, 'orders', rec.orderNumber));
      if (directSnap.exists() && String(directSnap.data()?.status || '').toLowerCase() === 'completed') {
        return true;
      }
    }

    // 2. Email check across all completed orders (covers retries with a new VZ-XXXXXX ID)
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
        if (orderTs >= windowFloorMs || orderKey === rec.productKey) {
          return true;
        }
      }
    }

    // 3. Phone check (covers retry with corrected email)
    if (rec.customerPhone && rec.customerPhone.length === 10) {
      const phoneSnap = await getDocs(
        query(collection(firestoreDb, 'orders'), where('customer.phone', '==', rec.customerPhone))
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

async function hasRecentSentEmailForProduct(rec: AbandonedRecoveryRecord): Promise<boolean> {
  if (!db || !rec.customerEmail) return false;
  const cutoffMs = Date.now() - DUPLICATE_COOLDOWN_MS;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'notification_outbox'),
        where('customerEmail', '==', rec.customerEmail)
      )
    );
    for (const d of snap.docs) {
      if (d.id === rec.id) continue;
      const other = d.data() as Partial<AbandonedRecoveryRecord>;
      if (other.kind !== 'abandoned_recovery') continue;
      if (other.recoveryStatus !== 'sent') continue;
      const sentMs = Number(other.sentAtMs || 0);
      if (sentMs >= cutoffMs && other.productKey === rec.productKey) {
        return true;
      }
    }
  } catch {
    // Allow send if index/read transient error shouldn't drop genuine recovery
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
    rec.customerName && rec.customerName !== 'Friend'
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
          'Instant Lifetime Google Drive PDF Folder (Nursery to Class 5)',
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
          
          <!-- Header Banner -->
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

          <!-- Main Body -->
          <tr>
            <td style="padding: 26px 22px;">
              <p style="margin: 0 0 12px 0; font-size: 16px; font-weight: 700; color: #ffffff;">
                Hi ${firstName}, 👋
              </p>
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.65; color: #cbd5e1;">
                ${leadParagraph}
              </p>

              <!-- Primary CTA Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 22px;">
                <tr>
                  <td align="center" style="border-radius: 12px; background: linear-gradient(90deg, #e11d48 0%, #be123c 100%); box-shadow: 0 8px 22px rgba(225, 29, 72, 0.4);">
                    <a href="${checkoutUrlSafe}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 16px; font-weight: 900; color: #ffffff; text-decoration: none; padding: 16px 20px; border-radius: 12px; text-align: center;">
                      ⚡ Complete My Order Now (${priceStr}) &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Order Card -->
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

              <!-- Why Complete Today -->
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

              <!-- Secondary Links: Direct Product Page + WhatsApp Help -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="padding-bottom: 10px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius: 10px; background-color: #0f172a; border: 1px solid #38bdf8;">
                          <a href="${productPageUrlSafe}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 13px; font-weight: 700; color: #38bdf8; text-decoration: none; padding: 12px 16px; border-radius: 10px; text-align: center;">
                            🌐 View Product Page & Details &rarr;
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

          <!-- Footer -->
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
    outcome: 'sent' | 'converted' | 'skipped_duplicate' | 'failed' | 'retrying';
    error?: string;
  }>;
}

/**
 * Processes due 5-minute abandoned checkout recovery emails safely with Firestore transactions,
 * live order completion checks, and 24-hour per-product anti-spam deduplication.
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
  const maxBatch = Math.min(50, Math.max(1, Number(options?.maxBatch || 20)));
  const nowMs = Date.now();

  try {
    const q = query(
      collection(firestoreDb, 'notification_outbox'),
      where('recoveryStatus', '==', 'scheduled')
    );
    const snap = await getDocs(q);

    const candidates: Array<{ id: string; rec: AbandonedRecoveryRecord }> = [];
    for (const d of snap.docs) {
      const data = d.data() as AbandonedRecoveryRecord;
      if (data.kind !== 'abandoned_recovery') continue;
      if (forceRunNow || Number(data.dueAtMs || 0) <= nowMs) {
        candidates.push({ id: d.id, rec: { ...data, id: d.id } });
      } else {
        result.remainingScheduled++;
      }
    }

    candidates.sort((a, b) => Number(a.rec.dueAtMs || 0) - Number(b.rec.dueAtMs || 0));
    const batch = candidates.slice(0, maxBatch);
    result.remainingScheduled += Math.max(0, candidates.length - batch.length);

    for (const item of batch) {
      result.checked++;
      const outboxRef = doc(firestoreDb, 'notification_outbox', item.id);

      // Atomic transaction claim prevents duplicate sends when multiple cron/requests collide
      let claimed = false;
      let latestRec: AbandonedRecoveryRecord = item.rec;
      try {
        claimed = await runTransaction(firestoreDb, async (tx) => {
          const freshSnap = await tx.get(outboxRef);
          if (!freshSnap.exists()) return false;
          const fresh = freshSnap.data() as AbandonedRecoveryRecord;
          if (fresh.recoveryStatus !== 'scheduled') return false;
          if (!forceRunNow && Number(fresh.dueAtMs || 0) > Date.now()) return false;

          latestRec = { ...fresh, id: item.id };
          tx.update(outboxRef, {
            recoveryStatus: 'processing',
            status: 'processing',
            updatedAt: new Date().toISOString(),
          });
          return true;
        });
      } catch {
        claimed = false;
      }

      if (!claimed) continue;

      // 1. Live conversion guard — never email anyone who already completed payment
      const alreadyBought = await hasCustomerAlreadyPurchased(latestRec);
      if (alreadyBought) {
        await updateDoc(outboxRef, {
          recoveryStatus: 'converted',
          status: 'converted',
          convertedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
        result.converted++;
        result.details.push({
          outboxId: item.id,
          email: latestRec.customerEmail,
          product: latestRec.primaryProductTitle,
          outcome: 'converted',
        });
        continue;
      }

      // 2. 24-hour same-email + same-product cooldown check
      const duplicateSentRecently = await hasRecentSentEmailForProduct(latestRec);
      if (duplicateSentRecently) {
        await updateDoc(outboxRef, {
          recoveryStatus: 'skipped_duplicate',
          status: 'skipped_duplicate',
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
        result.skippedDuplicate++;
        result.details.push({
          outboxId: item.id,
          email: latestRec.customerEmail,
          product: latestRec.primaryProductTitle,
          outcome: 'skipped_duplicate',
        });
        continue;
      }

      // 3. Dispatch high-converting Resend email with exact product/checkout buying link
      const subject = buildRecoveryEmailSubject(latestRec);
      const html = generateAbandonedRecoveryEmailHtml(latestRec);

      const emailRes = await sendTransactionalEmail({
        to: latestRec.customerEmail,
        recipientName: latestRec.customerName || 'Friend',
        subject,
        html,
        contextLabel: 'AbandonedRecovery',
        forceResend: false,
      });

      if (emailRes.success) {
        const sentIso = new Date().toISOString();
        await updateDoc(outboxRef, {
          recoveryStatus: 'sent',
          status: 'sent',
          sentAtMs: Date.now(),
          sentAt: sentIso,
          provider: emailRes.provider || 'resend',
          messageId: emailRes.messageId || null,
          error: null,
          updatedAt: sentIso,
        }).catch(() => {});
        result.sent++;
        result.details.push({
          outboxId: item.id,
          email: latestRec.customerEmail,
          product: latestRec.primaryProductTitle,
          outcome: 'sent',
        });
      } else if (emailRes.skipped && emailRes.error?.includes('Invalid')) {
        await updateDoc(outboxRef, {
          recoveryStatus: 'skipped_invalid',
          status: 'skipped_invalid',
          error: emailRes.error || 'Invalid email',
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
        result.failed++;
        result.details.push({
          outboxId: item.id,
          email: latestRec.customerEmail,
          product: latestRec.primaryProductTitle,
          outcome: 'failed',
          error: emailRes.error,
        });
      } else {
        const attempts = Number(latestRec.attemptCount || 0) + 1;
        if (attempts < 2) {
          // One quick 2-minute retry on transient API blip
          await updateDoc(outboxRef, {
            recoveryStatus: 'scheduled',
            status: 'scheduled',
            attemptCount: attempts,
            dueAtMs: Date.now() + 2 * 60 * 1000,
            error: emailRes.error || 'Transient email delivery error',
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
          result.details.push({
            outboxId: item.id,
            email: latestRec.customerEmail,
            product: latestRec.primaryProductTitle,
            outcome: 'retrying',
            error: emailRes.error,
          });
        } else {
          await updateDoc(outboxRef, {
            recoveryStatus: 'failed',
            status: 'failed',
            attemptCount: attempts,
            error: emailRes.error || 'Email delivery failed',
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
          result.failed++;
          result.details.push({
            outboxId: item.id,
            email: latestRec.customerEmail,
            product: latestRec.primaryProductTitle,
            outcome: 'failed',
            error: emailRes.error,
          });
        }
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

  if (!db) return stats;
  try {
    const snap = await getDocs(
      query(collection(db, 'notification_outbox'), where('kind', '==', 'abandoned_recovery'))
    );
    const nowMs = Date.now();
    const list: AbandonedRecoveryStats['recent'] = [];

    for (const d of snap.docs) {
      const data = d.data() as Partial<AbandonedRecoveryRecord>;
      const status = (data.recoveryStatus || 'scheduled') as RecoveryStatus;
      stats.total++;
      if (status === 'scheduled') {
        stats.scheduled++;
        if (Number(data.dueAtMs || 0) <= nowMs) {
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
        id: d.id,
        customerEmail: String(data.customerEmail || ''),
        customerName: String(data.customerName || 'Friend'),
        primaryProductTitle: String(data.primaryProductTitle || 'VaultZet Bundle'),
        totalAmount: Number(data.totalAmount || 0),
        recoveryStatus: status,
        triggerReason: (data.triggerReason || 'lead_captured') as RecoveryTriggerReason,
        dueAtMs: Number(data.dueAtMs || 0),
        sentAt: data.sentAt || null,
        checkoutUrl: String(data.checkoutUrl || STORE_BASE_URL),
        updatedAt: String(data.updatedAt || ''),
      });
    }

    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    stats.recent = list.slice(0, 12);
  } catch (err) {
    console.warn('[AbandonedRecovery] Stats read warning:', err);
  }

  return stats;
}
