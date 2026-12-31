import { NextResponse } from 'next/server';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { verifyOrderToken } from '@/lib/orderToken';
import { verifyCashfreePgOrder } from '@/lib/cashfree';
import { expandAndResolveOrderItems } from '@/lib/driveResolver';
import {
  extractSkillFileId,
  isValidSkillFileId,
  readSkillFileWithMeta,
} from '@/lib/skillFileStorage';

export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fileId = (searchParams.get('fileId') || '').trim();
    const orderId = (searchParams.get('orderId') || '').trim();
    const token = (searchParams.get('token') || '').trim();

    if (!isValidSkillFileId(fileId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid download file identifier.' },
        { status: 400 }
      );
    }

    if (!orderId || !token || !verifyOrderToken(orderId, token)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unauthorized download token.' },
        { status: 403 }
      );
    }

    // Verify order is genuinely paid (Firestore primary, Cashfree PG fallback if Firestore quota limited)
    let storedOrder: any = null;
    let isPaidOrder = false;

    if (db) {
      try {
        const snap = await getDoc(doc(db, 'orders', orderId));
        if (snap.exists()) {
          storedOrder = snap.data();
          const st = String(storedOrder?.status || '').toLowerCase();
          if (st === 'completed' || st === 'paid') {
            isPaidOrder = true;
          }
        }
      } catch (err) {
        console.warn('[Order Download] Firestore lookup warning:', err);
      }
    }

    if (!isPaidOrder) {
      try {
        const cf = await verifyCashfreePgOrder(orderId);
        if (cf.paid) {
          isPaidOrder = true;
        }
      } catch (err) {
        console.warn('[Order Download] Cashfree verification fallback warning:', err);
      }
    }

    if (!isPaidOrder) {
      return NextResponse.json(
        {
          success: false,
          error: 'Payment is not confirmed for this order. Complete payment to unlock downloads.',
        },
        { status: 403 }
      );
    }

    const found = readSkillFileWithMeta(fileId);
    if (!found) {
      return NextResponse.json(
        {
          success: false,
          error: 'Skill file not found. Please contact support@vaultzet.shop with your Order ID.',
        },
        { status: 404 }
      );
    }

    // Confirm requested fileId belongs to an item in this paid order (when storedOrder is readable)
    if (storedOrder) {
      try {
        const resolvedItems = await expandAndResolveOrderItems(
          storedOrder?.items || [],
          storedOrder?.orderBump || null,
          storedOrder?.orderBumps || null
        );
        const allowedFileIds = new Set<string>();
        for (const item of resolvedItems) {
          const primaryId = extractSkillFileId(item.googleDriveLink);
          if (primaryId) allowedFileIds.add(primaryId);
          for (const f of item.files || []) {
            const fid = extractSkillFileId(f.file_url);
            if (fid) allowedFileIds.add(fid);
          }
        }

        // Also allow if file metadata matches an ordered product id/slug directly
        const orderedIdentifiers = new Set(
          (Array.isArray(storedOrder.items) ? storedOrder.items : [])
            .flatMap((it: any) => [
              String(it?.id || '').toLowerCase(),
              String(it?.slug || '').toLowerCase(),
            ])
            .filter(Boolean)
        );
        const metaMatchesOrder =
          (found.meta.productId && orderedIdentifiers.has(found.meta.productId.toLowerCase())) ||
          (found.meta.productSlug && orderedIdentifiers.has(found.meta.productSlug.toLowerCase()));

        if (allowedFileIds.size > 0 && !allowedFileIds.has(fileId) && !metaMatchesOrder) {
          return NextResponse.json(
            { success: false, error: 'This file is not part of your order.' },
            { status: 403 }
          );
        }
      } catch (err) {
        console.warn('[Order Download] Item ownership check fallback:', err);
      }
    }

    const encodedName = encodeURIComponent(found.meta.originalName);
    const asciiFallback = found.meta.originalName.replace(/[^a-zA-Z0-9._ -]/g, '_');

    return new Response(new Uint8Array(found.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
        'Content-Length': String(found.buffer.length),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err: any) {
    console.error('[Order Download] Error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to prepare your download right now. Please retry.' },
      { status: 500 }
    );
  }
}
