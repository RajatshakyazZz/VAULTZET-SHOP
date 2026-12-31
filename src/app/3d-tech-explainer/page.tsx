import type { Metadata } from 'next';
import { BUNDLE_PRODUCTS } from '@/data/bundles';
import { fetchCustomProductBySlug } from '@/lib/customProducts';
import TechExplainer3DClient from '@/components/explainer3d/TechExplainer3DClient';

export const revalidate = 300;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(
  /\/+$/,
  ''
);

export const metadata: Metadata = {
  title: {
    absolute:
      '3D Tech Explainer Video Skill for Claude, ChatGPT & Antigravity (60fps Shorts) | Vaultzet',
  },
  description:
    'Create Full HD 60fps 3D explainer YouTube Shorts & Reels just by typing a topic in Claude, ChatGPT, or Antigravity. Auto captions, sound effects, real 3D scenes & camera moves — no Blender or AI video model needed.',
  alternates: {
    canonical: `${SITE_URL}/product/3d-tech-explainer`,
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: `${SITE_URL}/product/3d-tech-explainer`,
    siteName: 'Vaultzet Store',
    title: '3D Tech Explainer Video Skill for Claude, ChatGPT & Antigravity (60fps Shorts)',
    description:
      'Type a topic in Claude, ChatGPT or Antigravity. Get a Full HD 60fps 3D Short for your YouTube channel with auto captions, sound effects & camera moves.',
    images: [
      {
        url: `${SITE_URL}/3d-explainer-media/ship-of-theseus-m.webp`,
        width: 540,
        height: 960,
        alt: '3D Tech Explainer Video Skill for Claude, ChatGPT & Antigravity by Vaultzet',
      },
    ],
  },
};

export default async function TechExplainer3DPage() {
  const staticProduct =
    BUNDLE_PRODUCTS.find(
      (b) => b.slug === '3d-tech-explainer' || b.id === 'rb-3d-tech-explainer'
    ) || BUNDLE_PRODUCTS[0];

  const liveProduct =
    (await fetchCustomProductBySlug('3d-tech-explainer').catch(() => null)) || staticProduct;

  return <TechExplainer3DClient product={liveProduct} />;
}
