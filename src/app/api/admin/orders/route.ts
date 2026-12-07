import { NextResponse, after } from 'next/server';
import { doc, updateDoc, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  fetchAdminOrders,
  findOrderDoc,
  reconcilePendingOrdersWithCashfree,
  verifyOrderWithCashfree,
} from '@/lib/adminOrderDelivery';
import {
  fetchAbandonedRecoveryStats,
  processDueAbandonedRecoveries,
} from '@/lib/abandonedRecovery';

const ALLOWED_METHODS = 'GET, PATCH, OPTIONS';

const ALLOWED_STATUSES = new Set([
  'pending',
  'processing',
  'completed',
  'on-hold',
  'failed',
  'refunded',
  'cancelled',
]);

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const search = searchParams.get('q') || '';
    const limitParam = Number(searchParams.get('limit') || 400);

    const [{ orders, summary }, recoveryStats] = await Promise.all([
      fetchAdminOrders({
        status,
        search,
        limit: isNaN(limitParam) ? 400 : limitParam,
      }),
      fetchAbandonedRecoveryStats(),
    ]);

    // Opportunistically process any overdue recovery emails in background via Next.js after()
    after(async () => {
      await processDueAbandonedRecoveries({ maxBatch: 10 }).catch(() => {});
    });

    const resendConfigured = Boolean(
      (process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY || '').trim()
    );
    const fromEmail = (
      process.env.RESEND_FROM_EMAIL ||
      process.env.EMAIL_FROM ||
      'VaultZet <orders@vaultzet.shop>'
    ).trim();

    return NextResponse.json(
      {
        success: true,
        orders,
        summary,
        recoveryStats,
        emailConfig: {
          resendConfigured,
          fromEmail,
        },
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load orders' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function PATCH(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }

  try {
    const body = await request.json();
    const action = String(body?.action || 'update_status');

    if (action === 'reconcile_pending') {
      const result = await reconcilePendingOrdersWithCashfree({
        limit: Number(body?.limit || 30),
      });
      return NextResponse.json(result, {
        status: result.checked === 0 && result.error ? 500 : 200,
        headers: corsHeaders,
      });
    }

    const orderId = String(body?.orderId || '').trim();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'orderId is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (action === 'verify_cashfree') {
      const result = await verifyOrderWithCashfree({
        orderId,
        syncIfPaid: Boolean(body?.syncIfPaid),
      });
      return NextResponse.json(result, {
        status: result.success ? 200 : 400,
        headers: corsHeaders,
      });
    }

    const nextStatus = String(body?.status || '').toLowerCase().trim();
    if (!ALLOWED_STATUSES.has(nextStatus)) {
      return NextResponse.json(
        { success: false, error: `Unsupported order status "${nextStatus}"` },
        { status: 400, headers: corsHeaders }
      );
    }

    const found = await findOrderDoc(orderId);
    if (!found) {
      return NextResponse.json(
        { success: false, error: `Order #${orderId} not found` },
        { status: 404, headers: corsHeaders }
      );
    }

    if (db) {
      await updateDoc(doc(db as Firestore, 'orders', found.docId), {
        status: nextStatus,
      });
    }

    return NextResponse.json(
      {
        success: true,
        orderId: found.docId,
        orderNumber: String(found.data.orderNumber || found.docId),
        status: nextStatus,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update order' },
      { status: 500, headers: corsHeaders }
    );
  }
}
