import { NextResponse } from 'next/server';
import { verifyCashfreePgOrder } from '@/lib/cashfree';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { sendAbandonedOrPendingTelegramAlert } from '@/lib/telegram';
import { dispatchVerifiedSaleTelegramAlerts } from '@/lib/orderSaleNotifications';
import { generateOrderToken } from '@/lib/orderToken';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get('order_id');
  const tokenParam = url.searchParams.get('token');
  const funnelParam = url.searchParams.get('funnel');
  const isLocalhost = url.host.includes('localhost');
  const baseUrl = isLocalhost
    ? `${url.protocol}//${url.host}`
    : (url.origin && !url.origin.includes('0.0.0.0') ? url.origin : 'https://www.vaultzet.shop');

  if (!orderId) {
    return NextResponse.redirect(
      `${baseUrl}${funnelParam === 'ebook' ? '/ebook/checkout' : '/checkout'}?error=missing_order_id`
    );
  }

  const orderToken = tokenParam || generateOrderToken(orderId);

  try {
    const verification = await verifyCashfreePgOrder(orderId);

    // Fetch stored order details from Firestore for rich Telegram alert
    let storedOrder: any = null;
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'orders', orderId));
        if (snap.exists()) {
          storedOrder = snap.data();
        }
      } catch (e) {
        console.warn('Could not read order doc for Telegram alert:', e);
      }
    }

    const alertPayload = {
      orderNumber: orderId,
      customer: {
        fullName: storedOrder?.customer?.fullName || 'Customer',
        email: storedOrder?.customer?.email || '',
        phone: storedOrder?.customer?.phone || '',
      },
      items: storedOrder?.items || [],
      orderBump: storedOrder?.orderBump || null,
      totalAmount: Number(storedOrder?.totalAmount || verification.order_amount || 0),
      paymentStatus: verification.order_status || (verification.paid ? 'PAID' : 'ABANDONED'),
      paymentMethod: 'Cashfree UPI / Card',
      metaAttribution: storedOrder?.meta_attribution || null,
      resellerSlug: storedOrder?.reseller_slug || undefined,
    };

    const expectedAmount = Number(storedOrder?.totalAmount || 0);
    const paidAmount = Number(verification.order_amount || 0);

    // CRITICAL SECURITY ENFORCEMENT: Verify paid amount matches expected order amount
    if (verification.paid && expectedAmount > 0 && paidAmount < expectedAmount - 1) {
      console.error(
        `[Security Warning] Underpaid order on return: #${orderId}! Expected: ₹${expectedAmount}, Paid: ₹${paidAmount}`
      );
      if (db) {
        try {
          const orderRef = doc(db, 'orders', orderId);
          await updateDoc(orderRef, {
            status: 'failed_underpaid',
            security_tamper_flag: true,
          });
        } catch {}
      }
      return NextResponse.redirect(
        `${baseUrl}/checkout?error=payment_amount_tampered&orderId=${encodeURIComponent(orderId)}`
      );
    }

    if (verification.paid) {
      const isAlreadyCompleted = storedOrder?.status === 'completed';

      if (db && !isAlreadyCompleted) {
        try {
          const orderRef = doc(db, 'orders', orderId);
          await updateDoc(orderRef, {
            status: 'completed',
          });
        } catch (err) {
          console.warn('Error updating Firestore order on return:', err);
        }
      }

      // Idempotently send celebratory Standard Bundle + Reseller Telegram alerts with resolved Drive links
      if (!isAlreadyCompleted) {
        await dispatchVerifiedSaleTelegramAlerts({
          orderId,
          storedOrder,
          paidAmount: Number(storedOrder?.totalAmount || verification.order_amount || 0),
          paymentStatus: verification.order_status || 'PAID',
          paymentMethod: 'Cashfree UPI / Card',
        });
      }

      const isEbookFunnel =
        funnelParam === 'ebook' ||
        storedOrder?.source_funnel === 'ebook' ||
        (Array.isArray(storedOrder?.items) &&
          storedOrder.items.some((it: any) => isEbookProductIdentifier(it?.id || it?.slug)));
      const successPath = isEbookFunnel ? '/ebook/success' : '/order-success';
      const resellerQuery = storedOrder?.reseller_slug
        ? `&r=${encodeURIComponent(storedOrder.reseller_slug)}&reseller_slug=${encodeURIComponent(storedOrder.reseller_slug)}`
        : '';

      return NextResponse.redirect(
        `${baseUrl}${successPath}?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}${resellerQuery}`
      );
    } else {
      if (db && storedOrder?.status === 'pending') {
        try {
          const orderRef = doc(db, 'orders', orderId);
          await updateDoc(orderRef, {
            status: 'failed',
          });
        } catch (err) {
          console.warn('Error updating abandoned Firestore order:', err);
        }
      }

      // Send Abandoned Payment Telegram Alert with WhatsApp Follow-Up button
      if (storedOrder?.status !== 'failed') {
        await sendAbandonedOrPendingTelegramAlert(alertPayload, 'payment_abandoned');
      }

      const isEbookFunnel =
        funnelParam === 'ebook' ||
        storedOrder?.source_funnel === 'ebook' ||
        (Array.isArray(storedOrder?.items) &&
          storedOrder.items.some((it: any) => isEbookProductIdentifier(it?.id || it?.slug)));
      const checkoutPath = isEbookFunnel ? '/ebook/checkout' : '/checkout';
      const resellerQuery = storedOrder?.reseller_slug
        ? `&r=${encodeURIComponent(storedOrder.reseller_slug)}&reseller_slug=${encodeURIComponent(storedOrder.reseller_slug)}`
        : '';

      return NextResponse.redirect(
        `${baseUrl}${checkoutPath}?error=payment_${verification.order_status?.toLowerCase() || 'incomplete'}&orderId=${encodeURIComponent(orderId)}${resellerQuery}`
      );
    }
  } catch (err: any) {
    console.error('Error handling Cashfree return redirect:', err);
    return NextResponse.redirect(
      `${baseUrl}${funnelParam === 'ebook' ? '/ebook/success' : '/order-success'}?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}`
    );
  }
}
