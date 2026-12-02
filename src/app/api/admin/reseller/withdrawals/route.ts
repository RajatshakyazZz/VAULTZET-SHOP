import { NextResponse } from 'next/server';
import { updateWithdrawalStatus, getAllWithdrawals, deleteWithdrawalRequest } from '@/lib/resellerService';
import { getAdminCorsHeaders, isAuthorizedAdmin } from '@/lib/adminAuth';

const ALLOWED_METHODS = 'GET, POST, PATCH, DELETE, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 401, headers: corsHeaders });
  }

  try {
    const withdrawals = await getAllWithdrawals();
    return NextResponse.json({ success: true, withdrawals }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function PATCH(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 401, headers: corsHeaders });
  }

  try {
    const body = await request.json();
    const {
      withdrawalId,
      status,
      payoutReference,
      adminNotes,
      rejectionReason,
      processedBy,
    } = body;

    if (!withdrawalId || !['approved', 'processing', 'paid', 'rejected'].includes(status)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid parameters: withdrawalId and status (approved | processing | paid | rejected) required.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const result = await updateWithdrawalStatus({
      withdrawalId,
      status,
      payoutReference,
      adminNotes,
      rejectionReason,
      processedBy: processedBy || 'admin@vaultzet.shop',
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to update withdrawal status.' },
        { status: 400, headers: corsHeaders }
      );
    }

    return NextResponse.json({
      success: true,
      withdrawalId,
      status,
      withdrawal: result.withdrawal,
    }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 401, headers: corsHeaders });
  }

  try {
    const { searchParams } = new URL(request.url);
    const withdrawalId = searchParams.get('id') || searchParams.get('withdrawalId');
    if (!withdrawalId) {
      return NextResponse.json(
        { success: false, error: 'withdrawalId or id query parameter is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    const result = await deleteWithdrawalRequest(withdrawalId);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400, headers: corsHeaders });
    }

    return NextResponse.json({ success: true, deletedId: withdrawalId }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}
