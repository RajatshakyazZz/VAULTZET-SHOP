import { NextResponse } from 'next/server';
import { getAllResellersAnalytics, getResellerAnalytics } from '@/lib/resellerService';
import { getAdminCorsHeaders, isAuthorizedAdmin } from '@/lib/adminAuth';

const ALLOWED_METHODS = 'GET, OPTIONS';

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
    const { searchParams } = new URL(request.url);
    const uid = searchParams.get('uid');

    if (uid) {
      const data = await getResellerAnalytics(uid);
      if (!data) {
        return NextResponse.json(
          { success: false, error: 'Reseller not found' },
          { status: 404, headers: corsHeaders }
        );
      }
      return NextResponse.json({ success: true, reseller: data }, { headers: corsHeaders });
    }

    const resellers = await getAllResellersAnalytics();
    return NextResponse.json({ success: true, resellers }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500, headers: corsHeaders }
    );
  }
}
