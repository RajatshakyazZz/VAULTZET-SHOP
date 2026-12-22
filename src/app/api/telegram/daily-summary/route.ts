import { NextResponse } from 'next/server';
import { sendStoreCommandReport } from '@/lib/telegram';
import { processDueAbandonedRecoveries } from '@/lib/abandonedRecovery';

/**
 * GET / POST /api/telegram/daily-summary
 * Triggered automatically every night at 10:00 PM IST (16:30 UTC) via Vercel Cron
 * Sends the Daily Night Summary Report to Owner Chat ID: 5950203511
 */
export async function GET() {
  try {
    const [ok, recoverySweep] = await Promise.all([
      sendStoreCommandReport('night_summary'),
      processDueAbandonedRecoveries({ maxBatch: 35 }).catch(() => null),
    ]);
    return NextResponse.json({
      success: ok,
      recoverySweep,
      message: 'Daily 10:00 PM IST Telegram summary dispatched to owner 5950203511.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to send daily summary' },
      { status: 500 }
    );
  }
}

export async function POST() {
  return GET();
}
