import { NextResponse } from 'next/server';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { verifyOrderOtpChallenge } from '@/lib/orderToken';
import {
  attachOrderDownloadTokensToItems,
  expandAndResolveOrderItems,
} from '@/lib/driveResolver';
import { generateOrderToken } from '@/lib/orderToken';
import {
  getDeletedOrderIds,
  isInternalOrDeletedOrder,
  resolveOrderTimestampIso,
} from '@/lib/adminOrderDelivery';

const OTP_COOKIE_NAME = 'vz_order_otp';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getCookieFromRequest(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie') || '';
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    if (trimmed.slice(0, eqIdx) === name) {
      try {
        return decodeURIComponent(trimmed.slice(eqIdx + 1));
      } catch {
        return trimmed.slice(eqIdx + 1);
      }
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body?.email || '').trim().toLowerCase();
    const otp = String(body?.otp || '').trim();

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Invalid email address.' },
        { status: 400 }
      );
    }

    const challengeToken = getCookieFromRequest(request, OTP_COOKIE_NAME);
    const verification = verifyOrderOtpChallenge(email, otp, challengeToken);
    if (!verification.valid) {
      return NextResponse.json(
        { success: false, error: verification.reason || 'Invalid verification code.' },
        { status: 401 }
      );
    }

    const matchedOrders: any[] = [];
    if (db) {
      const deletedSet = await getDeletedOrderIds(db);
      const snap = await getDocs(collection(db, 'orders'));

      const rawMatched: Array<{ id: string; data: Record<string, any>; createdAtIso: string }> = [];
      snap.forEach((d) => {
        const data = d.data() || {};
        if (isInternalOrDeletedOrder(d.id, data, deletedSet)) return;
        const orderEmail = String(data.customer?.email || '').trim().toLowerCase();
        const status = String(data.status || '').toLowerCase();
        if (orderEmail === email && (status === 'completed' || status === 'processing')) {
          rawMatched.push({
            id: d.id,
            data,
            createdAtIso: resolveOrderTimestampIso(data),
          });
        }
      });

      rawMatched.sort(
        (a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime()
      );

      for (const entry of rawMatched) {
        const d = entry.data;
        const resolvedOrderNum = String(d.orderNumber || entry.id);
        const resolvedToken = String(d.order_token || generateOrderToken(resolvedOrderNum));
        const rawResolvedItems = await expandAndResolveOrderItems(
          d.items || [],
          d.orderBump || null,
          d.orderBumps || null
        );
        const resolvedItems = attachOrderDownloadTokensToItems(
          rawResolvedItems,
          resolvedOrderNum,
          resolvedToken
        );
        matchedOrders.push({
          id: entry.id,
          orderNumber: resolvedOrderNum,
          status: d.status,
          totalAmount: Number(d.totalAmount || 0),
          date_created: entry.createdAtIso,
          items: resolvedItems,
          hasBump: false,
        });
      }
    }

    const response = NextResponse.json({
      success: true,
      orders: matchedOrders,
    });

    response.cookies.set({
      name: OTP_COOKIE_NAME,
      value: '',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (err: any) {
    console.error('[My Order Verify OTP Error]', err);
    return NextResponse.json(
      { success: false, error: 'Unable to verify OTP right now. Please try again.' },
      { status: 500 }
    );
  }
}
