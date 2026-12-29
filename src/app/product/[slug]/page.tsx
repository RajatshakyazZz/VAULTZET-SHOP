import { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { BUNDLE_PRODUCTS, isGta6Identifier } from '@/data/bundles';
import { resolveBundleSlug } from '@/lib/bundleResolver';
import { fetchCustomProductBySlug } from '@/lib/customProducts';
import { isEbookProductIdentifier } from '@/lib/ebookLanding';
import { isKidsSheetIdentifier } from '@/lib/kidsSheet';
import { getBundleContentDetails } from '@/lib/bundleContent';
import { canonicalizeCategorySlug, cleanCategoryName } from '@/lib/categories';
import { GTA6_SAMPLE_CLIPS } from '@/data/gtaCampaign';
import { getCardResolutionBadge, getSpecResolutionLabel } from '@/lib/productResolution';
import ProductDetailClient from './ProductDetailClient';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return BUNDLE_PRODUCTS.map((p) => ({
    slug: p.slug,
  }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (slug.toLowerCase().includes('600k')) {
    return {
      title: 'Product Not Found',
      description: 'The requested reels bundle could not be found.',
      robots: { index: false, follow: false },
    };
  }
  if (isEbookProductIdentifier(slug)) {
    return {
      title: '100 Non-Negotiable Rules For Men',
      robots: { index: false, follow: false },
    };
  }
  if (isKidsSheetIdentifier(slug)) {
    return {
      title: '15,000+ Printable Kids Worksheets Bundle — Vaultzet Store',
      robots: { index: false, follow: false },
    };
  }
  const product = (await fetchCustomProductBySlug(slug, false)) || resolveBundleSlug(slug);

  if (!product) {
    return {
      title: 'Product Not Found',
      description: 'The requested reels bundle could not be found.',
      robots: { index: false, follow: true },
    };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}/product/${product.slug}`;
  const isGta6 = isGta6Identifier(product.slug) || isGta6Identifier(slug);

  // High-Intent SEO, GEO & AEO Metadata tailored for Indian creators (Zero price in SEO)
  if (isGta6) {
    const gtaCount = product.reelCount || 2000;
    const gtaResLabel = getSpecResolutionLabel(product.resolution);
    const gtaResBadge = getCardResolutionBadge(product.resolution);
    const gtaTitle = `GTA 6 Video Bundle & GTA 6 Reel Bundle (${gtaCount}+ ${gtaResBadge} Clips)`;
    const gtaDesc = `Download ${gtaCount.toLocaleString('en-IN')}+ GTA 6 Video Bundle & Viral Reels in ${gtaResLabel} 9:16 MP4. 100% watermark-free Vice City clips, instant Google Drive link & Master Resell Rights.`;
    const gtaKeywords = [
      'gta 6 video bundle',
      'gta6 video bundle',
      'gta 6 reel bundle',
      'gta6 reel bundle',
      '2000 gta 6 viral reels bundle',
      '2000+ gta 6 video bundle',
      '2000 gta 6 reels bundle download',
      'gta 6 viral reels bundle',
      'gta 6 2000 clips bundle',
      'gta 6 reels bundle download',
      'gta 6 reels bundle download india',
      'gta 6 video clips download india',
      'gta 6 viral reels 1080p no watermark',
      'gta 6 shorts download for youtube india',
      'gta 6 reels google drive link',
      'gta 6 bundle with master resell rights',
      'gta 6 mrr digital product india',
      'genuine gta 6 video bundle vs fake',
      'credible earning gta 6 real or fake',
      'gaming reels bundle india download',
      'gta 6 vice city reels 1080p vertical',
      'faceless gaming reels pack india',
      'ready to post gta 6 videos 9:16',
      'lucia and jason gta 6 gameplay clips',
      'instagram gaming reels monetization india',
      'gta 6 meme edits reels pack',
      'vaultzet gta 6 bundle',
    ];

    const primaryPoster =
      product.thumbnail && !product.thumbnail.includes('photo-1618005182384')
        ? product.thumbnail.startsWith('/')
          ? `${siteUrl}${product.thumbnail}`
          : product.thumbnail
        : `${siteUrl}/gta-vi-neon-reels-bundle.webp`;
    const neonPoster = `${siteUrl}/gta-vi-neon-reels-bundle.webp`;
    const ogImages = [
      {
        url: primaryPoster,
        width: 1200,
        height: 630,
        alt: `GTA 6 Video Bundle and ${gtaCount}+ Viral Reels Bundle ${gtaResLabel} No Watermark India`,
      },
      ...(primaryPoster !== neonPoster
        ? [
            {
              url: neonPoster,
              width: 1200,
              height: 630,
              alt: `${gtaCount}+ GTA 6 Viral Reels Bundle Pack ${gtaResLabel}`,
            },
          ]
        : []),
    ];

    return {
      title: gtaTitle,
      description: gtaDesc,
      keywords: gtaKeywords,
      alternates: {
        canonical: canonicalUrl,
      },
      openGraph: {
        type: 'website',
        url: canonicalUrl,
        title: `${gtaTitle} | Vaultzet`,
        description: gtaDesc,
        siteName: 'Vaultzet Store',
        locale: 'en_IN',
        images: ogImages,
      },
      twitter: {
        card: 'summary_large_image',
        title: `${gtaTitle} | Vaultzet`,
        description: gtaDesc,
        images: [primaryPoster],
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-video-preview': -1,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
    };
  }

  // Unique <title>: Clean bundle name (max ~50 chars without cutting mid-word)
  // Root layout template adds " | Vaultzet"
  let cleanName = product.title
    .replace(/\s*[–—]\s*.*$/, '') // Strip trailing subtitle after dash
    .replace(/\s*(bundle|reels bundle|pack)\s*$/i, '')
    .trim();

  if (cleanName.length > 48) {
    const slice = cleanName.slice(0, 48);
    const lastSpace = slice.lastIndexOf(' ');
    cleanName = lastSpace > 20 ? slice.slice(0, lastSpace).trim() : slice.trim();
  }
  if (!/reels?\s*bundle/i.test(cleanName) && cleanName.length + 13 <= 50) {
    cleanName = `${cleanName} Reels Bundle`;
  }
  const socialTitle = `${cleanName} | Vaultzet`;

  // Dynamically resolve reel count: from product.reelCount or parsed from product.title
  const parsedCount = product.title.match(/(\d[\d,]*)\s*\+?/);
  const reelCount = product.reelCount || (parsedCount ? parseInt(parsedCount[1].replace(/,/g, ''), 10) : 1000);
  const reelCountStr = `${reelCount}+`;
  const price = product.personalPrice;

  // Short bundle title for description (cut cleanly at word boundary)
  let bundleShortName = product.title.replace(/\s*[–—]\s*.*$/, '').trim();
  if (bundleShortName.length > 35) {
    const slice = bundleShortName.slice(0, 35);
    const lastSpace = slice.lastIndexOf(' ');
    bundleShortName = lastSpace > 15 ? slice.slice(0, lastSpace).trim() : slice.trim();
  }

  // Concise meta description strictly <= 155 chars with clean word boundaries
  let description = `Get ${bundleShortName} for ₹${price}. Includes ${reelCountStr} viral ${product.category} reels with instant Google Drive access, watermark-free HD MP4s & commercial rights.`;
  if (description.length > 155) {
    const trimmed = description.slice(0, 152);
    const lastSpace = trimmed.lastIndexOf(' ');
    description = `${(lastSpace > 100 ? trimmed.slice(0, lastSpace) : trimmed).trim()}...`;
  } else if (description.length < 130) {
    description = `${description} Download today.`;
  }

  const imageUrl = product.thumbnail
    ? product.thumbnail.startsWith('http')
      ? product.thumbnail
      : `${siteUrl}${product.thumbnail.startsWith('/') ? '' : '/'}${product.thumbnail}`
    : `${siteUrl}/og-banner.webp`;

  const catLower = cleanCategoryName(product.category || 'Reels').toLowerCase();
  const productKeywords = Array.from(
    new Set([
      cleanName.toLowerCase(),
      product.title.toLowerCase(),
      `${catLower} reels bundle`,
      `${catLower} reels bundle download`,
      `${catLower} reels india`,
      `${catLower} youtube shorts pack`,
      'viral reels bundle india',
      'watermark free reels download google drive',
      'instagram reels bundle instant access',
      'master resell rights reels bundle',
      'reel bundle store vaultzet',
    ])
  );

  return {
    title: cleanName,
    description,
    keywords: productKeywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      title: socialTitle,
      description,
      siteName: 'Vaultzet Store',
      locale: 'en_IN',
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: `${product.title} ${product.category} Reels Bundle Preview`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: [imageUrl],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  if (slug.toLowerCase().includes('600k')) {
    notFound();
  }
  if (isEbookProductIdentifier(slug)) {
    permanentRedirect('/100-non-negotiable-rules-for-men');
  }
  if (isKidsSheetIdentifier(slug)) {
    permanentRedirect('/kids-sheet');
  }
  const product = (await fetchCustomProductBySlug(slug, false)) || resolveBundleSlug(slug);

  if (!product) {
    notFound();
  }

  if (product.slug.toLowerCase() !== slug.toLowerCase()) {
    permanentRedirect(`/product/${product.slug}`);
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const canonicalUrl = `${siteUrl}/product/${product.slug}`;

  const isProductGta6 = isGta6Identifier(product.slug) || isGta6Identifier(slug);
  const gtaResLabel = getSpecResolutionLabel(product.resolution);
  const gtaResBadge = getCardResolutionBadge(product.resolution);
  const gtaCount = product.reelCount || 2000;

  // Structured Data: Authentic Product Schema (Omit offers on GTA 6 to keep SERP price-free while preserving Review stars)
  const resolvedProductImages = [product.thumbnail, ...(product.galleryImages || [])]
    .filter((u): u is string => Boolean(u && typeof u === 'string'))
    .map((u) => (u.startsWith('http') ? u : `${siteUrl}${u.startsWith('/') ? '' : '/'}${u}`));

  const specResLabel = getSpecResolutionLabel(product.resolution);
  const specCount = product.reelCount || 1000;

  const productJsonLd: any = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: resolvedProductImages.length > 0 ? resolvedProductImages : [`${siteUrl}/og-banner.webp`],
    description:
      product.description ||
      product.shortDescription ||
      `Download ${specCount}+ viral reels bundle in ${product.category} niche with instant Google Drive access.`,
    sku: product.slug,
    mpn: `VZ-${product.slug.toUpperCase().slice(0, 24)}`,
    category: cleanCategoryName(product.category || 'Reels Bundles'),
    brand: {
      '@type': 'Brand',
      name: 'Vaultzet',
    },
    ...(!isProductGta6
      ? {
          additionalProperty: [
            { '@type': 'PropertyValue', name: 'Total Clips', value: `${specCount.toLocaleString('en-IN')}+ Vertical Reels` },
            { '@type': 'PropertyValue', name: 'Resolution', value: specResLabel },
            { '@type': 'PropertyValue', name: 'Aspect Ratio', value: '9:16 (Instagram Reels & YouTube Shorts)' },
            { '@type': 'PropertyValue', name: 'Watermark', value: '100% Watermark-Free' },
            { '@type': 'PropertyValue', name: 'License', value: 'Personal Commercial & Master Resell Rights (MRR)' },
            { '@type': 'PropertyValue', name: 'Delivery', value: 'Instant Automated Google Drive Access' },
          ],
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: product.personalPrice,
            priceValidUntil: '2027-12-31',
            availability: 'https://schema.org/InStock',
            url: canonicalUrl,
            itemCondition: 'https://schema.org/NewCondition',
            seller: {
              '@type': 'Organization',
              name: 'Vaultzet',
              url: siteUrl,
            },
            shippingDetails: {
              '@type': 'OfferShippingDetails',
              shippingRate: {
                '@type': 'MonetaryAmount',
                value: '0',
                currency: 'INR',
              },
              shippingDestination: {
                '@type': 'DefinedRegion',
                addressCountry: 'IN',
              },
              deliveryTime: {
                '@type': 'ShippingDeliveryTime',
                handlingTime: {
                  '@type': 'QuantitativeValue',
                  minValue: 0,
                  maxValue: 0,
                  unitCode: 'DAY',
                },
                transitTime: {
                  '@type': 'QuantitativeValue',
                  minValue: 0,
                  maxValue: 0,
                  unitCode: 'DAY',
                },
              },
            },
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'IN',
              returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
              merchantReturnDays: 7,
              returnMethod: 'https://schema.org/ReturnByMail',
              returnFees: 'https://schema.org/FreeReturn',
            },
          },
        }
      : {}),
  };

  if (isProductGta6) {
    const resolvedImages = Array.from(
      new Set(
        [
          product.thumbnail,
          `${siteUrl}/gta-vi-neon-reels-bundle.webp`,
          `${siteUrl}/gta-drive-samples/gta-drive-overview.webp`,
          `${siteUrl}/gta-drive-samples/gta-drive-1000clips.webp`,
          ...(product.galleryImages || []),
        ]
          .filter((u): u is string => Boolean(u && typeof u === 'string'))
          .map((u) => (u.startsWith('/') ? `${siteUrl}${u}` : u))
      )
    );

    productJsonLd.name = `GTA 6 Video Bundle & GTA 6 Reel Bundle (${gtaCount}+ ${gtaResBadge} Clips)`;
    productJsonLd.image = resolvedImages;
    productJsonLd.alternateName = [
      `${gtaCount}+ GTA 6 Viral Reels Bundle`,
      `${gtaCount} GTA 6 Video Bundle`,
      'GTA 6 Video Bundle',
      'GTA 6 Reel Bundle',
      'gta6 video bundle',
      'gta6 reel bundle',
      `GTA 6 Viral Reels ${gtaResBadge}`,
    ];
    productJsonLd.category = 'Gaming & Video Bundles';
    productJsonLd.mpn = 'VZ-GTA6-2000';
    productJsonLd.sku = 'rb-2000-gta-6-viral-reels';
    productJsonLd.description = `India’s authentic ${gtaCount}+ GTA 6 Video Bundle and Viral Reels Bundle in ${gtaResLabel}. 100% watermark-free Vice City gameplay, Lucia & Jason cinematics, supercars, police chases, and trending edits. Includes Master Resell Rights (MRR) and instant Google Drive lifetime delivery.`;
    productJsonLd.additionalProperty = [
      { '@type': 'PropertyValue', name: 'Total Clips', value: `${gtaCount.toLocaleString('en-IN')}+ Vertical Reels` },
      { '@type': 'PropertyValue', name: 'Resolution', value: gtaResLabel },
      { '@type': 'PropertyValue', name: 'Aspect Ratio', value: '9:16 (Instagram Reels & YouTube Shorts)' },
      { '@type': 'PropertyValue', name: 'Watermark', value: 'Zero Watermark (100% Clean)' },
      { '@type': 'PropertyValue', name: 'License', value: 'Commercial & Master Resell Rights (MRR)' },
      { '@type': 'PropertyValue', name: 'Delivery', value: 'Instant Automated Google Drive Access' },
    ];
    productJsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      reviewCount: '443',
      bestRating: '5',
      worstRating: '1',
    };
  } else if (product.rating && product.reviewCount) {
    productJsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: String(product.rating),
      reviewCount: String(product.reviewCount),
      bestRating: '5',
      worstRating: '1',
    };
  }

  // Structured Data: BreadcrumbList
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Shop',
        item: `${siteUrl}/shop`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: cleanCategoryName(product.category || 'Reels Bundles'),
        item: `${siteUrl}/category/${canonicalizeCategorySlug(product.categorySlug, product.category) || 'trending-reels'}`,
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: isProductGta6 ? '2000+ GTA 6 Video & Viral Reels Bundle' : product.title,
        item: canonicalUrl,
      },
    ],
  };

  // Structured Data: FAQPage (uses bundle specific faqs or rich auto-generated fallback)
  const bundleContentDetails = getBundleContentDetails(product);
  const faqList = (product.faqs && product.faqs.length > 0)
    ? product.faqs
    : (bundleContentDetails.faqs || []);

  const stripPriceFromSeoText = (text: string) =>
    String(text || '')
      .replace(/₹\s*199\s*,\s*₹\s*299\s*ya\s*₹\s*499/gi, '2x–5x profit margin')
      .replace(/₹\s*30,000\s*[–-]\s*₹\s*70,000\+?/gi, 'consistent monthly')
      .replace(/(?:@\s*|for\s+|at\s+|just\s+|regular\s+)?₹\s*\d[\d,]*(?:\.\d{1,2})?\+?/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

  const faqJsonLd =
    faqList.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqList.map((faq: any) => ({
            '@type': 'Question',
            name: isProductGta6 ? stripPriceFromSeoText(faq.question) : faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: isProductGta6 ? stripPriceFromSeoText(faq.answer) : faq.answer,
            },
          })),
        }
      : null;

  // Rich VideoObject Schema for Verified Google Drive Clips
  const videoJsonLd = isProductGta6
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${gtaCount}+ GTA 6 Video Bundle & Reel Bundle ${gtaResBadge} Sample Clips`,
        description: `Watch sample ${gtaResLabel} clips included in the Vaultzet ${gtaCount}+ GTA 6 Video Bundle and Reel Bundle.`,
        itemListElement: GTA6_SAMPLE_CLIPS.slice(0, 6).map((clip, index) => ({
          '@type': 'VideoObject',
          position: index + 1,
          name: `${clip.title} – ${gtaCount}+ GTA 6 Video Bundle ${gtaResBadge} Preview`,
          description: `Sample ${gtaResLabel} vertical 9:16 clip from Vaultzet ${gtaCount}+ GTA 6 Video Bundle: ${clip.category} (${clip.tag}), 100% watermark-free with pre-synced audio.`,
          thumbnailUrl: [`${siteUrl}${clip.thumbnailUrl}`],
          uploadDate: '2026-11-20T12:00:00+05:30',
          contentUrl: clip.viewUrl,
          embedUrl: clip.previewEmbedUrl || clip.viewUrl,
          duration: 'PT0M30S',
          publisher: {
            '@type': 'Organization',
            name: 'Vaultzet',
            logo: {
              '@type': 'ImageObject',
              url: `${siteUrl}/logo.webp`,
            },
          },
        })),
      }
    : null;

  // Rich HowTo Schema for AEO & Google AI Overviews (Zero price mentions)
  const howToJsonLd = isProductGta6
    ? {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: `How to Download, Brand and Monetize ${gtaCount}+ GTA 6 Video Reels in India`,
        description: `Step-by-step instructions for Indian creators to download ${gtaCount.toLocaleString('en-IN')}+ GTA 6 ${gtaResLabel} clips, add handles, and grow on Instagram Reels and YouTube Shorts.`,
        totalTime: 'PT5M',
        step: [
          {
            '@type': 'HowToStep',
            position: 1,
            name: 'Select Bundle & Complete Secure UPI Checkout',
            text: 'Choose your preferred license on Vaultzet and complete checkout using PhonePe, Google Pay, Paytm, CRED, or any UPI app.',
            url: `${canonicalUrl}#pricing`,
          },
          {
            '@type': 'HowToStep',
            position: 2,
            name: 'Access Google Drive Master Folders',
            text: 'Instant 1-click lifetime Google Drive access unlocks immediately on screen and arrives in your email inbox within seconds.',
            url: `${canonicalUrl}#delivery`,
          },
          {
            '@type': 'HowToStep',
            position: 3,
            name: 'Brand with Your Logo or Handle',
            text: `Open the ${gtaResLabel} MP4 clips in CapCut, VN Editor, or InShot on your smartphone, add your username, and export with zero re-editing.`,
            url: `${canonicalUrl}#editing`,
          },
          {
            '@type': 'HowToStep',
            position: 4,
            name: 'Post at Peak Indian Viewing Hours',
            text: 'Schedule 2-3 clips daily between 6:00 PM and 9:30 PM IST for maximum Indian viewer engagement and Explore feed push.',
            url: `${canonicalUrl}#growth`,
          },
          {
            '@type': 'HowToStep',
            position: 5,
            name: 'Monetize & Resell with Commercial Rights',
            text: 'Grow gaming pages for sponsorships, affiliate links, ad revenue, or resell the bundle keeping full commercial profits.',
            url: `${canonicalUrl}#monetize`,
          },
        ],
      }
    : {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: `How to Download & Post ${product.title} for Instagram Reels & YouTube Shorts`,
        description: `Quick 4-step workflow to unlock ${specCount.toLocaleString('en-IN')}+ watermark-free ${cleanCategoryName(product.category || 'Viral Reels')} clips on Vaultzet via Google Drive and grow your faceless channel.`,
        totalTime: 'PT3M',
        step: [
          {
            '@type': 'HowToStep',
            position: 1,
            name: 'Choose Personal or Reseller (MRR) License & Pay via UPI',
            text: 'Select Personal Commercial Rights or Master Resell Rights on Vaultzet and complete secure checkout using GPay, PhonePe, Paytm, or Card.',
            url: canonicalUrl,
          },
          {
            '@type': 'HowToStep',
            position: 2,
            name: 'Unlock Instant Google Drive Folder',
            text: 'Your lifetime Google Drive link opens immediately on the confirmation page and is sent automatically to your email inbox.',
            url: canonicalUrl,
          },
          {
            '@type': 'HowToStep',
            position: 3,
            name: 'Add Your Handle or Captions (Optional)',
            text: `Open any ${specResLabel} 9:16 MP4 clip in CapCut, VN Editor, or InShot to add your page username, captions, or trending audio.`,
            url: canonicalUrl,
          },
          {
            '@type': 'HowToStep',
            position: 4,
            name: 'Publish Daily & Monetize',
            text: 'Upload 2–3 clips daily to Instagram Reels, YouTube Shorts, and Facebook Reels to grow followers, sponsorships, and MRR sales.',
            url: canonicalUrl,
          },
        ],
      };

  return (
    <>
      {/* Server-Injected JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
      {videoJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoJsonLd) }}
        />
      )}
      {howToJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(howToJsonLd) }}
        />
      )}

      {/* Interactive Client Component */}
      <ProductDetailClient product={product} />
    </>
  );
}
