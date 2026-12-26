import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/adminAuth';
import {
  getLeadMagnetPrivateSettings,
  saveStoreLead,
} from '@/lib/growthSuiteStore';
import { sendTransactionalEmail } from '@/lib/orderEmailDelivery';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`lead_capture:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please try again shortly.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body?.email || '').trim().toLowerCase();
    const phone = String(body?.phone || '').replace(/\D/g, '').slice(0, 15);
    const name = String(body?.name || '').trim().slice(0, 80);
    const source = String(body?.source || 'lead_magnet').trim().slice(0, 40);
    const pagePath = String(body?.pagePath || '/').trim().slice(0, 160);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await saveStoreLead({
      id: leadId,
      email,
      phone,
      name,
      source,
      pagePath,
      createdAt: new Date().toISOString(),
    });

    // Deliver private freebie Drive URL strictly server-side via email (NEVER exposed in public config)
    let emailSent = false;
    const priv = await getLeadMagnetPrivateSettings();
    if (priv.freebieDriveUrl && /^https?:\/\//i.test(priv.freebieDriveUrl)) {
      const html = `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#fff;">🎁 ${priv.freebieTitle || 'Your Free Vaultzet Starter Pack'}</h2>
          <p style="font-size:14px;line-height:1.6;color:#cbd5e1;">Thanks for joining Vaultzet Store! Click below to access your free starter pack instantly:</p>
          <p style="margin:22px 0;">
            <a href="${priv.freebieDriveUrl}" target="_blank" style="display:inline-block;padding:12px 22px;background:#dc2626;color:#fff;font-weight:700;text-decoration:none;border-radius:8px;">Open Free Google Drive Pack →</a>
          </p>
          <p style="font-size:11px;color:#64748b;">Need help? Contact support@vaultzet.shop</p>
        </div>`;
      const res = await sendTransactionalEmail({
        to: email,
        recipientName: name || undefined,
        subject: priv.emailSubject || 'Your FREE Vaultzet Starter Pack!',
        html,
        contextLabel: 'Lead Magnet Freebie',
      });
      emailSent = res.success;
    }

    return NextResponse.json({
      success: true,
      emailSent,
      message: 'Thanks! Check your email for your free starter pack.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Could not process lead request.' },
      { status: 500 }
    );
  }
}
