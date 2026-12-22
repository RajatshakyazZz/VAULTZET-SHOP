import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { addDoc, collection, doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  buildKidsSheetProductPayload,
  DEFAULT_KIDS_SHEET_CONFIG,
  fetchKidsSheetLandingConfig,
  KIDS_SHEET_PRODUCT_ID,
  parseKidsSheetConfigFromDoc,
  syncKidsSheetPriceInCopy,
  type KidsSheetLandingConfig,
} from '@/lib/kidsSheet';

const ALLOWED_METHODS = 'GET, PUT, OPTIONS';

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
    const config = await fetchKidsSheetLandingConfig();
    const capiStatus = {
      kidsTokenConfigured: Boolean(
        (process.env.KIDS_SHEET_META_CAPI_TOKEN || process.env.NEXT_PUBLIC_KIDS_SHEET_META_CAPI_TOKEN || '').trim()
      ),
      storeTokenConfigured: Boolean(
        (
          process.env.META_CAPI_ACCESS_TOKEN ||
          process.env.META_ACCESS_TOKEN ||
          process.env.FACEBOOK_CONVERSIONS_API_TOKEN ||
          process.env.FB_CAPI_TOKEN ||
          ''
        ).trim()
      ),
    };
    return NextResponse.json({ success: true, config, capiStatus }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load Kids Sheet config.' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function PUT(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }

  if (!db) {
    return NextResponse.json(
      { success: false, error: 'Firestore database is not configured.' },
      { status: 500, headers: corsHeaders }
    );
  }

  try {
    const body = await request.json();
    const incoming: Partial<KidsSheetLandingConfig> = body?.config || body || {};

    const existing = await fetchKidsSheetLandingConfig();
    const cleanPrice = Math.max(1, Number(incoming.price ?? DEFAULT_KIDS_SHEET_CONFIG.price));
    const cleanBumpPrice = Math.max(
      1,
      Number(incoming.bumpPrice ?? DEFAULT_KIDS_SHEET_CONFIG.bumpPrice)
    );
    const baseMerged: KidsSheetLandingConfig = {
      ...DEFAULT_KIDS_SHEET_CONFIG,
      ...incoming,
      price: cleanPrice,
      regularPrice: Math.max(
        cleanPrice,
        Number(incoming.regularPrice ?? DEFAULT_KIDS_SHEET_CONFIG.regularPrice)
      ),
      bumpEnabled: Boolean(incoming.bumpEnabled),
      bumpPrice: cleanBumpPrice,
      bumpOriginalPrice: Math.max(
        cleanBumpPrice,
        Number(incoming.bumpOriginalPrice ?? DEFAULT_KIDS_SHEET_CONFIG.bumpOriginalPrice)
      ),
      dedicatedMetaPixelId: String(incoming.dedicatedMetaPixelId || '').replace(/\D/g, ''),
    };
    const merged =
      existing.price !== cleanPrice
        ? syncKidsSheetPriceInCopy(baseMerged, existing.price, cleanPrice)
        : baseMerged;

    const payload = buildKidsSheetProductPayload(merged);

    await setDoc(doc(db, 'products', KIDS_SHEET_PRODUCT_ID), payload, { merge: true });
    try {
      revalidatePath('/kids-sheet');
    } catch {}

    try {
      await addDoc(collection(db, 'admin_audit_logs'), {
        adminEmail: 'admin@vaultzet.shop',
        action: 'UPDATE_KIDS_SHEET_LANDING',
        module: 'Kids Sheet Landing',
        details: `Updated /kids-sheet (${merged.enabled ? 'LIVE' : 'PAUSED'}, ₹${merged.price}, Drive: ${
          merged.primaryDriveUrl ? 'configured' : 'empty'
        })`.slice(0, 990),
        timestamp: new Date().toISOString(),
      });
    } catch {
      // Non-fatal if audit log fails
    }

    const saved = parseKidsSheetConfigFromDoc(payload);
    return NextResponse.json({ success: true, config: saved }, { headers: corsHeaders });
  } catch (err: any) {
    console.error('[Admin Kids Sheet PUT Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save Kids Sheet configuration.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
