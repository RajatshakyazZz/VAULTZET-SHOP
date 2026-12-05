import type { Metadata } from 'next';
import Script from 'next/script';
import KidsSheetLandingClient from './KidsSheetLandingClient';
import {
  DEFAULT_KIDS_SHEET_CONFIG,
  fetchKidsSheetLandingConfig,
  resolveKidsSheetText,
} from '@/lib/kidsSheet';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const config = await fetchKidsSheetLandingConfig();
  const title = config.seoTitle || DEFAULT_KIDS_SHEET_CONFIG.seoTitle;
  const description = resolveKidsSheetText(
    config.seoDescription || DEFAULT_KIDS_SHEET_CONFIG.seoDescription,
    config.price,
    config.regularPrice
  );
  const image = config.heroImageUrl || DEFAULT_KIDS_SHEET_CONFIG.heroImageUrl;

  return {
    title,
    description,
    alternates: {
      canonical: 'https://www.vaultzet.shop/kids-sheet',
    },
    openGraph: {
      type: 'website',
      url: 'https://www.vaultzet.shop/kids-sheet',
      title,
      description,
      siteName: 'Vaultzet Store',
      locale: 'en_IN',
      images: [
        {
          url: image,
          width: 1200,
          height: 900,
          alt: config.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default async function KidsSheetPage() {
  const config = await fetchKidsSheetLandingConfig();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(
    /\/+$/,
    ''
  );
  const dedicatedPixel = (config.dedicatedMetaPixelId || '').replace(/\D/g, '');

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: config.title,
    image: [config.heroImageUrl].filter(Boolean),
    description: config.heroLead,
    brand: {
      '@type': 'Brand',
      name: 'Vaultzet Store',
    },
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}/kids-sheet`,
      priceCurrency: 'INR',
      price: String(Number(config.price || 199)),
      availability: config.enabled
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <>
      {dedicatedPixel && (
        <Script id="kids-sheet-dedicated-meta-pixel" strategy="afterInteractive">
          {`
            try {
              window.__vzKidsMetaPixelId = '${dedicatedPixel}';
              try {
                sessionStorage.setItem('vaultzet_kids_pixel_id', '${dedicatedPixel}');
                localStorage.setItem('vaultzet_kids_pixel_id', '${dedicatedPixel}');
              } catch(e) {}
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];n.disablePushState=!0;t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              if(s && s.parentNode){s.parentNode.insertBefore(t,s);}
              else{(b.head||b.body||b.documentElement).appendChild(t);}
              }(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');
              window.__vzInitedMetaPixels = window.__vzInitedMetaPixels || {};
              if(!window.__vzInitedMetaPixels['${dedicatedPixel}']){
                window.__vzInitedMetaPixels['${dedicatedPixel}'] = true;
                window.fbq('init', '${dedicatedPixel}');
              }
            } catch(e) {}
          `}
        </Script>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <KidsSheetLandingClient config={config} />
    </>
  );
}
