import { NextResponse, after } from 'next/server';
import {
  checkRateLimit,
  getAdminCorsHeaders,
  getClientIp,
} from '@/lib/adminAuth';
import {
  normalizeIndianPhone,
  normalizeRecoverableEmail,
  processDueAbandonedRecoveries,
  scheduleAbandonedRecovery,
  type RecoveryTriggerReason,
} from '@/lib/abandonedRecovery';
import { sendLeadCapturedTelegramAlert } from '@/lib/telegram';

const ALLOWED_METHODS = 'POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

export async function POST(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);

  const ip = getClientIp(request);
  const limit = checkRateLimit(`orders_lead:${ip}`, 15, 5 * 60 * 1000);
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

  try {
    const body = await request.json();
    const customerRaw = body?.customer || {};
    const orderDetailsRaw = body?.orderDetails || {};

    const cleanName = String(customerRaw?.fullName || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 90);
    const cleanEmail = normalizeRecoverableEmail(customerRaw?.email);
    const cleanPhone = normalizeIndianPhone(customerRaw?.phone);

    const items = Array.isArray(body?.items)
      ? body.items
      : Array.isArray(orderDetailsRaw?.items)
        ? orderDetailsRaw.items
        : [];
    const orderBump = body?.orderBump || orderDetailsRaw?.orderBump || null;
    const orderBumps = Array.isArray(body?.orderBumps)
      ? body.orderBumps
      : Array.isArray(orderDetailsRaw?.orderBumps)
        ? orderDetailsRaw.orderBumps
        : [];
    const totalAmount = Math.max(
      1,
      Math.round(Number(body?.totalAmount ?? orderDetailsRaw?.totalAmount ?? 0))
    );

    const triggerReasonRaw = String(body?.triggerReason || 'lead_captured').trim();
    const triggerReason: RecoveryTriggerReason =
      triggerReasonRaw === 'payment_failed' ||
      triggerReasonRaw === 'payment_dropped' ||
      triggerReasonRaw === 'checkout_pending'
        ? triggerReasonRaw
        : 'lead_captured';

    const isDropOrFailure =
      triggerReason === 'payment_failed' ||
      triggerReason === 'payment_dropped' ||
      triggerReason === 'checkout_pending';

    // Require valid email (plus 10-digit phone for form-fill leads) before scheduling email recovery
    const canScheduleEmail =
      Boolean(cleanEmail) &&
      items.length > 0 &&
      (isDropOrFailure || cleanPhone.length === 10);

    let scheduleOutcome: {
      scheduled: boolean;
      mode?: 'resend_scheduled' | 'queue_sweep';
      outboxId?: string;
      resendId?: string | null;
      dueAtMs?: number;
      reason?: string;
    } = { scheduled: false, reason: 'Incomplete email or phone' };

    if (canScheduleEmail) {
      scheduleOutcome = await scheduleAbandonedRecovery({
        orderNumber: body?.orderNumber ? String(body.orderNumber).trim().slice(0, 64) : undefined,
        customer: {
          fullName: cleanName || 'Customer',
          email: cleanEmail,
          phone: cleanPhone,
        },
        items,
        orderBump,
        orderBumps,
        totalAmount,
        triggerReason,
        failureReason: body?.failureReason ? String(body.failureReason).trim().slice(0, 180) : undefined,
        sourceFunnel: body?.sourceFunnel ? String(body.sourceFunnel).trim().slice(0, 40) : undefined,
        resellerSlug: body?.resellerSlug ? String(body.resellerSlug).trim().slice(0, 80) : undefined,
        couponCode: body?.couponCode ? String(body.couponCode).trim().slice(0, 40) : undefined,
        sourcePageUrl: body?.sourcePageUrl ? String(body.sourcePageUrl).trim().slice(0, 300) : undefined,
      });
    }

    const notifyTelegram = Boolean(body?.notifyTelegram);

    after(async () => {
      if (notifyTelegram && (cleanPhone.length === 10 || cleanEmail)) {
        try {
          await sendLeadCapturedTelegramAlert({
            orderNumber: body?.orderNumber ? String(body.orderNumber).trim() : 'LIVE-LEAD',
            customer: {
              fullName: cleanName || 'Checkout Visitor',
              email: cleanEmail || String(customerRaw?.email || 'Typing...').trim(),
              phone: cleanPhone || String(customerRaw?.phone || 'N/A').trim(),
            },
            items,
            orderBump: orderBump && orderBump.title ? orderBump : null,
            totalAmount,
            metaAttribution:
              body?.metaAttribution && typeof body.metaAttribution === 'object'
                ? body.metaAttribution
                : undefined,
            resellerSlug: body?.resellerSlug ? String(body.resellerSlug).trim() : undefined,
          });
        } catch {}
      }

      // Opportunistically sweep any previously queued leads whose 5-minute window elapsed
      await processDueAbandonedRecoveries({ maxBatch: 8 }).catch(() => {});
    });

    return NextResponse.json(
      {
        success: true,
        scheduled: scheduleOutcome.scheduled,
        mode: scheduleOutcome.mode || null,
        outboxId: scheduleOutcome.outboxId || null,
        dueAtMs: scheduleOutcome.dueAtMs || null,
        scheduledInSec: scheduleOutcome.dueAtMs
          ? Math.max(0, Math.round((scheduleOutcome.dueAtMs - Date.now()) / 1000))
          : null,
        reason: scheduleOutcome.reason || null,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to record lead recovery' },
      { status: 500, headers: corsHeaders }
    );
  }
}
