import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  deleteCustomBlogPost,
  getLegalFaqContent,
  listCustomBlogPosts,
  saveCustomBlogPost,
  saveLegalFaqContent,
} from '@/lib/growthSuiteStore';

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

function slugify(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 120);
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
    const [posts, legalFaq] = await Promise.all([
      listCustomBlogPosts(),
      getLegalFaqContent(),
    ]);
    return NextResponse.json(
      {
        success: true,
        posts: posts.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
        legalFaq,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load CMS content.' },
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
    const action = String(body?.action || 'save_post').trim().toLowerCase();

    if (action === 'save_legal_faq') {
      const saved = await saveLegalFaqContent(body?.legalFaq || {});
      try {
        revalidatePath('/privacy-policy');
        revalidatePath('/refund-policy');
        revalidatePath('/terms-and-conditions');
      } catch {}
      return NextResponse.json({ success: true, legalFaq: saved }, { headers: corsHeaders });
    }

    const p = body?.post || body || {};
    const title = String(p.title || '').trim().slice(0, 180);
    if (!title) {
      return NextResponse.json(
        { success: false, error: 'Blog post title is required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const slug = slugify(p.slug || title) || `post-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const post = await saveCustomBlogPost({
      id: String(p.id || slug),
      slug,
      title,
      excerpt: String(p.excerpt || '').trim().slice(0, 320),
      contentHtml: String(p.contentHtml || '').slice(0, 60000),
      coverImage: String(p.coverImage || '/og-banner.webp').trim().slice(0, 500),
      category: String(p.category || 'Growth Guides').trim().slice(0, 60),
      authorName: String(p.authorName || 'Vaultzet Editorial').trim().slice(0, 80),
      authorAvatar: String(p.authorAvatar || '/logo.webp').trim().slice(0, 500) || '/logo.webp',
      tags: Array.isArray(p.tags)
        ? p.tags.map((t: any) => String(t || '').trim()).filter(Boolean).slice(0, 12)
        : String(p.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 12),
      published: p.published !== false,
      createdAt: String(p.createdAt || nowIso),
      updatedAt: nowIso,
    });

    try {
      revalidatePath('/blog');
      revalidatePath(`/blog/${slug}`);
    } catch {}

    return NextResponse.json({ success: true, post }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save CMS content.' },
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

  try {
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Post id is required.' },
        { status: 400, headers: corsHeaders }
      );
    }
    await deleteCustomBlogPost(id);
    try {
      revalidatePath('/blog');
    } catch {}
    return NextResponse.json({ success: true, deletedId: id }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete blog post.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
