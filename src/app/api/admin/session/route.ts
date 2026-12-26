import { NextResponse } from 'next/server';
import {
  checkRateLimit,
  createAdminOtpChallenge,
  createAdminSessionToken,
  createPasswordProofToken,
  getAdminCorsHeaders,
  getAdminOtpCooldownRemainingSec,
  getClientIp,
  getConfiguredAdminSecrets,
  isAuthorizedAdmin,
  markAdminOtpSentNow,
  OTP_RESEND_COOLDOWN_SECONDS,
  verifyAdminOtpChallenge,
  verifyAdminPasswordCandidate,
  verifyPasswordProofToken,
} from '@/lib/adminAuth';
import { getAdminSecuritySettings } from '@/lib/growthSuiteStore';
import { sendAdminLoginOtpEmail } from '@/lib/orderEmailDelivery';

const ALLOWED_METHODS = 'GET, POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
  });
}

export async function GET(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authenticated = isAuthorizedAdmin(request);
  return NextResponse.json(
    { authenticated },
    { status: authenticated ? 200 : 401, headers: corsHeaders }
  );
}

export async function POST(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const ip = getClientIp(request);

  try {
    const secrets = getConfiguredAdminSecrets();
    if (secrets.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'No admin secret configured on server environment.',
        },
        { status: 503, headers: corsHeaders }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body?.action || 'verify_password').trim().toLowerCase();

    // ------------------------------------------------------------------
    // Step 1: Verify Master Password (Does NOT send OTP automatically)
    // ------------------------------------------------------------------
    if (action === 'verify_password') {
      const limit = checkRateLimit(`admin_pwd:${ip}`, 10, 10 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Too many password attempts. Try again in ${limit.retryAfterSec}s.`,
          },
          {
            status: 429,
            headers: {
              ...corsHeaders,
              'Retry-After': String(limit.retryAfterSec),
            },
          }
        );
      }

      const candidate = String(body?.key || body?.password || '').trim();
      if (!candidate || !verifyAdminPasswordCandidate(candidate)) {
        return NextResponse.json(
          { success: false, error: 'Invalid admin password.' },
          { status: 401, headers: corsHeaders }
        );
      }

      const securitySettings = await getAdminSecuritySettings();
      if (!securitySettings.otpEnabled) {
        const { token, expiresAt } = createAdminSessionToken();
        return NextResponse.json(
          {
            success: true,
            otpRequired: false,
            sessionToken: token,
            expiresAt,
          },
          { status: 200, headers: corsHeaders }
        );
      }

      const { proofToken, expiresAt } = createPasswordProofToken();
      return NextResponse.json(
        {
          success: true,
          otpRequired: true,
          passwordProof: proofToken,
          expiresAt,
          cooldownSeconds: getAdminOtpCooldownRemainingSec(),
        },
        { status: 200, headers: corsHeaders }
      );
    }

    // ------------------------------------------------------------------
    // Step 2: Explicitly dispatch 6-digit OTP on "Send OTP" button click
    // ------------------------------------------------------------------
    if (action === 'send_otp') {
      const limit = checkRateLimit(`admin_otp_send:${ip}`, 6, 15 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Too many OTP requests. Please wait ${limit.retryAfterSec}s before trying again.`,
            cooldownSeconds: limit.retryAfterSec,
          },
          {
            status: 429,
            headers: {
              ...corsHeaders,
              'Retry-After': String(limit.retryAfterSec),
            },
          }
        );
      }

      const passwordProof = String(body?.passwordProof || '').trim();
      const candidateKey = String(body?.key || body?.password || '').trim();
      const hasValidFactor1 =
        verifyPasswordProofToken(passwordProof) ||
        (candidateKey ? verifyAdminPasswordCandidate(candidateKey) : false);

      if (!hasValidFactor1) {
        return NextResponse.json(
          {
            success: false,
            error: 'Password verification expired or invalid. Please re-enter your admin password.',
          },
          { status: 401, headers: corsHeaders }
        );
      }

      const cooldown = getAdminOtpCooldownRemainingSec();
      if (cooldown > 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Please wait ${cooldown}s before requesting another OTP.`,
            cooldownSeconds: cooldown,
          },
          {
            status: 429,
            headers: {
              ...corsHeaders,
              'Retry-After': String(cooldown),
            },
          }
        );
      }

      const securitySettings = await getAdminSecuritySettings();
      const challenge = createAdminOtpChallenge();
      const emailResult = await sendAdminLoginOtpEmail({
        otp: challenge.otp,
        recipientEmail: securitySettings.otpRecipientEmail || undefined,
        expiresInMinutes: 10,
        ipAddress: ip,
        userAgent: request.headers.get('user-agent') || 'Unknown Browser',
        portalOrigin: request.headers.get('origin') || 'VaultZet Admin',
      });

      if (!emailResult.success) {
        return NextResponse.json(
          {
            success: false,
            error:
              emailResult.error ||
              'Failed to send OTP email from support@vaultzet.shop. Check server SMTP settings.',
          },
          { status: emailResult.skipped ? 503 : 502, headers: corsHeaders }
        );
      }

      markAdminOtpSentNow();

      // Intentionally omit private recovery recipient address from API response
      return NextResponse.json(
        {
          success: true,
          otpChallengeToken: challenge.challengeToken,
          expiresAt: challenge.expiresAt,
          cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        },
        { status: 200, headers: corsHeaders }
      );
    }

    // ------------------------------------------------------------------
    // Step 3: Verify 6-digit OTP and issue 12h Admin Session Token
    // ------------------------------------------------------------------
    if (action === 'verify_otp') {
      const limit = checkRateLimit(`admin_otp_verify:${ip}`, 15, 10 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: `Too many OTP verification attempts. Try again in ${limit.retryAfterSec}s.`,
          },
          {
            status: 429,
            headers: {
              ...corsHeaders,
              'Retry-After': String(limit.retryAfterSec),
            },
          }
        );
      }

      const passwordProof = String(body?.passwordProof || '').trim();
      if (!verifyPasswordProofToken(passwordProof)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Password session expired. Please verify your admin password again.',
          },
          { status: 401, headers: corsHeaders }
        );
      }

      const otpChallengeToken = String(body?.otpChallengeToken || '').trim();
      const otp = String(body?.otp || '').trim();

      const check = await verifyAdminOtpChallenge(otpChallengeToken, otp);
      if (!check.ok) {
        return NextResponse.json(
          {
            success: false,
            error: check.error || 'Invalid or expired OTP.',
          },
          { status: 401, headers: corsHeaders }
        );
      }

      const { token, expiresAt } = createAdminSessionToken();
      return NextResponse.json(
        {
          success: true,
          sessionToken: token,
          expiresAt,
        },
        { status: 200, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported authentication action.' },
      { status: 400, headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Authentication failed' },
      { status: 400, headers: corsHeaders }
    );
  }
}
