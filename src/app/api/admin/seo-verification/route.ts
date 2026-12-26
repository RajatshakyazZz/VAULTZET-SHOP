import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import { extractVerificationToken } from '@/lib/growthSuiteShared';
import {
  getSeoVerificationConfig,
  saveSeoVerificationConfig,
} from '@/lib/growthSuiteStore';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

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
    const config = await getSeoVerificationConfig();
    return NextResponse.json(
      {
        success: true,
        google: config.google || process.env.NEXT_PUBLIC_GSC_VERIFICATION || '',
        bing: config.bing || process.env.NEXT_PUBLIC_BING_VERIFICATION || '',
        updatedAt: config.updatedAt || null,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load SEO verification config.' },
      { status: 500, headers: corsHeaders }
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
    const google = extractVerificationToken(
      String(body?.google ?? body?.googleInput ?? ''),
      'google-site-verification'
    );
    const bing = extractVerificationToken(
      String(body?.bing ?? body?.bingInput ?? ''),
      'msvalidate.01'
    );

    const saved = await saveSeoVerificationConfig({ google, bing });
    try {
      revalidatePath('/', 'layout');
    } catch {}

    return NextResponse.json(
      {
        success: true,
        google: saved.google,
        bing: saved.bing,
        updatedAt: saved.updatedAt,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save SEO verification tags.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
