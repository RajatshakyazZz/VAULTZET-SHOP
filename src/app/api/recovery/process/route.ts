import { NextResponse } from 'next/server';
import {
  checkRateLimit,
  getAdminCorsHeaders,
  getClientIp,
  isAuthorizedAdmin,
} from '@/lib/adminAuth';
import {
  fetchAbandonedRecoveryStats,
  processDueAbandonedRecoveries,
} from '@/lib/abandonedRecovery';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';
const PUBLIC_SWEEP_COOLDOWN_MS = 120_000;
let lastPublicSweepAtMs = 0;

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

async function handleProcess(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const { searchParams } = new URL(request.url);
  const adminAuthorized = isAuthorizedAdmin(request);

  // Only verified admins may force immediate sends or inspect recovery stats list
  const wantStats = searchParams.get('stats') === '1' && adminAuthorized;
  const forceRunNow = searchParams.get('force') === '1' && adminAuthorized;
  const skipProcess = searchParams.get('process') === '0' && adminAuthorized;

  if (!adminAuthorized) {
    const now = Date.now();
    if (now - lastPublicSweepAtMs < PUBLIC_SWEEP_COOLDOWN_MS) {
      return NextResponse.json(
        {
          success: true,
          throttled: true,
          checked: 0,
          sent: 0,
        },
        { headers: corsHeaders }
      );
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(`recovery_proc:${ip}`, 10, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests' },
        {
          status: 429,
          headers: {
            ...corsHeaders,
            'Retry-After': String(limit.retryAfterSec),
          },
        }
      );
    }
    lastPublicSweepAtMs = now;
  }

  try {
    const processResult = skipProcess
      ? null
      : await processDueAbandonedRecoveries({
          forceRunNow,
          maxBatch: adminAuthorized ? 35 : 15,
        });

    const stats = wantStats ? await fetchAbandonedRecoveryStats() : undefined;

    return NextResponse.json(
      {
        success: true,
        ...(processResult || {}),
        ...(stats ? { stats } : {}),
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to run abandoned checkout recovery sweep',
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function GET(request: Request) {
  return handleProcess(request);
}

export async function POST(request: Request) {
  return handleProcess(request);
}
