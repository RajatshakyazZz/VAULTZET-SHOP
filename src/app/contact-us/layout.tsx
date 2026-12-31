import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Contact Vaultzet Store (Legal Entity: RAJAT SHAKYA). Reach us via email at support@vaultzet.shop.',
  alternates: {
    canonical: 'https://www.vaultzet.shop/contact-us',
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
