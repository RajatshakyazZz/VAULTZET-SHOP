import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc, Firestore } from 'firebase/firestore';
import { syncSettingsToFirestoreOrders, fetchSettingsFromFirestoreOrders } from '@/lib/resellerService';
import { serverGetSettings, serverSaveSettings } from '@/lib/serverResellerStore';
import { getAdminCorsHeaders, isAuthorizedAdmin } from '@/lib/adminAuth';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 401, headers: corsHeaders });
  }

  try {
    let settings = {
      enabled: true,
      min_markup: 50,
      max_price: 99999,
      settlement_policy: 'immediate',
    };

    if (db) {
      try {
        const firestore = db as Firestore;
        const snap = await getDoc(doc(firestore, 'store_settings', 'reseller'));
        if (snap.exists()) {
          settings = { ...settings, ...snap.data() };
          return NextResponse.json({ success: true, settings }, { headers: corsHeaders });
        }
      } catch {}
    }

    try {
      const synced = await fetchSettingsFromFirestoreOrders();
      if (synced) {
        settings = { ...settings, ...synced };
        return NextResponse.json({ success: true, settings }, { headers: corsHeaders });
      }
    } catch {}

    try {
      const serverSettings = await serverGetSettings();
      if (serverSettings) {
        settings = { ...settings, ...serverSettings };
      }
    } catch {}

    return NextResponse.json({ success: true, settings }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 401, headers: corsHeaders });
  }

  try {
    const body = await request.json();
    const { enabled, min_markup, max_price, settlement_policy } = body;

    const payload = {
      enabled: Boolean(enabled),
      min_markup: Number(min_markup) || 50,
      max_price: Number(max_price) || 99999,
      settlement_policy: settlement_policy || 'immediate',
      updated_at: new Date().toISOString(),
    };

    if (db) {
      try {
        const firestore = db as Firestore;
        await setDoc(doc(firestore, 'store_settings', 'reseller'), payload, { merge: true });
      } catch {}
    }

    await syncSettingsToFirestoreOrders(payload).catch(() => {});
    await serverSaveSettings(payload).catch(() => {});

    return NextResponse.json({ success: true, settings: payload }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: corsHeaders });
  }
}
