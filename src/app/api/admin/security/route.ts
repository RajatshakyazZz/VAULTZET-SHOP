import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import {
  getAdminSecuritySettings,
  saveAdminSecuritySettings,
} from '@/lib/growthSuiteStore';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

function isSmtpConfigured(): boolean {
  return Boolean(
    (
      process.env.ADMIN_OTP_SMTP_PASS ||
      process.env.SMTP_PASS ||
      process.env.HOSTINGER_SMTP_PASS ||
      process.env.EMAIL_SMTP_PASS ||
      process.env.HOSTINGER_MAIL_PASSWORD ||
      ''
    ).trim()
  );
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
    const settings = await getAdminSecuritySettings();
    return NextResponse.json(
      {
        success: true,
        otpEnabled: Boolean(settings.otpEnabled),
        otpRecipientEmail: settings.otpRecipientEmail || '',
        smtpConfigured: isSmtpConfigured(),
        envRecipientConfigured: Boolean((process.env.ADMIN_OTP_RECIPIENT_EMAIL || '').trim()),
        updatedAt: settings.updatedAt || null,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load admin security settings.' },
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
    const otpEnabled = Boolean(body?.otpEnabled);
    const otpRecipientEmail = String(body?.otpRecipientEmail || '').trim().toLowerCase();
    const envRecipient = (process.env.ADMIN_OTP_RECIPIENT_EMAIL || '').trim().toLowerCase();

    if (otpRecipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(otpRecipientEmail)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid recipient Gmail / email address.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (otpEnabled && !otpRecipientEmail && !envRecipient) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Please configure a recipient Gmail address before enabling 2-Step Email OTP.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const saved = await saveAdminSecuritySettings({
      otpEnabled,
      otpRecipientEmail,
    });

    return NextResponse.json(
      {
        success: true,
        otpEnabled: saved.otpEnabled,
        otpRecipientEmail: saved.otpRecipientEmail,
        smtpConfigured: isSmtpConfigured(),
        updatedAt: saved.updatedAt,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save admin security settings.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
