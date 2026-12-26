import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { collection, getDocs, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  getPublicGrowthOffers,
  invalidateGrowthSuiteCache,
  savePublicGrowthOffers,
} from '@/lib/growthSuiteStore';
import type { PinnedBundleConfig } from '@/lib/growthSuiteShared';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

async function getMergedCatalogForPicker() {
  const bySlug = new Map<
    string,
    {
      id: string;
      slug: string;
      title: string;
      category: string;
      price: number;
      originalPrice: number;
      thumbnail: string;
      reelCount: number;
      resolution: string;
    }
  >();

  for (const p of BUNDLE_PRODUCTS) {
    const slug = String(p.slug || '').trim().toLowerCase();
    if (!slug) continue;
    bySlug.set(slug, {
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category || 'Reels Bundle',
      price: Number(p.personalPrice || 99),
      originalPrice: Number(p.personalOriginalPrice || p.personalPrice * 5 || 999),
      thumbnail: p.thumbnail || '/og-banner.webp',
      reelCount: Number(p.reelCount || 0),
      resolution: p.resolution || '1080P Full HD',
    });
  }

  if (db) {
    try {
      const snap = await getDocs(collection(db as Firestore, 'products'));
      for (const d of snap.docs) {
        const data = d.data() || {};
        if (data.is_deleted || data.status === 'trash') continue;
        const slug = String(data.slug || d.id || '').trim().toLowerCase();
        if (!slug) continue;
        const existing = bySlug.get(slug);
        bySlug.set(slug, {
          id: String(data.id || d.id),
          slug: String(data.slug || existing?.slug || d.id),
          title: String(data.name || existing?.title || 'Digital Product'),
          category: String(
            (Array.isArray(data.categories) && data.categories[0]) ||
              existing?.category ||
              'Digital Product'
          ),
          price: Number(data.price ?? data.sale_price ?? existing?.price ?? 99),
          originalPrice: Number(
            data.regular_price ?? existing?.originalPrice ?? 999
          ),
          thumbnail: String(
            data.featured_image || existing?.thumbnail || '/og-banner.webp'
          ),
          reelCount: Number(data.reel_count ?? existing?.reelCount ?? 0),
          resolution: String(data.resolution || existing?.resolution || '1080P Full HD'),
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
    const [offers, products] = await Promise.all([
      getPublicGrowthOffers(),
      getMergedCatalogForPicker(),
    ]);
    return NextResponse.json(
      {
        success: true,
        pinnedBundle: offers.pinnedBundle,
        products,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load pinned banner settings.' },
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
    const current = await getPublicGrowthOffers();

    if (body?.unpin === true) {
      const saved = await savePublicGrowthOffers({
        ...current,
        pinnedBundle: {
          enabled: false,
          productSlug: '',
          badgeLabel: 'HOT',
          headlineTitle: '',
          headlineSubtitle: '',
          displayPrice: 0,
          ctaText: 'Get Now',
          customHref: '',
        },
      });
      invalidateGrowthSuiteCache();
      try {
        revalidatePath('/', 'layout');
      } catch {}
      return NextResponse.json(
        { success: true, pinnedBundle: saved.pinnedBundle },
        { headers: corsHeaders }
      );
    }

    const incoming = body?.pinnedBundle || body || {};
    const nextPinned: PinnedBundleConfig = {
      enabled: Boolean(incoming.enabled),
      productSlug: String(incoming.productSlug || '').trim().slice(0, 160),
      badgeLabel: String(incoming.badgeLabel || 'VIP DROP').trim().slice(0, 24),
      headlineTitle: String(incoming.headlineTitle || '').trim().slice(0, 140),
      headlineSubtitle: String(incoming.headlineSubtitle || '').trim().slice(0, 180),
      displayPrice: Math.max(0, Number(incoming.displayPrice || 0)),
      ctaText: String(incoming.ctaText || 'Get Now').trim().slice(0, 32),
      customHref: String(incoming.customHref || '').trim().slice(0, 300),
    };

    const saved = await savePublicGrowthOffers({
      ...current,
      pinnedBundle: nextPinned,
    });
    invalidateGrowthSuiteCache();
    try {
      revalidatePath('/', 'layout');
    } catch {}

    return NextResponse.json(
      { success: true, pinnedBundle: saved.pinnedBundle },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save pinned banner.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
