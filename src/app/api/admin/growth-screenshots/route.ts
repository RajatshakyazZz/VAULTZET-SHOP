import { NextResponse } from 'next/server';
import { getAdminCorsHeaders, isAuthorizedAdmin } from '@/lib/adminAuth';
import {
  DEFAULT_GROWTH_PROOF_SLUG,
  getGrowthScreenshotsFromFirestore,
  saveGrowthScreenshotsToFirestore,
} from '@/lib/growthScreenshots';

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';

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

  const { searchParams } = new URL(request.url);
  const slug = (searchParams.get('slug') || DEFAULT_GROWTH_PROOF_SLUG).trim();
  const screenshots = await getGrowthScreenshotsFromFirestore(slug);

  return NextResponse.json({ success: true, slug, screenshots }, { headers: corsHeaders });
}

export async function POST(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized access' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    const body = await request.json();
    const slug = String(body?.slug || DEFAULT_GROWTH_PROOF_SLUG).trim();
    const screenshots = Array.isArray(body?.screenshots) ? body.screenshots : [];

    const result = await saveGrowthScreenshotsToFirestore(slug, screenshots);
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to save screenshots' },
        { status: 400, headers: corsHeaders }
      );
    }

    const updated = await getGrowthScreenshotsFromFirestore(slug);
    return NextResponse.json(
      { success: true, slug, screenshots: updated, count: result.count },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Invalid request payload' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function DELETE(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized access' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get('slug') || DEFAULT_GROWTH_PROOF_SLUG).trim();
    const id = String(searchParams.get('id') || '').trim();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Screenshot id is required' },
        { status: 400, headers: corsHeaders }
      );
    }

    const existing = await getGrowthScreenshotsFromFirestore(slug);
    const remaining = existing.filter((s) => s.id !== id);
    const result = await saveGrowthScreenshotsToFirestore(slug, remaining);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to delete screenshot' },
        { status: 400, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { success: true, slug, screenshots: remaining },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error deleting screenshot' },
      { status: 500, headers: corsHeaders }
    );
  }
}
