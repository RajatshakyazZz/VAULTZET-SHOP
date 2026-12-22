import { doc, runTransaction, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { expandAndResolveOrderItems } from '@/lib/driveResolver';
import { sendSaleSuccessTelegramAlert, type OrderAlertData } from '@/lib/telegram';
import { sendResellerSaleTelegramAlert } from '@/lib/telegramReseller';
import { getResellerProfile, getResellerWallet } from '@/lib/resellerService';

interface DispatchVerifiedSaleAlertsParams {
  orderId: string;
  storedOrder: Record<string, any> | null;
  paidAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  resolvedItems?: Awaited<ReturnType<typeof expandAndResolveOrderItems>>;
  sendStandardAlert?: (payload: OrderAlertData) => Promise<boolean>;
  sendResellerAlert?: typeof sendResellerSaleTelegramAlert;
}

const inMemoryLockCache = new Map<string, number>();
const IN_MEMORY_LOCK_TTL_MS = 10 * 60 * 1000;

function tryClaimInMemoryLock(lockKey: string): boolean {
  const now = Date.now();
  const prev = inMemoryLockCache.get(lockKey);
  if (prev && now - prev < IN_MEMORY_LOCK_TTL_MS) {
    return false;
  }
  inMemoryLockCache.set(lockKey, now);
  return true;
}

async function claimOutboxLock(outboxId: string): Promise<boolean> {
  if (!tryClaimInMemoryLock(outboxId)) {
    return false;
  }
  if (!db) return true;
  try {
    const outboxRef = doc(db, 'notification_outbox', outboxId);
    const claimed = await runTransaction(db, async (tx) => {
      const snap = await tx.get(outboxRef);
      if (snap.exists()) {
        const data = snap.data() || {};
        if (data.status === 'sent') return false;
        if (data.status === 'sending') {
          const startedAt = data.updatedAt ? new Date(data.updatedAt).getTime() : 0;
          if (startedAt && Date.now() - startedAt < 45_000) {
            return false;
          }
        }
      }
      tx.set(
        outboxRef,
        {
          status: 'sending',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return true;
    });
    if (!claimed) return false;
    return true;
  } catch (err) {
    console.warn(`[Telegram Outbox] Transaction check failed for ${outboxId}:`, err);
    return true;
  }
}

async function finalizeOutboxLock(outboxId: string, ok: boolean): Promise<void> {
  if (!ok) {
    inMemoryLockCache.delete(outboxId);
  }
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'notification_outbox', outboxId),
      {
        status: ok ? 'sent' : 'failed',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking
  }
}

/**
 * Idempotently dispatches BOTH standard bundle delivery alert AND (when applicable)
 * reseller commission alert across Cashfree webhook, return, and verify-order routes.
 */
export async function dispatchVerifiedSaleTelegramAlerts({
  orderId,
  storedOrder,
  paidAmount,
  paymentStatus,
  paymentMethod,
  resolvedItems,
  sendStandardAlert = sendSaleSuccessTelegramAlert,
  sendResellerAlert = sendResellerSaleTelegramAlert,
}: DispatchVerifiedSaleAlertsParams): Promise<{
  standardSent: boolean;
  resellerSent: boolean;
  resolvedItems: Awaited<ReturnType<typeof expandAndResolveOrderItems>>;
}> {
  const itemsWithLinks =
    resolvedItems ||
    (await expandAndResolveOrderItems(
      storedOrder?.items || [],
      storedOrder?.orderBump || null,
      storedOrder?.orderBumps || null
    ));

  const customer = {
    fullName: storedOrder?.customer?.fullName || 'Customer',
    email: storedOrder?.customer?.email || '',
    phone: storedOrder?.customer?.phone || '',
  };

  let standardSent = false;
  let resellerSent = false;

  const canSendStandard = await claimOutboxLock(`tg_sale_${orderId}`);
  if (canSendStandard) {
    try {
      const ok = await sendStandardAlert({
        orderNumber: orderId,
        customer,
        items: itemsWithLinks,
        orderBump: storedOrder?.orderBump || null,
        orderBumps: storedOrder?.orderBumps || null,
        totalAmount: Number(storedOrder?.totalAmount || paidAmount || 0),
        paymentStatus,
        paymentMethod,
        metaAttribution: storedOrder?.meta_attribution || null,
        resellerSlug: storedOrder?.reseller_slug || undefined,
      });
      standardSent = Boolean(ok);
      await finalizeOutboxLock(`tg_sale_${orderId}`, standardSent);
    } catch (err) {
      console.warn('[Telegram Sale Dispatch] Standard alert failed:', err);
      await finalizeOutboxLock(`tg_sale_${orderId}`, false);
    }
  }

  if (storedOrder?.reseller_id) {
    const canSendReseller = await claimOutboxLock(`tg_reseller_${orderId}`);
    if (canSendReseller) {
      try {
        const profile = await getResellerProfile(storedOrder.reseller_id);
        const wallet = await getResellerWallet(storedOrder.reseller_id);
        const ok = await sendResellerAlert({
          orderNumber: orderId,
          resellerId: storedOrder.reseller_id,
          resellerUid: profile?.resellerUid || storedOrder.reseller_uid || 'RSL-VAULTZET',
          resellerName: profile?.displayName || storedOrder.reseller_name || 'Reseller',
          resellerEmail: profile?.email || '',
          resellerPhone: profile?.phone || '',
          productTitle: itemsWithLinks[0]?.title || storedOrder.items?.[0]?.title || 'Viral Reels Bundle',
          totalAmount: Number(storedOrder?.totalAmount || paidAmount || 0),
          basePrice: Number(
            storedOrder.base_price_snapshot ||
              Math.max(
                0,
                Number(storedOrder?.totalAmount || paidAmount || 0) -
                  Number(storedOrder?.reseller_earning || 0)
              )
          ),
          resellerEarning: Number(storedOrder.reseller_earning || 0),
          customer,
          availableBalance: wallet?.availableBalance ?? Number(storedOrder.reseller_earning || 0),
          totalEarned: wallet?.totalEarned ?? Number(storedOrder.reseller_earning || 0),
        });
        resellerSent = Boolean(ok);
        await finalizeOutboxLock(`tg_reseller_${orderId}`, resellerSent);
      } catch (err) {
        console.warn('[Telegram Sale Dispatch] Reseller alert failed:', err);
        await finalizeOutboxLock(`tg_reseller_${orderId}`, false);
      }
    }
  }

  return { standardSent, resellerSent, resolvedItems: itemsWithLinks };
}
