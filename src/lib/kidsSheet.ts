import type { BundleProduct } from '@/types';

export const KIDS_SHEET_PRODUCT_ID = 'rb-kids-sheet-15000';
export const KIDS_SHEET_SLUG = 'kids-sheet';

export const KIDS_SHEET_HERO_IMAGE =
  'https://kidskosha.in/wp-content/uploads/2026/10/Kids-Kosha-Worksheets.webp';

export interface WorksheetSampleItem {
  title: string;
  tag: string;
  imageUrl: string;
  alt: string;
}

export const KIDS_SHEET_CAROUSEL_SAMPLES: WorksheetSampleItem[] = [
  {
    title: 'Alphabet Tracing',
    tag: 'Playgroup & Nursery · Writing',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-09-30T002235.157.webp',
    alt: 'Alphabet tracing sample worksheet',
  },
  {
    title: 'Count and Write',
    tag: 'Nursery & LKG · Maths',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-09-30T002320.702.webp',
    alt: 'Count and write sample worksheet',
  },
  {
    title: 'Maze Game',
    tag: 'LKG & UKG · Brain Games',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-09-30T002340.207.webp',
    alt: 'Maze game sample worksheet',
  },
  {
    title: 'Learn Numbers',
    tag: 'Playgroup & Nursery · Numbers',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-09-30T002503.512.webp',
    alt: 'Learn numbers sample worksheet',
  },
  {
    title: 'Picture Addition',
    tag: 'UKG & Class 1 · Maths',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-09-30T002525.878.webp',
    alt: 'Picture addition sample worksheet',
  },
  {
    title: 'What Comes Next?',
    tag: 'LKG & UKG · Logic Patterns',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-09-30T002540.931.webp',
    alt: 'What comes next sample worksheet',
  },
];

export const KIDS_SHEET_GALLERY_SAMPLES: WorksheetSampleItem[] = [
  {
    title: 'Alphabet Tracing',
    tag: 'Letters A–Z & Phonics',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-10-01T005608.441.webp',
    alt: 'Alphabet Tracing worksheet page',
  },
  {
    title: 'Count and Write',
    tag: 'Numbers & Objects',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-10-01T005615.312.webp',
    alt: 'Count and Write worksheet page',
  },
  {
    title: 'Maze Game',
    tag: 'Focus & Logic',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-10-01T005629.325.webp',
    alt: 'Maze Game worksheet page',
  },
  {
    title: 'Learn Numbers',
    tag: 'Tracing 1 to 100',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-10-01T005638.833.webp',
    alt: 'Learn Numbers worksheet page',
  },
  {
    title: 'Picture Addition',
    tag: 'Fun Visual Maths',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-10-01T005657.005.webp',
    alt: 'Picture Addition worksheet page',
  },
  {
    title: 'What Comes Next?',
    tag: 'Reasoning & Patterns',
    imageUrl: 'https://kidskosha.in/wp-content/uploads/2026/09/Untitled-design-2026-10-01T005646.749.webp',
    alt: 'What Comes Next worksheet page',
  },
];

export function isKidsSheetIdentifier(value?: string | null): boolean {
  if (!value) return false;
  const clean = String(value).trim().toLowerCase();
  return (
    clean === KIDS_SHEET_PRODUCT_ID ||
    clean === KIDS_SHEET_SLUG ||
    clean === '15000-kids-worksheet-bundle' ||
    clean.includes('kids-sheet') ||
    clean.includes('kids worksheet')
  );
}

export const KIDS_SHEET_PRODUCT: BundleProduct = {
  id: KIDS_SHEET_PRODUCT_ID,
  slug: KIDS_SHEET_SLUG,
  aliases: ['15000-kids-worksheet', 'kids-worksheet', 'kids-worksheets-bundle'],
  title: '15,000+ Printable Kids Worksheets Bundle (Ages 2–7 | Playgroup to Class 1)',
  shortDescription:
    'A complete printable worksheet library arranged class-wise from Playgroup to Class 1 (ages 2 to 7). Instant digital PDF & ZIP download — English, Maths, Tracing, Phonics & Brain Games.',
  description:
    '15,000+ Printable Kids Worksheets organized cleanly from Playgroup (2–3 yrs), Nursery (3–4 yrs), LKG (4–5 yrs), UKG (5–6 yrs) to Class 1 (6–7 yrs).\n\nGive your child a calm 15-minute daily screen-free habit with ready-to-print A4 worksheets covering Alphabet Tracing, Phonics, Sight Words, Numbers, Picture Addition & Subtraction, Mazes, Patterns, Matching & Colouring.\n\nIncludes 2 FREE Bonus Packs: 2,500+ Cute Colouring Pages + 4,000+ Early Learning Mega Pack (1 PDF + 5 organised ZIP folders). Instant Google Drive / direct download after checkout.',
  category: 'Kids Learning & Printables',
  categorySlug: 'kids-learning',
  reelCount: 15000,
  stockTotal: 500,
  stockRemaining: 142,
  personalPrice: 199,
  personalOriginalPrice: 1999,
  resellerPrice: 399,
  resellerOriginalPrice: 2999,
  thumbnail: KIDS_SHEET_HERO_IMAGE,
  galleryImages: [
    KIDS_SHEET_HERO_IMAGE,
    ...KIDS_SHEET_GALLERY_SAMPLES.map((s) => s.imageUrl),
    ...KIDS_SHEET_CAROUSEL_SAMPLES.map((s) => s.imageUrl),
  ],
  tags: ['PRINTABLE PDF', '15,000+ SHEETS', 'AGES 2-7', 'NO SCREEN TIME'],
  isHot: true,
  isTrending: true,
  rating: 4.9,
  reviewCount: 3000,
  resolution: 'Print-Ready A4 PDF',
  aspectRatio: 'A4 Printable',
  format: '1 PDF, 5 ZIP',
  audioIncluded: false,
  features: [
    'Playgroup Worksheets (2–3 years)',
    'Nursery Worksheets (3–4 years)',
    'LKG Worksheets (4–5 years)',
    'UKG Worksheets (5–6 years)',
    'Class 1 Worksheets (6–7 years)',
    'English, Maths, Hindi & Drawing mixed activities',
    'FREE Bonus 1: 2,500+ Cute Colouring Pages',
    'FREE Bonus 2: 4,000+ Early Learning Mega Pack',
  ],
  faqs: [
    {
      question: 'Is this a physical book or a digital download?',
      answer:
        'Digital download only. No courier or physical book will be shipped. Payment is one-time (₹199). You download the PDF and ZIP files right after payment and print pages at home or at a local print shop whenever needed.',
    },
    {
      question: 'What is included in ₹199?',
      answer:
        'All 15,000+ printable worksheets organized class-wise from Playgroup to Class 1 (English, Maths, Hindi, Tracing, Phonics, Mazes & Drawing), plus two free bonuses: 2,500+ Cute Colouring Pages and a 4,000+ Early Learning Mega Pack.',
    },
    {
      question: 'How will I receive the worksheets after paying?',
      answer:
        'Immediately after UPI / Card payment verification, your instant download link unlocks on the confirmation screen and is also emailed to your registered email address.',
    },
  ],
};
