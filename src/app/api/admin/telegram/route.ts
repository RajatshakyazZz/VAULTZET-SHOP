import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  getTelegramExtraSettings,
  saveTelegramExtraSettings,
} from '@/lib/growthSuiteStore';
import { invalidateTelegramAdminCache, isOwnerTelegramChatId } from '@/lib/telegram';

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
    const settings = await getTelegramExtraSettings();
    // SECURITY: NEVER expose TELEGRAM_OWNER_CHAT_ID — only return boolean ownerLocked!
    const extraOnly = (settings.extraAdminChatIds || []).filter(
      (id) => !isOwnerTelegramChatId(id)
    );
    return NextResponse.json(
      {
        success: true,
        ownerLocked: true,
        extraAdminChatIds: extraOnly,
        updatedAt: settings.updatedAt || null,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load Telegram admin settings.' },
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
    const rawList = Array.isArray(body?.extraAdminChatIds) ? body.extraAdminChatIds : [];
    const cleaned = rawList
      .map((v: any) => String(v || '').trim())
      .filter((v: string) => /^-?\d{5,18}$/.test(v) && !isOwnerTelegramChatId(v));

    const saved = await saveTelegramExtraSettings(cleaned);
    invalidateTelegramAdminCache();

    return NextResponse.json(
      {
        success: true,
        ownerLocked: true,
        extraAdminChatIds: saved.extraAdminChatIds.filter((id) => !isOwnerTelegramChatId(id)),
        updatedAt: saved.updatedAt,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update Telegram admin IDs.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
