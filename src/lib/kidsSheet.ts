import type { BundleProduct } from '@/types';

export const KIDS_SHEET_PRODUCT_ID = 'rb-kids-sheet-15000';
export const KIDS_SHEET_BUMP_PRODUCT_ID = 'rb-kids-sheet-bump-addon';
export const KIDS_SHEET_SLUG = 'kids-sheet';
export const KIDS_SHEET_CONFIG_MARKER = '<!--KIDS_SHEET_CONFIG_JSON:';
export const KIDS_SHEET_CONFIG_END = '-->';

export const KIDS_SHEET_HERO_IMAGE =
  'https://kidskosha.in/wp-content/uploads/2026/10/Kids-Kosha-Worksheets.webp';

export interface WorksheetSampleItem {
  title: string;
  tag: string;
  imageUrl: string;
  alt: string;
}

export interface KidsSheetStepItem {
  num: string;
  title: string;
  description: string;
}

export interface KidsSheetBonusItem {
  label: string;
  badge: string;
}

export interface KidsSheetClassCard {
  grade: string;
  age: string;
  topics: string;
}

export interface KidsSheetWeekDay {
  day: string;
  topic: string;
}

export interface KidsSheetBenefitItem {
  title: string;
  description: string;
}

export interface KidsSheetFaqItem {
  q: string;
  a: string;
}

export interface KidsSheetDriveFile {
  id?: string;
  name: string;
  file_url: string;
}

export interface KidsSheetLandingConfig {
  enabled: boolean;
  title: string;
  seoTitle: string;
  seoDescription: string;
  price: number;
  regularPrice: number;
  pageUnitBadge: string;
  fileFormatBadge: string;
  topBarText: string;
  topBarBadge: string;
  heroEyebrow: string;
  heroHeadlinePrefix: string;
  heroHeadlineHighlight: string;
  heroLead: string;
  heroChips: string[];
  ctaPrimaryLabel: string;
  ctaOfferLabel: string;
  ctaFinalLabel: string;
  ctaStickyLabel: string;
  heroDigitalNotice: string;
  heroTrustLine: string;
  heroImageUrl: string;
  heroImageTopLabel: string;
  heroImageTopBadge: string;
  heroImageFooterLeft: string;
  heroImageFooterRight: string;
  ticketLeftValue: string;
  ticketLeftLabel: string;
  ticketRightValue: string;
  ticketRightLabel: string;
  carouselEyebrow: string;
  carouselHeading: string;
  carouselSubheading: string;
  carouselCtaLabel: string;
  carouselSamples: WorksheetSampleItem[];
  howItWorksEyebrow: string;
  howItWorksHeading: string;
  howItWorksSubheading: string;
  howItWorksSteps: KidsSheetStepItem[];
  galleryEyebrow: string;
  galleryHeading: string;
  gallerySubheading: string;
  galleryNotePrefix: string;
  galleryCtaLabel: string;
  gallerySamples: WorksheetSampleItem[];
  insideEyebrow: string;
  insideHeading: string;
  insideSubheading: string;
  insideItems: string[];
  insideBonuses: KidsSheetBonusItem[];
  insideTotalLabel: string;
  classesEyebrow: string;
  classesHeading: string;
  classesSubheading: string;
  classCards: KidsSheetClassCard[];
  classesCtaLabel: string;
  weekEyebrow: string;
  weekHeading: string;
  weekSubheading: string;
  weekDays: KidsSheetWeekDay[];
  weekendTitle: string;
  weekendDescription: string;
  benefitsEyebrow: string;
  benefitsHeading: string;
  benefitsSubheading: string;
  parentBenefits: KidsSheetBenefitItem[];
  offerEyebrow: string;
  offerHeading: string;
  offerDeliveryLabel: string;
  offerPaymentMethods: string;
  offerGuaranteeText: string;
  faqEyebrow: string;
  faqHeading: string;
  faqSubheading: string;
  faqs: KidsSheetFaqItem[];
  finalCtaHeading: string;
  finalCtaSubheading: string;
  supportEmail: string;
  footerBrandText: string;
  primaryDriveUrl: string;
  extraDriveFiles: KidsSheetDriveFile[];
  dedicatedMetaPixelId: string;
  bumpEnabled: boolean;
  bumpBadge: string;
  bumpTitle: string;
  bumpSubtitle: string;
  bumpPrice: number;
  bumpOriginalPrice: number;
  bumpImage: string;
  bumpDriveUrl: string;
  bumpCheckboxLabel: string;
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

export const DEFAULT_KIDS_SHEET_CONFIG: KidsSheetLandingConfig = {
  enabled: true,
  title: '15,000+ Printable Kids Worksheets Bundle (Ages 2–7 | Playgroup to Class 1)',
  seoTitle: '15,000+ Printable Kids Worksheets Bundle (Ages 2–7) | Vaultzet Store',
  seoDescription:
    'Get 15,000+ printable kids worksheets for Playgroup, Nursery, LKG, UKG & Class 1 (ages 2 to 7). Instant digital PDF & ZIP download at ₹{price} one-time. Print at home anytime.',
  price: 199,
  regularPrice: 1999,
  pageUnitBadge: '1.3 paise per worksheet',
  fileFormatBadge: '1 PDF, 5 ZIP',
  topBarText: '15,000+ Printable activity ideas for little learners',
  topBarBadge: 'Offer',
  heroEyebrow: 'Playgroup to Class 1 · Ages 2 to 7',
  heroHeadlinePrefix: '15,000+ Printable Kids Worksheets to Make',
  heroHeadlineHighlight: 'Learning Fun',
  heroLead:
    'A neat set of activity sheets for Playgroup, Nursery, LKG, UKG, and Class 1. Download in minutes, print at home, and keep your child happily busy without screens.',
  heroChips: ['Instant download', 'Print at home', 'Ages 2 to 7', 'One-time payment'],
  ctaPrimaryLabel: 'Buy Now for ₹{price}',
  ctaOfferLabel: 'Buy Now ₹{price}',
  ctaFinalLabel: 'Buy Now for ₹{price}',
  ctaStickyLabel: 'Buy Now',
  heroDigitalNotice: 'Digital download only. No physical book will be shipped.',
  heroTrustLine: 'Instant access after payment · UPI / GPay / PhonePe / Cards',
  heroImageUrl: KIDS_SHEET_HERO_IMAGE,
  heroImageTopLabel: 'Vaultzet Printable Edition',
  heroImageTopBadge: '15,000+ Pages · A4',
  heroImageFooterLeft: '1 PDF + 5 Organised ZIPs',
  heroImageFooterRight: '₹{price} One-time',
  ticketLeftValue: '3,000+ parents',
  ticketLeftLabel: 'have bought it',
  ticketRightValue: '15,000+ worksheets',
  ticketRightLabel: 'in one bundle',
  carouselEyebrow: 'REAL PAGE PREVIEWS',
  carouselHeading: 'Flip through real worksheet pages',
  carouselSubheading:
    'Swipe or click Next to see the exact printable worksheets inside your bundle.',
  carouselCtaLabel: 'Get the Bundle ₹{price}',
  carouselSamples: KIDS_SHEET_CAROUSEL_SAMPLES,
  howItWorksEyebrow: 'QUICK START',
  howItWorksHeading: 'How it works',
  howItWorksSubheading: 'Simple from start to finish. Ready in two minutes.',
  howItWorksSteps: [
    {
      num: '1',
      title: 'Pay ₹{price}',
      description: 'Click any Buy button and finish your quick UPI or card payment.',
    },
    {
      num: '2',
      title: 'Download the files',
      description: 'Your download link opens right away and arrives by email too.',
    },
    {
      num: '3',
      title: 'Print and start',
      description: 'Print the pages your child needs today, as many times as you like.',
    },
  ],
  galleryEyebrow: 'SAMPLE SHEETS',
  galleryHeading: 'Worksheets your child will enjoy',
  gallerySubheading: 'Bright, clear pages made for tiny hands and growing minds.',
  galleryNotePrefix: '+ 15,000 more worksheets, all for',
  galleryCtaLabel: 'Yes, I want all worksheets',
  gallerySamples: KIDS_SHEET_GALLERY_SAMPLES,
  insideEyebrow: 'COMPLETE BREAKDOWN',
  insideHeading: 'Everything inside your bundle',
  insideSubheading: 'Arranged class-wise and subject-wise, with two free bonus packs.',
  insideItems: [
    'Playgroup worksheets (2–3 years)',
    'Nursery worksheets (3–4 years)',
    'LKG worksheets (4–5 years)',
    'UKG worksheets (5–6 years)',
    'Class 1 worksheets (6–7 years)',
    'English, Maths, Hindi & Drawing mixed activities',
  ],
  insideBonuses: [
    { label: '2,500+ Cute Colouring Pages', badge: 'FREE' },
    { label: '4,000+ Early Learning Mega Pack', badge: 'FREE' },
  ],
  insideTotalLabel: 'All 15,000+ sheets + both bonuses',
  classesEyebrow: 'AGES 2 TO 7 COVERED',
  classesHeading: 'One bundle for every class',
  classesSubheading: 'Grows with your child from first crayon grip to Class 1.',
  classCards: [
    {
      grade: 'Playgroup',
      age: '2 – 3 Years',
      topics: 'Lines, curves, colours and picture matching',
    },
    {
      grade: 'Nursery',
      age: '3 – 4 Years',
      topics: 'A–Z, numbers 1–20, tracing and shapes',
    },
    {
      grade: 'LKG',
      age: '4 – 5 Years',
      topics: 'Phonics, sight words, counting and colouring',
    },
    {
      grade: 'UKG',
      age: '5 – 6 Years',
      topics: 'Word building, picture addition and patterns',
    },
    {
      grade: 'Class 1',
      age: '6 – 7 Years',
      topics: 'Sentences, subtraction, time and brain games',
    },
  ],
  classesCtaLabel: 'Get All Classes for ₹{price}',
  weekEyebrow: 'DAILY ROUTINE',
  weekHeading: 'A simple plan for one week',
  weekSubheading: 'Just fifteen minutes a day makes a steady, happy habit.',
  weekDays: [
    { day: 'Mon', topic: 'Alphabet tracing' },
    { day: 'Tue', topic: 'Count & write' },
    { day: 'Wed', topic: 'Maze & match' },
    { day: 'Thu', topic: 'Shapes & drawing' },
    { day: 'Fri', topic: 'Mixed revision' },
  ],
  weekendTitle: 'Sat & Sun · Funday — ',
  weekendDescription:
    "Pick your child's favourite colouring or craft sheet and sit together for ten easy minutes.",
  benefitsEyebrow: 'WHY IT WORKS',
  benefitsHeading: 'Why parents love this bundle',
  benefitsSubheading: 'Honest value without big claims.',
  parentBenefits: [
    {
      title: 'No screen time',
      description: 'Replaces phone and tablet hours with pencil, crayons and paper.',
    },
    {
      title: 'Ready for school',
      description: 'Covers the same early skills taught in Playgroup through Class 1.',
    },
    {
      title: 'Works on their own',
      description: 'Clear instructions on every page so children need minimal help.',
    },
    {
      title: 'Print anytime',
      description: 'Use it this year, next year and for younger siblings too.',
    },
  ],
  offerEyebrow: 'Complete Bundle Offer',
  offerHeading: 'Get all 15,000+ worksheets',
  offerDeliveryLabel: 'Digital download · Instant delivery',
  offerPaymentMethods: 'UPI · GPay · PhonePe · Paytm · Cards',
  offerGuaranteeText: 'Trusted by 3,000+ happy parents',
  faqEyebrow: 'CLEAR ANSWERS',
  faqHeading: 'Questions parents ask',
  faqSubheading: 'Short, honest answers before you decide.',
  faqs: [
    {
      q: 'Is this a physical book or a digital download?',
      a: 'Digital download only. No courier or physical book will be shipped. Payment is one-time (₹{price}) and you are not enrolled in any subscription. You download the PDF files right after payment and print them when you want. Some bundles are delivered as compressed ZIP files to keep large multi-category collections organised.',
    },
    {
      q: 'What is included in ₹{price}?',
      a: 'All 15,000+ printable worksheets (Playgroup to Class 1, English, Maths, Hindi, Tracing, Phonics, Brain Games and Drawing) plus two free bonuses: 2,500+ Cute Colouring Pages and a 4,000+ Early Learning Pack. No subscription, no renewal.',
    },
    {
      q: 'How will I get the files after I pay?',
      a: 'Right after your payment succeeds, you land on the download confirmation page with your Google Drive link ready immediately, and the same link is sent to your checkout email address. Click once and save the PDFs on your phone, tablet or laptop.',
    },
    {
      q: 'Are there any hidden charges or extra renewals?',
      a: 'None. You pay ₹{price} once through UPI, GPay, PhonePe, Paytm or Card. There is no recurring charge or monthly fee.',
    },
    {
      q: 'Do I need a colour printer at home?',
      a: 'No. Every page prints clearly in regular black-and-white too. You can also take a few PDFs on your phone or pen drive to any local print shop and get pages printed for ₹1–₹2 a sheet.',
    },
    {
      q: 'What age group is this meant for?',
      a: 'Children aged 2 to 7 years: Playgroup, Nursery, LKG, UKG and Class 1. You do not need to buy a fresh pack every new class as your child grows.',
    },
    {
      q: 'Can I use these for my preschool or tuition class?',
      a: 'Yes, within your own household or classroom for teaching children. Re-selling, sharing public download links or uploading our files online is not permitted.',
    },
    {
      q: 'Is my payment safe?',
      a: 'Yes. All payments run over encrypted 256-bit SSL via Cashfree Payments. UPI, GPay, PhonePe, Paytm, debit cards and netbanking are supported.',
    },
    {
      q: 'What if the email with my link does not arrive?',
      a: 'First check your Spam or Promotions folder. If it is not there, simply email us at support@vaultzet.shop with your Order ID or payment screenshot and we will send your access link right away.',
    },
    {
      q: 'Can I get a refund if I change my mind?',
      a: 'Since this is a digital download and you get instant access to all 15,000+ files as soon as payment completes, orders are generally non-refundable once downloaded. If you face any technical issue opening the files, write to support@vaultzet.shop and we will resolve it immediately. Full details are on our Refund Policy page.',
    },
    {
      q: 'How can I reach you for help?',
      a: 'Email us at support@vaultzet.shop or use our Contact Us page. We reply within 24 hours on working days.',
    },
  ],
  finalCtaHeading: 'Give your child a good daily habit.',
  finalCtaSubheading: '15,000+ worksheets ready to print, for ₹{price} once.',
  supportEmail: 'support@vaultzet.shop',
  footerBrandText: '© 2026 Vaultzet Store · Digital Learning Library',
  primaryDriveUrl: '',
  extraDriveFiles: [],
  dedicatedMetaPixelId: '',
  bumpEnabled: false,
  bumpBadge: '★ SPECIAL 1-TIME OFFER',
  bumpTitle: '1,000+ Printable Moral Stories & Phonics Readers Pack',
  bumpSubtitle:
    'Add illustrated bedtime storybooks, early phonics readers & fun brain puzzles to pair with your worksheets!',
  bumpPrice: 49,
  bumpOriginalPrice: 499,
  bumpImage: KIDS_SHEET_HERO_IMAGE,
  bumpDriveUrl: '',
  bumpCheckboxLabel: 'Yes! Add this Kids Story & Phonics Pack to my order for just ₹{bumpPrice}',
};

/**
 * Formats landing-page text dynamically with the active sale price.
 * For CTA buttons & price-carrying headings, also replaces any stale literal `₹123` amount
 * so changing the price in the Admin Panel updates every CTA automatically.
 */
export function resolveKidsSheetText(
  text: string | undefined | null,
  price: number,
  regularPrice: number,
  syncAnyRupeeAmount = false
): string {
  const formattedPrice = Math.max(1, Number(price || 199)).toLocaleString('en-IN');
  const formattedStrike = Math.max(
    Math.max(1, Number(price || 199)),
    Number(regularPrice || 1999)
  ).toLocaleString('en-IN');
  let out = String(text || '')
    .replace(/\{price\}/gi, formattedPrice)
    .replace(/\{regularPrice\}|\{strikePrice\}/gi, formattedStrike);
  if (syncAnyRupeeAmount) {
    out = out.replace(/₹\s*[\d,]+/g, `₹${formattedPrice}`);
  }
  return out;
}

/**
 * Updates literal `₹oldPrice` values across CTA labels, steps, subheadings & FAQs
 * when changing Sale Price in Admin without clobbering `{price}` tokens.
 */
export function syncKidsSheetPriceInCopy(
  config: KidsSheetLandingConfig,
  oldPrice: number,
  newPrice: number
): KidsSheetLandingConfig {
  const cleanNext = Math.max(1, Number(newPrice || 199));
  const nextFmt = cleanNext.toLocaleString('en-IN');
  const cleanPrev = Math.max(1, Number(oldPrice || 199));

  const replaceRupee = (str: string, syncAnyIfNumeric = false): string => {
    const raw = String(str || '');
    if (/\{price\}/i.test(raw)) return raw;
    if (syncAnyIfNumeric) {
      return raw.replace(/₹\s*[\d,]+/g, `₹${nextFmt}`);
    }
    const prevVariants = Array.from(
      new Set([String(cleanPrev), cleanPrev.toLocaleString('en-IN')])
    );
    let updated = raw;
    for (const p of prevVariants) {
      const re = new RegExp(`₹\\s*${p.replace(/,/g, ',?')}(?!\\d)`, 'g');
      updated = updated.replace(re, `₹${nextFmt}`);
    }
    return updated;
  };

  return {
    ...config,
    price: cleanNext,
    seoDescription: replaceRupee(config.seoDescription),
    ctaPrimaryLabel: replaceRupee(config.ctaPrimaryLabel, true),
    ctaOfferLabel: replaceRupee(config.ctaOfferLabel, true),
    ctaFinalLabel: replaceRupee(config.ctaFinalLabel, true),
    ctaStickyLabel: replaceRupee(config.ctaStickyLabel, true),
    heroImageFooterRight: replaceRupee(config.heroImageFooterRight, true),
    carouselCtaLabel: replaceRupee(config.carouselCtaLabel, true),
    classesCtaLabel: replaceRupee(config.classesCtaLabel, true),
    finalCtaSubheading: replaceRupee(config.finalCtaSubheading, true),
    howItWorksSteps: (config.howItWorksSteps || []).map((s, idx) =>
      idx === 0 ? { ...s, title: replaceRupee(s.title, true) } : s
    ),
    faqs: (config.faqs || []).map((f) => ({
      q: replaceRupee(f.q),
      a: replaceRupee(f.a),
    })),
  };
}

export function isKidsSheetIdentifier(value?: string | null): boolean {
  if (!value) return false;
  const clean = String(value).trim().toLowerCase();
  return (
    clean === KIDS_SHEET_PRODUCT_ID ||
    clean === KIDS_SHEET_BUMP_PRODUCT_ID ||
    clean === KIDS_SHEET_SLUG ||
    clean === '15000-kids-worksheet-bundle' ||
    clean.includes('kids-sheet') ||
    clean.includes('kids worksheet')
  );
}

export function serializeKidsSheetConfig(config: KidsSheetLandingConfig): string {
  const payload = {
    seoTitle: config.seoTitle,
    seoDescription: config.seoDescription,
    pageUnitBadge: config.pageUnitBadge,
    fileFormatBadge: config.fileFormatBadge,
    topBarText: config.topBarText,
    topBarBadge: config.topBarBadge,
    heroEyebrow: config.heroEyebrow,
    heroHeadlinePrefix: config.heroHeadlinePrefix,
    heroHeadlineHighlight: config.heroHeadlineHighlight,
    heroLead: config.heroLead,
    heroChips: config.heroChips,
    ctaPrimaryLabel: config.ctaPrimaryLabel,
    ctaOfferLabel: config.ctaOfferLabel,
    ctaFinalLabel: config.ctaFinalLabel,
    ctaStickyLabel: config.ctaStickyLabel,
    heroDigitalNotice: config.heroDigitalNotice,
    heroTrustLine: config.heroTrustLine,
    heroImageTopLabel: config.heroImageTopLabel,
    heroImageTopBadge: config.heroImageTopBadge,
    heroImageFooterLeft: config.heroImageFooterLeft,
    heroImageFooterRight: config.heroImageFooterRight,
    ticketLeftValue: config.ticketLeftValue,
    ticketLeftLabel: config.ticketLeftLabel,
    ticketRightValue: config.ticketRightValue,
    ticketRightLabel: config.ticketRightLabel,
    carouselEyebrow: config.carouselEyebrow,
    carouselHeading: config.carouselHeading,
    carouselSubheading: config.carouselSubheading,
    carouselCtaLabel: config.carouselCtaLabel,
    carouselSamples: config.carouselSamples,
    howItWorksEyebrow: config.howItWorksEyebrow,
    howItWorksHeading: config.howItWorksHeading,
    howItWorksSubheading: config.howItWorksSubheading,
    howItWorksSteps: config.howItWorksSteps,
    galleryEyebrow: config.galleryEyebrow,
    galleryHeading: config.galleryHeading,
    gallerySubheading: config.gallerySubheading,
    galleryNotePrefix: config.galleryNotePrefix,
    galleryCtaLabel: config.galleryCtaLabel,
    gallerySamples: config.gallerySamples,
    insideEyebrow: config.insideEyebrow,
    insideHeading: config.insideHeading,
    insideSubheading: config.insideSubheading,
    insideBonuses: config.insideBonuses,
    insideTotalLabel: config.insideTotalLabel,
    classesEyebrow: config.classesEyebrow,
    classesHeading: config.classesHeading,
    classesSubheading: config.classesSubheading,
    classCards: config.classCards,
    classesCtaLabel: config.classesCtaLabel,
    weekEyebrow: config.weekEyebrow,
    weekHeading: config.weekHeading,
    weekSubheading: config.weekSubheading,
    weekDays: config.weekDays,
    weekendTitle: config.weekendTitle,
    weekendDescription: config.weekendDescription,
    benefitsEyebrow: config.benefitsEyebrow,
    benefitsHeading: config.benefitsHeading,
    benefitsSubheading: config.benefitsSubheading,
    parentBenefits: config.parentBenefits,
    offerEyebrow: config.offerEyebrow,
    offerHeading: config.offerHeading,
    offerDeliveryLabel: config.offerDeliveryLabel,
    offerPaymentMethods: config.offerPaymentMethods,
    offerGuaranteeText: config.offerGuaranteeText,
    faqEyebrow: config.faqEyebrow,
    faqHeading: config.faqHeading,
    faqSubheading: config.faqSubheading,
    finalCtaHeading: config.finalCtaHeading,
    finalCtaSubheading: config.finalCtaSubheading,
    supportEmail: config.supportEmail,
    footerBrandText: config.footerBrandText,
    dedicatedMetaPixelId: config.dedicatedMetaPixelId,
    bumpEnabled: Boolean(config.bumpEnabled),
    bumpBadge: config.bumpBadge,
    bumpTitle: config.bumpTitle,
    bumpSubtitle: config.bumpSubtitle,
    bumpPrice: Math.max(1, Number(config.bumpPrice || 49)),
    bumpOriginalPrice: Math.max(
      Math.max(1, Number(config.bumpPrice || 49)),
      Number(config.bumpOriginalPrice || 499)
    ),
    bumpImage: config.bumpImage,
    bumpDriveUrl: config.bumpDriveUrl,
    bumpCheckboxLabel: config.bumpCheckboxLabel,
  };
  return `${KIDS_SHEET_CONFIG_MARKER}${JSON.stringify(payload)}${KIDS_SHEET_CONFIG_END}`.slice(
    0,
    19800
  );
}

export function parseKidsSheetConfigFromDoc(
  mainDoc?: Record<string, any> | null
): KidsSheetLandingConfig {
  const base: KidsSheetLandingConfig = {
    ...DEFAULT_KIDS_SHEET_CONFIG,
    heroChips: [...DEFAULT_KIDS_SHEET_CONFIG.heroChips],
    carouselSamples: DEFAULT_KIDS_SHEET_CONFIG.carouselSamples.map((s) => ({ ...s })),
    howItWorksSteps: DEFAULT_KIDS_SHEET_CONFIG.howItWorksSteps.map((s) => ({ ...s })),
    gallerySamples: DEFAULT_KIDS_SHEET_CONFIG.gallerySamples.map((s) => ({ ...s })),
    insideItems: [...DEFAULT_KIDS_SHEET_CONFIG.insideItems],
    insideBonuses: DEFAULT_KIDS_SHEET_CONFIG.insideBonuses.map((b) => ({ ...b })),
    classCards: DEFAULT_KIDS_SHEET_CONFIG.classCards.map((c) => ({ ...c })),
    weekDays: DEFAULT_KIDS_SHEET_CONFIG.weekDays.map((w) => ({ ...w })),
    parentBenefits: DEFAULT_KIDS_SHEET_CONFIG.parentBenefits.map((b) => ({ ...b })),
    faqs: DEFAULT_KIDS_SHEET_CONFIG.faqs.map((f) => ({ ...f })),
    extraDriveFiles: [],
  };

  if (!mainDoc) return base;

  let parsedDesc: Record<string, any> = {};
  const rawDesc = String(mainDoc.description || '');
  if (rawDesc.startsWith(KIDS_SHEET_CONFIG_MARKER)) {
    const endIdx = rawDesc.lastIndexOf(KIDS_SHEET_CONFIG_END);
    const jsonStr =
      endIdx > KIDS_SHEET_CONFIG_MARKER.length
        ? rawDesc.slice(KIDS_SHEET_CONFIG_MARKER.length, endIdx)
        : rawDesc.slice(KIDS_SHEET_CONFIG_MARKER.length);
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed && typeof parsed === 'object') {
        parsedDesc = parsed;
      }
    } catch {
      // Fall back cleanly to defaults
    }
  }

  const rawFiles: any[] = Array.isArray(mainDoc.files) ? mainDoc.files : [];
  const cleanFiles: KidsSheetDriveFile[] = rawFiles
    .filter((f) => f && String(f.file_url || f.url || '').trim())
    .map((f, idx) => ({
      id: f.id ? String(f.id) : `kids-file-${idx + 1}`,
      name: String(f.name || `Worksheet File ${idx + 1}`),
      file_url: String(f.file_url || f.url).trim(),
    }));

  const primaryDriveUrl = String(
    cleanFiles[0]?.file_url ||
      mainDoc.google_drive_link ||
      mainDoc.googleDriveLink ||
      base.primaryDriveUrl
  ).trim();

  const extraDriveFiles = cleanFiles.slice(1);

  const rawFaqs: any[] = Array.isArray(mainDoc.faqs) ? mainDoc.faqs : [];
  const parsedFaqs: KidsSheetFaqItem[] =
    rawFaqs.length > 0
      ? rawFaqs
          .map((f) => ({
            q: String(f?.question ?? f?.q ?? '').trim(),
            a: String(f?.answer ?? f?.a ?? '').trim(),
          }))
          .filter((f) => f.q && f.a)
      : base.faqs;

  const insideItems =
    Array.isArray(mainDoc.features) && mainDoc.features.length > 0
      ? mainDoc.features.map(String)
      : base.insideItems;

  return {
    ...base,
    ...parsedDesc,
    enabled: mainDoc.stock_status ? mainDoc.stock_status !== 'outofstock' : base.enabled,
    title: String(mainDoc.name || mainDoc.title || base.title).trim(),
    price: Number(mainDoc.price ?? mainDoc.personalPrice ?? base.price),
    regularPrice: Number(
      mainDoc.regular_price ?? mainDoc.personalOriginalPrice ?? base.regularPrice
    ),
    fileFormatBadge: String(parsedDesc.fileFormatBadge || mainDoc.format || base.fileFormatBadge),
    heroImageUrl: String(
      mainDoc.featured_image || mainDoc.thumbnail || base.heroImageUrl
    ).trim(),
    insideItems,
    faqs: parsedFaqs.length > 0 ? parsedFaqs : base.faqs,
    primaryDriveUrl,
    extraDriveFiles,
    carouselSamples:
      Array.isArray(parsedDesc.carouselSamples) && parsedDesc.carouselSamples.length > 0
        ? parsedDesc.carouselSamples
        : base.carouselSamples,
    gallerySamples:
      Array.isArray(parsedDesc.gallerySamples) && parsedDesc.gallerySamples.length > 0
        ? parsedDesc.gallerySamples
        : base.gallerySamples,
    howItWorksSteps:
      Array.isArray(parsedDesc.howItWorksSteps) && parsedDesc.howItWorksSteps.length > 0
        ? parsedDesc.howItWorksSteps
        : base.howItWorksSteps,
    insideBonuses:
      Array.isArray(parsedDesc.insideBonuses) && parsedDesc.insideBonuses.length > 0
        ? parsedDesc.insideBonuses
        : base.insideBonuses,
    classCards:
      Array.isArray(parsedDesc.classCards) && parsedDesc.classCards.length > 0
        ? parsedDesc.classCards
        : base.classCards,
    weekDays:
      Array.isArray(parsedDesc.weekDays) && parsedDesc.weekDays.length > 0
        ? parsedDesc.weekDays
        : base.weekDays,
    parentBenefits:
      Array.isArray(parsedDesc.parentBenefits) && parsedDesc.parentBenefits.length > 0
        ? parsedDesc.parentBenefits
        : base.parentBenefits,
    heroChips:
      Array.isArray(parsedDesc.heroChips) && parsedDesc.heroChips.length > 0
        ? parsedDesc.heroChips.map(String)
        : base.heroChips,
    dedicatedMetaPixelId: String(parsedDesc.dedicatedMetaPixelId || '').replace(/\D/g, ''),
    bumpEnabled: Boolean(parsedDesc.bumpEnabled ?? base.bumpEnabled),
    bumpBadge: String(parsedDesc.bumpBadge || base.bumpBadge),
    bumpTitle: String(parsedDesc.bumpTitle || base.bumpTitle),
    bumpSubtitle: String(parsedDesc.bumpSubtitle || base.bumpSubtitle),
    bumpPrice: Math.max(1, Number(parsedDesc.bumpPrice ?? base.bumpPrice)),
    bumpOriginalPrice: Math.max(
      Math.max(1, Number(parsedDesc.bumpPrice ?? base.bumpPrice)),
      Number(parsedDesc.bumpOriginalPrice ?? base.bumpOriginalPrice)
    ),
    bumpImage: String(parsedDesc.bumpImage || base.bumpImage),
    bumpDriveUrl: String(parsedDesc.bumpDriveUrl || base.bumpDriveUrl).trim(),
    bumpCheckboxLabel: String(parsedDesc.bumpCheckboxLabel || base.bumpCheckboxLabel),
  };
}

export function buildKidsSheetProductPayload(config: KidsSheetLandingConfig) {
  const cleanPrice = Math.max(1, Number(config.price || 199));
  const cleanRegPrice = Math.max(cleanPrice, Number(config.regularPrice || 1999));

  const primaryDriveUrl = String(config.primaryDriveUrl || '').trim();
  const extraFiles = Array.isArray(config.extraDriveFiles)
    ? config.extraDriveFiles.filter((f) => f && String(f.file_url || '').trim())
    : [];

  const files: KidsSheetDriveFile[] = [];
  if (primaryDriveUrl) {
    files.push({
      id: 'kids-sheet-main-pack',
      name: '📚 15,000+ Printable Kids Worksheets Bundle (Google Drive)',
      file_url: primaryDriveUrl,
    });
  }
  extraFiles.forEach((f, idx) => {
    files.push({
      id: f.id || `kids-sheet-extra-${idx + 1}`,
      name: String(f.name || `Bonus / Pack #${idx + 1}`).slice(0, 200),
      file_url: String(f.file_url).trim().slice(0, 990),
    });
  });

  const galleryImages = [
    config.heroImageUrl,
    ...config.gallerySamples.map((s) => s.imageUrl),
    ...config.carouselSamples.map((s) => s.imageUrl),
  ]
    .filter((u) => typeof u === 'string' && u.trim())
    .slice(0, 50);

  return {
    id: KIDS_SHEET_PRODUCT_ID,
    slug: KIDS_SHEET_SLUG,
    name: String(config.title || DEFAULT_KIDS_SHEET_CONFIG.title).slice(0, 240),
    price: cleanPrice,
    regular_price: cleanRegPrice,
    sale_price: cleanPrice,
    reseller_price: cleanPrice,
    reseller_regular_price: cleanRegPrice,
    status: 'publish',
    stock_status: config.enabled ? 'instock' : 'outofstock',
    categories: ['Kids Learning & Printables'],
    reel_count: 15000,
    format: String(config.fileFormatBadge || '1 PDF, 5 ZIP').slice(0, 95),
    resolution: 'Print-Ready A4 PDF',
    featured_image: String(config.heroImageUrl || KIDS_SHEET_HERO_IMAGE).slice(0, 990),
    gallery_images: galleryImages,
    google_drive_link: primaryDriveUrl.slice(0, 990),
    googleDriveLink: primaryDriveUrl.slice(0, 990),
    short_description: String(config.heroLead || DEFAULT_KIDS_SHEET_CONFIG.heroLead).slice(0, 4900),
    description: serializeKidsSheetConfig({
      ...config,
      price: cleanPrice,
      regularPrice: cleanRegPrice,
      primaryDriveUrl,
      extraDriveFiles: extraFiles,
    }),
    features: config.insideItems.slice(0, 50),
    faqs: config.faqs.slice(0, 50).map((f) => ({
      question: String(f.q || '').trim(),
      answer: String(f.a || '').trim(),
    })),
    downloadable: true,
    is_hot: true,
    is_trending: true,
    rating: 4.9,
    review_count: 3000,
    tags: ['PRINTABLE PDF', '15,000+ SHEETS', 'AGES 2-7', 'NO SCREEN TIME'],
    files: files.slice(0, 50),
  };
}

export function buildKidsSheetDriveFiles(config: KidsSheetLandingConfig) {
  const result: Array<{ id?: string; name: string; file_url: string }> = [];
  if (config.primaryDriveUrl && config.primaryDriveUrl.trim()) {
    result.push({
      id: 'kids-sheet-main-pack',
      name: '📚 15,000+ Printable Kids Worksheets Bundle (Google Drive)',
      file_url: config.primaryDriveUrl.trim(),
    });
  }
  for (const extra of config.extraDriveFiles || []) {
    if (extra?.file_url?.trim()) {
      result.push({
        id: extra.id || undefined,
        name: extra.name || 'Kids Worksheets Bonus Pack',
        file_url: extra.file_url.trim(),
      });
    }
  }
  return result;
}

const KIDS_SHEET_CLIENT_CACHE_KEY = 'vaultzet_kids_sheet_cfg_v1';

export function cacheKidsSheetLandingConfig(config: KidsSheetLandingConfig): void {
  if (typeof window === 'undefined' || !config) return;
  try {
    const serialized = JSON.stringify(config);
    sessionStorage.setItem(KIDS_SHEET_CLIENT_CACHE_KEY, serialized);
    localStorage.setItem(KIDS_SHEET_CLIENT_CACHE_KEY, serialized);
  } catch {}
}

export function getCachedKidsSheetLandingConfig(): KidsSheetLandingConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      sessionStorage.getItem(KIDS_SHEET_CLIENT_CACHE_KEY) ||
      localStorage.getItem(KIDS_SHEET_CLIENT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.title) {
      return { ...DEFAULT_KIDS_SHEET_CONFIG, ...parsed };
    }
  } catch {}
  return null;
}

export async function fetchKidsSheetLandingConfig(): Promise<KidsSheetLandingConfig> {
  try {
    const [{ getFirebaseDb }, { doc, getDoc }] = await Promise.all([
      import('@/lib/firebase'),
      import('firebase/firestore'),
    ]);
    const db = getFirebaseDb();
    if (!db) return getCachedKidsSheetLandingConfig() || DEFAULT_KIDS_SHEET_CONFIG;

    let snap = await getDoc(doc(db, 'products', KIDS_SHEET_PRODUCT_ID)).catch(() => null);
    if (!snap || !snap.exists()) {
      snap = await getDoc(doc(db, 'products', KIDS_SHEET_SLUG)).catch(() => null);
    }
    const data = snap && snap.exists() ? snap.data() : null;
    if (!data || data.is_deleted || data.status === 'trash') {
      return DEFAULT_KIDS_SHEET_CONFIG;
    }
    const parsed = parseKidsSheetConfigFromDoc(data);
    cacheKidsSheetLandingConfig(parsed);
    return parsed;
  } catch (err) {
    console.warn('Error fetching Kids Sheet landing config:', err);
    return getCachedKidsSheetLandingConfig() || DEFAULT_KIDS_SHEET_CONFIG;
  }
}

export function toKidsSheetBundleProduct(config: KidsSheetLandingConfig): BundleProduct {
  const cleanPrice = Math.max(1, Number(config.price || 199));
  const cleanOriginal = Math.max(cleanPrice, Number(config.regularPrice || 1999));

  return {
    id: KIDS_SHEET_PRODUCT_ID,
    slug: KIDS_SHEET_SLUG,
    aliases: ['15000-kids-worksheet', 'kids-worksheet', 'kids-worksheets-bundle'],
    title: config.title || DEFAULT_KIDS_SHEET_CONFIG.title,
    shortDescription: config.heroLead || DEFAULT_KIDS_SHEET_CONFIG.heroLead,
    description: `${config.heroLead}\n\n${config.insideItems.join('\n')}`,
    category: 'Kids Learning & Printables',
    categorySlug: 'kids-learning',
    reelCount: 15000,
    stockTotal: 500,
    stockRemaining: 142,
    personalPrice: cleanPrice,
    personalOriginalPrice: cleanOriginal,
    resellerPrice: cleanPrice,
    resellerOriginalPrice: cleanOriginal,
    thumbnail: config.heroImageUrl || KIDS_SHEET_HERO_IMAGE,
    galleryImages: [
      config.heroImageUrl || KIDS_SHEET_HERO_IMAGE,
      ...config.gallerySamples.map((s) => s.imageUrl),
      ...config.carouselSamples.map((s) => s.imageUrl),
    ].filter(Boolean),
    tags: ['PRINTABLE PDF', '15,000+ SHEETS', 'AGES 2-7', 'NO SCREEN TIME'],
    isHot: true,
    isTrending: true,
    rating: 4.9,
    reviewCount: 3000,
    resolution: 'Print-Ready A4 PDF',
    aspectRatio: 'A4 Printable',
    format: config.fileFormatBadge || '1 PDF, 5 ZIP',
    audioIncluded: false,
    googleDriveLink: config.primaryDriveUrl || undefined,
    files: buildKidsSheetDriveFiles(config),
    features: [...config.insideItems, ...config.insideBonuses.map((b) => `${b.badge}: ${b.label}`)],
    faqs: config.faqs.map((f) => ({ question: f.q, answer: f.a })),
  };
}

export function toKidsSheetBumpOrderItem(config: KidsSheetLandingConfig) {
  const cleanPrice = Math.max(1, Number(config.bumpPrice || 49));
  const cleanOriginal = Math.max(cleanPrice, Number(config.bumpOriginalPrice || 499));
  const discountPercentage =
    cleanOriginal > cleanPrice
      ? Math.round(((cleanOriginal - cleanPrice) / cleanOriginal) * 100)
      : 0;

  return {
    id: KIDS_SHEET_BUMP_PRODUCT_ID,
    slug: KIDS_SHEET_BUMP_PRODUCT_ID,
    title: config.bumpTitle || DEFAULT_KIDS_SHEET_CONFIG.bumpTitle,
    subtitle: config.bumpSubtitle || DEFAULT_KIDS_SHEET_CONFIG.bumpSubtitle,
    originalPrice: cleanOriginal,
    discountPrice: cleanPrice,
    discountPercentage,
    thumbnail: config.bumpImage || config.heroImageUrl || KIDS_SHEET_HERO_IMAGE,
    reelCount: 1000,
  };
}

export const KIDS_SHEET_PRODUCT: BundleProduct = toKidsSheetBundleProduct(DEFAULT_KIDS_SHEET_CONFIG);
