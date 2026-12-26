import { NextResponse } from 'next/server';
import { collection, doc, getDocs, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  deleteInfluencerCode,
  listInfluencerCodes,
  saveInfluencerCode,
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
    const influencers = await listInfluencerCodes();
    const orderStats = new Map<string, { uses: number; revenue: number }>();

    if (db) {
      try {
        const snap = await getDocs(collection(db as Firestore, 'orders'));
        for (const d of snap.docs) {
          const data = d.data() || {};
          if (data.status !== 'completed') continue;
          const code = String(data.applied_coupon?.code || '').trim().toUpperCase();
          if (!code) continue;
          const prev = orderStats.get(code) || { uses: 0, revenue: 0 };
          orderStats.set(code, {
            uses: prev.uses + 1,
            revenue: prev.revenue + Number(data.totalAmount || 0),
          });
        }
      } catch {}
    }

    const enriched = influencers.map((inf) => {
      const st = orderStats.get(inf.code.toUpperCase()) || { uses: 0, revenue: 0 };
      const commissionEarned = Number(
        ((st.revenue * Number(inf.commissionPercent || 0)) / 100).toFixed(2)
      );
      return {
        ...inf,
        uses: st.uses,
        attributedRevenue: st.revenue,
        commissionEarned,
      };
    });

    return NextResponse.json({ success: true, influencers: enriched }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load influencers.' },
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
    const code = String(body?.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 32);
    const creatorName = String(body?.creatorName || '').trim().slice(0, 80);

    if (!code || !creatorName) {
      return NextResponse.json(
        { success: false, error: 'Creator name and promo code are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const discountType = body?.discountType === 'fixed_cart' ? 'fixed_cart' : 'percent';
    const discountAmount = Math.max(0, Number(body?.discountAmount || 10));
    const commissionPercent = Math.min(80, Math.max(0, Number(body?.commissionPercent || 15)));
    const active = body?.active !== false;

    const record = await saveInfluencerCode({
      id: code,
      creatorName,
      handle: String(body?.handle || '').trim().slice(0, 60),
      code,
      discountType,
      discountAmount,
      commissionPercent,
      payoutInfo: String(body?.payoutInfo || '').trim().slice(0, 120),
      active,
      createdAt: String(body?.createdAt || new Date().toISOString()),
    });

    // Auto-sync into Firestore coupons collection so checkout validates immediately
    if (db) {
      try {
        await setDoc(
          doc(db as Firestore, 'coupons', code),
          {
            id: code,
            code,
            discount_type: discountType,
            amount: discountAmount,
            description: `Influencer code: ${creatorName}`,
            is_active: active,
            updated_at: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch {}
    }

    return NextResponse.json({ success: true, influencer: record }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save influencer code.' },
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
    const id = String(searchParams.get('id') || '').trim().toUpperCase();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Influencer code id is required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    await deleteInfluencerCode(id);

    // Auto-disable corresponding coupon on delete
    if (db) {
      try {
        await updateDoc(doc(db as Firestore, 'coupons', id), {
          is_active: false,
          updated_at: new Date().toISOString(),
        });
      } catch {}
    }

    return NextResponse.json({ success: true, deletedId: id }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete influencer code.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
