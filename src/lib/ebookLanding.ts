import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

export const EBOOK_PRODUCT_ID = 'ebook-100-non-negotiable-rules';
export const EBOOK_BUMP_PRODUCT_ID = 'ebook-100-non-negotiable-rules-bump';
export const EBOOK_CONFIG_MARKER = '/*VZEBOOK_V1*/';

export interface EbookPillar {
  number: string;
  title: string;
  hindiTag: string;
  description: string;
}

export interface EbookSampleRule {
  ruleNumber: number;
  titleEn: string;
  titleHi: string;
  excerptEn: string;
  excerptHi: string;
}

export interface EbookTestimonial {
  name: string;
  city: string;
  role: string;
  quote: string;
}

export interface EbookFaq {
  question: string;
  answer: string;
}

export interface EbookLandingConfig {
  enabled: boolean;
  title: string;
  hindiTitle: string;
  eyebrowBadge: string;
  heroHeadline: string;
  heroSubheadline: string;
  ctaPrimaryLabel: string;
  ctaStickyLabel: string;
  price: number;
  regularPrice: number;
  featuredImage: string;
  galleryImages: string[];
  hindiPdfUrl: string;
  englishPdfUrl: string;
  audiobookUrl: string;
  totalSizeLabel: string;
  timerMinutes: number;
  socialProofCount: string;
  ratingValue: string;
  heroBullets: string[];
  pillars: EbookPillar[];
  audienceList: string[];
  sampleRules: EbookSampleRule[];
  testimonials: EbookTestimonial[];
  faqs: EbookFaq[];
  bumpEnabled: boolean;
  bumpBadge: string;
  bumpTitle: string;
  bumpSubtitle: string;
  bumpPrice: number;
  bumpRegularPrice: number;
  bumpImage: string;
  bumpDriveLink: string;
  bumpBullets: string[];
  supportWhatsapp: string;
  supportEmail: string;
}

export const DEFAULT_EBOOK_LANDING_CONFIG: EbookLandingConfig = {
  enabled: true,
  title: '100 Non-Negotiable Rules For Men (Hindi & English)',
  hindiTitle: 'पुरुषों के लिए 100 अटल नियम',
  eyebrowBadge: '3-IN-1 EDITION · HINDI PDF + ENGLISH PDF + MP3 AUDIOBOOK',
  heroHeadline: 'Build an Unshakeable Mindset. Develop Discipline. Become a Stronger Man.',
  heroSubheadline:
    'Sirf motivational quotes nahi — ek practical daily rulebook jo aapko discipline, self-respect, emotional control, aur career focus develop karne ka exact roadmap deti hai. Read in Hindi, read in English, or listen to the full MP3 Audiobook.',
  ctaPrimaryLabel: 'Get Instant 3-in-1 Access',
  ctaStickyLabel: 'Buy Now — Instant Access',
  price: 199,
  regularPrice: 999,
  featuredImage: '',
  galleryImages: [],
  hindiPdfUrl: 'https://drive.google.com/drive/folders/100-rules-hindi-pdf-vaultzet',
  englishPdfUrl: 'https://drive.google.com/drive/folders/100-rules-english-pdf-vaultzet',
  audiobookUrl: 'https://drive.google.com/drive/folders/100-rules-audiobook-mp3-vaultzet',
  totalSizeLabel: '3 Digital Formats · 6.30 MB Instant Download',
  timerMinutes: 15,
  socialProofCount: '4,850+ Indian Readers',
  ratingValue: '4.9',
  heroBullets: [
    'Hindi Book (PDF) — Apni bhasha mein crisp aur practical concepts',
    'English Book (PDF) — Clean modern edition for fast daily revision',
    'Full Audiobook (MP3) — Gym, travel ya walk ke dauran sunte hue seekhein',
    'Instant Google Drive Delivery — Payment ke turant baad screen & Gmail par',
  ],
  pillars: [
    {
      number: '01',
      title: 'Discipline & Self-Control',
      hindiTag: 'आत्म-अनुशासन',
      description: 'Apni daily habits ko overhaul karein, procrastination khatam karein aur time ka 100% control lein.',
    },
    {
      number: '02',
      title: 'Strong Unshakeable Mindset',
      hindiTag: 'मज़बूत मानसिकता',
      description: 'Mushkil halat aur failures ka saamna bina ghabraye confidence aur clarity ke saath karein.',
    },
    {
      number: '03',
      title: 'Self-Respect & Boundaries',
      hindiTag: 'आत्म-सम्मान',
      description: 'Apni true value pehchanein, clear personal boundaries set karein aur logon se automatic respect payein.',
    },
    {
      number: '04',
      title: 'Success & Goal Execution',
      hindiTag: 'लक्ष्य और सफलता',
      description: 'Sirf plan banana band karein — daily consistent execution system build karke apne goals hit karein.',
    },
    {
      number: '05',
      title: 'Health, Energy & Fitness',
      hindiTag: 'स्वास्थ्य और ऊर्जा',
      description: 'Apne physical stamina aur mental focus ko non-negotiable priority banane ke practical niyam.',
    },
    {
      number: '06',
      title: 'Communication & Maturity',
      hindiTag: 'रिश्ते और संवाद',
      description: 'Emotions par kaabu rakhein, high-value communication seekhein aur har rishte mein maturity dikhayein.',
    },
    {
      number: '07',
      title: 'Career & Financial Growth',
      hindiTag: 'करियर और ग्रोथ',
      description: 'Sharp decision-making aur skill compounding se apne career aur income level ko next tier par le jayein.',
    },
  ],
  audienceList: [
    'Young men jo life mein average mindset chhod kar kuch bada achieve karna chahte hain',
    'Jo apni bad habits aur distraction ko replace karke rock-solid disciplined banna chahte hain',
    'Jo apna silent confidence, body language aur personality upgrade karna chahte hain',
    'Jo career, business aur personal wealth growth ke liye sharp focus build karna chahte hain',
    'Jo excuses band karke apni life aur responsibilities ka 100% charge lena chahte hain',
  ],
  sampleRules: [
    {
      ruleNumber: 1,
      titleEn: 'Never Negotiate With Your Morning Alarm',
      titleHi: 'Apne Morning Alarm Se Kabhi Samjhauta Na Karein',
      excerptEn:
        'Your first victory or defeat happens in the first five minutes of waking up. Keeping the promise you made to yourself the night before builds the foundation of unbreakable self-trust.',
      excerptHi:
        'Aapki din ki pehli jeet ya haar uthne ke pehle 5 minute mein tay hoti hai. Jo vaada aapne khud se raat ko kiya, subah use nibhana hi atoot self-confidence ki neev rakhta hai.',
    },
    {
      ruleNumber: 14,
      titleEn: 'Control Your Reaction, Control The Room',
      titleHi: 'Apne Reaction Par Kaabu Rakhein, Har Situation Aapki Hogi',
      excerptEn:
        'A man easily provoked is easily controlled. Pause three seconds before speaking under pressure—calm precision always commands more authority than loud anger.',
      excerptHi:
        'Jo insaan chhoti baaton par jaldi bhadak jata hai, use koi bhi control kar sakta hai. Pressure mein bolne se pehle 3 second rukein—shant aur sateek jawab hamesha zyada asardaar hota hai.',
    },
    {
      ruleNumber: 37,
      titleEn: 'Protect Your Attention Like Hard Currency',
      titleHi: 'Apne Dhyan (Attention) Ko Paise Ki Tarah Surakshit Rakhein',
      excerptEn:
        'Every minute spent scrolling mindless feeds steals compounding energy from your craft, physique, and bank account. Audit your inputs ruthlessly every Sunday.',
      excerptHi:
        'Befizool scrolling mein bitaya har minute aapke career, sehat aur kamai se energy churata hai. Har hafte check karein ki aapka dimaag kya consume kar raha hai.',
    },
    {
      ruleNumber: 72,
      titleEn: 'Keep Promises Made In Private',
      titleHi: 'Akele Mein Khud Se Kiye Vaade Poore Karein',
      excerptEn:
        'Discipline is not what people applaud on social media; it is doing the boring, essential work when nobody is watching and nobody claps.',
      excerptHi:
        'Asli discipline woh nahi jiske liye log taali bajayein; asli discipline woh kaam poora karna hai jab koi aapko dekh na raha ho.',
    },
  ],
  testimonials: [
    {
      name: 'Rohan Deshmukh',
      city: 'Pune',
      role: 'Software Engineer',
      quote:
        'No fluff, straight to the point rules. Having both Hindi and English PDFs made it super easy to revise, and I listen to the MP3 audiobook during my metro commute.',
    },
    {
      name: 'Arjun Verma',
      city: 'Jaipur',
      role: 'Founder & Freelancer',
      quote:
        'Rule #14 and Rule #37 alone changed how I handle client calls and morning routine. Paid via UPI and got the Google Drive folder on my Gmail in 10 seconds.',
    },
    {
      name: 'Kabir Malhotra',
      city: 'Chandigarh',
      role: 'MBA Student',
      quote:
        'Clean reading layout, zero boring theory. Every rule feels like a practical reminder from an elder mentor. Totally worth more than ₹199.',
    },
  ],
  faqs: [
    {
      question: 'Payment karne ke baad Book & Audiobook kaise milegi?',
      answer:
        'Cashfree UPI / Card payment complete hote hi aapke screen par Instant Google Drive Download link khul jayega, aur saath hi teeno files (Hindi PDF, English PDF, aur MP3 Audiobook) aapke Email aur WhatsApp par bhi bhej di jayengi.',
    },
    {
      question: 'Kya isme Hindi aur English dono languages milti hain?',
      answer:
        'Haan! Aapko ek hi payment mein Hindi Edition PDF, English Edition PDF, aur Full MP3 Audiobook teeno cheezein milti hain.',
    },
    {
      question: 'Kya main ise apne phone mein lifetime rakh sakta hoon?',
      answer:
        'Bilkul. Ek baar download karne ke baad PDFs aur MP3 files aapke device aur Google Drive mein lifetime ke liye save rehti hain — koi monthly subscription nahi hai.',
    },
    {
      question: 'Agar link khulne mein koi dikkat aaye toh support milega?',
      answer:
        '100%. Order confirmation ke baad aapko hamari WhatsApp aur Email support milti hai, aur aap My Orders portal se bhi apni files dubara access kar sakte hain.',
    },
  ],
  bumpEnabled: true,
  bumpBadge: 'ONE-TIME OFFER · 3,000+ EBOOKS VAULT',
  bumpTitle: '3,000+ Self-Improvement, Business & Wealth eBooks Library (Lifetime)',
  bumpSubtitle:
    'Add 3,000+ categorized eBooks & Private Readers Community updates across Mindset, Money, Business & Productivity — lifetime access for a single payment.',
  bumpPrice: 499,
  bumpRegularPrice: 999,
  bumpImage: '',
  bumpDriveLink: 'https://drive.google.com/drive/folders/vaultzet-3000-ebooks-library',
  bumpBullets: [
    'Self-Improvement, Discipline & Personal Growth Collection',
    'Business, Entrepreneurship, Money & Investing Bestsellers',
    'Lifetime Updates & Curated Readers Community Access',
  ],
  supportWhatsapp: '917895317940',
  supportEmail: 'support@vaultzet.shop',
};

export function isEbookProductIdentifier(raw: string | undefined | null): boolean {
  const clean = String(raw || '').trim().toLowerCase();
  return (
    clean === EBOOK_PRODUCT_ID ||
    clean === EBOOK_BUMP_PRODUCT_ID ||
    clean === `rb-${EBOOK_PRODUCT_ID}` ||
    clean === `rb-${EBOOK_BUMP_PRODUCT_ID}`
  );
}

export function serializeEbookConfigDescription(config: EbookLandingConfig): string {
  const payload = {
    hindiTitle: config.hindiTitle,
    eyebrowBadge: config.eyebrowBadge,
    heroHeadline: config.heroHeadline,
    heroSubheadline: config.heroSubheadline,
    ctaPrimaryLabel: config.ctaPrimaryLabel,
    ctaStickyLabel: config.ctaStickyLabel,
    totalSizeLabel: config.totalSizeLabel,
    timerMinutes: Number(config.timerMinutes || 15),
    socialProofCount: config.socialProofCount,
    ratingValue: config.ratingValue,
    heroBullets: config.heroBullets,
    pillars: config.pillars,
    audienceList: config.audienceList,
    sampleRules: config.sampleRules,
    testimonials: config.testimonials,
    bumpEnabled: config.bumpEnabled,
    bumpBadge: config.bumpBadge,
    bumpTitle: config.bumpTitle,
    bumpSubtitle: config.bumpSubtitle,
    bumpPrice: Number(config.bumpPrice || 499),
    bumpRegularPrice: Number(config.bumpRegularPrice || 999),
    bumpImage: config.bumpImage,
    bumpDriveLink: config.bumpDriveLink,
    bumpBullets: config.bumpBullets,
    supportWhatsapp: config.supportWhatsapp,
    supportEmail: config.supportEmail,
  };
  const encoded = `${EBOOK_CONFIG_MARKER}${JSON.stringify(payload)}`;
  return encoded.slice(0, 19800);
}

export function parseEbookLandingFromDocs(
  mainDoc: Record<string, any> | null | undefined,
  bumpDoc?: Record<string, any> | null | undefined
): EbookLandingConfig {
  const base = { ...DEFAULT_EBOOK_LANDING_CONFIG };
  if (!mainDoc && !bumpDoc) return base;

  let parsedDesc: Record<string, any> = {};
  const rawDesc = String(mainDoc?.description || '');
  if (rawDesc.startsWith(EBOOK_CONFIG_MARKER)) {
    try {
      const jsonStr = rawDesc.slice(EBOOK_CONFIG_MARKER.length);
      const parsed = JSON.parse(jsonStr);
      if (parsed && typeof parsed === 'object') {
        parsedDesc = parsed;
      }
    } catch {
      // Fallback safely to defaults if malformed
    }
  }

  const files = Array.isArray(mainDoc?.files) ? mainDoc.files : [];
  const fileHindi =
    files.find((f: any) => String(f?.id || '').includes('hindi') || /hindi/i.test(String(f?.name || '')))?.file_url ||
    files[0]?.file_url;
  const fileEnglish =
    files.find((f: any) => String(f?.id || '').includes('english') || /english/i.test(String(f?.name || '')))?.file_url ||
    files[1]?.file_url;
  const fileAudio =
    files.find((f: any) => String(f?.id || '').includes('audio') || /audio|mp3/i.test(String(f?.name || '')))?.file_url ||
    files[2]?.file_url;

  const galleryRaw = Array.isArray(mainDoc?.gallery_images)
    ? mainDoc.gallery_images.filter((u: any) => typeof u === 'string' && u.trim())
    : Array.isArray(mainDoc?.galleryImages)
    ? mainDoc.galleryImages.filter((u: any) => typeof u === 'string' && u.trim())
    : [];

  const bumpFiles = Array.isArray(bumpDoc?.files) ? bumpDoc.files : [];
  const bumpFileUrl = bumpFiles[0]?.file_url || bumpDoc?.google_drive_link || bumpDoc?.googleDriveLink;

  return {
    enabled: mainDoc?.stock_status ? mainDoc.stock_status !== 'outofstock' : base.enabled,
    title: String(mainDoc?.name || mainDoc?.title || base.title).trim(),
    hindiTitle: String(parsedDesc.hindiTitle || base.hindiTitle),
    eyebrowBadge: String(parsedDesc.eyebrowBadge || base.eyebrowBadge),
    heroHeadline: String(parsedDesc.heroHeadline || base.heroHeadline),
    heroSubheadline: String(
      parsedDesc.heroSubheadline || mainDoc?.short_description || base.heroSubheadline
    ),
    ctaPrimaryLabel: String(parsedDesc.ctaPrimaryLabel || base.ctaPrimaryLabel),
    ctaStickyLabel: String(parsedDesc.ctaStickyLabel || base.ctaStickyLabel),
    price: Number(mainDoc?.price ?? mainDoc?.personalPrice ?? base.price),
    regularPrice: Number(mainDoc?.regular_price ?? mainDoc?.personalOriginalPrice ?? base.regularPrice),
    featuredImage: String(mainDoc?.featured_image || mainDoc?.thumbnail || base.featuredImage).trim(),
    galleryImages: galleryRaw,
    hindiPdfUrl: String(fileHindi || mainDoc?.google_drive_link || mainDoc?.googleDriveLink || base.hindiPdfUrl).trim(),
    englishPdfUrl: String(fileEnglish || base.englishPdfUrl).trim(),
    audiobookUrl: String(fileAudio || base.audiobookUrl).trim(),
    totalSizeLabel: String(parsedDesc.totalSizeLabel || mainDoc?.resolution || base.totalSizeLabel),
    timerMinutes: Number(parsedDesc.timerMinutes ?? base.timerMinutes),
    socialProofCount: String(parsedDesc.socialProofCount || base.socialProofCount),
    ratingValue: String(parsedDesc.ratingValue || mainDoc?.rating || base.ratingValue),
    heroBullets:
      Array.isArray(parsedDesc.heroBullets) && parsedDesc.heroBullets.length > 0
        ? parsedDesc.heroBullets.map(String)
        : Array.isArray(mainDoc?.features) && mainDoc.features.length > 0
        ? mainDoc.features.map(String)
        : base.heroBullets,
    pillars:
      Array.isArray(parsedDesc.pillars) && parsedDesc.pillars.length > 0
        ? parsedDesc.pillars
        : base.pillars,
    audienceList:
      Array.isArray(parsedDesc.audienceList) && parsedDesc.audienceList.length > 0
        ? parsedDesc.audienceList.map(String)
        : base.audienceList,
    sampleRules:
      Array.isArray(parsedDesc.sampleRules) && parsedDesc.sampleRules.length > 0
        ? parsedDesc.sampleRules
        : base.sampleRules,
    testimonials:
      Array.isArray(parsedDesc.testimonials) && parsedDesc.testimonials.length > 0
        ? parsedDesc.testimonials
        : base.testimonials,
    faqs:
      Array.isArray(mainDoc?.faqs) && mainDoc.faqs.length > 0
        ? mainDoc.faqs
        : base.faqs,
    bumpEnabled:
      bumpDoc?.stock_status != null
        ? bumpDoc.stock_status !== 'outofstock'
        : parsedDesc.bumpEnabled != null
        ? Boolean(parsedDesc.bumpEnabled)
        : base.bumpEnabled,
    bumpBadge: String(parsedDesc.bumpBadge || base.bumpBadge),
    bumpTitle: String(bumpDoc?.name || parsedDesc.bumpTitle || base.bumpTitle),
    bumpSubtitle: String(bumpDoc?.short_description || parsedDesc.bumpSubtitle || base.bumpSubtitle),
    bumpPrice: Number(bumpDoc?.price ?? parsedDesc.bumpPrice ?? base.bumpPrice),
    bumpRegularPrice: Number(bumpDoc?.regular_price ?? parsedDesc.bumpRegularPrice ?? base.bumpRegularPrice),
    bumpImage: String(bumpDoc?.featured_image || parsedDesc.bumpImage || base.bumpImage).trim(),
    bumpDriveLink: String(bumpFileUrl || parsedDesc.bumpDriveLink || base.bumpDriveLink).trim(),
    bumpBullets:
      Array.isArray(parsedDesc.bumpBullets) && parsedDesc.bumpBullets.length > 0
        ? parsedDesc.bumpBullets.map(String)
        : Array.isArray(bumpDoc?.features) && bumpDoc.features.length > 0
        ? bumpDoc.features.map(String)
        : base.bumpBullets,
    supportWhatsapp: String(parsedDesc.supportWhatsapp || base.supportWhatsapp),
    supportEmail: String(parsedDesc.supportEmail || base.supportEmail),
  };
}

export async function fetchEbookLandingConfig(): Promise<EbookLandingConfig> {
  if (!db) return DEFAULT_EBOOK_LANDING_CONFIG;

  try {
    const [mainSnap, bumpSnap] = await Promise.all([
      getDoc(doc(db, 'products', EBOOK_PRODUCT_ID)).catch(() => null),
      getDoc(doc(db, 'products', EBOOK_BUMP_PRODUCT_ID)).catch(() => null),
    ]);

    const mainData = mainSnap && mainSnap.exists() ? mainSnap.data() : null;
    const bumpData = bumpSnap && bumpSnap.exists() ? bumpSnap.data() : null;

    if (mainData?.is_deleted || mainData?.status === 'trash') {
      return DEFAULT_EBOOK_LANDING_CONFIG;
    }

    return parseEbookLandingFromDocs(mainData, bumpData);
  } catch (err) {
    console.warn('Error fetching Ebook landing config:', err);
    return DEFAULT_EBOOK_LANDING_CONFIG;
  }
}

export function buildEbookDriveFiles(config: EbookLandingConfig) {
  return [
    {
      id: 'ebook-hindi-pdf',
      name: '📕 100 Non-Negotiable Rules For Men — Hindi Edition (PDF)',
      file_url: config.hindiPdfUrl,
    },
    {
      id: 'ebook-english-pdf',
      name: '📘 100 Non-Negotiable Rules For Men — English Edition (PDF)',
      file_url: config.englishPdfUrl,
    },
    {
      id: 'ebook-mp3-audiobook',
      name: '🎧 Full MP3 Audiobook — 100 Non-Negotiable Rules For Men',
      file_url: config.audiobookUrl,
    },
  ].filter((f) => Boolean(f.file_url && f.file_url.startsWith('http')));
}
