import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  sanitizeTrackingTags,
  stripSensitiveRecursive,
} from '@/lib/growthSuiteShared';
import {
  getEmailTemplateConfig,
  getFlashSaleBackup,
  getGstSettings,
  getLeadMagnetPrivateSettings,
  getLegalFaqContent,
  getPublicGrowthOffers,
  invalidateGrowthSuiteCache,
  listAdSpendLogs,
  listCustomBlogPosts,
  listInfluencerCodes,
  listStoreLeads,
  listUrlRedirects,
  saveEmailTemplateConfig,
  saveFlashSaleBackup,
  saveGstSettings,
  saveLeadMagnetPrivateSettings,
  savePublicGrowthOffers,
} from '@/lib/growthSuiteStore';
import { generateOrderEmailHtml, sendTransactionalEmail } from '@/lib/orderEmailDelivery';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

async function runInBatchesOfTen<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>
): Promise<{ fulfilled: number; rejected: number }> {
  let fulfilled = 0;
  let rejected = 0;
  for (let i = 0; i < items.length; i += 10) {
    const chunk = items.slice(i, i + 10);
    const settled = await Promise.allSettled(chunk.map(fn));
    for (const s of settled) {
      if (s.status === 'fulfilled') fulfilled += 1;
      else rejected += 1;
    }
  }
  return { fulfilled, rejected };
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
    const [
      growthOffers,
      legalFaq,
      leadMagnetPrivate,
      emailTemplates,
      gstSettings,
      flashSaleBackup,
      leads,
      adSpend,
      influencers,
      blogs,
      redirects,
    ] = await Promise.all([
      getPublicGrowthOffers(),
      getLegalFaqContent(),
      getLeadMagnetPrivateSettings(),
      getEmailTemplateConfig(),
      getGstSettings(),
      getFlashSaleBackup(),
      listStoreLeads(),
      listAdSpendLogs(),
      listInfluencerCodes(),
      listCustomBlogPosts(),
      listUrlRedirects(),
    ]);

    return NextResponse.json(
      {
        success: true,
        growthOffers,
        legalFaq,
        leadMagnetPrivate,
        emailTemplates,
        gstSettings,
        flashSaleBackupMeta: {
          hasBackup: Boolean(flashSaleBackup && flashSaleBackup.items.length > 0),
          count: flashSaleBackup?.items?.length || 0,
          createdAt: flashSaleBackup?.createdAt || null,
        },
        counts: {
          leads: leads.length,
          adSpend: adSpend.length,
          influencers: influencers.length,
          blogs: blogs.length,
          redirects: redirects.length,
        },
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load Growth Hub data.' },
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
    const action = String(body?.action || 'save_offers').trim().toLowerCase();

    // 1. Save Growth Offers (STRICTLY preserves pinnedBundle & bumpRules!)
    if (action === 'save_offers') {
      const current = await getPublicGrowthOffers();
      const incoming = body?.data || body || {};

      const merged = {
        ...current,
        offerBar: incoming.offerBar ? { ...current.offerBar, ...incoming.offerBar } : current.offerBar,
        promoPopup: incoming.promoPopup
          ? { ...current.promoPopup, ...incoming.promoPopup }
          : current.promoPopup,
        comboBuilder: incoming.comboBuilder
          ? { ...current.comboBuilder, ...incoming.comboBuilder }
          : current.comboBuilder,
        socialProof: incoming.socialProof
          ? { ...current.socialProof, ...incoming.socialProof }
          : current.socialProof,
        leadMagnet: incoming.leadMagnet
          ? { ...current.leadMagnet, ...incoming.leadMagnet }
          : current.leadMagnet,
        trackingTags: incoming.trackingTags
          ? sanitizeTrackingTags({ ...current.trackingTags, ...incoming.trackingTags })
          : current.trackingTags,
        brandingNav: incoming.brandingNav
          ? { ...current.brandingNav, ...incoming.brandingNav }
          : current.brandingNav,
        // Explicitly preserve pinnedBundle & bumpRules so Growth Hub NEVER overwrites them
        pinnedBundle: current.pinnedBundle,
        bumpRules: current.bumpRules,
      };

      const saved = await savePublicGrowthOffers(merged);
      try {
        revalidatePath('/', 'layout');
      } catch {}
      return NextResponse.json({ success: true, growthOffers: saved }, { headers: corsHeaders });
    }

    // 2. Save Lead Magnet (public config + private freebie Drive URL)
    if (action === 'save_lead_magnet') {
      const current = await getPublicGrowthOffers();
      const pub = body?.publicConfig || {};
      const priv = body?.privateConfig || {};

      const savedOffers = await savePublicGrowthOffers({
        ...current,
        leadMagnet: { ...current.leadMagnet, ...pub },
        pinnedBundle: current.pinnedBundle,
        bumpRules: current.bumpRules,
      });
      const savedPriv = await saveLeadMagnetPrivateSettings({
        freebieDriveUrl: String(priv.freebieDriveUrl || ''),
        freebieTitle: String(priv.freebieTitle || 'Vaultzet Free Starter Pack'),
        emailSubject: String(priv.emailSubject || 'Your FREE Vaultzet Starter Pack'),
      });
      try {
        revalidatePath('/', 'layout');
      } catch {}
      return NextResponse.json(
        { success: true, leadMagnet: savedOffers.leadMagnet, leadMagnetPrivate: savedPriv },
        { headers: corsHeaders }
      );
    }

    // 3. Save Email Templates / Send Test Email
    if (action === 'save_email_templates') {
      const saved = await saveEmailTemplateConfig(body?.templates || {});
      return NextResponse.json({ success: true, emailTemplates: saved }, { headers: corsHeaders });
    }

    if (action === 'send_test_email') {
      const to = String(body?.to || '').trim().toLowerCase();
      if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid recipient email for test send.' },
          { status: 400, headers: corsHeaders }
        );
      }
      const html = generateOrderEmailHtml({
        orderId: 'VZ-TEST-1001',
        customerName: 'Vaultzet Admin Test',
        customerEmail: to,
        totalAmount: 99,
        items: [
          {
            id: 'test-bundle',
            title: 'Sample Test Reels Bundle (Preview)',
            price: 99,
            googleDriveLink: 'https://www.vaultzet.shop/my-order',
          },
        ],
      });
      const res = await sendTransactionalEmail({
        to,
        subject: '[TEST] Vaultzet Delivery Email Preview',
        html,
        contextLabel: 'Growth Hub Test Email',
        forceResend: true,
      });
      return NextResponse.json(
        {
          success: res.success,
          provider: res.provider,
          error: res.error,
        },
        { status: res.success ? 200 : 502, headers: corsHeaders }
      );
    }

    // 4. Save GST Settings
    if (action === 'save_gst_settings') {
      const saved = await saveGstSettings(body?.gstSettings || {});
      return NextResponse.json({ success: true, gstSettings: saved }, { headers: corsHeaders });
    }

    // 5. Bulk Flash Sale Apply (batch of 10 Promise.allSettled + safe backup)
    if (action === 'apply_flash_sale') {
      if (!db) {
        return NextResponse.json(
          { success: false, error: 'Firestore not initialized.' },
          { status: 500, headers: corsHeaders }
        );
      }
      const discountPercent = Math.min(85, Math.max(5, Number(body?.discountPercent || 0)));
      const category = String(body?.category || 'all').trim();
      const endsAtIso = String(body?.endsAtIso || '').trim();

      const snap = await getDocs(collection(db as Firestore, 'products'));
      const targets = snap.docs
        .map((d) => ({ docId: d.id, data: d.data() || {} }))
        .filter(({ data }) => {
          if (data.is_deleted || data.status === 'trash') return false;
          if (category === 'all') return true;
          const cats = Array.isArray(data.categories) ? data.categories.map(String) : [];
          return cats.some((c) => c.toLowerCase() === category.toLowerCase());
        });

      const existingBackup = await getFlashSaleBackup();
      if (!existingBackup) {
        await saveFlashSaleBackup({
          items: targets.map(({ docId, data }) => ({
            id: docId,
            slug: String(data.slug || docId),
            price: Number(data.price ?? data.sale_price ?? 99),
            regular_price: Number(data.regular_price ?? data.price ?? 999),
          })),
          createdAt: new Date().toISOString(),
        });
      }

      const result = await runInBatchesOfTen(targets, async ({ docId, data }) => {
        const origPrice = Number(data.price ?? data.sale_price ?? 99);
        const discountedPrice = Math.max(19, Math.round(origPrice * (1 - discountPercent / 100)));
        const origRegular = Math.max(origPrice, Number(data.regular_price ?? origPrice));
        await updateDoc(doc(db as Firestore, 'products', docId), {
          price: discountedPrice,
          sale_price: discountedPrice,
          regular_price: origRegular,
        });
      });

      const currentOffers = await getPublicGrowthOffers();
      const savedOffers = await savePublicGrowthOffers({
        ...currentOffers,
        flashSale: {
          active: true,
          discountPercent,
          category,
          endsAtIso,
          appliedCount: result.fulfilled,
          appliedAt: new Date().toISOString(),
        },
        pinnedBundle: currentOffers.pinnedBundle,
        bumpRules: currentOffers.bumpRules,
      });

      try {
        revalidatePath('/', 'layout');
        revalidatePath('/shop');
      } catch {}

      return NextResponse.json(
        {
          success: true,
          applied: result.fulfilled,
          failed: result.rejected,
          flashSale: savedOffers.flashSale,
        },
        { headers: corsHeaders }
      );
    }

    // 6. Bulk Flash Sale Revert (batch of 10 Promise.allSettled)
    if (action === 'revert_flash_sale') {
      if (!db) {
        return NextResponse.json(
          { success: false, error: 'Firestore not initialized.' },
          { status: 500, headers: corsHeaders }
        );
      }
      const backup = await getFlashSaleBackup();
      if (!backup || !backup.items.length) {
        return NextResponse.json(
          { success: false, error: 'No saved price backup found to revert.' },
          { status: 400, headers: corsHeaders }
        );
      }

      const result = await runInBatchesOfTen(backup.items, async (item) => {
        await updateDoc(doc(db as Firestore, 'products', item.id), {
          price: item.price,
          sale_price: item.price,
          regular_price: item.regular_price,
        });
      });

      await saveFlashSaleBackup(null);
      const currentOffers = await getPublicGrowthOffers();
      const savedOffers = await savePublicGrowthOffers({
        ...currentOffers,
        flashSale: {
          active: false,
          discountPercent: 0,
          category: 'all',
          endsAtIso: '',
          appliedCount: 0,
        },
        pinnedBundle: currentOffers.pinnedBundle,
        bumpRules: currentOffers.bumpRules,
      });

      try {
        revalidatePath('/', 'layout');
        revalidatePath('/shop');
      } catch {}

      return NextResponse.json(
        {
          success: true,
          restored: result.fulfilled,
          failed: result.rejected,
          flashSale: savedOffers.flashSale,
        },
        { headers: corsHeaders }
      );
    }

    // 7. Sanitized Full JSON Export (strips all secrets, tokens, Drive URLs)
    if (action === 'export_backup') {
      const [growthOffers, legalFaq, blogs, redirects] = await Promise.all([
        getPublicGrowthOffers(),
        getLegalFaqContent(),
        listCustomBlogPosts(),
        listUrlRedirects(),
      ]);

      let products: any[] = [];
      let categories: any[] = [];
      let coupons: any[] = [];

      if (db) {
        const [pSnap, cSnap, cpSnap] = await Promise.all([
          getDocs(collection(db as Firestore, 'products')).catch(() => null),
          getDocs(collection(db as Firestore, 'categories')).catch(() => null),
          getDocs(collection(db as Firestore, 'coupons')).catch(() => null),
        ]);
        if (pSnap) products = pSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (cSnap) categories = cSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (cpSnap) coupons = cpSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }

      const sanitizedBackup = stripSensitiveRecursive({
        exportedAt: new Date().toISOString(),
        store: 'vaultzet.shop',
        products,
        categories,
        coupons,
        growthOffers,
        legalFaq,
        blogs,
        redirects,
      });

      return NextResponse.json({ success: true, backup: sanitizedBackup }, { headers: corsHeaders });
    }

    // 8. 1-Click Duplicate Product
    if (action === 'duplicate_product') {
      if (!db) {
        return NextResponse.json(
          { success: false, error: 'Firestore not initialized.' },
          { status: 500, headers: corsHeaders }
        );
      }
      const sourceId = String(body?.productId || '').trim();
      if (!sourceId) {
        return NextResponse.json(
          { success: false, error: 'productId is required.' },
          { status: 400, headers: corsHeaders }
        );
      }
      const snap = await getDoc(doc(db as Firestore, 'products', sourceId));
      if (!snap.exists()) {
        return NextResponse.json(
          { success: false, error: 'Source product not found.' },
          { status: 404, headers: corsHeaders }
        );
      }
      const srcData = snap.data() || {};
      const suffix = crypto.randomBytes(2).toString('hex');
      const newSlug = `${String(srcData.slug || sourceId)}-copy-${suffix}`;
      const newId = `rb-copy-${Date.now()}-${suffix}`;
      const clonePayload = {
        ...srcData,
        id: newId,
        slug: newSlug,
        name: `${String(srcData.name || 'Product')} (Copy)`,
        status: 'draft',
        created_at: new Date().toISOString(),
      };
      await setDoc(doc(db as Firestore, 'products', newSlug), clonePayload);
      invalidateGrowthSuiteCache();
      return NextResponse.json(
        { success: true, product: clonePayload },
        { headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { success: false, error: `Unknown action: ${action}` },
      { status: 400, headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Growth Hub operation failed.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
