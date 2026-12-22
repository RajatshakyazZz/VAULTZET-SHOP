import { NextResponse } from 'next/server';
import broadcastLeads from '@/data/broadcastLeads.json';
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
    return NextResponse.json(
      { success: false, error: 'Unauthorized access' },
      { status: 401, headers: corsHeaders }
    );
  }

  return NextResponse.json(
    { success: true, leads: broadcastLeads },
    { headers: corsHeaders }
  );
}
