import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  getDynamicTrackingConfig,
  getTrackingCapiToken,
  saveDynamicTrackingConfig,
} from '@/lib/growthSuiteStore';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

function maskToken(tok: string): string {
  if (!tok) return '';
  if (tok.length <= 10) return '••••••••';
  return `${tok.slice(0, 6)}••••••••${tok.slice(-4)}`;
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
    const [config, capiToken] = await Promise.all([
      getDynamicTrackingConfig(),
      getTrackingCapiToken(),
    ]);

    return NextResponse.json(
      {
        success: true,
        config: {
          ...config,
          has_capi_token: Boolean(capiToken),
          capi_token_masked: maskToken(capiToken),
        },
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load tracking configuration.' },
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
    const saved = await saveDynamicTrackingConfig({
      enabled: body?.enabled,
      pixel_id: body?.pixel_id,
      capi_token: typeof body?.capi_token === 'string' ? body.capi_token : undefined,
      test_event_code: body?.test_event_code,
      ga4_measurement_id: body?.ga4_measurement_id,
      track_pageviews: body?.track_pageviews,
      track_view_content: body?.track_view_content,
      track_add_to_cart: body?.track_add_to_cart,
      track_initiate_checkout: body?.track_initiate_checkout,
      track_purchase: body?.track_purchase,
    });
    const capiToken = await getTrackingCapiToken();

    try {
      revalidatePath('/', 'layout');
    } catch {}

    return NextResponse.json(
      {
        success: true,
        config: {
          ...saved,
          has_capi_token: Boolean(capiToken),
          capi_token_masked: maskToken(capiToken),
        },
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save tracking configuration.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
