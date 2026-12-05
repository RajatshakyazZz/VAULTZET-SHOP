import { NextResponse, after } from 'next/server';
import { verifyCashfreePgOrder } from '@/lib/cashfree';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { sendAbandonedOrPendingTelegramAlert } from '@/lib/telegram';
import { dispatchVerifiedSaleTelegramAlerts } from '@/lib/orderSaleNotifications';
import { expandAndResolveOrderItems } from '@/lib/driveResolver';
import { sendOrderWhatsappDelivery } from '@/lib/whatsappDelivery';
import { generateOrderToken } from '@/lib/orderToken';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import { isKidsSheetIdentifier } from '@/lib/kidsSheet';
import {
  markAbandonedRecoveryConverted,
  processDueAbandonedRecoveries,
  scheduleAbandonedRecovery,
} from '@/lib/abandonedRecovery';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
    let verification = await verifyCashfreePgOrder(orderId);
    let statusUpper = String(verification.order_status || '').toUpperCase();

    // Handle split-second UPI gateway settlement lag without bouncing buyer back to checkout
    if (!verification.paid && (statusUpper === 'ACTIVE' || statusUpper === 'PENDING')) {
      await sleep(550);
      verification = await verifyCashfreePgOrder(orderId);
      statusUpper = String(verification.order_status || '').toUpperCase();
    }

    let storedOrder: any = null;
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'orders', orderId));
        if (snap.exists()) {
          storedOrder = snap.data();
        }
      } catch (e) {
        console.warn('Could not read order doc on return:', e);
      }
    }

    const isEbookFunnel =
      funnelParam === 'ebook' ||
      storedOrder?.source_funnel === 'ebook' ||
      (Array.isArray(storedOrder?.items) &&
        storedOrder.items.some((it: any) => isEbookProductIdentifier(it?.id || it?.slug)));
    const isKidsSheetFunnel =
      funnelParam === 'kids-sheet' ||
      storedOrder?.source_funnel === 'kids-sheet' ||
      (Array.isArray(storedOrder?.items) &&
        storedOrder.items.some((it: any) => isKidsSheetIdentifier(it?.id || it?.slug)));
    const successPath = isEbookFunnel ? '/ebook/success' : '/order-success';
    const checkoutPath = isEbookFunnel ? '/ebook/checkout' : '/checkout';
    const kidsSheetQuery = isKidsSheetFunnel ? '&funnel=kids-sheet' : '';
    const resellerQuery = storedOrder?.reseller_slug
      ? `&r=${encodeURIComponent(storedOrder.reseller_slug)}&reseller_slug=${encodeURIComponent(storedOrder.reseller_slug)}`
      : '';

    const expectedAmount = Number(storedOrder?.totalAmount || 0);
    const paidAmount = Number(verification.order_amount || 0);

    // CRITICAL SECURITY ENFORCEMENT: Verify paid amount matches expected order amount
    if (verification.paid && expectedAmount > 0 && paidAmount < expectedAmount - 1) {
      console.error(
        `[Security Warning] Underpaid order on return: #${orderId}! Expected: ₹${expectedAmount}, Paid: ₹${paidAmount}`
      );
      after(async () => {
        if (db) {
          try {
            await updateDoc(doc(db, 'orders', orderId), {
              status: 'failed_underpaid',
              security_tamper_flag: true,
            });
          } catch {}
        }
      });
      return NextResponse.redirect(
        `${baseUrl}${checkoutPath}?error=payment_amount_tampered&orderId=${encodeURIComponent(orderId)}${resellerQuery}${kidsSheetQuery}`
      );
    }

    if (verification.paid) {
      const isAlreadyCompleted = storedOrder?.status === 'completed';

      // Redirect IMMEDIATELY to success page; run DB update + Telegram alerts asynchronously
      after(async () => {
        if (db && !isAlreadyCompleted) {
          try {
            await updateDoc(doc(db, 'orders', orderId), {
              status: 'completed',
            });
          } catch (err) {
            console.warn('Error updating Firestore order on return:', err);
          }
        }

        if (!isAlreadyCompleted) {
          try {
            await dispatchVerifiedSaleTelegramAlerts({
              orderId,
              storedOrder,
              paidAmount: Number(storedOrder?.totalAmount || verification.order_amount || 0),
              paymentStatus: verification.order_status || 'PAID',
              paymentMethod: 'Cashfree UPI / Card',
            });
          } catch (tgErr) {
            console.warn('Background Telegram dispatch warning on return:', tgErr);
          }
        }

        if (storedOrder?.customer?.phone) {
          try {
            const waItems = await expandAndResolveOrderItems(
              storedOrder.items || [],
              storedOrder.orderBump || null,
              storedOrder.orderBumps || null
            );
            const waSuccessUrl = `${baseUrl}${successPath}?orderId=${encodeURIComponent(
              orderId
            )}&token=${encodeURIComponent(orderToken)}`;

            await sendOrderWhatsappDelivery({
              orderId,
              customerName: storedOrder.customer.fullName || 'Valued Customer',
              customerPhone: storedOrder.customer.phone,
              totalAmount: Number(storedOrder.totalAmount || verification.order_amount || 0),
              items: waItems,
              orderSuccessUrl: waSuccessUrl,
            });
          } catch (waErr) {
            console.warn('[WhatsApp Delivery] Background dispatch warning on return:', waErr);
          }
        }

        await markAbandonedRecoveryConverted({
          orderNumber: orderId,
          customerEmail: storedOrder?.customer?.email,
          customerPhone: storedOrder?.customer?.phone,
        }).catch(() => {});

        await processDueAbandonedRecoveries({ maxBatch: 6 }).catch(() => {});
      });

      return NextResponse.redirect(
        `${baseUrl}${successPath}?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}&paid=1${resellerQuery}${kidsSheetQuery}`
      );
    }

    // Payment still settling (ACTIVE/PENDING): forward straight to success page to auto-confirm cleanly
    if (statusUpper === 'ACTIVE' || statusUpper === 'PENDING') {
      return NextResponse.redirect(
        `${baseUrl}${successPath}?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}&confirming=1${resellerQuery}`
      );
    }

    // Explicit failure / cancellation: redirect immediately & notify in background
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
      paymentStatus: verification.order_status || 'ABANDONED',
      paymentMethod: 'Cashfree UPI / Card',
      metaAttribution: storedOrder?.meta_attribution || null,
      resellerSlug: storedOrder?.reseller_slug || undefined,
    };

    after(async () => {
      if (db && storedOrder?.status === 'pending') {
        try {
          await updateDoc(doc(db, 'orders', orderId), {
            status: 'failed',
          });
        } catch (err) {
          console.warn('Error updating abandoned Firestore order:', err);
        }
      }

      if (storedOrder?.status !== 'failed') {
        try {
          await sendAbandonedOrPendingTelegramAlert(alertPayload, 'payment_abandoned');
        } catch {}
      }

      if (storedOrder?.customer?.email) {
        await scheduleAbandonedRecovery({
          orderNumber: orderId,
          customer: {
            fullName: storedOrder.customer.fullName || 'Customer',
            email: storedOrder.customer.email,
            phone: storedOrder.customer.phone || '',
          },
          items: Array.isArray(storedOrder.items) ? storedOrder.items : [],
          orderBump: storedOrder.orderBump || null,
          orderBumps: Array.isArray(storedOrder.orderBumps) ? storedOrder.orderBumps : [],
          totalAmount: Number(storedOrder.totalAmount || verification.order_amount || 0),
          triggerReason: 'payment_failed',
          failureReason: statusUpper || 'PAYMENT_INCOMPLETE',
          sourceFunnel: isEbookFunnel
            ? 'ebook'
            : isKidsSheetFunnel
              ? 'kids-sheet'
              : storedOrder.source_funnel || undefined,
          resellerSlug: storedOrder.reseller_slug || undefined,
          couponCode: storedOrder.applied_coupon?.code || undefined,
        }).catch(() => {});
      }

      await processDueAbandonedRecoveries({ maxBatch: 6 }).catch(() => {});
    });

    return NextResponse.redirect(
      `${baseUrl}${checkoutPath}?error=payment_${statusUpper.toLowerCase() || 'incomplete'}&orderId=${encodeURIComponent(orderId)}${resellerQuery}`
    );
  } catch (err: any) {
    console.error('Error handling Cashfree return redirect:', err);
    return NextResponse.redirect(
      `${baseUrl}${funnelParam === 'ebook' ? '/ebook/success' : '/order-success'}?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}`
    );
  }
}
