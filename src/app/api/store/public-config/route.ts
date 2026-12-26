import { NextResponse } from 'next/server';
import {
  sanitizePublicGrowthConfig,
  stripSensitiveRecursive,
} from '@/lib/growthSuiteShared';
import {
  getDynamicTrackingConfig,
  getLegalFaqContent,
  getPublicGrowthOffers,
  getSeoVerificationConfig,
} from '@/lib/growthSuiteStore';

export const revalidate = 60;

export async function GET() {
  try {
    const [growthOffers, legalFaq, tracking, seoVerification] = await Promise.all([
      getPublicGrowthOffers(),
      getLegalFaqContent(),
      getDynamicTrackingConfig(),
      getSeoVerificationConfig(),
    ]);

    const safePayload = stripSensitiveRecursive({
      success: true,
      growthOffers: sanitizePublicGrowthConfig(growthOffers),
      legalFaq: {
        faqs: Array.isArray(legalFaq.faqs) ? legalFaq.faqs : [],
        privacyOverride: legalFaq.privacyOverride || '',
        refundOverride: legalFaq.refundOverride || '',
        termsOverride: legalFaq.termsOverride || '',
      },
      tracking: {
        metaPixelEnabled: Boolean(tracking.enabled),
        metaPixelId: tracking.pixel_id || '',
        ga4MeasurementId: tracking.ga4_measurement_id || '',
        events: {
          pageviews: Boolean(tracking.track_pageviews),
          viewContent: Boolean(tracking.track_view_content),
          addToCart: Boolean(tracking.track_add_to_cart),
          initiateCheckout: Boolean(tracking.track_initiate_checkout),
          purchase: Boolean(tracking.track_purchase),
        },
      },
      seoVerification: {
        google: seoVerification.google || process.env.NEXT_PUBLIC_GSC_VERIFICATION || '',
        bing: seoVerification.bing || process.env.NEXT_PUBLIC_BING_VERIFICATION || '',
      },
    });

    return NextResponse.json(safePayload, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: 'Failed to load public store config.' },
      { status: 500 }
    );
  }
}
