import { NextResponse } from 'next/server';
import {
  checkRateLimit,
  createAdminSessionToken,
  getAdminCorsHeaders,
  getClientIp,
  getConfiguredAdminSecrets,
  isAuthorizedAdmin,
  verifyAdminSecret,
} from '@/lib/adminAuth';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, 'GET, POST, OPTIONS'),
  });
}

export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, 'GET, POST, OPTIONS');
  const authenticated = isAuthorizedAdmin(request);
  return NextResponse.json(
    { authenticated },
    { status: authenticated ? 200 : 401, headers: corsHeaders }
  );
}

export async function POST(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, 'GET, POST, OPTIONS');
  const ip = getClientIp(request);
  const limit = checkRateLimit(`admin_login:${ip}`, 10, 10 * 60 * 1000);

  if (!limit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many login attempts. Try again in ${limit.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: {
          ...corsHeaders,
          'Retry-After': String(limit.retryAfterSec),
        },
      }
    );
  }

  try {
    const secrets = getConfiguredAdminSecrets();
    if (secrets.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'No admin secret configured on server environment.',
        },
        { status: 503, headers: corsHeaders }
      );
    }

    const body = await request.json().catch(() => ({}));
    const candidate = String(body?.key || body?.password || '').trim();

    if (!candidate || !verifyAdminSecret(candidate)) {
      return NextResponse.json(
        { success: false, error: 'Invalid admin key or password.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { token, expiresAt } = createAdminSessionToken();
    return NextResponse.json(
      {
        success: true,
        sessionToken: token,
        expiresAt,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Authentication failed' },
      { status: 400, headers: corsHeaders }
    );
  }
}
