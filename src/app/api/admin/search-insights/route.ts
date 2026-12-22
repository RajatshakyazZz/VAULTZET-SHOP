import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';

const ALLOWED_METHODS = 'GET, PATCH, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

function disabledResponse(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }
  return NextResponse.json(
    { success: false, error: 'Search Insights is disabled.' },
    { status: 404, headers: corsHeaders }
  );
}

export async function GET(request: Request) {
  return disabledResponse(request);
}

export async function PATCH(request: Request) {
  return disabledResponse(request);
}

export async function POST(request: Request) {
  return disabledResponse(request);
}
