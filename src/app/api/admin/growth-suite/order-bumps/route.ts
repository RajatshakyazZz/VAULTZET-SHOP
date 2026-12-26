import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { collection, getDocs, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  getOrderBumpPrivateLinks,
  getPublicGrowthOffers,
  invalidateGrowthSuiteCache,
  saveOrderBumpPrivateLinks,
  savePublicGrowthOffers,
} from '@/lib/growthSuiteStore';
import type { OrderBumpRule } from '@/lib/growthSuiteShared';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

async function getProductPickerList() {
  const bySlug = new Map<string, any>();
  for (const p of BUNDLE_PRODUCTS) {
    bySlug.set(p.slug.toLowerCase(), {
      id: p.id,
      slug: p.slug,
      title: p.title,
      thumbnail: p.thumbnail || '/og-banner.webp',
      originalPrice: Number(p.personalOriginalPrice || 999),
      offerPrice: Number(p.personalPrice || 99),
      category: p.category || 'Reels Bundle',
    });
  }
  if (db) {
    try {
      const snap = await getDocs(collection(db as Firestore, 'products'));
      for (const d of snap.docs) {
        const data = d.data() || {};
        if (data.is_deleted || data.status === 'trash') continue;
        const slug = String(data.slug || d.id).trim();
        if (!slug) continue;
        const existing = bySlug.get(slug.toLowerCase());
        bySlug.set(slug.toLowerCase(), {
          id: String(data.id || d.id),
          slug,
          title: String(data.name || existing?.title || 'Digital Product'),
          thumbnail: String(data.featured_image || existing?.thumbnail || '/og-banner.webp'),
          originalPrice: Number(data.regular_price ?? existing?.originalPrice ?? 999),
          offerPrice: Number(data.price ?? data.sale_price ?? existing?.offerPrice ?? 99),
          category: String(
            (Array.isArray(data.categories) && data.categories[0]) ||
              existing?.category ||
              'Digital Product'
          ),
        });
      }
    } catch {}
  }
  return Array.from(bySlug.values()).sort((a, b) => a.title.localeCompare(b.title));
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
    const [offers, privateLinks, products] = await Promise.all([
      getPublicGrowthOffers(),
      getOrderBumpPrivateLinks(),
      getProductPickerList(),
    ]);

    const rulesWithPrivate = (offers.bumpRules || []).map((rule) => ({
      ...rule,
      hasPrivateLink: Boolean(privateLinks[rule.id] || rule.hasPrivateLink),
      driveUrl: privateLinks[rule.id] || '',
    }));

    return NextResponse.json(
      {
        success: true,
        bumpRules: rulesWithPrivate,
        products,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load order bump rules.' },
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
    const rawRules = Array.isArray(body?.bumpRules) ? body.bumpRules : null;
    if (!rawRules) {
      return NextResponse.json(
        { success: false, error: 'bumpRules array is required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const existingLinks = await getOrderBumpPrivateLinks();
    const nextPrivateLinks: Record<string, string> = {};
    const sanitizedRules: OrderBumpRule[] = [];
    const nowIso = new Date().toISOString();

    for (const r of rawRules) {
      if (!r || typeof r !== 'object') continue;
      const id = String(r.id || `bump_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '');
      const title = String(r.title || '').trim().slice(0, 160);
      if (!id || !title) continue;

      const sourceType = r.sourceType === 'custom' ? 'custom' : 'product';
      const scope =
        r.scope === 'product' || r.scope === 'page' || r.scope === 'universal'
          ? r.scope
          : 'universal';

      let targetPath = String(r.targetPath || 'universal').trim();
      if (scope === 'universal') targetPath = 'universal';
      else if (scope === 'product' && !targetPath.startsWith('product:')) {
        targetPath = `product:${targetPath.toLowerCase()}`;
      } else if (scope === 'page' && !targetPath.startsWith('/')) {
        targetPath = `/${targetPath}`;
      }

      const rawDriveUrl =
        typeof r.driveUrl === 'string' ? r.driveUrl.trim() : existingLinks[id] || '';
      if (sourceType === 'custom' && rawDriveUrl && /^https?:\/\//i.test(rawDriveUrl)) {
        nextPrivateLinks[id] = rawDriveUrl;
      }

      const offerPrice = Math.max(0, Math.round(Number(r.offerPrice ?? 0)));
      const originalPrice = Math.max(offerPrice, Math.round(Number(r.originalPrice ?? offerPrice)));

      sanitizedRules.push({
        id,
        enabled: Boolean(r.enabled),
        scope,
        targetPath,
        sourceType,
        linkedProductSlug:
          sourceType === 'product' ? String(r.linkedProductSlug || '').trim() : '',
        title,
        subtitle: String(r.subtitle || '').trim().slice(0, 260),
        thumbnail: String(r.thumbnail || '').trim().slice(0, 500),
        originalPrice,
        offerPrice,
        badge: String(r.badge || '').trim().slice(0, 32),
        hasPrivateLink: Boolean(nextPrivateLinks[id]),
        updatedAt: nowIso,
      });
    }

    const currentOffers = await getPublicGrowthOffers();
    // STRICT SECURITY: Private Drive URLs live ONLY in growth_private/order_bumps_links
    await saveOrderBumpPrivateLinks(nextPrivateLinks);
    const savedOffers = await savePublicGrowthOffers({
      ...currentOffers,
      bumpRules: sanitizedRules,
    });

    invalidateGrowthSuiteCache();
    try {
      revalidatePath('/', 'layout');
      revalidatePath('/checkout');
      revalidatePath('/cart');
    } catch {}

    const responseRules = (savedOffers.bumpRules || []).map((rule) => ({
      ...rule,
      hasPrivateLink: Boolean(nextPrivateLinks[rule.id]),
      driveUrl: nextPrivateLinks[rule.id] || '',
    }));

    return NextResponse.json(
      { success: true, bumpRules: responseRules },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save order bump rules.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
