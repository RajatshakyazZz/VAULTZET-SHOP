import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createOrderOtpChallenge } from '@/lib/orderToken';
import { sendMyOrderOtpEmail } from '@/lib/orderEmailDelivery';

const OTP_COOKIE_NAME = 'vz_order_otp';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body?.email || '').trim().toLowerCase();

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address used during checkout.' },
        { status: 400 }
      );
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const delivery = await sendMyOrderOtpEmail({ email, code });

    if (!delivery.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            'We could not dispatch the verification email right now. Please try again in a moment or contact support on WhatsApp.',
        },
        { status: 503 }
      );
    }

    const challengeToken = createOrderOtpChallenge(email, code);
    const response = NextResponse.json({
      success: true,
      message: 'Verification code sent to your email address.',
    });

    response.cookies.set({
      name: OTP_COOKIE_NAME,
      value: challengeToken,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 600,
    });

    return response;
  } catch (err: any) {
    console.error('[My Order Request OTP Error]', err);
    return NextResponse.json(
      { success: false, error: 'Failed to send verification code. Please try again.' },
      { status: 500 }
    );
  }
}
