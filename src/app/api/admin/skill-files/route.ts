import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  MAX_SKILL_FILE_BYTES,
  deleteSkillFile,
  isValidSkillFileId,
  readSkillFileMeta,
  readSkillFileWithMeta,
  saveSkillFile,
  validateSkillUploadFile,
} from '@/lib/skillFileStorage';

export const maxDuration = 120;

const ALLOWED_METHODS = 'GET, POST, DELETE, OPTIONS';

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

  const { searchParams } = new URL(request.url);
  const fileId = (searchParams.get('fileId') || '').trim();
  const metaOnly = searchParams.get('meta') === '1';

  if (!isValidSkillFileId(fileId)) {
    return NextResponse.json(
      { success: false, error: 'Invalid skill fileId.' },
      { status: 400, headers: corsHeaders }
    );
  }

  if (metaOnly) {
    const meta = readSkillFileMeta(fileId);
    if (!meta) {
      return NextResponse.json(
        { success: false, error: 'Skill file not found on server.' },
        { status: 404, headers: corsHeaders }
      );
    }
    return NextResponse.json({ success: true, file: meta }, { headers: corsHeaders });
  }

  const found = readSkillFileWithMeta(fileId);
  if (!found) {
    return NextResponse.json(
      { success: false, error: 'Skill file not found on server.' },
      { status: 404, headers: corsHeaders }
    );
  }

  const encodedName = encodeURIComponent(found.meta.originalName);
  const asciiFallback = found.meta.originalName.replace(/[^a-zA-Z0-9._ -]/g, '_');

  return new Response(new Uint8Array(found.buffer), {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
      'Content-Length': String(found.buffer.length),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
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
    const form = await request.formData();
    const uploaded = form.get('file');
    if (!(uploaded instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'Please select a skill file to upload.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const validationError = validateSkillUploadFile(uploaded.name, uploaded.size);
    if (validationError) {
      const status = uploaded.size > MAX_SKILL_FILE_BYTES ? 413 : 400;
      return NextResponse.json(
        { success: false, error: validationError },
        { status, headers: corsHeaders }
      );
    }

    const productId = String(form.get('productId') || '').trim();
    const productSlug = String(form.get('productSlug') || '').trim();
    const arrayBuffer = await uploaded.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const saved = saveSkillFile({
      buffer,
      originalName: uploaded.name,
      contentType: uploaded.type || 'application/octet-stream',
      productId: productId || undefined,
      productSlug: productSlug || undefined,
    });

    return NextResponse.json(
      {
        success: true,
        fileId: saved.fileId,
        fileName: saved.originalName,
        sizeBytes: saved.sizeBytes,
        contentType: saved.contentType,
        uploadedAt: saved.uploadedAt,
        internalUrl: saved.internalUrl,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    console.error('[Admin Skill Files Upload] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to save uploaded skill file on server.',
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

  const { searchParams } = new URL(request.url);
  let fileId = (searchParams.get('fileId') || '').trim();
  if (!fileId) {
    try {
      const body = await request.json();
      fileId = String(body?.fileId || '').trim();
    } catch {}
  }

  if (!isValidSkillFileId(fileId)) {
    return NextResponse.json(
      { success: false, error: 'Invalid fileId.' },
      { status: 400, headers: corsHeaders }
    );
  }

  const deleted = deleteSkillFile(fileId);
  return NextResponse.json(
    { success: true, deleted, fileId },
    { headers: corsHeaders }
  );
}
