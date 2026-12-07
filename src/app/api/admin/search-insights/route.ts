import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  cleanupExpiredSearchData,
  querySearchInsights,
  updateSearchTermTag,
} from '@/lib/searchInsightsStore';
import { isValidSearchTag, type SearchTermTag } from '@/lib/searchInsightsShared';

const ALLOWED_METHODS = 'GET, PATCH, POST, OPTIONS';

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
    const preset = searchParams.get('preset') || '7d';
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const tab = searchParams.get('tab') || 'top';
    const q = searchParams.get('q') || '';
    const sortBy = searchParams.get('sortBy') || undefined;
    const sortDir = searchParams.get('sortDir') || 'desc';
    const page = Number(searchParams.get('page') || 1);
    const pageSize = Number(searchParams.get('pageSize') || 20);

    const data = await querySearchInsights({
      preset,
      startDate,
      endDate,
      tab,
      q,
      sortBy,
      sortDir,
      page,
      pageSize,
    });

    return NextResponse.json(
      { success: true, ...data },
      { status: 200, headers: corsHeaders }
    );
  } catch (err: any) {
    const msg = String(err?.message || 'Could not load search insights.');
    const isClientError =
      msg.includes('Custom date range') ||
      msg.includes('Start date') ||
      msg.includes('cannot exceed');
    return NextResponse.json(
      { success: false, error: msg },
      { status: isClientError ? 400 : 500, headers: corsHeaders }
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
    const body = await request.json().catch(() => ({}));
    const term = String(body?.term || '');
    const rawTag = body?.tag;

    let tag: SearchTermTag | null = null;
    if (rawTag !== null && rawTag !== undefined && rawTag !== '') {
      if (!isValidSearchTag(rawTag)) {
        return NextResponse.json(
          { success: false, error: 'Unsupported search term tag.' },
          { status: 400, headers: corsHeaders }
        );
      }
      tag = rawTag;
    }

    const updated = await updateSearchTermTag({
      term,
      tag,
      adminEmail: 'admin@vaultzet.shop',
    });

    return NextResponse.json(
      { success: true, ...updated },
      { status: 200, headers: corsHeaders }
    );
  } catch (err: any) {
    const msg = String(err?.message || 'Could not update search term tag.');
    const isBadInput = msg.includes('Invalid search');
    return NextResponse.json(
      { success: false, error: msg },
      { status: isBadInput ? 400 : 500, headers: corsHeaders }
    );
  }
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
    const body = await request.json().catch(() => ({}));
    if (body?.action === 'cleanup') {
      const cleanupResult = await cleanupExpiredSearchData();
      return NextResponse.json(
        { success: true, ...cleanupResult },
        { status: 200, headers: corsHeaders }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Unsupported maintenance action.' },
      { status: 400, headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Cleanup failed.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
