import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/adminAuth';
import { MAX_SEARCH_QUERY_LENGTH } from '@/lib/searchInsightsShared';
import { recordSearchEvent } from '@/lib/searchInsightsStore';

/**
 * Non-blocking storefront search analytics ingestion endpoint.
 * Never logs raw search payloads or stores customer IPs/names.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`search_ingest:${ip}`, 40, 60 * 1000);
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
    if (!rawText || rawText.length > 4096) {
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

  // Exclude admin previews and test traffic cleanly
  if (body.isTest === true || body.isPreview === true || body.isAdmin === true) {
    return NextResponse.json(
      { accepted: false, droppedReason: 'excluded_traffic' },
      { status: 200 }
    );
  }

  if (typeof body.query !== 'string' || body.query.trim().length > MAX_SEARCH_QUERY_LENGTH + 40) {
    return NextResponse.json(
      { accepted: false, droppedReason: 'invalid_query' },
      { status: 400 }
    );
  }

  const resultCount = Number(body.resultCount);
  if (!Number.isInteger(resultCount) || resultCount < 0 || resultCount > 10000) {
    return NextResponse.json(
      { accepted: false, droppedReason: 'invalid_result_count' },
      { status: 400 }
    );
  }

  const surface = body.surface === 'header' ? 'header' : body.surface === 'shop' ? 'shop' : null;
  const trigger =
    body.trigger === 'submit' || body.trigger === 'suggestion' || body.trigger === 'settled'
      ? body.trigger
      : null;

  if (!surface || !trigger) {
    return NextResponse.json(
      { accepted: false, droppedReason: 'invalid_search_context' },
      { status: 400 }
    );
  }

  try {
    const res = await recordSearchEvent({
      eventId: String(body.eventId || ''),
      query: body.query,
      resultCount,
      surface,
      trigger,
      sessionPermitted: Boolean(body.sessionPermitted),
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : null,
    });

    if (!res.accepted && res.droppedReason === 'invalid_event_id') {
      return NextResponse.json(res, { status: 400 });
    }

    return NextResponse.json(res, { status: res.accepted ? 202 : 200 });
  } catch {
    // Non-blocking: search UX must keep functioning if storage is unavailable
    return NextResponse.json(
      { accepted: false, droppedReason: 'storage_unavailable' },
      { status: 202 }
    );
  }
}
