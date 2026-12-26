import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { collection, getDocs, type Firestore } from 'firebase/firestore';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';

export const maxDuration = 120;

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';
const STORE_QUOTA_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB (5,368,709,120 bytes)
const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;  // 10 MB max per image
const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB max per preview video or GIF

async function fetchHostingerHealthStats(cfg: { endpoint: string; secret: string }) {
  const separator = cfg.endpoint.includes('?') ? '&' : '?';
  const healthRes = await fetch(`${cfg.endpoint}${separator}action=health`, {
    method: 'GET',
    headers: { 'X-Media-Secret': cfg.secret },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  const healthJson = await healthRes.json().catch(() => null);
  const usedBytes = Number(healthJson?.usedBytes ?? 0);
  const quotaBytes = Number(healthJson?.quotaBytes ?? STORE_QUOTA_BYTES);
  const remainingBytes = Math.max(0, Number(healthJson?.remainingBytes ?? quotaBytes - usedBytes));
  const usedPercent =
    quotaBytes > 0 ? Number(((usedBytes / quotaBytes) * 100).toFixed(2)) : 0;
  return {
    ok: Boolean(healthRes.ok && healthJson?.ok),
    status: healthRes.status,
    error: healthRes.ok ? undefined : healthJson?.error || `HTTP ${healthRes.status}`,
    freeSpaceMb: healthJson?.freeSpaceMb ?? null,
    usedBytes,
    quotaBytes,
    remainingBytes,
    usedPercent,
    imageBytes: Number(healthJson?.imageBytes ?? 0),
    imageCount: Number(healthJson?.imageCount ?? 0),
    videoBytes: Number(healthJson?.videoBytes ?? 0),
    videoCount: Number(healthJson?.videoCount ?? 0),
    fileCount: Number(healthJson?.fileCount ?? 0),
    limitReached: Boolean(healthJson?.limitReached || usedBytes >= quotaBytes),
    maxImageMb: 10,
    maxVideoMb: 100,
  };
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
  'application/ogg',
  'image/gif',
]);

const ALLOWED_VIDEO_EXTENSIONS = new Set([
  'mp4',
  'webm',
  'mov',
  'm4v',
  'ogv',
  'ogg',
  'gif',
]);

function sanitizeSegment(raw: string, fallback = 'products'): string {
  const clean = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .toLowerCase()
    .replace(/^-+|-+$/g, '');
  return (clean || fallback).slice(0, 64);
}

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

  const previewSingles = [docData.preview_video_url, docData.previewVideoUrl];
  for (const val of previewSingles) {
    if (typeof val === 'string' && val.trim()) {
      for (const item of val.split(/[\n,]+/)) {
        pushUrl(item);
      }
    }
  }

  const mediaArrays = [
    docData.images,
    docData.gallery_images,
    docData.galleryImages,
    docData.preview_video_urls,
    docData.previewVideoUrls,
  ];
  for (const arr of mediaArrays) {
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
          'Add HOSTINGER_MEDIA_ENDPOINT and HOSTINGER_MEDIA_SECRET in Hostinger (vaultzet.shop) Environment Variables to activate permanent Hostinger NVMe storage.',
      },
      { headers: corsHeaders }
    );
  }

  const { searchParams } = new URL(request.url);
  const action = (searchParams.get('action') || '').trim().toLowerCase();

  if (action === 'upload-token') {
    const kind =
      (searchParams.get('kind') || 'image').trim().toLowerCase() === 'video'
        ? 'video'
        : 'image';
    const maxBytes = kind === 'video' ? MAX_VIDEO_UPLOAD_BYTES : MAX_IMAGE_UPLOAD_BYTES;
    const fileSize = Math.max(0, Number(searchParams.get('fileSize') || 0));

    if (fileSize > maxBytes) {
      return NextResponse.json(
        {
          success: false,
          error:
            kind === 'video'
              ? 'Preview video/GIF exceeds the 100 MB maximum upload limit.'
              : 'Image exceeds the 10 MB maximum upload limit.',
        },
        { status: 413, headers: corsHeaders }
      );
    }

    if (fileSize > 0) {
      try {
        const stats = await fetchHostingerHealthStats(cfg);
        if (stats.ok && (stats.limitReached || stats.usedBytes + fileSize > stats.quotaBytes)) {
          return NextResponse.json(
            {
              success: false,
              error: 'Store storage quota exceeded (5 GB max). Delete unused files to free space.',
              usedBytes: stats.usedBytes,
              quotaBytes: stats.quotaBytes,
            },
            { status: 507, headers: corsHeaders }
          );
        }
      } catch {}
    }

    const defaultFolder = kind === 'video' ? 'product-videos' : 'products';
    const folder = sanitizeSegment(
      searchParams.get('folder') || defaultFolder,
      defaultFolder
    );
    const exp = Math.floor(Date.now() / 1000) + 600; // Valid 10 minutes
    const uploadToken = crypto
      .createHmac('sha256', cfg.secret)
      .update(`${exp}|${folder}|${kind}`)
      .digest('hex');

    return NextResponse.json(
      {
        success: true,
        provider: 'hostinger',
        endpoint: cfg.endpoint,
        publicBaseUrl: cfg.publicBaseUrl,
        uploadToken,
        uploadExp: exp,
        folder,
        kind,
        maxBytes,
        quotaBytes: STORE_QUOTA_BYTES,
      },
      { headers: corsHeaders }
    );
  }

  if (searchParams.get('check') !== '1') {
    return NextResponse.json(
      {
        success: true,
        configured: true,
        provider: 'hostinger',
        host: cfg.publicHost || cfg.endpointHost,
        quotaBytes: STORE_QUOTA_BYTES,
        maxImageMb: 10,
        maxVideoMb: 100,
      },
      { headers: corsHeaders }
    );
  }

  try {
    const stats = await fetchHostingerHealthStats(cfg);

    return NextResponse.json(
      {
        success: true,
        configured: true,
        connected: stats.ok,
        provider: 'hostinger',
        host: cfg.publicHost || cfg.endpointHost,
        freeSpaceMb: stats.freeSpaceMb,
        usedBytes: stats.usedBytes,
        quotaBytes: stats.quotaBytes,
        remainingBytes: stats.remainingBytes,
        usedPercent: stats.usedPercent,
        imageBytes: stats.imageBytes,
        imageCount: stats.imageCount,
        videoBytes: stats.videoBytes,
        videoCount: stats.videoCount,
        fileCount: stats.fileCount,
        limitReached: stats.limitReached,
        maxImageMb: 10,
        maxVideoMb: 100,
        error: stats.error,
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
          'Hostinger Storage connect karne ke liye Hostinger (vaultzet.shop) env vars me HOSTINGER_MEDIA_ENDPOINT aur HOSTINGER_MEDIA_SECRET set karein.',
      },
      { status: 503, headers: corsHeaders }
    );
  }

  try {
    const form = await request.formData();
    const kind =
      String(form.get('kind') || 'image')
        .trim()
        .toLowerCase() === 'video'
        ? 'video'
        : 'image';
    const uploaded = form.get('file');
    if (!(uploaded instanceof File)) {
      return NextResponse.json(
        {
          success: false,
          error: kind === 'video' ? 'No video or GIF file provided.' : 'No image file provided.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    if (uploaded.size <= 0) {
      return NextResponse.json(
        { success: false, error: 'Uploaded file is empty.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const mime = (uploaded.type || '').toLowerCase();
    const extMatch = String(uploaded.name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    const ext = extMatch?.[1] || '';

    if (kind === 'video') {
      if (uploaded.size > MAX_VIDEO_UPLOAD_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error: 'Preview video/GIF exceeds the 100 MB maximum upload limit.',
          },
          { status: 413, headers: corsHeaders }
        );
      }

      const validVideoMime =
        !mime || mime === 'application/octet-stream' || ALLOWED_VIDEO_MIME_TYPES.has(mime);
      const validVideoExt = !ext || ALLOWED_VIDEO_EXTENSIONS.has(ext);
      if (!validVideoMime || !validVideoExt || (!mime && !ext)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Only Video (MP4, WebM, MOV, M4V, OGV) or animated GIF files are allowed for Product Video Preview.',
          },
          { status: 415, headers: corsHeaders }
        );
      }
    } else {
      if (uploaded.size > MAX_IMAGE_UPLOAD_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error: 'Image exceeds the 10 MB maximum upload limit.',
          },
          { status: 413, headers: corsHeaders }
        );
      }

      if (mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
        return NextResponse.json(
          { success: false, error: `Unsupported image type: ${mime}` },
          { status: 415, headers: corsHeaders }
        );
      }
    }

    // Hard 5 GB total store quota enforcement on proxy upload path
    try {
      const stats = await fetchHostingerHealthStats(cfg);
      if (stats.ok && (stats.limitReached || stats.usedBytes + uploaded.size > stats.quotaBytes)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Store storage quota exceeded (5 GB max). Delete unused files before uploading.',
            usedBytes: stats.usedBytes,
            quotaBytes: stats.quotaBytes,
          },
          { status: 507, headers: corsHeaders }
        );
      }
    } catch {}

    const defaultFolder = kind === 'video' ? 'product-videos' : 'products';
    const folder = sanitizeSegment(String(form.get('folder') || defaultFolder), defaultFolder);
    const nameHint = String(form.get('nameHint') || uploaded.name || 'bundle').trim();

    const outbound = new FormData();
    outbound.append(
      'file',
      uploaded,
      uploaded.name || (kind === 'video' ? 'preview.mp4' : 'image.webp')
    );
    outbound.append('folder', folder);
    outbound.append('kind', kind);
    outbound.append('nameHint', nameHint);

    const upstreamRes = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'X-Media-Secret': cfg.secret,
      },
      body: outbound,
      signal: AbortSignal.timeout(115000),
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
