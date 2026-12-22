import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import { dispatchAdminOrderResendEmail } from '@/lib/adminOrderDelivery';

const ALLOWED_METHODS = 'POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

export async function POST(request: Request) {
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
    const orderId = String(body?.orderId || '').trim();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'orderId is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    const overrideEmail =
      typeof body?.overrideEmail === 'string' && body.overrideEmail.trim()
        ? body.overrideEmail.trim()
        : undefined;

    const markCompleted =
      typeof body?.markCompleted === 'boolean' ? body.markCompleted : true;

    const forceResend =
      typeof body?.forceResend === 'boolean' ? body.forceResend : true;

    const adminActor =
      typeof body?.adminActor === 'string' && body.adminActor.trim()
        ? body.adminActor.trim()
        : 'admin@vaultzet.shop';

    const result = await dispatchAdminOrderResendEmail({
      orderId,
      overrideEmail,
      markCompleted,
      forceResend,
      adminActor,
    });

    return NextResponse.json(result, {
      status: result.statusCode || (result.success ? 200 : 400),
      headers: corsHeaders,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Unexpected error while sending Resend delivery email',
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
