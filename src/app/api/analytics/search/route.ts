import { NextResponse } from 'next/server';

/**
 * Search Insights ingestion is currently disabled.
 */
export async function POST() {
  return NextResponse.json(
    { accepted: false, droppedReason: 'feature_disabled' },
    { status: 200 }
  );
}
