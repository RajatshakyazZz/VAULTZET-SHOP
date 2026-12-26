/**
 * Shared client-safe types, defaults, sanitizers, and resolution helpers
 * for Vaultzet Store's Pro Seller Suite (Pinned VIP Banner, Order Bump Rules,
 * Growth & Seller Hub, Legal/FAQ CMS, SEO Verification).
 *
 * CRITICAL: Keep ZERO server-only / Node / Firebase imports in this file so
 * client bundles remain clean and never pull secrets or DB drivers.
 */

export type ProductType =
  | 'reels_bundle'
  | 'digital_product'
  | 'course'
  | 'ebook'
  | 'template'
  | 'software'
  | 'printable';

export interface ProductPricingPlan {
  id: string;
  name: string;
  price: number;
  regular_price?: number;
  badge?: string;
  description?: string;
  features?: string[];
  drive_link_override?: string;
}

export interface PinnedBundleConfig {
  enabled: boolean;
  productSlug: string;
  badgeLabel: string;
  headlineTitle: string;
  headlineSubtitle: string;
  displayPrice: number;
  ctaText: string;
  customHref: string;
}

export type OrderBumpScope = 'universal' | 'page' | 'product';
export type OrderBumpSourceType = 'product' | 'custom';

export interface OrderBumpRule {
  id: string;
  enabled: boolean;
  scope: OrderBumpScope;
  /**
   * Normalized target:
   * - 'universal' when scope === 'universal'
   * - '/checkout', '/cart', '/shop', '/' when scope === 'page'
   * - 'product:<slug>' when scope === 'product'
   */
  targetPath: string;
  sourceType: OrderBumpSourceType;
  linkedProductSlug?: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  originalPrice: number;
  offerPrice: number;
  badge?: string;
  hasPrivateLink?: boolean;
  updatedAt?: string;
}

export interface OfferBarConfig {
  enabled: boolean;
  text: string;
  ctaText: string;
  ctaHref: string;
  bgColor: string;
  countdownEndIso: string;
  showTimer: boolean;
}

export interface PromoPopupConfig {
  enabled: boolean;
  delaySeconds: number;
  title: string;
  subtitle: string;
  couponCode: string;
  ctaText: string;
  ctaHref: string;
}

export interface HomepageComboItem {
  id: string;
  enabled: boolean;
  title: string;
  subtitle: string;
  badge: string;
  productSlugs: string[];
  bundlePrice: number;
  originalPrice: number;
  ctaText: string;
}

export interface ComboBuilderConfig {
  legacyBumpEnabled: boolean;
  legacyBumpProductSlug: string;
  legacyBumpPrice: number;
  homepageCombos: HomepageComboItem[];
}

export interface FlashSaleConfig {
  active: boolean;
  discountPercent: number;
  category: string;
  endsAtIso: string;
  appliedCount: number;
  appliedAt?: string;
}

export interface SocialProofBuyer {
  name: string;
  city: string;
  productTitle: string;
  minutesAgo: number;
}

export interface SocialProofTestimonial {
  id: string;
  name: string;
  role: string;
  rating: number;
  text: string;
  avatar?: string;
}

export interface SocialProofScreenshot {
  id: string;
  url: string;
  caption?: string;
}

export interface SocialProofConfig {
  toastEnabled: boolean;
  toastIntervalSec: number;
  recentBuyers: SocialProofBuyer[];
  testimonials: SocialProofTestimonial[];
  proofScreenshots: SocialProofScreenshot[];
}

export interface LeadMagnetConfig {
  enabled: boolean;
  triggerExitIntent: boolean;
  delaySeconds: number;
  title: string;
  subtitle: string;
  ctaText: string;
  collectWhatsapp: boolean;
  successMessage: string;
}

export interface TrackingTagsConfig {
  gtmId: string;
  googleAdsId: string;
  googleAdsConversionLabel: string;
  clarityId: string;
  hotjarId: string;
  customHeadScript: string;
  customBodyScript: string;
}

export interface BrandingNavConfig {
  logoUrl: string;
  faviconUrl: string;
  supportWhatsapp: string;
  supportEmail: string;
  instagramUrl: string;
  youtubeUrl: string;
  telegramUrl: string;
  facebookUrl: string;
  footerCopyright: string;
}

export interface PublicGrowthOffersConfig {
  pinnedBundle: PinnedBundleConfig | null;
  bumpRules: OrderBumpRule[];
  offerBar: OfferBarConfig;
  promoPopup: PromoPopupConfig;
  comboBuilder: ComboBuilderConfig;
  flashSale: FlashSaleConfig;
  socialProof: SocialProofConfig;
  leadMagnet: LeadMagnetConfig;
  trackingTags: TrackingTagsConfig;
  brandingNav: BrandingNavConfig;
  updatedAt?: string;
}

export interface LegalFaqItem {
  id: string;
  question: string;
  answer: string;
  category?: string;
}

export interface LegalFaqContentConfig {
  faqs: LegalFaqItem[];
  privacyOverride: string;
  refundOverride: string;
  termsOverride: string;
  updatedAt?: string;
}

export interface CustomBlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  coverImage: string;
  category: string;
  authorName: string;
  authorAvatar: string;
  tags: string[];
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UrlRedirectRule {
  id: string;
  fromPath: string;
  toUrl: string;
  statusCode: 301 | 302;
  enabled: boolean;
  hits: number;
  createdAt: string;
}

export interface EmailTemplateConfig {
  deliverySubject: string;
  deliveryHeadline: string;
  deliveryIntro: string;
  deliveryFooter: string;
  abandonedSubject: string;
  abandonedHeadline: string;
  abandonedIntro: string;
  abandonedCtaText: string;
  updatedAt?: string;
}

export interface GstInvoiceSettings {
  businessName: string;
  gstin: string;
  address: string;
  stateCode: string;
  gstRatePercent: number;
  invoicePrefix: string;
  showTaxBreakdown: boolean;
  updatedAt?: string;
}

export interface SeoVerificationConfig {
  google: string;
  bing: string;
  updatedAt?: string;
}

export const BADGE_PRESETS = [
  'VIP DROP',
  'HOT DEAL',
  'BESTSELLER',
  'LIMITED',
  'NEW DROP',
  'TRENDING',
] as const;

export const DEFAULT_PINNED_BUNDLE: PinnedBundleConfig = {
  enabled: true,
  productSlug: '2000-gta-6-viral-reels-bundle',
  badgeLabel: 'HOT',
  headlineTitle: 'GTA 6 Viral Reels Bundle (2000+)',
  headlineSubtitle: 'Ready to Upload 1080P Full HD Pack',
  displayPrice: 99,
  ctaText: 'Get Now',
  customHref: '',
};

export const DEFAULT_PUBLIC_GROWTH_OFFERS: PublicGrowthOffersConfig = {
  pinnedBundle: null,
  bumpRules: [],
  offerBar: {
    enabled: false,
    text: 'Limited Time: Extra 20% OFF all bundles — Use code SAVE20 at checkout!',
    ctaText: 'Shop Now',
    ctaHref: '/shop',
    bgColor: '#dc2626',
    countdownEndIso: '',
    showTimer: true,
  },
  promoPopup: {
    enabled: false,
    delaySeconds: 18,
    title: 'Wait! Take Extra 15% OFF',
    subtitle: 'Apply this exclusive Vaultzet coupon on any reels bundle today.',
    couponCode: 'SAVE15',
    ctaText: 'Claim Discount',
    ctaHref: '/shop',
  },
  comboBuilder: {
    legacyBumpEnabled: false,
    legacyBumpProductSlug: '3000-sheru-bhai-mega-reel-bundle-pack',
    legacyBumpPrice: 99,
    homepageCombos: [],
  },
  flashSale: {
    active: false,
    discountPercent: 0,
    category: 'all',
    endsAtIso: '',
    appliedCount: 0,
  },
  socialProof: {
    toastEnabled: false,
    toastIntervalSec: 18,
    recentBuyers: [],
    testimonials: [],
    proofScreenshots: [],
  },
  leadMagnet: {
    enabled: false,
    triggerExitIntent: true,
    delaySeconds: 25,
    title: 'Get 25 FREE Viral Reels Sample Pack',
    subtitle: 'Enter your email to receive instant Google Drive access to our starter pack.',
    ctaText: 'Send Free Pack',
    collectWhatsapp: true,
    successMessage: 'Awesome! Check your inbox for your free starter pack.',
  },
  trackingTags: {
    gtmId: '',
    googleAdsId: '',
    googleAdsConversionLabel: '',
    clarityId: '',
    hotjarId: '',
    customHeadScript: '',
    customBodyScript: '',
  },
  brandingNav: {
    logoUrl: '/logo.webp',
    faviconUrl: '/logo.webp',
    supportWhatsapp: '917895317940',
    supportEmail: 'support@vaultzet.shop',
    instagramUrl: 'https://www.instagram.com/vaultzet',
    youtubeUrl: 'https://youtube.com/@vaultzet',
    telegramUrl: 'https://t.me/vaultzet',
    facebookUrl: '',
    footerCopyright: '© 2026 Vaultzet Store. All rights reserved.',
  },
};

export const DEFAULT_LEGAL_FAQ_CONTENT: LegalFaqContentConfig = {
  faqs: [],
  privacyOverride: '',
  refundOverride: '',
  termsOverride: '',
};

export const DEFAULT_EMAIL_TEMPLATE_CONFIG: EmailTemplateConfig = {
  deliverySubject: '🎉 Order #{{orderId}} Confirmed: Your Download Links & Receipt - VaultZet',
  deliveryHeadline: 'Payment Confirmed! 🎉',
  deliveryIntro:
    'Thank you for your purchase from VaultZet! Your transaction was completed successfully. You now have unlimited lifetime access to all files in your order.',
  deliveryFooter: 'Need help? Reply to support@vaultzet.shop or message us on WhatsApp.',
  abandonedSubject: 'Your VaultZet bundle is still waiting for you!',
  abandonedHeadline: 'Complete Your Order in 1 Click',
  abandonedIntro:
    'You were just one step away from unlocking instant Google Drive access to your selected digital bundle.',
  abandonedCtaText: 'Complete My Order',
};

export const DEFAULT_GST_SETTINGS: GstInvoiceSettings = {
  businessName: 'Vaultzet Store',
  gstin: '',
  address: 'India',
  stateCode: '',
  gstRatePercent: 0,
  invoicePrefix: 'VZ',
  showTaxBreakdown: false,
};

function isPrivateDownloadUrl(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const lower = val.toLowerCase();
  return (
    lower.includes('drive.google.com') ||
    lower.includes('docs.google.com/uc') ||
    lower.includes('mega.nz') ||
    lower.includes('mega.co.nz')
  );
}

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'revertbackup',
  'driveurl',
  'drive_url',
  'freebiedriveurl',
  'freebie_drive_url',
  'googledrivelink',
  'google_drive_link',
  'drive_link_override',
  'capi_token',
  'capitoken',
  'accesstoken',
  'access_token',
  'secretkey',
  'secret_key',
  'webhooksecret',
  'webhook_secret',
  'ownerchatid',
  'owner_chat_id',
  'passwordhash',
  'smtp_pass',
]);

export function stripSensitiveRecursive<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return (isPrivateDownloadUrl(value) ? '' : value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveRecursive(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (FORBIDDEN_PUBLIC_KEYS.has(k.toLowerCase())) continue;
      if (typeof v === 'string' && isPrivateDownloadUrl(v)) continue;
      out[k] = stripSensitiveRecursive(v);
    }
    return out as T;
  }
  return value;
}

export function sanitizePublicGrowthConfig(raw: any): PublicGrowthOffersConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanPinned: PinnedBundleConfig | null =
    src.pinnedBundle && typeof src.pinnedBundle === 'object'
      ? {
          enabled: Boolean(src.pinnedBundle.enabled),
          productSlug: String(src.pinnedBundle.productSlug || '').trim(),
          badgeLabel: String(src.pinnedBundle.badgeLabel || 'HOT').trim().slice(0, 24),
          headlineTitle: String(src.pinnedBundle.headlineTitle || '').trim().slice(0, 140),
          headlineSubtitle: String(src.pinnedBundle.headlineSubtitle || '').trim().slice(0, 180),
          displayPrice: Math.max(0, Number(src.pinnedBundle.displayPrice || 0)),
          ctaText: String(src.pinnedBundle.ctaText || 'Get Now').trim().slice(0, 32),
          customHref: String(src.pinnedBundle.customHref || '').trim().slice(0, 300),
        }
      : null;

  const cleanBumpRules: OrderBumpRule[] = Array.isArray(src.bumpRules)
    ? src.bumpRules
        .filter((r: any) => r && typeof r === 'object' && r.id && r.title)
        .map((r: any) => ({
          id: String(r.id).trim(),
          enabled: Boolean(r.enabled),
          scope:
            r.scope === 'product' || r.scope === 'page' || r.scope === 'universal'
              ? r.scope
              : 'universal',
          targetPath: String(r.targetPath || 'universal').trim(),
          sourceType: r.sourceType === 'custom' ? 'custom' : 'product',
          linkedProductSlug: r.linkedProductSlug ? String(r.linkedProductSlug).trim() : '',
          title: String(r.title).trim().slice(0, 160),
          subtitle: String(r.subtitle || '').trim().slice(0, 260),
          thumbnail: isPrivateDownloadUrl(r.thumbnail) ? '' : String(r.thumbnail || '').trim().slice(0, 500),
          originalPrice: Math.max(0, Number(r.originalPrice || 0)),
          offerPrice: Math.max(0, Number(r.offerPrice || 0)),
          badge: r.badge ? String(r.badge).trim().slice(0, 32) : '',
          hasPrivateLink: Boolean(r.hasPrivateLink),
          updatedAt: r.updatedAt ? String(r.updatedAt) : undefined,
        }))
    : [];

  return stripSensitiveRecursive({
    pinnedBundle: cleanPinned,
    bumpRules: cleanBumpRules,
    offerBar: { ...DEFAULT_PUBLIC_GROWTH_OFFERS.offerBar, ...(src.offerBar || {}) },
    promoPopup: { ...DEFAULT_PUBLIC_GROWTH_OFFERS.promoPopup, ...(src.promoPopup || {}) },
    comboBuilder: {
      ...DEFAULT_PUBLIC_GROWTH_OFFERS.comboBuilder,
      ...(src.comboBuilder || {}),
      homepageCombos: Array.isArray(src.comboBuilder?.homepageCombos)
        ? src.comboBuilder.homepageCombos
        : [],
    },
    flashSale: { ...DEFAULT_PUBLIC_GROWTH_OFFERS.flashSale, ...(src.flashSale || {}) },
    socialProof: {
      ...DEFAULT_PUBLIC_GROWTH_OFFERS.socialProof,
      ...(src.socialProof || {}),
      recentBuyers: Array.isArray(src.socialProof?.recentBuyers) ? src.socialProof.recentBuyers : [],
      testimonials: Array.isArray(src.socialProof?.testimonials) ? src.socialProof.testimonials : [],
      proofScreenshots: Array.isArray(src.socialProof?.proofScreenshots)
        ? src.socialProof.proofScreenshots
        : [],
    },
    leadMagnet: { ...DEFAULT_PUBLIC_GROWTH_OFFERS.leadMagnet, ...(src.leadMagnet || {}) },
    trackingTags: { ...DEFAULT_PUBLIC_GROWTH_OFFERS.trackingTags, ...(src.trackingTags || {}) },
    brandingNav: { ...DEFAULT_PUBLIC_GROWTH_OFFERS.brandingNav, ...(src.brandingNav || {}) },
    updatedAt: src.updatedAt ? String(src.updatedAt) : undefined,
  });
}

function normalizePath(p?: string | null): string {
  const clean = String(p || '').trim().toLowerCase().split('?')[0].split('#')[0];
  if (!clean) return '';
  if (clean.length > 1 && clean.endsWith('/')) return clean.slice(0, -1);
  return clean;
}

/**
 * Deterministic priority resolver for dynamic Order Bump Rules:
 * 1. Exact product page rule (`product:<slug>`)
 * 2. Exact path rule (`/checkout`, `/cart`, `/shop`, `/`)
 * 3. Enabled `universal` fallback rule(s)
 * Auto-excludes any rule whose `linkedProductSlug` is already inside `cartSlugs`.
 */
export function resolveBumpRulesForContext(
  rules: OrderBumpRule[],
  context: {
    productSlug?: string | null;
    pathname?: string | null;
    cartSlugs?: string[];
  }
): OrderBumpRule[] {
  if (!Array.isArray(rules) || rules.length === 0) return [];
  const enabledRules = rules.filter((r) => r && r.enabled);
  if (enabledRules.length === 0) return [];

  const cartSet = new Set(
    (context.cartSlugs || [])
      .map((s) => String(s || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const notInCart = (rule: OrderBumpRule) => {
    const linked = String(rule.linkedProductSlug || '').trim().toLowerCase();
    return !linked || !cartSet.has(linked);
  };

  const slug = String(context.productSlug || '').trim().toLowerCase();
  const path = normalizePath(context.pathname);

  // 1. Exact product rule
  if (slug) {
    const productMatches = enabledRules.filter((r) => {
      if (r.scope !== 'product') return false;
      const target = String(r.targetPath || '').trim().toLowerCase();
      const targetSlug = target.startsWith('product:') ? target.slice(8).trim() : target;
      return targetSlug === slug && notInCart(r);
    });
    if (productMatches.length > 0) return productMatches;
  }

  // 2. Exact path rule
  if (path) {
    const pathMatches = enabledRules.filter((r) => {
      if (r.scope !== 'page') return false;
      return normalizePath(r.targetPath) === path && notInCart(r);
    });
    if (pathMatches.length > 0) return pathMatches;
  }

  // 3. Universal fallback
  return enabledRules.filter((r) => r.scope === 'universal' && notInCart(r));
}

/**
 * Extracts raw verification token when an admin pastes either a full HTML <meta> tag
 * or the raw content value for Google Search Console or Bing Webmaster Tools.
 */
export function extractVerificationToken(
  raw: string,
  metaName: 'google-site-verification' | 'msvalidate.01'
): string {
  const input = String(raw || '').trim();
  if (!input) return '';

  // Check if full meta tag pasted
  if (input.includes('<') || input.toLowerCase().includes('content=')) {
    const contentMatch = input.match(/content\s*=\s*["']([^"']+)["']/i);
    if (contentMatch?.[1]) {
      return contentMatch[1].trim().replace(/[^a-zA-Z0-9._-]/g, '');
    }
    const namedRegex = new RegExp(
      `name\\s*=\\s*["']${metaName.replace('.', '\\.')}["'][^>]*content\\s*=\\s*["']([^"']+)["']`,
      'i'
    );
    const namedMatch = input.match(namedRegex);
    if (namedMatch?.[1]) {
      return namedMatch[1].trim().replace(/[^a-zA-Z0-9._-]/g, '');
    }
  }

  return input.replace(/["'<>]/g, '').trim().slice(0, 180);
}

/**
 * Validates tracking tag IDs to prevent malformed/injected identifiers.
 */
export function sanitizeTrackingTags(raw: Partial<TrackingTagsConfig>): TrackingTagsConfig {
  const cleanGtm = /^GTM-[A-Z0-9]{4,12}$/i.test(String(raw.gtmId || '').trim())
    ? String(raw.gtmId).trim().toUpperCase()
    : '';
  const cleanGAds = /^AW-\d{6,14}$/i.test(String(raw.googleAdsId || '').trim())
    ? String(raw.googleAdsId).trim().toUpperCase()
    : '';
  const cleanGAdsLabel = String(raw.googleAdsConversionLabel || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  const cleanClarity = /^[a-zA-Z0-9]{6,20}$/.test(String(raw.clarityId || '').trim())
    ? String(raw.clarityId).trim()
    : '';
  const cleanHotjar = /^\d{4,12}$/.test(String(raw.hotjarId || '').trim())
    ? String(raw.hotjarId).trim()
    : '';

  const sanitizeCustomSnippet = (snippet?: string) => {
    const s = String(snippet || '').trim();
    if (!s) return '';
    // Allow bounded snippet up to 6000 chars; strip javascript: pseudo-protocol
    return s.replace(/javascript\s*:/gi, '').slice(0, 6000);
  };

  return {
    gtmId: cleanGtm,
    googleAdsId: cleanGAds,
    googleAdsConversionLabel: cleanGAdsLabel,
    clarityId: cleanClarity,
    hotjarId: cleanHotjar,
    customHeadScript: sanitizeCustomSnippet(raw.customHeadScript),
    customBodyScript: sanitizeCustomSnippet(raw.customBodyScript),
  };
}
