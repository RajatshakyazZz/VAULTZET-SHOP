import { NextResponse } from 'next/server';
import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import { generateOrderToken } from '@/lib/orderToken';
import { expandAndResolveOrderItems } from '@/lib/driveResolver';
import { sendOrderDeliveryEmail } from '@/lib/orderEmailDelivery';

const ALLOWED_METHODS = 'POST, OPTIONS';

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getAdminCorsHeaders(request, ALLOWED_METHODS),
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
    const body = await request.json().catch(() => ({}));
    const fullName = String(body?.customerName || body?.customer?.fullName || 'Customer').trim();
    const email = String(body?.customerEmail || body?.customer?.email || '').trim().toLowerCase();
    const phone = String(body?.customerPhone || body?.customer?.phone || '').replace(/\D/g, '');
    const productSlug = String(body?.productSlug || '').trim();
    const productTitle = String(body?.productTitle || 'Vaultzet Digital Bundle').trim();
    const amount = Math.max(0, Number(body?.amount || 0));
    const paymentRef = String(body?.paymentRef || '').trim();
    const sendEmail = body?.sendEmail !== false;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Valid customer email is required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!productSlug && !productTitle) {
      return NextResponse.json(
        { success: false, error: 'Product selection or title is required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const orderId = `VZ-MAN-${Date.now().toString().slice(-8)}`;
    const orderToken = generateOrderToken(orderId);
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
    const orderSuccessUrl = `${siteUrl}/order-success?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}`;
    const invoiceUrl = `${siteUrl}/api/orders/invoice?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}`;

    const resolvedItems = await expandAndResolveOrderItems([
      {
        id: productSlug || orderId,
        slug: productSlug || undefined,
        title: productTitle,
        price: amount,
        license: body?.license === 'reseller' ? 'reseller' : 'personal',
      },
    ]);

    const orderDoc = {
      id: orderId,
      orderNumber: orderId,
      customer: {
        fullName,
        email,
        phone,
      },
      items: resolvedItems.map((it) => ({
        id: it.id,
        slug: it.slug || '',
        title: it.title,
        license: it.license,
        price: Number(it.price || amount),
        thumbnail: it.thumbnail || '',
        resolution: it.resolution || '',
        format: it.format || '',
        isFreeBonus: Boolean(it.isFreeBonus),
      })),
      totalAmount: amount,
      paymentMethod: paymentRef ? `Manual UPI (${paymentRef})` : 'Manual UPI / WhatsApp',
      transactionId: paymentRef || orderId,
      status: 'completed',
      order_token: orderToken,
      timestampIso: new Date().toISOString(),
      createdAt: serverTimestamp(),
      completed_manually_at: new Date().toISOString(),
    };

    if (db) {
      try {
        await setDoc(doc(db as Firestore, 'orders', orderId), orderDoc);
      } catch (err: any) {
        console.warn('[ManualOrder] Firestore write warning:', err?.message);
      }
    }

    let emailSent = false;
    let emailError: string | undefined;
    if (sendEmail) {
      const emailRes = await sendOrderDeliveryEmail({
        orderId,
        customerName: fullName,
        customerEmail: email,
        customerPhone: phone,
        totalAmount: amount,
        items: resolvedItems,
        orderSuccessUrl,
      });
      emailSent = emailRes.success;
      emailError = emailRes.error;
    }

    const waPhone = phone.length === 10 ? `91${phone}` : phone;
    const waText = `Hi ${fullName}! Your Vaultzet order #${orderId} is confirmed.\n\nAccess your instant download links here:\n${orderSuccessUrl}\n\nInvoice:\n${invoiceUrl}`;
    const whatsappShareUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}`
      : `https://wa.me/?text=${encodeURIComponent(waText)}`;

    return NextResponse.json(
      {
        success: true,
        orderId,
        orderToken,
        orderSuccessUrl,
        invoiceUrl,
        whatsappShareUrl,
        emailSent,
        emailError,
        items: resolvedItems,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create manual order.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
