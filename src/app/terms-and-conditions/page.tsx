import React from 'react';
import { Metadata } from 'next';
import { getLegalFaqContent } from '@/lib/growthSuiteStore';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: 'Terms and Conditions for purchasing and licensing digital reels bundles from Vaultzet Store.',
  alternates: {
    canonical: 'https://www.vaultzet.shop/terms-and-conditions',
  },
  openGraph: {
    title: 'Terms & Conditions | Vaultzet',
    description: 'Terms and Conditions for purchasing and licensing digital reels bundles from Vaultzet Store.',
    url: 'https://www.vaultzet.shop/terms-and-conditions',
    type: 'website',
    images: [
      {
        url: 'https://www.vaultzet.shop/og-banner.webp',
        width: 1200,
        height: 630,
        alt: 'Vaultzet Terms & Conditions',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Terms & Conditions | Vaultzet',
    description: 'Terms and Conditions for purchasing and licensing digital reels bundles from Vaultzet Store.',
    images: ['https://www.vaultzet.shop/og-banner.webp'],
  },
};

export default async function TermsPage() {
  const cms = await getLegalFaqContent().catch(() => null);
  const overrideText = (cms?.termsOverride || '').trim();
  if (overrideText) {
    return (
      <div className="py-12 sm:py-20 bg-transparent">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <h1 className="text-3xl sm:text-4xl font-black text-slate-950">Terms & Conditions</h1>
          <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-sm text-sm text-slate-700 font-medium leading-relaxed whitespace-pre-line">
            {overrideText}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="py-12 sm:py-20 bg-transparent">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <h1 className="text-3xl sm:text-4xl font-black text-slate-950">Terms & Conditions</h1>
        
        <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-sm space-y-6 text-sm text-slate-600 font-medium leading-relaxed">
          <p>
            Last Updated: November 2026
          </p>

          <h2 className="text-lg font-bold text-slate-950">1. License & Usage Rights</h2>
          <p>
            When purchasing a bundle on Vaultzet Store, you are granted one of two licenses depending on your selection at checkout:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-slate-800">Personal Use License:</strong> You are granted a non-exclusive license to post, edit, add music/voiceovers, and publish the video reels across your own personal or commercial social media profiles (Instagram, YouTube, Facebook, TikTok). You may not resell the raw source files.
            </li>
            <li>
              <strong className="text-slate-800">Reseller Rights License (MRR / PLR):</strong> You are granted full master resell rights to distribute, package, and resell the digital bundle files directly to third parties and retain 100% of the proceeds.
            </li>
          </ul>

          <h2 className="text-lg font-bold text-slate-950">2. Digital Delivery &amp; Tax-Inclusive Pricing</h2>
          <p>
            All products are delivered digitally via cloud download links immediately upon successful UPI or card payment. You will also receive an automated confirmation email. All prices displayed across Vaultzet Store are in INR and are inclusive of applicable taxes.
          </p>

          <h2 className="text-lg font-bold text-slate-950">3. Legal Entity &amp; Contact Information</h2>
          <p>
            This website (Vaultzet Store) is legally owned and operated by sole proprietor <strong className="text-slate-900">RAJAT SHAKYA</strong>. For any queries, commercial licensing questions, customer support, or disputes, please reach out to:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-slate-900">Legal Entity / Proprietor Name:</strong> RAJAT SHAKYA</li>
            <li><strong className="text-slate-900">Customer Support Email:</strong> <a href="mailto:support@vaultzet.shop" className="text-red-700 underline font-bold">support@vaultzet.shop</a></li>
            <li><strong className="text-slate-900">Phone / WhatsApp:</strong> <a href="tel:+917895317940" className="text-slate-900 font-bold">+91 7895317940</a></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
