import { Order } from '../api/types';

export type OrderChannel =
  | 'Meta Ads'
  | 'Reseller'
  | 'Google Organic'
  | 'ChatGPT / AI'
  | 'Direct / Bio';

export type AttributionDimension = 'adset' | 'ad' | 'campaign' | 'placement';

export function getIstDateKey(dateVal: any): string {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

export function getIstHour(dateVal: any): number {
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return 0;
  const hourStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(d);
  const parsed = parseInt(hourStr, 10);
  return isNaN(parsed) ? 0 : parsed % 24;
}

export function classifyOrderChannel(order: Order): OrderChannel {
  if (order.reseller_slug || order.reseller_name) {
    return 'Reseller';
  }

  const attr = order.meta_attribution;
  const src = String(attr?.utmSource || '').toLowerCase();
  const med = String(attr?.utmMedium || '').toLowerCase();
  const ref = String(attr?.referrer || '').toLowerCase();
  const url = String(attr?.eventSourceUrl || '').toLowerCase();

  if (
    Boolean(attr?.fbc) ||
    /^(fb|ig|facebook|instagram|meta|an|msg)$/i.test(src) ||
    src.includes('facebook') ||
    src.includes('instagram') ||
    src.includes('meta') ||
    url.includes('fbclid=') ||
    ref.includes('instagram.com') ||
    ref.includes('facebook.com') ||
    ref.includes('l.instagram.com') ||
    ref.includes('lm.facebook.com') ||
    med.includes('reels') ||
    med.includes('feed') ||
    med.includes('stories')
  ) {
    return 'Meta Ads';
  }

  if (
    src.includes('chatgpt') ||
    src.includes('openai') ||
    src.includes('perplexity') ||
    ref.includes('chatgpt.com') ||
    ref.includes('openai.com') ||
    ref.includes('perplexity.ai')
  ) {
    return 'ChatGPT / AI';
  }

  if (src.includes('google') || ref.includes('google.')) {
    return 'Google Organic';
  }

  return 'Direct / Bio';
}

export function getOrderBumps(order: Order) {
  return Array.isArray(order.order_bumps) ? order.order_bumps : [];
}

export interface ProductRevenueRow {
  id: string;
  name: string;
  sales_count: number;
  revenueInr: number;
  isFreeBonusOnly: boolean;
}

export function aggregateProductRevenue(orders: Order[]): ProductRevenueRow[] {
  const map = new Map<
    string,
    { id: string; name: string; sales_count: number; revenueInr: number; paidHits: number }
  >();

  orders.forEach((o) => {
    const bumps = getOrderBumps(o);
    const entries = [
      ...(o.items || []).map((it, idx) => ({
        key: String(it.product_id || it.name || `item-${idx}`),
        id: String(it.product_id || it.name || `item-${idx}`),
        name: it.name || 'Digital Bundle',
        rawPrice: Math.max(0, Number(it.total ?? it.subtotal ?? 0)),
      })),
      ...bumps.map((b, idx) => ({
        key: String(b.id || b.slug || b.title || `bump-${idx}`),
        id: String(b.id || b.slug || `bump-${idx}`),
        name: `${b.title} (Bump)`,
        rawPrice: Math.max(0, Number(b.price ?? 0)),
      })),
    ];

    if (entries.length === 0) return;

    const rawSum = entries.reduce((sum, e) => sum + e.rawPrice, 0);
    const netTotal = Math.max(0, Number(o.total || 0));

    entries.forEach((entry) => {
      let attributed = 0;
      if (rawSum > 0) {
        attributed = (entry.rawPrice / rawSum) * netTotal;
      } else if (entries.length === 1) {
        attributed = netTotal;
      }

      const prev = map.get(entry.key);
      if (!prev) {
        map.set(entry.key, {
          id: entry.id,
          name: entry.name,
          sales_count: 1,
          revenueInr: attributed,
          paidHits: attributed > 0 ? 1 : 0,
        });
      } else {
        prev.sales_count += 1;
        prev.revenueInr += attributed;
        if (attributed > 0) prev.paidHits += 1;
      }
    });
  });

  return Array.from(map.values())
    .map((row) => ({
      id: row.id,
      name: row.name,
      sales_count: row.sales_count,
      revenueInr: Math.round(row.revenueInr),
      isFreeBonusOnly: row.paidHits === 0 && row.revenueInr === 0,
    }))
    .sort((a, b) => b.revenueInr - a.revenueInr || b.sales_count - a.sales_count);
}

export function resolveAttributionValue(order: Order, dim: AttributionDimension): string {
  const attr = order.meta_attribution;
  if (!attr) return 'Unattributed';
  if (dim === 'adset') return attr.utmTerm?.trim() || 'Not Tagged';
  if (dim === 'ad') return attr.utmContent?.trim() || 'Not Tagged';
  if (dim === 'campaign') return attr.utmCampaign?.trim() || 'Not Tagged';
  if (dim === 'placement') return attr.utmMedium?.trim() || 'Not Tagged';
  return 'Not Tagged';
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.length === 10) {
    digits = `91${digits}`;
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = `91${digits.slice(1)}`;
  }
  const encoded = encodeURIComponent(message);
  if (!digits || digits.length < 10) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${digits}?text=${encoded}`;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportOrdersToCsv(orders: Order[], filename: string): void {
  const headers = [
    'Order Number',
    'Date (IST)',
    'Status',
    'Total INR',
    'Discount INR',
    'Coupon Code',
    'Customer Name',
    'Customer Email',
    'Customer Phone',
    'Products',
    'Order Bumps',
    'Channel',
    'Meta Campaign',
    'Meta Ad Set',
    'Meta Ad',
    'Meta Placement',
    'CAPI Status',
    'Email Status',
    'Payment Method',
    'Transaction ID',
  ];

  const rows = orders.map((o) => {
    const istDate = (() => {
      try {
        return new Date(o.date_created).toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        });
      } catch {
        return o.date_created;
      }
    })();

    const itemNames = (o.items || []).map((it) => `${it.name} (${it.license})`).join(' | ');
    const bumpNames = getOrderBumps(o)
      .map((b) => `${b.title} (₹${b.price})`)
      .join(' | ');

    return [
      o.order_number,
      istDate,
      o.status,
      o.total,
      o.discount_amount || 0,
      o.coupon_code || '',
      `${o.customer.first_name} ${o.customer.last_name || ''}`.trim(),
      o.customer.email,
      o.customer.phone || '',
      itemNames,
      bumpNames,
      classifyOrderChannel(o),
      o.meta_attribution?.utmCampaign || '',
      o.meta_attribution?.utmTerm || '',
      o.meta_attribution?.utmContent || '',
      o.meta_attribution?.utmMedium || '',
      o.purchase_event_status || '',
      o.email_delivery_status || (o.google_drive_sent ? 'delivered' : 'pending'),
      o.payment_method,
      o.transaction_id || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
