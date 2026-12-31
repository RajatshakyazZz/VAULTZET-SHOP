import { NextResponse, after } from 'next/server';
import { verifyCashfreePgOrder } from '@/lib/cashfree';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, collection, getDocs } from 'firebase/firestore';
import { sendAbandonedOrPendingTelegramAlert } from '@/lib/telegram';
import { BUNDLE_PRODUCTS, isSheruBhaiIdentifier } from '@/data/bundles';
import { sendMetaCapiPurchase } from '@/lib/metaCapi';
import { isKidsSheetIdentifier, fetchKidsSheetLandingConfig } from '@/lib/kidsSheet';
import { sendGa4ServerPurchase } from '@/lib/ga4MeasurementProtocol';
import { extractClientMetadata, verifyOrderToken, generateOrderToken } from '@/lib/orderToken';
import { recordSaleEarning } from '@/lib/resellerService';
import {
  attachOrderDownloadTokensToItems,
  expandAndResolveOrderItems,
} from '@/lib/driveResolver';
import { dispatchVerifiedSaleTelegramAlerts } from '@/lib/orderSaleNotifications';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import { sendOrderDeliveryEmail } from '@/lib/orderEmailDelivery';
import { sendOrderWhatsappDelivery } from '@/lib/whatsappDelivery';
import {
  markAbandonedRecoveryConverted,
  processDueAbandonedRecoveries,
  scheduleAbandonedRecovery,
} from '@/lib/abandonedRecovery';

async function handleVerify(
  orderId: string,
  clientMeta?: {
    clientIp?: string;
    clientUserAgent?: string;
    fbp?: string;
    fbc?: string;
    token?: string;
    testEventCode?: string;
  }
) {
  const verification = await verifyCashfreePgOrder(orderId);

  let storedOrder: any = null;
  if (db) {
    try {
      const snap = await getDoc(doc(db, 'orders', orderId));
      if (snap.exists()) {
        storedOrder = snap.data();
      }
    } catch (e) {
      console.warn('Error reading stored order doc:', e);
    }
  }

  const validToken = generateOrderToken(orderId);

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
    paymentStatus: verification.order_status || (verification.paid ? 'PAID' : 'INCOMPLETE'),
    paymentMethod: 'Cashfree UPI / Card',
    metaAttribution: storedOrder?.meta_attribution || null,
    resellerSlug: storedOrder?.reseller_slug || undefined,
  };

  if (verification.paid) {
    // CRITICAL SECURITY ENFORCEMENT: Verify paid amount matches expected order amount
    const expectedAmount = Number(storedOrder?.totalAmount || 0);
    const paidAmount = Number(verification.order_amount || 0);

    if (expectedAmount > 0 && paidAmount < expectedAmount - 1) {
      console.error(
        `[Security Warning] Underpaid order detected for #${orderId}! Expected: ₹${expectedAmount}, Received: ₹${paidAmount}`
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
      return {
        ...verification,
        paid: false,
        order_status: 'FAILED_UNDERPAID',
        items: [],
        error: 'Security verification failed: Paid amount does not match order amount',
      };
    }

    const isFirstPaidTransition = storedOrder?.status !== 'completed';
    const isClientFired = storedOrder?.purchase_client_fired === true;

    // Resolve download links & attach signed direct-download tokens for uploaded skill files
    const rawVerifiedItems = await expandAndResolveOrderItems(
      storedOrder?.items || [],
      storedOrder?.orderBump || null,
      storedOrder?.orderBumps || null
    );
    const verifiedItems = attachOrderDownloadTokensToItems(
      rawVerifiedItems,
      orderId,
      String(storedOrder?.order_token || validToken)
    );

    if (db) {
      try {
        const orderRef = doc(db, 'orders', orderId);
        const updatePayload: Record<string, any> = {
          status: 'completed',
          purchase_event_id: `purchase_${orderId}`,
          purchase_event_attempts: (storedOrder?.purchase_event_attempts || 0) + 1,
        };
        if (storedOrder?.reseller_id) {
          updatePayload.earning_status = 'recorded';
        }
        await updateDoc(orderRef, updatePayload);
      } catch (err) {
        console.warn('Error updating Firestore order status:', err);
      }
    }

    const resolvedBaseItems = storedOrder?.items || verifiedItems || [];
    const isKidsSheetOnlyOrder =
      storedOrder?.source_funnel === 'kids-sheet' ||
      (Array.isArray(resolvedBaseItems) &&
        resolvedBaseItems.length > 0 &&
        resolvedBaseItems.every((it: any) =>
          isKidsSheetIdentifier(it?.id || it?.slug || it?.title)
        ));

    let dedicatedKidsPixelId = '';
    if (isKidsSheetOnlyOrder) {
      try {
        const kidsCfg = await fetchKidsSheetLandingConfig();
        dedicatedKidsPixelId = String(kidsCfg.dedicatedMetaPixelId || '').replace(/\D/g, '');
      } catch {}
    }

    // Dispatch CAPI, GA4, Telegram, Reseller Settlement & Delivery Email asynchronously after response
    after(async () => {
      let latestOrder = storedOrder;
      if (db) {
        try {
          const freshSnap = await getDoc(doc(db, 'orders', orderId));
          if (freshSnap.exists()) {
            latestOrder = freshSnap.data();
          }
        } catch {}
      }

      const storedMeta = latestOrder?.meta_attribution || storedOrder?.meta_attribution || {};
      const finalOrderAmount = Number(
        latestOrder?.totalAmount || storedOrder?.totalAmount || verification.order_amount || 0
      );

      let capiStatus = latestOrder?.purchase_event_status || 'pending';
      let capiSentAt = latestOrder?.purchase_event_sent_at || null;
      if (isKidsSheetOnlyOrder && !dedicatedKidsPixelId) {
        capiStatus = 'skipped_kids_sheet_funnel';
      } else if (capiStatus !== 'delivered') {
        try {
          const capiResult = await sendMetaCapiPurchase({
            orderId,
            totalAmount: finalOrderAmount,
            currency: 'INR',
            items: latestOrder?.items || storedOrder?.items || [],
            customer: latestOrder?.customer || storedOrder?.customer,
            clientIp: clientMeta?.clientIp || storedMeta.clientIp || undefined,
            clientUserAgent: clientMeta?.clientUserAgent || storedMeta.clientUserAgent || undefined,
            fbp: clientMeta?.fbp || storedMeta.fbp || undefined,
            fbc: clientMeta?.fbc || storedMeta.fbc || undefined,
            eventSourceUrl: storedMeta.eventSourceUrl || undefined,
            testEventCode: clientMeta?.testEventCode || storedMeta.testEventCode || undefined,
            pixelId: dedicatedKidsPixelId || undefined,
          });
          if (capiResult.success) {
            capiStatus = 'delivered';
            capiSentAt = new Date().toISOString();
          } else if (!capiResult.skipped) {
            capiStatus = 'failed';
          }
        } catch (capiErr) {
          console.error('[Meta CAPI] Error dispatching event during verification:', capiErr);
        }
      }

      let ga4Status = latestOrder?.ga4_purchase_status || 'pending';
      let ga4SentAt = latestOrder?.ga4_purchase_sent_at || null;
      if (ga4Status !== 'delivered') {
        try {
          const ga4Result = await sendGa4ServerPurchase({
            orderId,
            totalAmount: finalOrderAmount,
            currency: 'INR',
            items: latestOrder?.items || storedOrder?.items || [],
            customer: latestOrder?.customer || storedOrder?.customer,
            gaClientId: (clientMeta as any)?.gaClientId || storedMeta.gaClientId || undefined,
            clientIp: clientMeta?.clientIp || storedMeta.clientIp || undefined,
            clientUserAgent: clientMeta?.clientUserAgent || storedMeta.clientUserAgent || undefined,
            eventSourceUrl: storedMeta.eventSourceUrl || undefined,
          });
          if (ga4Result.success) {
            ga4Status = 'delivered';
            ga4SentAt = new Date().toISOString();
          } else if (!ga4Result.skipped) {
            ga4Status = 'failed';
          }
        } catch (ga4Err) {
          console.error('[GA4 Server] Error dispatching event during verification:', ga4Err);
        }
      }

      if (db) {
        try {
          const telemetryUpdate: Record<string, any> = {
            purchase_event_status: capiStatus,
            ga4_purchase_status: ga4Status,
          };
          if (capiSentAt) telemetryUpdate.purchase_event_sent_at = capiSentAt;
          if (ga4SentAt) telemetryUpdate.ga4_purchase_sent_at = ga4SentAt;
          await updateDoc(doc(db, 'orders', orderId), telemetryUpdate);
        } catch {}
      }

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
          } catch (resellerErr) {
            console.error('[Reseller Attribution] Error recording earning in verify-order:', resellerErr);
          }
        }
      }

      if (isFirstPaidTransition) {
        try {
          await dispatchVerifiedSaleTelegramAlerts({
            orderId,
            storedOrder: latestOrder || storedOrder,
            paidAmount: finalOrderAmount,
            paymentStatus: verification.order_status || 'PAID',
            paymentMethod: 'Cashfree UPI / Card',
            resolvedItems: verifiedItems,
          });
        } catch (tgErr) {
          console.warn('[Verify Order] Background Telegram warning:', tgErr);
        }
      }

      if (latestOrder?.email_delivery_status !== 'delivered' && (latestOrder?.customer?.email || storedOrder?.customer?.email)) {
        try {
          const emailTarget = latestOrder?.customer || storedOrder?.customer;
          const emailRes = await sendOrderDeliveryEmail({
            orderId,
            customerName: emailTarget.fullName || 'Valued Customer',
            customerEmail: emailTarget.email,
            customerPhone: emailTarget.phone,
            totalAmount: finalOrderAmount,
            items: verifiedItems,
          });
          if (emailRes.success && db) {
            await updateDoc(doc(db, 'orders', orderId), {
              email_delivery_status: 'delivered',
              email_delivery_provider: emailRes.provider,
              email_delivery_sent_at: new Date().toISOString(),
            }).catch(() => {});
          }
        } catch (emailErr) {
          console.error('[Order Delivery Email] Error dispatching in verify-order:', emailErr);
        }
      }

      const waCustomer = latestOrder?.customer || storedOrder?.customer;
      if (waCustomer?.phone) {
        try {
          const isEbookOrder =
            storedOrder?.source_funnel === 'ebook' ||
            verifiedItems.some((it) => isEbookProductIdentifier(it.id || it.slug));
          const orderSuccessUrl = `https://www.vaultzet.shop/${
            isEbookOrder ? 'ebook/success' : 'order-success'
          }?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(validToken)}`;

          await sendOrderWhatsappDelivery({
            orderId,
            customerName: waCustomer.fullName || 'Valued Customer',
            customerPhone: waCustomer.phone,
            totalAmount: finalOrderAmount,
            items: verifiedItems,
            orderSuccessUrl,
          });
        } catch (waErr) {
          console.warn('[WhatsApp Delivery] Error dispatching in verify-order:', waErr);
        }
      }

      await markAbandonedRecoveryConverted({
        orderNumber: orderId,
        customerEmail: latestOrder?.customer?.email || storedOrder?.customer?.email,
        customerPhone: latestOrder?.customer?.phone || storedOrder?.customer?.phone,
      }).catch(() => {});

      await processDueAbandonedRecoveries({ maxBatch: 6 }).catch(() => {});
    });

    // Browser is only eligible to fire Pixel if it has never fired before for this order
    const eligibleForBrowserEvent = !isClientFired;

    return {
      ...verification,
      orderNumber: orderId,
      customer: storedOrder?.customer || { fullName: 'Customer', email: '' },
      items: verifiedItems,
      hasBump: Boolean(storedOrder?.orderBump),
      purchase_event_id: `purchase_${orderId}`,
      eligible_for_browser_event: eligibleForBrowserEvent,
      order_token: storedOrder?.order_token || validToken,
      is_kids_sheet_order: isKidsSheetOnlyOrder,
      dedicated_pixel_id: dedicatedKidsPixelId || null,
      reseller_id: storedOrder?.reseller_id || null,
      reseller_slug: storedOrder?.reseller_slug || null,
      reseller_name: storedOrder?.reseller_name || null,
    };
  } else {
    const statusUpper = String(verification.order_status || '').toUpperCase();
    const isTerminalFailure =
      statusUpper === 'FAILED' ||
      statusUpper === 'CANCELLED' ||
      statusUpper === 'EXPIRED' ||
      statusUpper === 'TERMINATED' ||
      statusUpper === 'USER_DROPPED';

    if (isTerminalFailure && storedOrder?.status === 'pending') {
      after(async () => {
        try {
          await sendAbandonedOrPendingTelegramAlert(alertPayload, 'payment_abandoned');
        } catch {}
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
            failureReason: statusUpper,
            sourceFunnel: storedOrder.source_funnel || undefined,
            resellerSlug: storedOrder.reseller_slug || undefined,
            couponCode: storedOrder.applied_coupon?.code || undefined,
          }).catch(() => {});
        }
        await processDueAbandonedRecoveries({ maxBatch: 6 }).catch(() => {});
      });
    } else if (isTerminalFailure && storedOrder?.customer?.email) {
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
          totalAmount: Number(storedOrder.totalAmount || verification.order_amount || 0),
          triggerReason: 'payment_failed',
          failureReason: statusUpper,
          sourceFunnel: storedOrder.source_funnel || undefined,
          resellerSlug: storedOrder.reseller_slug || undefined,
          couponCode: storedOrder.applied_coupon?.code || undefined,
        }).catch(() => {});
        await processDueAbandonedRecoveries({ maxBatch: 6 }).catch(() => {});
      });
    }
    return {
      ...verification,
      orderNumber: orderId,
      customer: storedOrder?.customer || { fullName: 'Customer', email: '' },
      items: [],
      hasBump: false,
      eligible_for_browser_event: false,
      order_token: validToken,
    };
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('order_id') || searchParams.get('orderId');
    const token = searchParams.get('token');
    const testEventCode = searchParams.get('test_event_code') || undefined;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'order_id parameter is required' },
        { status: 400 }
      );
    }

    const clientMeta = {
      ...extractClientMetadata(request),
      token: token || undefined,
      testEventCode,
    };

    const verification: any = await handleVerify(orderId, clientMeta);

    if (verification.paid) {
      return NextResponse.json({
        success: true,
        paid: true,
        order_status: verification.order_status,
        order_amount: verification.order_amount,
        orderNumber: verification.orderNumber,
        customer: verification.customer,
        items: verification.items,
        hasBump: verification.hasBump,
        purchase_event_id: verification.purchase_event_id,
        eligible_for_browser_event: verification.eligible_for_browser_event,
        order_token: verification.order_token,
        is_kids_sheet_order: verification.is_kids_sheet_order || false,
        dedicated_pixel_id: verification.dedicated_pixel_id || null,
        reseller_id: verification.reseller_id || null,
        reseller_slug: verification.reseller_slug || null,
        reseller_name: verification.reseller_name || null,
      });
    }

    return NextResponse.json({
      success: false,
      paid: false,
      order_status: verification.order_status || 'PENDING',
      order_amount: verification.order_amount,
      orderNumber: orderId,
      eligible_for_browser_event: false,
      error: 'Payment incomplete or pending confirmation',
    });
  } catch (error: any) {
    console.error('Error verifying Cashfree order:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to verify Cashfree order',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const orderId = body.orderId || body.order_id;
    const action = body.action;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'orderId is required' },
        { status: 400 }
      );
    }

    // Support client-side fire acknowledgement to guarantee permanent single-fire deduplication
    if (action === 'mark_client_fired') {
      if (db) {
        try {
          const orderRef = doc(db, 'orders', orderId);
          await updateDoc(orderRef, {
            purchase_client_fired: true,
          });
        } catch (err) {
          console.warn('Could not mark purchase_client_fired in Firestore:', err);
        }
      }
      return NextResponse.json({ success: true, marked: true });
    }

    const clientMeta = {
      ...extractClientMetadata(request),
      token: body.token || undefined,
      testEventCode: body.testEventCode || body.test_event_code || undefined,
    };

    const verification: any = await handleVerify(orderId, clientMeta);

    if (verification.paid) {
      return NextResponse.json({
        success: true,
        paid: true,
        order_status: verification.order_status,
        order_amount: verification.order_amount,
        orderNumber: verification.orderNumber,
        customer: verification.customer,
        items: verification.items,
        hasBump: verification.hasBump,
        purchase_event_id: verification.purchase_event_id,
        eligible_for_browser_event: verification.eligible_for_browser_event,
        order_token: verification.order_token,
        is_kids_sheet_order: verification.is_kids_sheet_order || false,
        dedicated_pixel_id: verification.dedicated_pixel_id || null,
        reseller_id: verification.reseller_id || null,
        reseller_slug: verification.reseller_slug || null,
        reseller_name: verification.reseller_name || null,
      });
    }

    return NextResponse.json({
      success: false,
      paid: false,
      order_status: verification.order_status || 'PENDING',
      order_amount: verification.order_amount,
      orderNumber: orderId,
      eligible_for_browser_event: false,
      error: 'Payment incomplete or pending confirmation',
    });
  } catch (error: any) {
    console.error('Error verifying Cashfree order:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to verify Cashfree order',
      },
      { status: 500 }
    );
  }
}
