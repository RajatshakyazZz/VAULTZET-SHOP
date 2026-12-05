import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import { isKidsSheetIdentifier } from '@/lib/kidsSheet';
import { generateOrderToken } from '@/lib/orderToken';

const STORE_BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(
  /\/+$/,
  ''
);
const DEFAULT_TEMPLATE_NAME = 'vaultzet_order_delivery';
const DEFAULT_TEMPLATE_LANG = 'en';
const DEFAULT_META_GRAPH_VERSION = 'v22.0';
const AUDIT_MODULE = 'WhatsAppDelivery';
const SUPPORT_EMAIL = 'support@vaultzet.shop';
const SUPPORT_PHONE_DISPLAY = '+91 78953 17940';

export interface WhatsappDeliveryFile {
  id?: string;
  name: string;
  file_url: string;
}

export interface WhatsappDeliveryItem {
  id?: string;
  slug?: string;
  title: string;
  license?: string;
  price?: number;
  googleDriveLink?: string;
  files?: WhatsappDeliveryFile[];
}

export interface WhatsappAutoDeliverySettings {
  autoDeliveryEnabled: boolean;
  provider: 'meta_cloud_api' | 'custom_webhook';
  templateName: string;
  templateLang: string;
  deliveryMode: 'template' | 'text';
  customClosingNote: string;
  supportContactLine: string;
}

export interface WhatsappEnvStatus {
  metaTokenConfigured: boolean;
  phoneNumberIdConfigured: boolean;
  phoneNumberIdPreview: string;
  webhookConfigured: boolean;
  envTemplateName: string | null;
  envTemplateLang: string | null;
  ready: boolean;
}

export interface WhatsappDeliveryResult {
  success: boolean;
  skipped?: boolean;
  alreadySent?: boolean;
  provider?: 'meta_cloud_api' | 'custom_webhook';
  messageId?: string;
  recipient?: string;
  error?: string;
  errorCode?: string | number;
}

export interface WhatsappDeliveryLogEntry {
  id: string;
  orderNumber: string;
  recipient: string;
  customerName: string;
  status: 'sent' | 'failed';
  provider: string;
  messageId: string | null;
  error: string | null;
  itemCount: number;
  timestamp: string;
}

const DEFAULT_SETTINGS: WhatsappAutoDeliverySettings = {
  autoDeliveryEnabled: true,
  provider: 'meta_cloud_api',
  templateName: DEFAULT_TEMPLATE_NAME,
  templateLang: DEFAULT_TEMPLATE_LANG,
  deliveryMode: 'template',
  customClosingNote:
    'Save these Google Drive links for lifetime access. Reply here or email support@vaultzet.shop if you ever need assistance!',
  supportContactLine: `${SUPPORT_PHONE_DISPLAY} • ${SUPPORT_EMAIL}`,
};

// Warm-instance duplicate guard against simultaneous return/verify/webhook requests
const inMemoryWaSentCache = new Map<string, number>();
const IN_MEMORY_WA_TTL_MS = 15 * 60 * 1000;

/**
 * Formats any Indian or international phone number into Meta Cloud API E.164 digit format
 * (no leading `+`, e.g., `917895317940`). Returns empty string if invalid.
 */
export function formatWhatsappNumber(rawPhone?: string | null): string {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';

  // Strip leading 00 international prefix if present
  if (digits.startsWith('00') && digits.length > 10) {
    digits = digits.slice(2);
  }
  // Strip single leading 0 on Indian 11-digit mobile numbers
  if (digits.startsWith('0') && digits.length === 11 && /^[6-9]/.test(digits.slice(1))) {
    digits = digits.slice(1);
  }
  // 10-digit Indian mobile -> prepend 91
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  // Already 91XXXXXXXXXX
  if (digits.length === 12 && /^91[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  // General international E.164 digit range
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return '';
}

function getServerWhatsappCredentials() {
  const accessToken = (
    process.env.META_WHATSAPP_ACCESS_TOKEN ||
    process.env.WHATSAPP_ACCESS_TOKEN ||
    process.env.WHATSAPP_CLOUD_API_TOKEN ||
    ''
  ).trim();

  const phoneNumberId = (
    process.env.META_WHATSAPP_PHONE_NUMBER_ID ||
    process.env.WHATSAPP_PHONE_NUMBER_ID ||
    process.env.META_WA_PHONE_NUMBER_ID ||
    ''
  ).trim();

  const webhookUrl = (process.env.WHATSAPP_WEBHOOK_URL || '').trim();
  const webhookSecret = (process.env.WHATSAPP_WEBHOOK_SECRET || '').trim();
  const envTemplateName = (
    process.env.META_WHATSAPP_TEMPLATE_NAME ||
    process.env.WHATSAPP_TEMPLATE_NAME ||
    ''
  ).trim();
  const envTemplateLang = (
    process.env.META_WHATSAPP_TEMPLATE_LANG ||
    process.env.WHATSAPP_TEMPLATE_LANG ||
    ''
  ).trim();

  return {
    accessToken,
    phoneNumberId,
    webhookUrl,
    webhookSecret,
    envTemplateName,
    envTemplateLang,
  };
}

export function getWhatsappEnvStatus(): WhatsappEnvStatus {
  const creds = getServerWhatsappCredentials();
  const metaReady = Boolean(creds.accessToken && creds.phoneNumberId);
  const webhookReady = Boolean(creds.webhookUrl);
  const preview =
    creds.phoneNumberId.length > 6
      ? `${creds.phoneNumberId.slice(0, 4)}...${creds.phoneNumberId.slice(-4)}`
      : creds.phoneNumberId
      ? '***'
      : '';

  return {
    metaTokenConfigured: Boolean(creds.accessToken),
    phoneNumberIdConfigured: Boolean(creds.phoneNumberId),
    phoneNumberIdPreview: preview,
    webhookConfigured: webhookReady,
    envTemplateName: creds.envTemplateName || null,
    envTemplateLang: creds.envTemplateLang || null,
    ready: metaReady || webhookReady,
  };
}

export async function fetchWhatsappAutoDeliverySettings(): Promise<WhatsappAutoDeliverySettings> {
  const creds = getServerWhatsappCredentials();
  const base: WhatsappAutoDeliverySettings = {
    ...DEFAULT_SETTINGS,
    templateName: creds.envTemplateName || DEFAULT_SETTINGS.templateName,
    templateLang: creds.envTemplateLang || DEFAULT_SETTINGS.templateLang,
    provider: !creds.accessToken && creds.webhookUrl ? 'custom_webhook' : 'meta_cloud_api',
  };

  if (!db) return base;
  try {
    const snap = await getDoc(doc(db as Firestore, 'store_settings', 'whatsapp'));
    if (snap.exists()) {
      const data = snap.data() || {};
      const auto = data.modules?.autoDelivery;
      if (auto && typeof auto === 'object') {
        return {
          autoDeliveryEnabled:
            typeof auto.autoDeliveryEnabled === 'boolean'
              ? auto.autoDeliveryEnabled
              : base.autoDeliveryEnabled,
          provider:
            auto.provider === 'custom_webhook' || auto.provider === 'meta_cloud_api'
              ? auto.provider
              : base.provider,
          templateName:
            typeof auto.templateName === 'string' && auto.templateName.trim()
              ? creds.envTemplateName || auto.templateName.trim()
              : base.templateName,
          templateLang:
            typeof auto.templateLang === 'string' && auto.templateLang.trim()
              ? creds.envTemplateLang || auto.templateLang.trim()
              : base.templateLang,
          deliveryMode: auto.deliveryMode === 'text' ? 'text' : 'template',
          customClosingNote:
            typeof auto.customClosingNote === 'string' && auto.customClosingNote.trim()
              ? auto.customClosingNote.trim().slice(0, 350)
              : base.customClosingNote,
          supportContactLine:
            typeof auto.supportContactLine === 'string' && auto.supportContactLine.trim()
              ? auto.supportContactLine.trim().slice(0, 120)
              : base.supportContactLine,
        };
      }
    }
  } catch (err) {
    console.warn('[WhatsAppDelivery] Settings read fallback:', err);
  }
  return base;
}

export async function saveWhatsappAutoDeliverySettings(
  next: Partial<WhatsappAutoDeliverySettings>
): Promise<WhatsappAutoDeliverySettings> {
  const current = await fetchWhatsappAutoDeliverySettings();
  const merged: WhatsappAutoDeliverySettings = {
    autoDeliveryEnabled:
      typeof next.autoDeliveryEnabled === 'boolean'
        ? next.autoDeliveryEnabled
        : current.autoDeliveryEnabled,
    provider:
      next.provider === 'custom_webhook' || next.provider === 'meta_cloud_api'
        ? next.provider
        : current.provider,
    templateName:
      typeof next.templateName === 'string' && next.templateName.trim()
        ? next.templateName.trim().replace(/[^a-z0-9_]/gi, '_').toLowerCase().slice(0, 80)
        : current.templateName,
    templateLang:
      typeof next.templateLang === 'string' && next.templateLang.trim()
        ? next.templateLang.trim().slice(0, 20)
        : current.templateLang,
    deliveryMode: next.deliveryMode === 'text' ? 'text' : 'template',
    customClosingNote:
      typeof next.customClosingNote === 'string' && next.customClosingNote.trim()
        ? next.customClosingNote.trim().slice(0, 350)
        : current.customClosingNote,
    supportContactLine:
      typeof next.supportContactLine === 'string' && next.supportContactLine.trim()
        ? next.supportContactLine.trim().slice(0, 120)
        : current.supportContactLine,
  };

  if (db) {
    const docRef = doc(db as Firestore, 'store_settings', 'whatsapp');
    const snap = await getDoc(docRef).catch(() => null);
    const existingData = snap && snap.exists() ? snap.data() || {} : {};
    const existingModules =
      existingData.modules && typeof existingData.modules === 'object' ? existingData.modules : {};

    await setDoc(
      docRef,
      {
        ...existingData,
        modules: {
          ...existingModules,
          autoDelivery: merged,
        },
        updated_at: new Date().toISOString(),
      },
      { merge: true }
    );
  }

  return merged;
}

function collectOrderedBundleLinks(
  items: WhatsappDeliveryItem[],
  orderSuccessUrl: string
): Array<{ label: string; url: string }> {
  const seenUrls = new Set<string>();
  const collected: Array<{ label: string; url: string }> = [];

  for (const item of items) {
    const title = String(item.title || 'Digital Bundle').trim();
    const files = Array.isArray(item.files) ? item.files : [];

    for (const f of files) {
      const url = String(f?.file_url || '').trim();
      if (!url || !/^https?:\/\//i.test(url) || url.includes('/my-order') || seenUrls.has(url)) {
        continue;
      }
      seenUrls.add(url);
      const fileLabel = f.name ? `${f.name}` : title;
      collected.push({ label: fileLabel, url });
    }

    const directUrl = String(item.googleDriveLink || '').trim();
    if (
      directUrl &&
      /^https?:\/\//i.test(directUrl) &&
      !directUrl.includes('/my-order') &&
      !seenUrls.has(directUrl)
    ) {
      seenUrls.add(directUrl);
      collected.push({ label: title, url: directUrl });
    }
  }

  if (collected.length === 0) {
    collected.push({
      label: 'Access All Your Purchased Files',
      url: orderSuccessUrl,
    });
  }

  return collected;
}

function detectOrderFunnelType(items: WhatsappDeliveryItem[]): 'kids-sheet' | 'ebook' | 'reels' {
  if (
    items.some(
      (i) =>
        isKidsSheetIdentifier(i.id || i.slug || i.title) ||
        /kids.*sheet|worksheet/i.test(String(i.title || ''))
    )
  ) {
    return 'kids-sheet';
  }
  if (
    items.some(
      (i) =>
        isEbookProductIdentifier(i.id || i.slug || i.title) ||
        /non-negotiable rules|ebook/i.test(String(i.title || ''))
    )
  ) {
    return 'ebook';
  }
  return 'reels';
}

function sanitizeTemplateParam(val: string, maxLen = 900): string {
  // Meta Graph API (#132018) rejects newlines, tabs, and >3 consecutive spaces inside template text params
  return String(val || '')
    .replace(/[\r\n\t]+/g, ' | ')
    .replace(/\s{4,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Builds the 4 Meta Utility Template parameters (`{{1}}`..`{{4}}`) with zero newlines/tabs
 * matching `RECOMMENDED_META_WHATSAPP_TEMPLATE`.
 */
export function buildWhatsappTemplateParameters(params: {
  orderId: string;
  customerName: string;
  totalAmount: number;
  items: WhatsappDeliveryItem[];
  orderSuccessUrl: string;
}): [string, string, string, string] {
  const firstName =
    String(params.customerName || 'Customer')
      .trim()
      .split(/\s+/)[0] || 'Customer';
  const orderRef = `${params.orderId} (₹${Math.round(Number(params.totalAmount || 0))} Paid)`;
  const bundleNames =
    params.items
      .map((i) => String(i.title || 'Digital Pack').trim())
      .filter(Boolean)
      .join(' + ') || 'VaultZet Digital Pack';

  const links = collectOrderedBundleLinks(params.items, params.orderSuccessUrl);
  const directLinksPart = links
    .slice(0, 4)
    .map((l, idx) => (links.length > 1 ? `Pack ${idx + 1}: ${l.url}` : l.url))
    .join(' | ');
  const combinedAccessText = `${directLinksPart} | Order Page: ${params.orderSuccessUrl}`;

  return [
    sanitizeTemplateParam(firstName, 60) || 'Customer',
    sanitizeTemplateParam(orderRef, 80),
    sanitizeTemplateParam(bundleNames, 400),
    sanitizeTemplateParam(combinedAccessText, 950),
  ];
}

/**
 * Builds a rich, professional WhatsApp message with Thank-You Note, exact bundle Google Drive links,
 * category-specific opening/printing tips, and backup support portal info.
 */
export function buildProfessionalWhatsappOrderNote(params: {
  orderId: string;
  customerName: string;
  totalAmount: number;
  items: WhatsappDeliveryItem[];
  orderSuccessUrl: string;
  customClosingNote?: string;
}): string {
  const name = String(params.customerName || 'Valued Customer').trim() || 'Valued Customer';
  const amountStr = `₹${Math.round(Number(params.totalAmount || 0)).toLocaleString('en-IN')}`;
  const links = collectOrderedBundleLinks(params.items, params.orderSuccessUrl);
  const kind = detectOrderFunnelType(params.items);

  const itemsLines = params.items
    .map((it, idx) => `   ${idx + 1}. *${it.title}* (₹${Math.round(Number(it.price || 0))})`)
    .join('\n');

  const linksLines = links
    .map((l, idx) => `🔗 *${idx + 1}. ${l.label}:*\n${l.url}`)
    .join('\n\n');

  const helpfulNotes =
    kind === 'kids-sheet'
      ? [
          '• Tap each Google Drive link above to view or download PDFs & ZIP folders.',
          '• Print any worksheet cleanly in A4 Black & White or Color at home.',
          '• Tip: On Android/iPhone, open links in Chrome or Google Drive app to extract ZIP files easily.',
        ].join('\n')
      : kind === 'ebook'
        ? [
            '• Tap the Google Drive link above to open & save both Hindi & English PDF editions.',
            '• Works offline once downloaded on any mobile phone, tablet, or laptop.',
          ].join('\n')
        : [
            '• Tap each Google Drive link above to access all 1080P watermark-free files immediately.',
            '• Lifetime Access: Bookmark your Order Success Link below or save folders in your Google Drive.',
            '• Ready to post directly on Instagram Reels, YouTube Shorts, and Facebook.',
          ].join('\n');

  const closing =
    params.customClosingNote ||
    'Thank you for trusting VaultZet Store! Need any help? Just reply here or write to support@vaultzet.shop.';

  return `🎉 *Thank You, ${name}! Payment Confirmed* ✅

Your order on *VaultZet Store* is unlocked and ready for instant download.

🧾 *Order Reference:* #${params.orderId}
💳 *Amount Paid:* ${amountStr} (Cashfree Verified)

📦 *Your Purchased Bundle(s):*
${itemsLines}

⬇️ *Direct Google Drive Access Link(s):*
${linksLines}

🌐 *Permanent Order Access & Receipt Page:*
${params.orderSuccessUrl}

📌 *Quick Access Notes:*
${helpfulNotes}

🙏 ${closing}
📞 Support: ${SUPPORT_PHONE_DISPLAY} | ✉️ ${SUPPORT_EMAIL}`;
}

export const RECOMMENDED_META_WHATSAPP_TEMPLATE = {
  name: DEFAULT_TEMPLATE_NAME,
  category: 'UTILITY',
  language: DEFAULT_TEMPLATE_LANG,
  bodyText: `Hi {{1}}, thank you for your purchase at VaultZet Store!

Order ID: #{{2}}
Included Pack(s): {{3}}

Instant Google Drive & Order Access Link(s):
{{4}}

Important Notes:
- Save your Google Drive links for lifetime access.
- For ZIP packs on mobile, open in Chrome or Google Drive app.
- For any assistance, email support@vaultzet.shop or WhatsApp +91 78953 17940.

Thank you for choosing VaultZet Store!`,
  sampleValues: [
    'Rahul',
    'VZ-198035 (₹199 Paid)',
    '15,000+ Printable Kids Worksheets Bundle',
    'https://drive.google.com/drive/folders/sample | Order Page: https://www.vaultzet.shop/order-success?orderId=VZ-198035',
  ],
};

async function hasAlreadySentWhatsappForOrder(orderId: string): Promise<boolean> {
  const cleanOrderId = String(orderId || '').trim();
  if (!cleanOrderId) return false;

  const memTs = inMemoryWaSentCache.get(cleanOrderId);
  if (memTs && Date.now() - memTs < IN_MEMORY_WA_TTL_MS) {
    return true;
  }

  if (!db) return false;
  try {
    const snap = await getDocs(
      query(collection(db as Firestore, 'admin_audit_logs'), where('module', '==', AUDIT_MODULE))
    );
    const now = Date.now();
    for (const d of snap.docs) {
      const data = d.data() || {};
      if (typeof data.details !== 'string' || !data.details.startsWith('{')) continue;
      try {
        const parsed = JSON.parse(data.details);
        if (parsed.o !== cleanOrderId) continue;
        if (data.action === 'WA_DELIVERY_SENT') {
          inMemoryWaSentCache.set(cleanOrderId, now);
          return true;
        }
        if (
          data.action === 'WA_DELIVERY_IN_FLIGHT' &&
          parsed.ts &&
          now - Number(parsed.ts) < 45_000
        ) {
          return true;
        }
      } catch {}
    }
  } catch (err) {
    console.warn('[WhatsAppDelivery] Idempotency log lookup warning:', err);
  }
  return false;
}

async function recordWhatsappDeliveryAudit(
  action: 'WA_DELIVERY_IN_FLIGHT' | 'WA_DELIVERY_SENT' | 'WA_DELIVERY_FAILED',
  payload: {
    o: string;
    ph: string;
    nm: string;
    pr: string;
    mid?: string | null;
    cnt: number;
    err?: string | null;
    ts: number;
  }
): Promise<void> {
  if (!db) return;
  try {
    const compact = {
      o: String(payload.o || '').slice(0, 48),
      ph: String(payload.ph || '').slice(0, 24),
      nm: String(payload.nm || 'Customer').slice(0, 45),
      pr: String(payload.pr || 'meta_cloud_api').slice(0, 30),
      mid: payload.mid ? String(payload.mid).slice(0, 120) : null,
      cnt: Number(payload.cnt || 1),
      err: payload.err ? String(payload.err).slice(0, 220) : null,
      ts: payload.ts,
    };
    await addDoc(collection(db as Firestore, 'admin_audit_logs'), {
      adminEmail: 'whatsapp-bot@vaultzet.shop',
      action,
      module: AUDIT_MODULE,
      details: JSON.stringify(compact).slice(0, 960),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[WhatsAppDelivery] Audit write warning:', err);
  }
}

export async function fetchWhatsappDeliveryLogs(limitCount = 25): Promise<WhatsappDeliveryLogEntry[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(collection(db as Firestore, 'admin_audit_logs'), where('module', '==', AUDIT_MODULE))
    );
    const logs: WhatsappDeliveryLogEntry[] = [];
    for (const d of snap.docs) {
      const data = d.data() || {};
      if (data.action !== 'WA_DELIVERY_SENT' && data.action !== 'WA_DELIVERY_FAILED') continue;
      if (typeof data.details !== 'string' || !data.details.startsWith('{')) continue;
      try {
        const p = JSON.parse(data.details);
        const tsMs =
          typeof data.createdAt?.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Number(p.ts || 0);
        logs.push({
          id: d.id,
          orderNumber: String(p.o || ''),
          recipient: String(p.ph || ''),
          customerName: String(p.nm || 'Customer'),
          status: data.action === 'WA_DELIVERY_SENT' ? 'sent' : 'failed',
          provider: String(p.pr || 'meta_cloud_api'),
          messageId: p.mid || null,
          error: p.err || null,
          itemCount: Number(p.cnt || 1),
          timestamp: new Date(tsMs || Date.now()).toISOString(),
        });
      } catch {}
    }
    logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return logs.slice(0, limitCount);
  } catch (err) {
    console.warn('[WhatsAppDelivery] Could not read delivery logs:', err);
    return [];
  }
}

/**
 * Automatically sends a Thank-You Note + all purchased Google Drive Bundle Links
 * to the customer's entered phone/WhatsApp number right after payment succeeds.
 */
export async function sendOrderWhatsappDelivery(params: {
  orderId: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  items: WhatsappDeliveryItem[];
  orderSuccessUrl?: string;
  forceResend?: boolean;
}): Promise<WhatsappDeliveryResult> {
  const cleanOrderId = String(params.orderId || '').trim();
  const formattedPhone = formatWhatsappNumber(params.customerPhone);

  if (!formattedPhone) {
    return {
      success: false,
      skipped: true,
      error: `Invalid or missing phone number "${params.customerPhone || ''}"`,
    };
  }

  const settings = await fetchWhatsappAutoDeliverySettings();
  if (!settings.autoDeliveryEnabled && !params.forceResend) {
    return {
      success: false,
      skipped: true,
      error: 'WhatsApp auto-delivery is paused in Admin Settings',
    };
  }

  const creds = getServerWhatsappCredentials();
  if (!creds.accessToken && !creds.webhookUrl) {
    return {
      success: false,
      skipped: true,
      error:
        'WhatsApp API credentials not configured (set META_WHATSAPP_ACCESS_TOKEN and META_WHATSAPP_PHONE_NUMBER_ID in Vercel env vars)',
    };
  }

  if (!params.forceResend && cleanOrderId) {
    const duplicate = await hasAlreadySentWhatsappForOrder(cleanOrderId);
    if (duplicate) {
      return {
        success: true,
        alreadySent: true,
        recipient: formattedPhone,
      };
    }
  }

  const orderToken = generateOrderToken(cleanOrderId || `WA-${Date.now()}`);
  const orderSuccessUrl =
    params.orderSuccessUrl ||
    `${STORE_BASE_URL}/order-success?orderId=${encodeURIComponent(
      cleanOrderId
    )}&token=${encodeURIComponent(orderToken)}`;

  const items =
    Array.isArray(params.items) && params.items.length > 0
      ? params.items
      : [{ title: 'VaultZet Digital Bundle', price: params.totalAmount }];

  const fullTextNote = buildProfessionalWhatsappOrderNote({
    orderId: cleanOrderId,
    customerName: params.customerName,
    totalAmount: params.totalAmount,
    items,
    orderSuccessUrl,
    customClosingNote: settings.customClosingNote,
  });

  const links = collectOrderedBundleLinks(items, orderSuccessUrl);

  if (cleanOrderId) {
    inMemoryWaSentCache.set(cleanOrderId, Date.now());
    await recordWhatsappDeliveryAudit('WA_DELIVERY_IN_FLIGHT', {
      o: cleanOrderId,
      ph: formattedPhone,
      nm: params.customerName,
      pr: settings.provider,
      cnt: items.length,
      ts: Date.now(),
    });
  }

  // 1. Custom Webhook / BSP Fallback (if explicitly configured or selected)
  if ((settings.provider === 'custom_webhook' || !creds.accessToken) && creds.webhookUrl) {
    try {
      const res = await fetch(creds.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(creds.webhookSecret ? { 'x-webhook-secret': creds.webhookSecret } : {}),
        },
        body: JSON.stringify({
          event: 'order_whatsapp_delivery',
          orderId: cleanOrderId,
          customerName: params.customerName,
          phone: formattedPhone,
          phoneE164: `+${formattedPhone}`,
          totalAmount: params.totalAmount,
          items: items.map((i) => ({
            id: i.id,
            title: i.title,
            price: i.price,
          })),
          bundleLinks: links,
          orderSuccessUrl,
          messageText: fullTextNote,
          templateParams: buildWhatsappTemplateParameters({
            orderId: cleanOrderId,
            customerName: params.customerName,
            totalAmount: params.totalAmount,
            items,
            orderSuccessUrl,
          }),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const msgId = String(data?.messageId || data?.id || `wh_${Date.now()}`);
        await recordWhatsappDeliveryAudit('WA_DELIVERY_SENT', {
          o: cleanOrderId || 'TEST',
          ph: formattedPhone,
          nm: params.customerName,
          pr: 'custom_webhook',
          mid: msgId,
          cnt: items.length,
          ts: Date.now(),
        });
        return {
          success: true,
          provider: 'custom_webhook',
          messageId: msgId,
          recipient: formattedPhone,
        };
      }
      const errMsg = data?.error || data?.message || `Webhook HTTP ${res.status}`;
      await recordWhatsappDeliveryAudit('WA_DELIVERY_FAILED', {
        o: cleanOrderId || 'TEST',
        ph: formattedPhone,
        nm: params.customerName,
        pr: 'custom_webhook',
        cnt: items.length,
        err: errMsg,
        ts: Date.now(),
      });
      return {
        success: false,
        provider: 'custom_webhook',
        recipient: formattedPhone,
        error: errMsg,
      };
    } catch (err: any) {
      const errMsg = err?.message || 'Custom WhatsApp webhook request failed';
      await recordWhatsappDeliveryAudit('WA_DELIVERY_FAILED', {
        o: cleanOrderId || 'TEST',
        ph: formattedPhone,
        nm: params.customerName,
        pr: 'custom_webhook',
        cnt: items.length,
        err: errMsg,
        ts: Date.now(),
      });
      return {
        success: false,
        provider: 'custom_webhook',
        recipient: formattedPhone,
        error: errMsg,
      };
    }
  }

  // 2. Meta Official WhatsApp Cloud API
  if (!creds.accessToken || !creds.phoneNumberId) {
    return {
      success: false,
      skipped: true,
      error: 'Missing META_WHATSAPP_ACCESS_TOKEN or META_WHATSAPP_PHONE_NUMBER_ID',
    };
  }

  const endpoint = `https://graph.facebook.com/${DEFAULT_META_GRAPH_VERSION}/${encodeURIComponent(
    creds.phoneNumberId
  )}/messages`;

  const bodyParams = buildWhatsappTemplateParameters({
    orderId: cleanOrderId || `TEST-${Math.floor(1000 + Math.random() * 9000)}`,
    customerName: params.customerName,
    totalAmount: params.totalAmount,
    items,
    orderSuccessUrl,
  });

  const graphPayload =
    settings.deliveryMode === 'text'
      ? {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: formattedPhone,
          type: 'text',
          text: {
            preview_url: true,
            body: fullTextNote.slice(0, 4096),
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: formattedPhone,
          type: 'template',
          template: {
            name: settings.templateName || DEFAULT_TEMPLATE_NAME,
            language: { code: settings.templateLang || DEFAULT_TEMPLATE_LANG },
            components: [
              {
                type: 'body',
                parameters: bodyParams.map((text) => ({
                  type: 'text',
                  text,
                })),
              },
            ],
          },
        };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(graphPayload),
    });

    const data = await res.json().catch(() => ({}));
    const wamid = data?.messages?.[0]?.id;

    if (res.ok && wamid) {
      await recordWhatsappDeliveryAudit('WA_DELIVERY_SENT', {
        o: cleanOrderId || 'TEST',
        ph: formattedPhone,
        nm: params.customerName,
        pr: 'meta_cloud_api',
        mid: String(wamid),
        cnt: items.length,
        ts: Date.now(),
      });
      return {
        success: true,
        provider: 'meta_cloud_api',
        messageId: String(wamid),
        recipient: formattedPhone,
      };
    }

    if (cleanOrderId) inMemoryWaSentCache.delete(cleanOrderId);

    const metaErr = data?.error || {};
    const errMsg =
      metaErr.error_user_msg ||
      metaErr.message ||
      `Meta WhatsApp API HTTP ${res.status}`;
    const errCode = metaErr.code;

    await recordWhatsappDeliveryAudit('WA_DELIVERY_FAILED', {
      o: cleanOrderId || 'TEST',
      ph: formattedPhone,
      nm: params.customerName,
      pr: 'meta_cloud_api',
      cnt: items.length,
      err: errCode ? `[#${errCode}] ${errMsg}` : errMsg,
      ts: Date.now(),
    });

    return {
      success: false,
      provider: 'meta_cloud_api',
      recipient: formattedPhone,
      error: errMsg,
      errorCode: errCode,
    };
  } catch (err: any) {
    if (cleanOrderId) inMemoryWaSentCache.delete(cleanOrderId);
    const errMsg = err?.message || 'Meta WhatsApp Cloud API network exception';
    await recordWhatsappDeliveryAudit('WA_DELIVERY_FAILED', {
      o: cleanOrderId || 'TEST',
      ph: formattedPhone,
      nm: params.customerName,
      pr: 'meta_cloud_api',
      cnt: items.length,
      err: errMsg,
      ts: Date.now(),
    });
    return {
      success: false,
      provider: 'meta_cloud_api',
      recipient: formattedPhone,
      error: errMsg,
    };
  }
}
