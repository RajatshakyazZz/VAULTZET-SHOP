import { NextResponse } from 'next/server';
import { getAdminAuthFailure, getAdminCorsHeaders } from '@/lib/adminAuth';
import { findOrderDoc } from '@/lib/adminOrderDelivery';
import { expandAndResolveOrderItems } from '@/lib/driveResolver';
import { generateOrderToken } from '@/lib/orderToken';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import {
  RECOMMENDED_META_WHATSAPP_TEMPLATE,
  fetchWhatsappAutoDeliverySettings,
  fetchWhatsappDeliveryLogs,
  formatWhatsappNumber,
  getWhatsappEnvStatus,
  saveWhatsappAutoDeliverySettings,
  sendOrderWhatsappDelivery,
} from '@/lib/whatsappDelivery';

const ALLOWED_METHODS = 'GET, POST, PATCH, OPTIONS';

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

  try {
    const [settings, logs] = await Promise.all([
      fetchWhatsappAutoDeliverySettings(),
      fetchWhatsappDeliveryLogs(25),
    ]);

    return NextResponse.json(
      {
        success: true,
        envStatus: getWhatsappEnvStatus(),
        settings,
        recommendedTemplate: RECOMMENDED_META_WHATSAPP_TEMPLATE,
        logs,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load WhatsApp delivery configuration' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function PATCH(request: Request) {
  const corsHeaders = getAdminCorsHeaders(request, ALLOWED_METHODS);
  const authFailure = getAdminAuthFailure(request);
  if (authFailure) {
    return NextResponse.json(
      { success: false, error: authFailure.error },
      { status: authFailure.status, headers: corsHeaders }
    );
  }

  try {
    const body = await request.json();
    const updated = await saveWhatsappAutoDeliverySettings({
      autoDeliveryEnabled:
        typeof body?.autoDeliveryEnabled === 'boolean' ? body.autoDeliveryEnabled : undefined,
      provider:
        body?.provider === 'custom_webhook' || body?.provider === 'meta_cloud_api'
          ? body.provider
          : undefined,
      templateName: typeof body?.templateName === 'string' ? body.templateName : undefined,
      templateLang: typeof body?.templateLang === 'string' ? body.templateLang : undefined,
      deliveryMode:
        body?.deliveryMode === 'text' || body?.deliveryMode === 'template'
          ? body.deliveryMode
          : undefined,
      customClosingNote:
        typeof body?.customClosingNote === 'string' ? body.customClosingNote : undefined,
      supportContactLine:
        typeof body?.supportContactLine === 'string' ? body.supportContactLine : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        settings: updated,
        envStatus: getWhatsappEnvStatus(),
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update WhatsApp settings' },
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
    const body = await request.json();
    const action = String(body?.action || 'test').trim();

    if (action === 'resend_order') {
      const orderId = String(body?.orderId || '').trim();
      if (!orderId) {
        return NextResponse.json(
          { success: false, error: 'orderId is required' },
          { status: 400, headers: corsHeaders }
        );
      }

      const found = await findOrderDoc(orderId);
      if (!found) {
        return NextResponse.json(
          { success: false, error: `Order #${orderId} not found.` },
          { status: 404, headers: corsHeaders }
        );
      }

      const { docId, data: storedOrder } = found;
      const orderNumber = String(storedOrder.orderNumber || docId);
      const targetPhone = String(body?.overridePhone || storedOrder.customer?.phone || '').trim();
      const formatted = formatWhatsappNumber(targetPhone);
      if (!formatted) {
        return NextResponse.json(
          { success: false, error: `Invalid customer phone number "${targetPhone || '(empty)'}"` },
          { status: 400, headers: corsHeaders }
        );
      }

      const verifiedItems = await expandAndResolveOrderItems(
        storedOrder.items || [],
        storedOrder.orderBump || null,
        storedOrder.orderBumps || null
      );
      const isEbook =
        storedOrder.source_funnel === 'ebook' ||
        verifiedItems.some((it) => isEbookProductIdentifier(it.id || it.slug));
      const token = String(storedOrder.order_token || generateOrderToken(orderNumber));
      const orderSuccessUrl = `https://www.vaultzet.shop/${
        isEbook ? 'ebook/success' : 'order-success'
      }?orderId=${encodeURIComponent(orderNumber)}&token=${encodeURIComponent(token)}`;

      const waRes = await sendOrderWhatsappDelivery({
        orderId: orderNumber,
        customerName: String(storedOrder.customer?.fullName || 'Valued Customer'),
        customerPhone: formatted,
        totalAmount: Number(storedOrder.totalAmount || 0),
        items: verifiedItems,
        orderSuccessUrl,
        forceResend: true,
      });

      return NextResponse.json(
        {
          ...waRes,
          orderNumber,
        },
        { status: waRes.success ? 200 : 400, headers: corsHeaders }
      );
    }

    // Default: send live test delivery message
    const testPhone = formatWhatsappNumber(body?.phone);
    if (!testPhone) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid 10-digit Indian or E.164 WhatsApp number.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const testRes = await sendOrderWhatsappDelivery({
      orderId: `VZ-TEST-${Math.floor(100 + Math.random() * 900)}`,
      customerName: String(body?.customerName || 'Rajat').trim() || 'Rajat',
      customerPhone: testPhone,
      totalAmount: 199,
      items: [
        {
          id: 'rb-kids-sheet-15000',
          slug: 'kids-sheet',
          title: '15,000+ Printable Kids Worksheets Bundle',
          price: 199,
          googleDriveLink: 'https://www.vaultzet.shop/kids-sheet',
        },
      ],
      orderSuccessUrl: 'https://www.vaultzet.shop/my-order',
      forceResend: true,
    });

    return NextResponse.json(testRes, {
      status: testRes.success ? 200 : 400,
      headers: corsHeaders,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'WhatsApp dispatch failed' },
      { status: 500, headers: corsHeaders }
    );
  }
}
