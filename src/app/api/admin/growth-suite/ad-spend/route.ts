import { NextResponse } from 'next/server';
import { collection, getDocs, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  deleteAdSpendLog,
  listAdSpendLogs,
  saveAdSpendLog,
} from '@/lib/growthSuiteStore';

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';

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
    const logs = await listAdSpendLogs();
    const totalSpend = logs.reduce((s, l) => s + Number(l.amountInr || 0), 0);

    let totalRevenue = 0;
    let ordersCount = 0;
    if (db) {
      try {
        const snap = await getDocs(collection(db as Firestore, 'orders'));
        for (const d of snap.docs) {
          const data = d.data() || {};
          if (data.status === 'completed') {
            totalRevenue += Number(data.totalAmount || 0);
            ordersCount += 1;
          }
        }
      } catch {}
    }

    const netProfit = totalRevenue - totalSpend;
    const roas = totalSpend > 0 ? Number((totalRevenue / totalSpend).toFixed(2)) : 0;

    return NextResponse.json(
      {
        success: true,
        logs: logs.sort((a, b) => (b.dateIst || '').localeCompare(a.dateIst || '')),
        summary: {
          totalSpend,
          totalRevenue,
          netProfit,
          roas,
          ordersCount,
        },
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load ad spend logs.' },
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
    const amountInr = Math.max(0, Number(body?.amountInr || 0));
    const dateIst = String(body?.dateIst || new Date().toISOString().slice(0, 10)).trim();
    if (!amountInr) {
      return NextResponse.json(
        { success: false, error: 'Ad spend amount must be greater than 0.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const record = await saveAdSpendLog({
      id: String(body?.id || `spend_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      dateIst,
      platform: String(body?.platform || 'Meta Ads').trim().slice(0, 40),
      campaign: String(body?.campaign || 'Main Funnel').trim().slice(0, 120),
      amountInr,
      notes: String(body?.notes || '').trim().slice(0, 240),
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, log: record }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save ad spend log.' },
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
        { success: false, error: 'Log id is required.' },
        { status: 400, headers: corsHeaders }
      );
    }
    await deleteAdSpendLog(id);
    return NextResponse.json({ success: true, deletedId: id }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete ad spend log.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
