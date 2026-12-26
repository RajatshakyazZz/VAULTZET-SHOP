import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  deleteUrlRedirect,
  listUrlRedirects,
  saveUrlRedirect,
} from '@/lib/growthSuiteStore';

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

function normalizeFromPath(p: string): string {
  let clean = String(p || '').trim().split('?')[0].split('#')[0];
  if (!clean.startsWith('/')) clean = `/${clean}`;
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  return clean;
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
    const redirects = await listUrlRedirects();
    return NextResponse.json(
      {
        success: true,
        redirects: redirects.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load redirects.' },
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
    const fromPath = normalizeFromPath(body?.fromPath || '');
    const toUrl = String(body?.toUrl || '').trim();
    const statusCode = Number(body?.statusCode) === 302 ? 302 : 301;

    if (!fromPath || fromPath === '/' || !toUrl) {
      return NextResponse.json(
        { success: false, error: 'Valid source path (e.g. /old-slug) and destination URL are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (fromPath.toLowerCase() === toUrl.toLowerCase()) {
      return NextResponse.json(
        { success: false, error: 'Redirect loop blocked: source and destination cannot match.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const id = String(
      body?.id ||
        `redir_${fromPath.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')}`
    );

    const rule = await saveUrlRedirect({
      id,
      fromPath,
      toUrl,
      statusCode,
      enabled: body?.enabled !== false,
      hits: Math.max(0, Number(body?.hits || 0)),
      createdAt: String(body?.createdAt || new Date().toISOString()),
    });

    return NextResponse.json({ success: true, redirect: rule }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save redirect rule.' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function DELETE(request: Request) {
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
    const id = String(searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Redirect id is required.' },
        { status: 400, headers: corsHeaders }
      );
    }
    await deleteUrlRedirect(id);
    return NextResponse.json({ success: true, deletedId: id }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete redirect rule.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
