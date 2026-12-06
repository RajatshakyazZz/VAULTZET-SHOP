import { NextResponse } from 'next/server';
import { collection, getDocs, type Firestore } from 'firebase/firestore';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';
const MAX_SERVERLESS_UPLOAD_BYTES = 4_300_000; // Safe margin below Vercel 4.5 MB payload cap
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

function getHostingerConfig() {
  const endpoint = (process.env.HOSTINGER_MEDIA_ENDPOINT || '').trim();
  const secret = (process.env.HOSTINGER_MEDIA_SECRET || '').trim();
  const publicBaseUrl = (process.env.HOSTINGER_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');

  let endpointHost = '';
  if (endpoint) {
    try {
      endpointHost = new URL(endpoint).hostname.toLowerCase();
    } catch {
      endpointHost = '';
    }
  }

  let publicHost = '';
  if (publicBaseUrl) {
    try {
      publicHost = new URL(publicBaseUrl).hostname.toLowerCase();
    } catch {
      publicHost = '';
    }
  }

  return {
    endpoint,
    secret,
    publicBaseUrl,
    endpointHost,
    publicHost,
    configured: Boolean(endpoint && secret),
  };
}

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

function isHostingerMediaUrl(
  rawUrl: string,
  allowedHosts: Set<string>
): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = normalizeHost(parsed.hostname);
    return allowedHosts.has(host) && parsed.pathname.includes('/uploads/');
  } catch {
    return false;
  }
}

function extractUrlsFromProductRecord(docData: Record<string, any>): string[] {
  const collected: string[] = [];
  const pushUrl = (u: unknown) => {
    if (typeof u === 'string' && u.trim()) {
      collected.push(u.trim());
    }
  };

  pushUrl(docData.featured_image);
  pushUrl(docData.thumbnail);

  const imageArrays = [docData.images, docData.gallery_images, docData.galleryImages];
  for (const arr of imageArrays) {
    if (!Array.isArray(arr)) continue;
    for (const entry of arr) {
      if (typeof entry === 'string') {
        pushUrl(entry);
      } else if (entry && typeof entry === 'object' && typeof entry.src === 'string') {
        pushUrl(entry.src);
      }
    }
  }

  // Also preserve hero/gallery URLs stored inside JSON description config docs (e.g. kids-sheet)
  if (typeof docData.description === 'string' && docData.description.includes('https://')) {
    const matches = docData.description.match(/https?:\/\/[^\s"'<>\\]+/g) || [];
    for (const m of matches) {
      if (m.includes('/uploads/')) {
        collected.push(m);
      }
    }
  }

  return collected;
}

async function getStillReferencedMediaUrls(
  excludeId: string,
  excludeSlug: string
): Promise<Set<string>> {
  const activeUrls = new Set<string>();
  const cleanId = excludeId.trim().toLowerCase();
  const cleanSlug = excludeSlug.trim().toLowerCase();

  for (const prod of BUNDLE_PRODUCTS) {
    const pId = String(prod.id || '').toLowerCase();
    const pSlug = String(prod.slug || '').toLowerCase();
    if (
      (cleanId && (pId === cleanId || pSlug === cleanId)) ||
      (cleanSlug && (pSlug === cleanSlug || pId === cleanSlug))
    ) {
      continue;
    }
    for (const u of extractUrlsFromProductRecord(prod as Record<string, any>)) {
      activeUrls.add(u);
    }
  }

  if (db) {
    try {
      const snap = await getDocs(collection(db as Firestore, 'products'));
      snap.forEach((d) => {
        const data = d.data() || {};
        if (data.is_deleted || data.status === 'trash') return;
        const docId = String(d.id || '').toLowerCase();
        const docSlug = String(data.slug || '').toLowerCase();
        if (
          (cleanId && (docId === cleanId || docSlug === cleanId)) ||
          (cleanSlug && (docSlug === cleanSlug || docId === cleanSlug))
        ) {
          return;
        }
        for (const u of extractUrlsFromProductRecord(data)) {
          activeUrls.add(u);
        }
      });
    } catch (err) {
      console.warn('[HostingerMedia] Failed to scan active products before delete:', err);
    }
  }

  return activeUrls;
}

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

  const cfg = getHostingerConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        success: true,
        configured: false,
        connected: false,
        provider: 'hostinger',
        message:
          'Add HOSTINGER_MEDIA_ENDPOINT and HOSTINGER_MEDIA_SECRET in Vercel Environment Variables to activate Hostinger storage.',
      },
      { headers: corsHeaders }
    );
  }

  const { searchParams } = new URL(request.url);
  if (searchParams.get('check') !== '1') {
    return NextResponse.json(
      {
        success: true,
        configured: true,
        provider: 'hostinger',
        host: cfg.publicHost || cfg.endpointHost,
      },
      { headers: corsHeaders }
    );
  }

  try {
    const separator = cfg.endpoint.includes('?') ? '&' : '?';
    const healthRes = await fetch(`${cfg.endpoint}${separator}action=health`, {
      method: 'GET',
      headers: { 'X-Media-Secret': cfg.secret },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const healthJson = await healthRes.json().catch(() => null);

    return NextResponse.json(
      {
        success: true,
        configured: true,
        connected: Boolean(healthRes.ok && healthJson?.ok),
        provider: 'hostinger',
        host: cfg.publicHost || cfg.endpointHost,
        freeSpaceMb: healthJson?.freeSpaceMb ?? null,
        error: healthRes.ok ? undefined : healthJson?.error || `HTTP ${healthRes.status}`,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: true,
        configured: true,
        connected: false,
        provider: 'hostinger',
        host: cfg.publicHost || cfg.endpointHost,
        error: err?.message || 'Unable to reach Hostinger media endpoint',
      },
      { headers: corsHeaders }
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

  const cfg = getHostingerConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        success: false,
        code: 'HOSTINGER_STORAGE_NOT_CONFIGURED',
        error:
          'Hostinger Storage connect karne ke liye Vercel env vars me HOSTINGER_MEDIA_ENDPOINT aur HOSTINGER_MEDIA_SECRET set karein.',
      },
      { status: 503, headers: corsHeaders }
    );
  }

  try {
    const form = await request.formData();
    const uploaded = form.get('file');
    if (!(uploaded instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'No image file provided.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (uploaded.size <= 0) {
      return NextResponse.json(
        { success: false, error: 'Uploaded file is empty.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (uploaded.size > MAX_SERVERLESS_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'Image exceeds 4.1 MB serverless upload limit after optimization.',
        },
        { status: 413, headers: corsHeaders }
      );
    }

    const mime = (uploaded.type || '').toLowerCase();
    if (mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
      return NextResponse.json(
        { success: false, error: `Unsupported image type: ${mime}` },
        { status: 415, headers: corsHeaders }
      );
    }

    const folder = String(form.get('folder') || 'products').trim() || 'products';
    const nameHint = String(form.get('nameHint') || uploaded.name || 'bundle').trim();

    const outbound = new FormData();
    outbound.append('file', uploaded, uploaded.name || 'image.webp');
    outbound.append('folder', folder);
    outbound.append('nameHint', nameHint);

    const upstreamRes = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'X-Media-Secret': cfg.secret,
      },
      body: outbound,
      signal: AbortSignal.timeout(25000),
    });

    const upstreamJson = await upstreamRes.json().catch(() => null);
    if (!upstreamRes.ok || !upstreamJson?.ok || !upstreamJson?.url) {
      return NextResponse.json(
        {
          success: false,
          error:
            upstreamJson?.error ||
            `Hostinger media endpoint returned HTTP ${upstreamRes.status}`,
        },
        { status: 502, headers: corsHeaders }
      );
    }

    const finalUrl =
      cfg.publicBaseUrl && upstreamJson.path
        ? `${cfg.publicBaseUrl}/${String(upstreamJson.path).replace(/^\/+/, '')}`
        : String(upstreamJson.url);

    return NextResponse.json(
      {
        success: true,
        provider: 'hostinger',
        url: finalUrl,
        path: upstreamJson.path,
        size: upstreamJson.size || uploaded.size,
        filename: upstreamJson.filename || uploaded.name,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to upload image to Hostinger storage.',
      },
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

  const cfg = getHostingerConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        success: true,
        skipped: true,
        reason: 'Hostinger storage not configured',
        deleted: [],
      },
      { headers: corsHeaders }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const productId = String(body?.productId || '').trim();
    const slug = String(body?.slug || '').trim();
    const explicitProductDelete = Boolean(body?.explicitProductDelete);
    const rawUrls: string[] = Array.isArray(body?.urls) ? body.urls : [];

    // Hard safeguard: never delete any Hostinger file unless triggered explicitly by Admin Product Delete
    if (!explicitProductDelete || !productId) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Deletion blocked: Hostinger files are preserved unless explicitProductDelete + productId are provided.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const allowedHosts = new Set<string>();
    if (cfg.endpointHost) allowedHosts.add(normalizeHost(cfg.endpointHost));
    if (cfg.publicHost) allowedHosts.add(normalizeHost(cfg.publicHost));

    const hostingerUrls = Array.from(
      new Set(
        rawUrls
          .map((u) => String(u || '').trim())
          .filter((u) => isHostingerMediaUrl(u, allowedHosts))
      )
    );

    if (hostingerUrls.length === 0) {
      return NextResponse.json(
        { success: true, deleted: [], preserved: [] },
        { headers: corsHeaders }
      );
    }

    // Cross-check active products so shared images are never removed
    const activeUrls = await getStillReferencedMediaUrls(productId, slug);
    const urlsToDelete: string[] = [];
    const preservedUrls: string[] = [];

    for (const url of hostingerUrls) {
      if (activeUrls.has(url)) {
        preservedUrls.push(url);
      } else {
        urlsToDelete.push(url);
      }
    }

    if (urlsToDelete.length === 0) {
      return NextResponse.json(
        { success: true, deleted: [], preserved: preservedUrls },
        { headers: corsHeaders }
      );
    }

    const separator = cfg.endpoint.includes('?') ? '&' : '?';
    const upstreamRes = await fetch(`${cfg.endpoint}${separator}action=delete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Media-Secret': cfg.secret,
      },
      body: JSON.stringify({ urls: urlsToDelete }),
      signal: AbortSignal.timeout(15000),
    });

    const upstreamJson = await upstreamRes.json().catch(() => null);
    return NextResponse.json(
      {
        success: Boolean(upstreamRes.ok && upstreamJson?.ok),
        deleted: upstreamJson?.deleted || [],
        skipped: upstreamJson?.skipped || [],
        preserved: preservedUrls,
      },
      { status: upstreamRes.ok ? 200 : 502, headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to clean up deleted product media on Hostinger.',
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
