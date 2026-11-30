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
  exampleEn?: string;
  exampleHi?: string;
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
  eyebrowBadge: '2-IN-1 EDITION · HINDI PDF + ENGLISH PDF',
  heroHeadline: '100 Non-Negotiable Rules For Men',
  heroSubheadline:
    'Easy Hindi & English Editions — Har Rule Ke Saath Clear Explanation Aur Real-Life Example.',
  ctaPrimaryLabel: 'Download Hindi + English PDFs',
  ctaStickyLabel: 'Download Instant PDFs',
  price: 199,
  regularPrice: 399,
  featuredImage: '',
  galleryImages: [],
  hindiPdfUrl: 'https://drive.google.com/drive/folders/100-rules-hindi-pdf-vaultzet',
  englishPdfUrl: 'https://drive.google.com/drive/folders/100-rules-english-pdf-vaultzet',
  audiobookUrl: '',
  totalSizeLabel: 'Hindi PDF + English PDF · Instant Download',
  timerMinutes: 15,
  socialProofCount: '4,850+ Readers',
  ratingValue: '4.9',
  heroBullets: [
    'Tie बांधने से लेकर गेट खोलने तक — हर ज़रूरी basic etiquette',
    'कैसे बात करें और सही तरीके से "Please" व Respect दिखाएं',
    'India में आसानी से न मिलने वाली Esquire क्लासिक बुक का सरल रूप',
    'कठिन English से छुटकारा — आसान Hindi + English दोनों PDF शामिल',
    'हर नियम के नीचे सीधा Explanation + Real-Life Example दिया गया है',
  ],
  pillars: [
    {
      number: '01',
      title: 'Tie Tying & Sharp Dressing',
      hindiTag: 'पर्सनालिटी',
      description: 'टाई बांधने से लेकर हर मौके पर सही दिखने के आसान और प्रैक्टिकल नियम।',
    },
    {
      number: '02',
      title: 'Door & Gentleman Manners',
      hindiTag: 'बेसिक मैनर्स',
      description: 'गेट क्यों और कब खोलना चाहिए — वो छोटे-छोटे काम जो आपको भीड़ से अलग बनाते हैं।',
    },
    {
      number: '03',
      title: 'Speaking & Saying "Please"',
      hindiTag: 'बातचीत का तरीका',
      description: 'कैसे आत्मविश्वास से बात करें, कब रुकें और सही लहज़े में "Please" बोलें।',
    },
    {
      number: '04',
      title: 'Basic Life Habits We Miss',
      hindiTag: 'रोज़मर्रा की आदतें',
      description: 'वो बेसिक चीज़ें जिन पर लोग ध्यान नहीं देते, पर यही असली फर्क लाती हैं।',
    },
    {
      number: '05',
      title: 'Easy Hindi + English PDFs',
      hindiTag: 'सरल भाषा',
      description: 'Original बुक की कठिन इंग्लिश की जगह साफ और तुरंत समझ आने वाली भाषा।',
    },
    {
      number: '06',
      title: 'Explanation + Real Example',
      hindiTag: 'सीधा उदाहरण',
      description: 'हर नियम को कैसे और कहाँ लागू करना है — नीचे साफ Example के साथ।',
    },
  ],
  audienceList: [
    'जो अपनी बेसिक पर्सनालिटी, बोलचाल और मैनर्स को अपग्रेड करना चाहते हैं',
    'जो कठिन अंग्रेज़ी की जगह सरल हिंदी या साफ इंग्लिश में पढ़ना चाहते हैं',
    'जो सिर्फ ज्ञान नहीं, हर नियम का सीधा Explanation और Example चाहते हैं',
    'जो कॉलेज, जॉब या बिज़नेस में एक दमदार इम्प्रेशन बनाना चाहते हैं',
  ],
  sampleRules: [
    {
      ruleNumber: 1,
      titleEn: 'Know How To Tie A Tie & Dress With Intention',
      titleHi: 'सही तरीके से टाई बांधना और खुद को प्रेज़ेंट करना सीखें',
      excerptEn:
        'Explanation: Your appearance speaks before you say a single word. Knowing classic basics shows self-respect.',
      excerptHi:
        'Explanation: आपके बोलने से पहले आपका पहनावा आपकी पहचान बता देता है। बेसिक ग्रूमिंग आपके आत्म-सम्मान को दिखाती है।',
      exampleEn:
        'Example: Learn the clean Four-in-Hand knot once instead of asking someone 10 minutes before an interview or wedding.',
      exampleHi:
        'Example: किसी इंटरव्यू या मीटिंग से पहले दूसरों से पूछने के बजाय खुद एक साफ टाई नॉट बांधना पहले से सीख कर रखें।',
    },
    {
      ruleNumber: 12,
      titleEn: 'Hold The Door — Lead With Quiet Awareness',
      titleHi: 'गेट खोलना सीखें — छोटी आदतें बड़ा सम्मान दिलाती हैं',
      excerptEn:
        'Explanation: Holding a door open for whoever walks behind you signals composure, situational awareness, and class.',
      excerptHi:
        'Explanation: अपने पीछे आ रहे व्यक्ति के लिए दरवाज़ा थामना दिखाता है कि आप शांत, जागरूक और ज़िम्मेदार इंसान हैं।',
      exampleEn:
        'Example: In an office elevator or cafe entrance, pause two seconds to hold the door instead of letting it swing shut.',
      exampleHi:
        'Example: ऑफिस, कैफे या लिफ्ट में प्रवेश करते समय दरवाज़ा छोड़कर भागने के बजाय पीछे वाले के लिए 2 सेकंड रुकें।',
    },
    {
      ruleNumber: 28,
      titleEn: 'Say "Please" & Speak With Calm Authority',
      titleHi: 'कैसे बात करें और सही समय पर "Please" बोलें',
      excerptEn:
        'Explanation: Politeness is not weakness. Asking politely with steady eye contact commands instant respect everywhere.',
      excerptHi:
        'Explanation: विनम्रता कमज़ोरी नहीं होती। आंखों में देखकर शांत और सभ्य तरीके से "Please" बोलने वाले की बात हर कोई मानता है।',
      exampleEn:
        'Example: Order with "Could I please have..." to a waiter or junior staff member — respect reflects your own standard.',
      exampleHi:
        'Example: वेटर, ड्राइवर या जूनियर स्टाफ से भी सम्मान से "Please" कहकर बात करें — यही असली जेंटलमैन की पहचान है।',
    },
    {
      ruleNumber: 54,
      titleEn: 'Keep Every Promise You Make In Private',
      titleHi: 'खुद से किए गए छोटे वादे हर हाल में पूरे करें',
      excerptEn:
        'Explanation: Real discipline is built in the everyday basic habits most men ignore when nobody is watching.',
      excerptHi:
        'Explanation: असली मर्दानगी और अनुशासन उन बेसिक नियमों को निभाने से आता है जिन्हें ज़्यादातर लोग नज़रअंदाज़ कर देते हैं।',
      exampleEn:
        'Example: If you decide to sleep by 11 PM and read 10 minutes daily, stick to it even on weekends.',
      exampleHi:
        'Example: अगर आपने तय किया है कि रोज़ 10 मिनट पढ़ना है और समय पर उठना है, तो बिना बहाने बनाए उसे पूरा करें।',
    },
  ],
  testimonials: [
    {
      name: 'Rohan Deshmukh',
      city: 'Pune',
      role: 'Software Engineer',
      quote:
        'Original book ki English samajhna mushkil tha. Is PDF mein har rule ka simple explanation aur example hai — 20 minute mein poori clear ho gayi.',
    },
    {
      name: 'Arjun Verma',
      city: 'Jaipur',
      role: 'Entrepreneur',
      quote:
        'Tie, door etiquette aur baat karne ke chhote-chhote niyam itne practical diye hain. Pay karte hi Gmail aur screen par Hindi + English PDF mil gayi.',
    },
    {
      name: 'Kabir Malhotra',
      city: 'Chandigarh',
      role: 'MBA Student',
      quote:
        'Zero boring gyan. Har page par point-to-point rule + explanation + real example. ₹199 mein best investment hai.',
    },
  ],
  faqs: [
    {
      question: 'Payment ke baad PDF kaise milegi? Kya ye physical book hai?',
      answer:
        'Ye 100% instant digital PDF edition hai (physical book courier nahi hoti). Cashfree UPI / Card payment complete hote hi aapke screen par turant download link khulega aur Gmail par bhi Hindi + English dono PDFs bhej di jayengi.',
    },
    {
      question: 'Kya isme Hindi aur English dono languages milti hain?',
      answer:
        'Haan! Ek hi payment mein aapko Easy Hindi PDF aur English PDF dono files instant milti hain.',
    },
    {
      question: 'Kya book mein sirf rules hain ya explanation bhi?',
      answer:
        'Har rule ke saath uska asaan Explanation aur neeche ek practical Real-Life Example diya gaya hai.',
    },
    {
      question: 'Kya main ise mobile mein lifetime save rakh sakta hoon?',
      answer:
        'Haan, dono PDFs download karke aap apne phone aur Google Drive mein lifetime rakh sakte hain.',
    },
  ],
  bumpEnabled: false,
  bumpBadge: '',
  bumpTitle: 'VIP Library Add-on',
  bumpSubtitle: '',
  bumpPrice: 499,
  bumpRegularPrice: 999,
  bumpImage: '',
  bumpDriveLink: '',
  bumpBullets: [],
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
    bumpEnabled: false,
    supportWhatsapp: config.supportWhatsapp,
    supportEmail: config.supportEmail,
  };
  const encoded = `${EBOOK_CONFIG_MARKER}${JSON.stringify(payload)}`;
  return encoded.slice(0, 19800);
}

export function parseEbookLandingFromDocs(
  mainDoc: Record<string, any> | null | undefined,
  _bumpDoc?: Record<string, any> | null | undefined
): EbookLandingConfig {
  const base = { ...DEFAULT_EBOOK_LANDING_CONFIG };
  if (!mainDoc) return base;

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
      // Fallback cleanly to defaults
    }
  }

  const files = Array.isArray(mainDoc?.files) ? mainDoc.files : [];
  const fileHindi =
    files.find((f: any) => String(f?.id || '').includes('hindi') || /hindi/i.test(String(f?.name || '')))?.file_url ||
    files[0]?.file_url;
  const fileEnglish =
    files.find((f: any) => String(f?.id || '').includes('english') || /english/i.test(String(f?.name || '')))?.file_url ||
    files[1]?.file_url;

  const galleryRaw = Array.isArray(mainDoc?.gallery_images)
    ? mainDoc.gallery_images.filter((u: any) => typeof u === 'string' && u.trim())
    : Array.isArray(mainDoc?.galleryImages)
    ? mainDoc.galleryImages.filter((u: any) => typeof u === 'string' && u.trim())
    : [];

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
    audiobookUrl: '',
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
    bumpEnabled: false,
    bumpBadge: '',
    bumpTitle: base.bumpTitle,
    bumpSubtitle: '',
    bumpPrice: base.bumpPrice,
    bumpRegularPrice: base.bumpRegularPrice,
    bumpImage: '',
    bumpDriveLink: '',
    bumpBullets: [],
    supportWhatsapp: String(parsedDesc.supportWhatsapp || base.supportWhatsapp),
    supportEmail: String(parsedDesc.supportEmail || base.supportEmail),
  };
}

export async function fetchEbookLandingConfig(): Promise<EbookLandingConfig> {
  if (!db) return DEFAULT_EBOOK_LANDING_CONFIG;

  try {
    const mainSnap = await getDoc(doc(db, 'products', EBOOK_PRODUCT_ID)).catch(() => null);
    const mainData = mainSnap && mainSnap.exists() ? mainSnap.data() : null;

    if (mainData?.is_deleted || mainData?.status === 'trash') {
      return DEFAULT_EBOOK_LANDING_CONFIG;
    }

    return parseEbookLandingFromDocs(mainData, null);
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
  ].filter((f) => Boolean(f.file_url && f.file_url.startsWith('http')));
}
