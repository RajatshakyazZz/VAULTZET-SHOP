'use client';

interface LaunchCashfreeParams {
  paymentSessionId: string;
  environment: 'PRODUCTION' | 'SANDBOX' | string;
  orderId: string;
  orderToken?: string;
  successPath: '/ebook/success' | '/order-success';
  extraSuccessQuery?: string;
}

export interface LaunchCashfreeResult {
  redirected: boolean;
  cancelled?: boolean;
  errorMessage?: string;
}

const PENDING_ORDER_MAX_AGE_MS = 25 * 60 * 1000;

export function buildSuccessRedirectUrl(
  successPath: string,
  orderId: string,
  orderToken?: string,
  extraQuery?: string
): string {
  const tokenPart = orderToken ? `&token=${encodeURIComponent(orderToken)}` : '';
  const extraPart = extraQuery || '';
  return `${successPath}?orderId=${encodeURIComponent(orderId)}${tokenPart}&paid=1${extraPart}`;
}

export function isMobileOrInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mobi|Android|iPhone|iPad|iPod|Instagram|FBAN|FBAV|WhatsApp|Line|Snapchat/i.test(
    navigator.userAgent || ''
  );
}

/**
 * Checks server-side order status and redirects immediately if payment is verified PAID.
 */
export async function checkAndRedirectIfOrderPaid(params: {
  orderId: string;
  orderToken?: string;
  successPath: '/ebook/success' | '/order-success';
}): Promise<boolean> {
  if (typeof window === 'undefined' || !params.orderId) return false;
  try {
    let storedTestCode: string | null = null;
    try {
      storedTestCode =
        sessionStorage.getItem('vaultzet_meta_test_event_code') ||
        localStorage.getItem('vaultzet_meta_test_event_code');
    } catch {}
    const tokenPart = params.orderToken ? `&token=${encodeURIComponent(params.orderToken)}` : '';
    const testPart = storedTestCode
      ? `&test_event_code=${encodeURIComponent(storedTestCode)}`
      : '';
    const res = await fetch(
      `/api/payment/cashfree/verify-order?order_id=${encodeURIComponent(params.orderId)}${tokenPart}${testPart}`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    if (data?.success && data?.paid) {
      const extraFunnelQuery = data.is_kids_sheet_order
        ? '&funnel=kids-sheet'
        : params.successPath === '/ebook/success'
          ? '&funnel=ebook'
          : '';
      window.location.replace(
        buildSuccessRedirectUrl(
          params.successPath,
          data.orderNumber || params.orderId,
          data.order_token || params.orderToken,
          extraFunnelQuery
        )
      );
      return true;
    }
  } catch {
    // Non-blocking recovery check
  }
  return false;
}

/**
 * Waits briefly for Cashfree v3 SDK, launches _modal on desktop (instant JS return)
 * or _self on mobile/in-app browsers (reliable UPI intents), and falls back to hosted URL.
 */
export async function launchCashfreeCheckout({
  paymentSessionId,
  environment,
  orderId,
  orderToken,
  successPath,
  extraSuccessQuery,
}: LaunchCashfreeParams): Promise<LaunchCashfreeResult> {
  if (typeof window === 'undefined') {
    return { redirected: false, errorMessage: 'Browser window unavailable.' };
  }
  const resolvedExtraQuery =
    extraSuccessQuery !== undefined
      ? extraSuccessQuery
      : window.location.search.toLowerCase().includes('kids-sheet')
        ? '&funnel=kids-sheet'
        : '';

  let cashfreeSdk = (window as any).Cashfree;
  if (!cashfreeSdk) {
    for (let i = 0; i < 18; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if ((window as any).Cashfree) {
        cashfreeSdk = (window as any).Cashfree;
        break;
      }
    }
  }

  const mode = environment === 'SANDBOX' ? 'sandbox' : 'production';

  if (!cashfreeSdk) {
    const hostedBase =
      mode === 'sandbox'
        ? 'https://sandbox.cashfree.com/checkout'
        : 'https://payments.cashfree.com/order';
    window.location.href = `${hostedBase}/#${encodeURIComponent(paymentSessionId)}`;
    return { redirected: true };
  }

  const cashfreeInstance = cashfreeSdk({ mode });
  const useModalOnDesktop = !isMobileOrInAppBrowser();

  const result = await cashfreeInstance.checkout({
    paymentSessionId,
    redirectTarget: useModalOnDesktop ? '_modal' : '_self',
  });

  if (result?.paymentDetails) {
    // Modal completed cleanly: redirect straight to success page for authoritative unlock
    window.location.replace(
      buildSuccessRedirectUrl(successPath, orderId, orderToken, resolvedExtraQuery)
    );
    return { redirected: true };
  }

  if (result?.error) {
    // Before showing error/cancelled, confirm buyer didn't actually finish UPI just before closing modal
    const alreadyPaid = await checkAndRedirectIfOrderPaid({
      orderId,
      orderToken,
      successPath,
    });
    if (alreadyPaid) {
      return { redirected: true };
    }
    return {
      redirected: false,
      cancelled: true,
      errorMessage:
        result.error.message || 'Payment was incomplete or cancelled. You can retry anytime.',
    };
  }

  return { redirected: true };
}

/**
 * Rescues buyers if mobile UPI app switch / browser Back returns them to checkout after paying.
 */
export function attachCashfreePendingRecovery(params: {
  successPath: '/ebook/success' | '/order-success';
  expectedFunnel?: 'ebook' | 'store';
  urlOrderId?: string | null;
  urlError?: string | null;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  let isChecking = false;

  const tryRecover = async () => {
    if (isChecking) return;
    if (params.urlError && params.urlError.includes('tampered')) return;

    let targetOrderId = (params.urlOrderId || '').trim();
    let targetToken = '';

    try {
      const raw = localStorage.getItem('vaultzet_latest_order');
      if (raw) {
        const parsed = JSON.parse(raw);
        const createdAtMs = Number(parsed?.createdAtMs || 0);
        const isFresh = !createdAtMs || Date.now() - createdAtMs <= PENDING_ORDER_MAX_AGE_MS;
        const matchesFunnel =
          !params.expectedFunnel ||
          (params.expectedFunnel === 'ebook'
            ? parsed?.sourceFunnel === 'ebook'
            : parsed?.sourceFunnel !== 'ebook');

        if (isFresh && matchesFunnel && (parsed?.orderId || parsed?.orderNumber)) {
          if (!targetOrderId) {
            targetOrderId = String(parsed.orderId || parsed.orderNumber).trim();
          }
          if (targetOrderId === String(parsed.orderId || parsed.orderNumber).trim()) {
            targetToken = String(parsed.orderToken || '').trim();
          }
        }
      }
    } catch {}

    if (!targetOrderId) return;

    isChecking = true;
    try {
      await checkAndRedirectIfOrderPaid({
        orderId: targetOrderId,
        orderToken: targetToken || undefined,
        successPath: params.successPath,
      });
    } finally {
      isChecking = false;
    }
  };

  if (params.urlOrderId) {
    void tryRecover();
  }

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      void tryRecover();
    }
  };
  const handleFocus = () => {
    void tryRecover();
  };
  const handlePageShow = () => {
    void tryRecover();
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('focus', handleFocus);
  window.addEventListener('pageshow', handlePageShow);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('focus', handleFocus);
    window.removeEventListener('pageshow', handlePageShow);
  };
}
