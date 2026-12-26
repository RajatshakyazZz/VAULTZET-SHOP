'use client';

import React, { Suspense, useEffect } from 'react';
import Script from 'next/script';
import { usePathname, useSearchParams } from 'next/navigation';
import { isMetaPixelSuppressedPath } from '@/lib/analytics';

interface MetaPixelScriptProps {
  pixelId: string;
}

function MetaPixelScriptInner({ pixelId }: MetaPixelScriptProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams?.toString() || '';

  const isSuppressed = isMetaPixelSuppressedPath(pathname, searchString);

  useEffect(() => {
    if (isSuppressed) return;
    const onReady = (e: Event) => {
      const cfg = (e as CustomEvent)?.detail;
      if (!cfg) return;
      if (cfg.metaPixelEnabled && cfg.metaPixelId && typeof window.fbq === 'function') {
        const cleanId = String(cfg.metaPixelId).replace(/\D/g, '');
        if (cleanId) {
          window.__vzInitedMetaPixels = window.__vzInitedMetaPixels || {};
          if (!window.__vzInitedMetaPixels[cleanId]) {
            window.__vzInitedMetaPixels[cleanId] = true;
            window.__vzMetaPixelInited = cleanId;
            window.fbq('init', cleanId);
          }
        }
      }
      if (cfg.ga4MeasurementId && typeof window.gtag === 'function') {
        window.gtag('config', cfg.ga4MeasurementId, { send_page_view: false });
      }
      // Flush any early queued Meta Pixel events
      const q = (window as any).__vzPendingMetaEvents;
      if (Array.isArray(q) && q.length > 0) {
        (window as any).__vzPendingMetaEvents = [];
        for (const fn of q) {
          try {
            fn();
          } catch {}
        }
      }
    };
    window.addEventListener('vz:tracking-ready', onReady);
    // Safety fallback flush after 1500ms if public-config is slow
    const fallback = setTimeout(() => {
      const q = (window as any).__vzPendingMetaEvents;
      if (Array.isArray(q) && q.length > 0) {
        (window as any).__vzPendingMetaEvents = [];
        for (const fn of q) {
          try {
            fn();
          } catch {}
        }
      }
    }, 1500);
    return () => {
      window.removeEventListener('vz:tracking-ready', onReady);
      clearTimeout(fallback);
    };
  }, [isSuppressed]);

  if (!pixelId || isSuppressed) {
    return null;
  }

  return (
    <Script id="meta-pixel" strategy="afterInteractive">
        {`
          try {
            if (window.location.pathname.indexOf('/kids-sheet') === 0 || (window.location.pathname.indexOf('/checkout') === 0 && window.location.search.indexOf('kids-sheet') !== -1)) {
              throw new Error('Suppressed on kids-sheet funnel');
            }
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];n.disablePushState=!0;
            if(!b.querySelector('script[src*="fbevents.js"]')){
              t=b.createElement(e);t.async=!0;
              t.src=v;
              (b.body||b.head||b.documentElement).appendChild(t);
            }}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            window.__vzInitedMetaPixels = window.__vzInitedMetaPixels || {};
            if(window.__vzMetaPixelInited !== '${pixelId}' && !window.__vzInitedMetaPixels['${pixelId}']) {
              window.__vzMetaPixelInited = '${pixelId}';
              window.__vzInitedMetaPixels['${pixelId}'] = true;
              window.fbq('init', '${pixelId}');
            }
          } catch(e) {}
        `}
      </Script>
  );
}

export default function MetaPixelScript({ pixelId }: MetaPixelScriptProps) {
  return (
    <Suspense fallback={null}>
      <MetaPixelScriptInner pixelId={pixelId} />
    </Suspense>
  );
}
