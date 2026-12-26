import { NextResponse } from 'next/server';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { isAuthorizedAdmin } from '@/lib/adminAuth';
import { verifyOrderToken } from '@/lib/orderToken';
import { getGstSettings } from '@/lib/growthSuiteStore';

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orderId = String(searchParams.get('orderId') || searchParams.get('order_id') || '').trim();
  const token = String(searchParams.get('token') || '').trim();
  const format = String(searchParams.get('format') || 'html').toLowerCase();

  if (!orderId) {
    return NextResponse.json({ success: false, error: 'orderId is required.' }, { status: 400 });
  }

  const adminOk = isAuthorizedAdmin(request);
  const tokenOk = Boolean(token && verifyOrderToken(orderId, token));

  if (!adminOk && !tokenOk) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: valid order_token or admin session required.' },
      { status: 401 }
    );
  }

  let orderData: any = null;
  if (db) {
    try {
      const snap = await getDoc(doc(db as Firestore, 'orders', orderId));
      if (snap.exists()) orderData = snap.data();
    } catch {}
  }

  if (!orderData) {
    return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
  }

  const gst = await getGstSettings();
  const totalAmount = Number(orderData.totalAmount || 0);
  const gstRate = gst.showTaxBreakdown ? Math.max(0, Number(gst.gstRatePercent || 0)) : 0;
  const taxableValue = gstRate > 0 ? Number((totalAmount / (1 + gstRate / 100)).toFixed(2)) : totalAmount;
  const taxAmount = Number((totalAmount - taxableValue).toFixed(2));
  const invoiceNumber = `${gst.invoicePrefix || 'VZ'}-${orderId}`;
  const issuedDate = orderData.timestampIso
    ? new Date(orderData.timestampIso).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN');

  if (format === 'json') {
    return NextResponse.json({
      success: true,
      invoiceNumber,
      issuedDate,
      business: {
        name: gst.businessName,
        gstin: gst.gstin,
        address: gst.address,
        stateCode: gst.stateCode,
      },
      order: {
        orderId,
        status: orderData.status,
        paymentMethod: orderData.paymentMethod,
        customer: orderData.customer,
        items: (orderData.items || []).map((it: any) => ({
          title: it.title,
          license: it.license || 'personal',
          price: Number(it.price || 0),
        })),
        taxableValue,
        gstRate,
        taxAmount,
        totalAmount,
      },
    });
  }

  const itemsRows = (Array.isArray(orderData.items) ? orderData.items : [])
    .map(
      (it: any, idx: number) => `
      <tr>
        <td style="padding:12px 10px;border-bottom:1px solid #e4e4e7;color:#52525b;">${idx + 1}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e4e4e7;font-weight:600;color:#09090b;">
          ${escapeHtml(it.title || 'Digital Bundle')}
          <div style="font-size:11px;font-weight:500;color:#71717a;margin-top:2px;">License: ${escapeHtml(it.license || 'personal')}</div>
        </td>
        <td style="padding:12px 10px;border-bottom:1px solid #e4e4e7;text-align:center;color:#52525b;">1</td>
        <td style="padding:12px 10px;border-bottom:1px solid #e4e4e7;text-align:right;font-weight:600;color:#09090b;">₹${Number(it.price || 0).toFixed(2)}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Invoice ${escapeHtml(invoiceNumber)} — ${escapeHtml(gst.businessName)}</title>
  <style>
    @media print {
      .no-print { display: none !important; }
      body { background: #fff !important; padding: 0 !important; }
      .sheet { box-shadow: none !important; border: none !important; margin: 0 !important; max-width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
  <div class="no-print" style="max-width:760px;margin:0 auto 14px;display:flex;justify-content:flex-end;gap:10px;">
    <button onclick="window.print()" style="padding:10px 18px;border:none;border-radius:8px;background:#dc2626;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">Print / Save PDF Invoice</button>
  </div>
  <div class="sheet" style="max-width:760px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:36px;box-shadow:0 8px 30px rgba(0,0,0,0.06);">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #09090b;padding-bottom:20px;margin-bottom:24px;flex-wrap:wrap;gap:16px;">
      <div>
        <div style="font-size:22px;font-weight:900;color:#09090b;letter-spacing:-0.02em;">${escapeHtml(gst.businessName || 'Vaultzet Store')}<span style="color:#dc2626;">.</span></div>
        <div style="font-size:12px;color:#52525b;margin-top:4px;">${escapeHtml(gst.address || 'India')}</div>
        ${gst.gstin ? `<div style="font-size:12px;color:#18181b;font-weight:700;margin-top:4px;">GSTIN: ${escapeHtml(gst.gstin)}${gst.stateCode ? ` (State Code: ${escapeHtml(gst.stateCode)})` : ''}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;font-weight:800;color:#dc2626;letter-spacing:0.12em;text-transform:uppercase;">${gstRate > 0 ? 'TAX INVOICE' : 'PAYMENT RECEIPT'}</div>
        <div style="font-size:16px;font-weight:800;color:#09090b;font-family:monospace;margin-top:4px;">#${escapeHtml(invoiceNumber)}</div>
        <div style="font-size:12px;color:#52525b;margin-top:4px;">Date: ${escapeHtml(issuedDate)}</div>
        <span style="display:inline-block;margin-top:8px;padding:3px 10px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;color:#047857;font-size:11px;font-weight:800;text-transform:uppercase;">${escapeHtml(orderData.status || 'PAID')}</span>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;font-size:13px;">
      <div style="background:#fafafa;border:1px solid #e4e4e7;border-radius:8px;padding:14px;">
        <div style="font-size:10px;font-weight:800;color:#71717a;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;">Billed To</div>
        <div style="font-weight:700;color:#09090b;">${escapeHtml(orderData.customer?.fullName || 'Customer')}</div>
        <div style="color:#52525b;margin-top:2px;">${escapeHtml(orderData.customer?.email || '')}</div>
        ${orderData.customer?.phone ? `<div style="color:#52525b;margin-top:2px;">${escapeHtml(orderData.customer.phone)}</div>` : ''}
      </div>
      <div style="background:#fafafa;border:1px solid #e4e4e7;border-radius:8px;padding:14px;">
        <div style="font-size:10px;font-weight:800;color:#71717a;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;">Payment Details</div>
        <div style="color:#09090b;font-weight:600;">${escapeHtml(orderData.paymentMethod || 'Cashfree PG')}</div>
        <div style="color:#52525b;margin-top:4px;font-family:monospace;font-size:11px;">Order Ref: ${escapeHtml(orderId)}</div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px;">
      <thead>
        <tr style="background:#f4f4f5;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#52525b;">
          <th style="padding:10px;">#</th>
          <th style="padding:10px;">Digital Product / Bundle</th>
          <th style="padding:10px;text-align:center;">Qty</th>
          <th style="padding:10px;text-align:right;">Amount (INR)</th>
        </tr>
      </thead>
      <tbody>${itemsRows}</tbody>
    </table>

    <div style="display:flex;justify-content:flex-end;">
      <div style="width:280px;font-size:13px;">
        <div style="display:flex;justify-content:space-between;padding:6px 0;color:#52525b;">
          <span>${gstRate > 0 ? 'Taxable Subtotal' : 'Subtotal'}</span>
          <span>₹${taxableValue.toFixed(2)}</span>
        </div>
        ${
          gstRate > 0
            ? `<div style="display:flex;justify-content:space-between;padding:6px 0;color:#52525b;">
                <span>GST (${gstRate}%)</span>
                <span>₹${taxAmount.toFixed(2)}</span>
              </div>`
            : ''
        }
        <div style="display:flex;justify-content:space-between;padding:10px 0;border-top:2px solid #09090b;font-size:16px;font-weight:900;color:#09090b;margin-top:4px;">
          <span>Total Paid</span>
          <span>₹${totalAmount.toFixed(2)}</span>
        </div>
      </div>
    </div>

    <div style="margin-top:32px;padding-top:16px;border-top:1px solid #e4e4e7;font-size:11px;color:#71717a;text-align:center;">
      This is a computer-generated digital invoice from ${escapeHtml(gst.businessName || 'Vaultzet Store')} (vaultzet.shop). Support: support@vaultzet.shop
    </div>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
