import { NextResponse, after } from 'next/server';
import { verifyCashfreeWebhookSignature } from '@/lib/cashfree';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { sendMetaCapiPurchase } from '@/lib/metaCapi';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import { isKidsSheetIdentifier, fetchKidsSheetLandingConfig } from '@/lib/kidsSheet';
import { sendGa4ServerPurchase } from '@/lib/ga4MeasurementProtocol';
import { recordSaleEarning } from '@/lib/resellerService';
import {
  attachOrderDownloadTokensToItems,
  expandAndResolveOrderItems,
} from '@/lib/driveResolver';
import { sendOrderDeliveryEmail } from '@/lib/orderEmailDelivery';
import { sendOrderWhatsappDelivery } from '@/lib/whatsappDelivery';
import { generateOrderToken } from '@/lib/orderToken';
import { dispatchVerifiedSaleTelegramAlerts } from '@/lib/orderSaleNotifications';
import {
  markAbandonedRecoveryConverted,
  processDueAbandonedRecoveries,
  scheduleAbandonedRecovery,
} from '@/lib/abandonedRecovery';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-webhook-signature') || '';
    const timestamp = request.headers.get('x-webhook-timestamp') || '';

    // Verify Cashfree cryptographic signature
    const isValid = await verifyCashfreeWebhookSignature(rawBody, signature, timestamp);
    if (!isValid) {
      console.warn('[Cashfree Webhook] Invalid webhook signature detected.');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    let payload: any = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const eventType = payload.type || payload.event || '';
    const orderData = payload.data?.order || payload.order || {};
    const paymentData = payload.data?.payment || payload.payment || {};

    const orderId = String(orderData.order_id || payload.data?.order_id || '').trim();
    const paymentStatus = String(
      paymentData.payment_status || orderData.order_status || ''
    ).toUpperCase();
    const cfPaymentId = String(paymentData.cf_payment_id || '').trim();

    if (!orderId) {
      return NextResponse.json({ success: true, message: 'No order ID in event' });
    }

    // Process successful payment
    if (paymentStatus === 'SUCCESS' || paymentStatus === 'PAID') {
      let storedOrder: any = null;
      let orderRef = null;

      if (db) {
        orderRef = doc(db, 'orders', orderId);
        try {
          const snap = await getDoc(orderRef);
          if (snap.exists()) {
            storedOrder = snap.data();
          }
        } catch (e) {
          console.warn('[Cashfree Webhook] Error reading order:', e);
        }
      }

      const expectedAmount = Number(storedOrder?.totalAmount || 0);
      const paidAmount = Number(orderData.order_amount || paymentData.payment_amount || 0);

      // CRITICAL SECURITY ENFORCEMENT: Verify paid amount matches expected order amount
      if (expectedAmount > 0 && paidAmount < expectedAmount - 1) {
        console.error(
          `[Webhook Security Alert] Underpaid order detected for #${orderId}! Expected: ₹${expectedAmount}, Received: ₹${paidAmount}`
        );
        if (orderRef) {
          try {
            await updateDoc(orderRef, {
              status: 'failed_underpaid',
              security_tamper_flag: true,
            });
          } catch {}
        }
        return NextResponse.json({ error: 'Order underpaid or tampered' }, { status: 400 });
      }

      const isAlreadyCompleted = storedOrder?.status === 'completed';
      const isCapiDelivered = storedOrder?.purchase_event_status === 'delivered';
      const webhookOrderItems = storedOrder?.items || [];
      const isKidsSheetOnlyOrder =
        storedOrder?.source_funnel === 'kids-sheet' ||
        (Array.isArray(webhookOrderItems) &&
          webhookOrderItems.length > 0 &&
          webhookOrderItems.every((it: any) => isKidsSheetIdentifier(it?.id || it?.slug || it?.title)));

      let dedicatedKidsPixelId = '';
      if (isKidsSheetOnlyOrder) {
        try {
          const kidsCfg = await fetchKidsSheetLandingConfig();
          dedicatedKidsPixelId = String(kidsCfg.dedicatedMetaPixelId || '').replace(/\D/g, '');
        } catch {}
      }

      let capiStatus = storedOrder?.purchase_event_status || 'pending';
      let capiSentAt = storedOrder?.purchase_event_sent_at || null;

      // 1. Dispatch CAPI if not already delivered (uses dedicated pixel for kids-sheet if configured)
      if (isKidsSheetOnlyOrder && !dedicatedKidsPixelId) {
        capiStatus = 'skipped_kids_sheet_funnel';
      } else if (!isCapiDelivered) {
        try {
          const storedMeta = storedOrder?.meta_attribution || {};
          const capiResult = await sendMetaCapiPurchase({
            orderId,
            totalAmount: Number(storedOrder?.totalAmount || paidAmount || 0),
            currency: 'INR',
            items: storedOrder?.items || [],
            customer: storedOrder?.customer,
            clientIp: storedMeta.clientIp || undefined,
            clientUserAgent: storedMeta.clientUserAgent || undefined,
            fbp: storedMeta.fbp || undefined,
            fbc: storedMeta.fbc || undefined,
            eventSourceUrl: storedMeta.eventSourceUrl || undefined,
            testEventCode: storedMeta.testEventCode || undefined,
            pixelId: dedicatedKidsPixelId || undefined,
          });

          if (capiResult.success) {
            capiStatus = 'delivered';
            capiSentAt = new Date().toISOString();
          } else if (!capiResult.skipped) {
            capiStatus = 'failed';
          }
        } catch (err) {
          console.error('[Cashfree Webhook] CAPI dispatch error:', err);
        }
      }

      // 1.5 Dispatch GA4 Server Purchase if not already delivered
      const isGa4Delivered = storedOrder?.ga4_purchase_status === 'delivered';
      let ga4Status = storedOrder?.ga4_purchase_status || 'pending';
      let ga4SentAt = storedOrder?.ga4_purchase_sent_at || null;

      if (!isGa4Delivered) {
        try {
          const storedMeta = storedOrder?.meta_attribution || {};
          const ga4Result = await sendGa4ServerPurchase({
            orderId,
            totalAmount: Number(storedOrder?.totalAmount || paidAmount || 0),
            currency: 'INR',
            items: storedOrder?.items || [],
            customer: storedOrder?.customer,
            gaClientId: storedMeta.gaClientId || undefined,
            clientIp: storedMeta.clientIp || undefined,
            clientUserAgent: storedMeta.clientUserAgent || undefined,
            eventSourceUrl: storedMeta.eventSourceUrl || undefined,
          });

          if (ga4Result.success) {
            ga4Status = 'delivered';
            ga4SentAt = new Date().toISOString();
          } else if (!ga4Result.skipped) {
            ga4Status = 'failed';
          }
        } catch (err) {
          console.error('[Cashfree Webhook] GA4 dispatch error:', err);
        }
      }

      // 2. Atomically update Firestore
      if (orderRef) {
        try {
          const updatePayload: Record<string, any> = {
            status: 'completed',
            purchase_event_id: `purchase_${orderId}`,
            purchase_event_status: capiStatus,
            ga4_purchase_status: ga4Status,
          };
          if (cfPaymentId) {
            updatePayload.cf_payment_id = cfPaymentId;
          }
          if (capiSentAt) {
            updatePayload.purchase_event_sent_at = capiSentAt;
          }
          if (ga4SentAt) {
            updatePayload.ga4_purchase_sent_at = ga4SentAt;
          }
          if (storedOrder?.reseller_id) {
            updatePayload.earning_status = 'recorded';
          }
          await updateDoc(orderRef, updatePayload);
        } catch (err) {
          console.warn('[Cashfree Webhook] Firestore update error:', err);
        }
      }

      // Record reseller earning idempotently & margin-capped
      if (storedOrder?.reseller_id) {
        const baseSnapshot = Number(storedOrder.base_price_snapshot || 0);
        const resaleSnapshot = Number(storedOrder.resale_price_snapshot || storedOrder.totalAmount || 0);
        const maxPossibleEarning = Math.max(0, resaleSnapshot - baseSnapshot);
        const safeEarning = Math.min(Number(storedOrder.reseller_earning || 0), maxPossibleEarning);

        if (safeEarning > 0) {
          try {
            await recordSaleEarning({
              orderId,
              resellerId: storedOrder.reseller_id,
              listingId: storedOrder.reseller_listing_id || '',
              amount: safeEarning,
              productTitle: storedOrder.items?.[0]?.title || 'Viral Reels Bundle',
              settleImmediately: true,
            });
          } catch (rErr) {
            console.error('[Cashfree Webhook] Error recording reseller earning:', rErr);
          }
        }
      }

      // 3. Resolve bundle & order-bump links (plus signed direct-download URLs for uploaded skill files)
      const rawVerifiedItems = await expandAndResolveOrderItems(
        storedOrder?.items || [],
        storedOrder?.orderBump || null,
        storedOrder?.orderBumps || null
      );
      const orderTokenForFiles = String(storedOrder?.order_token || generateOrderToken(orderId));
      const verifiedItems = attachOrderDownloadTokensToItems(
        rawVerifiedItems,
        orderId,
        orderTokenForFiles
      );

      // Dispatch automated bundle delivery email to customer
      if (storedOrder?.email_delivery_status !== 'delivered' && storedOrder?.customer?.email) {
        try {
          const emailRes = await sendOrderDeliveryEmail({
            orderId,
            customerName: storedOrder.customer.fullName || 'Valued Customer',
            customerEmail: storedOrder.customer.email,
            customerPhone: storedOrder.customer.phone,
            totalAmount: Number(storedOrder.totalAmount || orderData.order_amount || 0),
            items: verifiedItems,
          });

          if (emailRes.success && orderRef) {
            await updateDoc(orderRef, {
              email_delivery_status: 'delivered',
              email_delivery_provider: emailRes.provider,
              email_delivery_sent_at: new Date().toISOString(),
            }).catch(() => {});
          }
        } catch (emailErr) {
          console.error('[Cashfree Webhook] Error dispatching order delivery email:', emailErr);
        }
      }

      if (storedOrder?.customer?.phone) {
        try {
          const isEbookOrder =
            storedOrder?.source_funnel === 'ebook' ||
            verifiedItems.some((it) => isEbookProductIdentifier(it.id || it.slug));
          const orderToken = String(storedOrder?.order_token || generateOrderToken(orderId));
          const waSuccessUrl = `https://www.vaultzet.shop/${
            isEbookOrder ? 'ebook/success' : 'order-success'
          }?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}`;

          await sendOrderWhatsappDelivery({
            orderId,
            customerName: storedOrder.customer.fullName || 'Valued Customer',
            customerPhone: storedOrder.customer.phone,
            totalAmount: Number(storedOrder.totalAmount || orderData.order_amount || 0),
            items: verifiedItems,
            orderSuccessUrl: waSuccessUrl,
          });
        } catch (waErr) {
          console.warn('[Cashfree Webhook] WhatsApp delivery warning:', waErr);
        }
      }

      // 4. Idempotently dispatch standard bundle alert & reseller alert (if applicable) with resolved links
      if (!isAlreadyCompleted) {
        await dispatchVerifiedSaleTelegramAlerts({
          orderId,
          storedOrder,
          paidAmount,
          paymentStatus: 'PAID (Webhook Verified)',
          paymentMethod: 'Cashfree Webhook',
          resolvedItems: verifiedItems,
        });
      }

      await markAbandonedRecoveryConverted({
        orderNumber: orderId,
        customerEmail: storedOrder?.customer?.email,
        customerPhone: storedOrder?.customer?.phone,
      }).catch(() => {});

      after(async () => {
        await processDueAbandonedRecoveries({ maxBatch: 6 }).catch(() => {});
      });
    } else if (
      paymentStatus === 'FAILED' ||
      paymentStatus === 'USER_DROPPED' ||
      paymentStatus === 'CANCELLED' ||
      paymentStatus === 'TERMINATED' ||
      String(eventType).toUpperCase().includes('FAILED') ||
      String(eventType).toUpperCase().includes('USER_DROPPED')
    ) {
      let storedOrder: any = null;
      if (db) {
        const orderRef = doc(db, 'orders', orderId);
        try {
          const snap = await getDoc(orderRef);
          if (snap.exists()) {
            storedOrder = snap.data();
            if (storedOrder?.status === 'pending') {
              await updateDoc(orderRef, { status: 'failed' }).catch(() => {});
            }
          }
        } catch {}
      }

      if (storedOrder?.customer?.email && storedOrder?.status !== 'completed') {
        after(async () => {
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
            totalAmount: Number(storedOrder.totalAmount || orderData.order_amount || 0),
            triggerReason: 'payment_failed',
            failureReason: String(paymentData?.payment_message || paymentStatus || 'PAYMENT_FAILED').slice(0, 120),
            sourceFunnel: storedOrder.source_funnel || undefined,
            resellerSlug: storedOrder.reseller_slug || undefined,
            couponCode: storedOrder.applied_coupon?.code || undefined,
          }).catch(() => {});
          await processDueAbandonedRecoveries({ maxBatch: 6 }).catch(() => {});
        });
      }
    }

    return NextResponse.json({ success: true, processed: true });
  } catch (err: any) {
    console.error('[Cashfree Webhook Error]', err);
    return NextResponse.json(
      { error: err.message || 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
