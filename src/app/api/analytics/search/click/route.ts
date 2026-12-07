import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/adminAuth';
import { recordSearchClick } from '@/lib/searchInsightsStore';

/**
 * Non-blocking click attribution endpoint for storefront search results.
 * Supports fetch(..., { keepalive: true }) and navigator.sendBeacon.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`search_click:${ip}`, 60, 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { accepted: false, droppedReason: 'rate_limited' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSec) },
      }
    );
  }

  let body: Record<string, any>;
  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > 2048) {
      return NextResponse.json(
        { accepted: false, droppedReason: 'invalid_payload_size' },
        { status: 400 }
      );
    }
    body = JSON.parse(rawText);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { accepted: false, droppedReason: 'invalid_payload' },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json(
      { accepted: false, droppedReason: 'malformed_json' },
      { status: 400 }
    );
  }

  if (body.isTest === true || body.isPreview === true || body.isAdmin === true) {
    return NextResponse.json(
      { accepted: false, droppedReason: 'excluded_traffic' },
      { status: 200 }
    );
  }

  try {
    const res = await recordSearchClick({
      searchEventId: String(body.searchEventId || ''),
      productId: String(body.productId || ''),
      productSlug: typeof body.productSlug === 'string' ? body.productSlug : null,
    });
    if (!res.accepted && res.droppedReason === 'invalid_click_payload') {
      return NextResponse.json(res, { status: 400 });
    }
    return NextResponse.json(res, { status: 202 });
  } catch {
    return NextResponse.json(
      { accepted: false, droppedReason: 'storage_unavailable' },
      { status: 202 }
    );
  }
}
