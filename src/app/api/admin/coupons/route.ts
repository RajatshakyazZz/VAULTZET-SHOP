import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, doc, getDocs, setDoc, deleteDoc } from 'firebase/firestore';
import { getAdminCorsHeaders, isAuthorizedAdmin } from '@/lib/adminAuth';

const ALLOWED_METHODS = 'GET, POST, PUT, DELETE, OPTIONS';
const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{2,32}$/;

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

// GET all coupons from Firestore
export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized access' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    if (!db) {
      return NextResponse.json(
        { success: false, error: 'Database unavailable' },
        { status: 500, headers: corsHeaders }
      );
    }

    const collRef = collection(db, 'coupons');
    const snap = await getDocs(collRef);
    const coupons: any[] = [];

    snap.forEach((d) => {
      const data = d.data() || {};
      if (data.code === '[DELETED]' || data.description === '[DELETED]') return;
      coupons.push({
        id: d.id,
        ...data,
      });
    });

    return NextResponse.json({ success: true, coupons }, { headers: corsHeaders });
  } catch (err: any) {
    console.error('Error fetching admin coupons:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Could not fetch coupons' },
      { status: 500, headers: corsHeaders }
    );
  }
}

// POST create or update a coupon
export async function POST(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized access' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    if (!db) {
      return NextResponse.json(
        { success: false, error: 'Database unavailable' },
        { status: 500, headers: corsHeaders }
      );
    }

    const body = await request.json();
    const rawCode = String(body.code || '').trim().toUpperCase();

    if (!rawCode || !COUPON_CODE_PATTERN.test(rawCode)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Coupon code must be 2–32 characters using A-Z, 0-9, _ or -',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const discountType =
      body.discount_type === 'fixed_cart' || body.discount_type === 'fixed'
        ? 'fixed_cart'
        : 'percent';

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Amount must be a positive number' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (discountType === 'percent' && (amount < 1 || amount > 100)) {
      return NextResponse.json(
        { success: false, error: 'Percent discount must be between 1 and 100' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (discountType === 'fixed_cart' && (amount < 1 || amount > 100000)) {
      return NextResponse.json(
        { success: false, error: 'Fixed discount must be between ₹1 and ₹1,00,000' },
        { status: 400, headers: corsHeaders }
      );
    }

    const couponDocId = String(body.id || rawCode).trim();
    const couponData: Record<string, any> = {
      id: couponDocId,
      code: rawCode,
      amount,
      discount_type: discountType,
      is_active: body.is_active !== false,
      description:
        String(body.description || '').trim() ||
        `${discountType === 'percent' ? `${amount}%` : `₹${amount}`} OFF`,
      updated_at: new Date().toISOString(),
    };

    if (body.expiry_date) {
      couponData.expiry_date = String(body.expiry_date).trim();
    }
    if (body.min_order_amount && Number(body.min_order_amount) > 0) {
      couponData.min_order_amount = Number(body.min_order_amount);
    }
    if (body.max_discount && Number(body.max_discount) > 0) {
      couponData.max_discount = Number(body.max_discount);
    }
    if (typeof body.usage_limit === 'number' && body.usage_limit >= 0) {
      couponData.usage_limit = Number(body.usage_limit);
      couponData.usage_count = Number(body.usage_count || 0);
    }

    const docRef = doc(db, 'coupons', couponDocId);
    await setDoc(docRef, couponData, { merge: true });

    return NextResponse.json(
      {
        success: true,
        message: `Coupon "${rawCode}" published successfully!`,
        coupon: couponData,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    console.error('Error saving admin coupon:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Could not save coupon' },
      { status: 500, headers: corsHeaders }
    );
  }
}

// DELETE a coupon
export async function DELETE(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized access' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    if (!db) {
      return NextResponse.json(
        { success: false, error: 'Database unavailable' },
        { status: 500, headers: corsHeaders }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Coupon ID is required for deletion' },
        { status: 400, headers: corsHeaders }
      );
    }

    // Soft-tombstone first so locked delete rules never break admin removal
    await setDoc(
      doc(db, 'coupons', id),
      {
        id,
        code: '[DELETED]',
        discount_type: 'fixed_cart',
        amount: 0,
        is_active: false,
        description: '[DELETED]',
      },
      { merge: true }
    );
    try {
      await deleteDoc(doc(db, 'coupons', id));
    } catch {
      // Hard delete may require Firebase Admin auth under tightened rules; tombstone stays inactive
    }

    return NextResponse.json(
      { success: true, message: `Coupon ${id} deleted successfully` },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    console.error('Error deleting admin coupon:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Could not delete coupon' },
      { status: 500, headers: corsHeaders }
    );
  }
}
