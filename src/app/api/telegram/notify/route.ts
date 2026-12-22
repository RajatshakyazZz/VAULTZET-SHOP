import { NextResponse } from 'next/server';
import {
  sendAbandonedOrPendingTelegramAlert,
  sendSaleSuccessTelegramAlert,
  sendProductAddedTelegramAlert,
  sendLeadCapturedTelegramAlert,
  sendStoreCommandReport,
} from '@/lib/telegram';
import {
  checkRateLimit,
  getAdminCorsHeaders,
  getClientIp,
  isAuthorizedAdmin,
} from '@/lib/adminAuth';

const PRIVILEGED_EVENTS = new Set(['sale_completed', 'product_added', 'night_summary']);

function clampStr(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizePublicPayload(raw: Record<string, any>): Record<string, any> {
  if (!raw || typeof raw !== 'object') return {};
  const customer =
    raw.customer && typeof raw.customer === 'object'
      ? {
          fullName: clampStr(raw.customer.fullName, 100),
          email: clampStr(raw.customer.email, 120),
          phone: clampStr(raw.customer.phone, 32),
        }
      : undefined;

  return {
    orderNumber: clampStr(raw.orderNumber, 64),
    customer,
    customerName: clampStr(raw.customerName, 100),
    customerEmail: clampStr(raw.customerEmail, 120),
    customerPhone: clampStr(raw.customerPhone, 32),
    productTitle: clampStr(raw.productTitle, 160),
    reason: clampStr(raw.reason, 200),
    orderBump: raw.orderBump && typeof raw.orderBump === 'object' ? raw.orderBump : undefined,
    amount: Number.isFinite(Number(raw.amount)) ? Number(raw.amount) : undefined,
    totalAmount: Number.isFinite(Number(raw.totalAmount)) ? Number(raw.totalAmount) : undefined,
    status: clampStr(raw.status, 32),
    source: clampStr(raw.source, 64),
    items: Array.isArray(raw.items) ? raw.items.slice(0, 12) : undefined,
    metaAttribution: raw.metaAttribution && typeof raw.metaAttribution === 'object' ? raw.metaAttribution : undefined,
  };
}

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, 'POST, OPTIONS'),
  });
}

export async function POST(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, 'POST, OPTIONS');

  try {
    const body = await request.json();
    const event = String(body.event || body.type || '').trim();
    const rawData = body.data || body;

    if (!event) {
      return NextResponse.json(
        { success: false, error: 'Missing event type' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (PRIVILEGED_EVENTS.has(event)) {
      if (!isAuthorizedAdmin(request)) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized admin notification event' },
          { status: 401, headers: corsHeaders }
        );
      }
    } else {
      const ip = getClientIp(request);
      const limit = checkRateLimit(`tg_pub:${ip}`, 8, 5 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { success: false, error: 'Rate limit exceeded' },
          {
            status: 429,
            headers: {
              ...corsHeaders,
              'Retry-After': String(limit.retryAfterSec),
            },
          }
        );
      }
    }

    const data = PRIVILEGED_EVENTS.has(event)
      ? rawData
      : { ...rawData, ...sanitizePublicPayload(rawData) };

    let ok = false;

    if (event === 'payment_abandoned') {
      ok = await sendAbandonedOrPendingTelegramAlert(data, 'payment_abandoned');
    } else if (event === 'checkout_initiated') {
      ok = await sendAbandonedOrPendingTelegramAlert(data, 'checkout_initiated');
    } else if (event === 'sale_completed') {
      ok = await sendSaleSuccessTelegramAlert(data);
    } else if (event === 'product_added') {
      ok = await sendProductAddedTelegramAlert(data);
    } else if (event === 'lead_captured') {
      ok = await sendLeadCapturedTelegramAlert(data);
    } else if (event === 'night_summary') {
      ok = await sendStoreCommandReport('night_summary');
    } else {
      return NextResponse.json(
        { success: false, error: `Unknown event type: ${event}` },
        { status: 400, headers: corsHeaders }
      );
    }

    return NextResponse.json({ success: ok }, { headers: corsHeaders });
  } catch (err: any) {
    console.error('Error in /api/telegram/notify:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
