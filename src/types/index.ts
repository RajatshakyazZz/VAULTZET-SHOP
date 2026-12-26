export type LicenseType = 'personal' | 'reseller';

export interface BundleProduct {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  description?: string;
  category: string;
  categorySlug: string;
  reelCount: number;
  personalPrice: number;
  personalOriginalPrice: number;
  resellerPrice: number;
  resellerOriginalPrice: number;
  thumbnail: string;
  galleryImages: string[];
  previewVideoUrl?: string;
  previewVideoUrls?: string[];
  previewVideoEnabled?: boolean;
  stockRemaining?: number;
  stockTotal?: number;
  tags: string[];
  isHot?: boolean;
  isTrending?: boolean;
  isUpcoming?: boolean;
  rating: number;
  reviewCount: number;
  resolution: string;
  aspectRatio: string;
  format: string;
  audioIncluded: boolean;
  googleDriveLink?: string;
  files?: Array<{ id?: string; name: string; file_url: string }>;
  features: string[];
  faqs: { question: string; answer: string }[];
  categories?: string[];
  categorySlugs?: string[];
  aliases?: string[];
  productType?: 'reels_bundle' | 'digital_product' | 'course' | 'ebook' | 'template' | 'software' | 'printable';
  unitLabel?: string;
  formatLabel?: string;
  specBadge?: string;
  deliveryLabel?: string;
  pricingPlans?: Array<{
    id: string;
    name: string;
    price: number;
    regular_price?: number;
    badge?: string;
    description?: string;
    features?: string[];
  }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  product: BundleProduct;
  license: LicenseType;
  price: number;
  isFreeBonus?: boolean;
}

export interface OrderBumpItem {
  id: string;
  slug?: string;
  title: string;
  subtitle: string;
  originalPrice: number;
  discountPrice: number;
  discountPercentage: number;
  thumbnail: string;
  reelCount: number;
}

export interface GrowthScreenshotItem {
  id: string;
  imageUrl: string;
  pageHandle?: string;
  metricBadge?: string;
  caption?: string;
  platform?: 'instagram' | 'youtube' | 'facebook';
  createdAt?: string;
}

export interface ReelItem {
  id: string;
  title: string;
  videoUrl: string;
  videoType: 'youtube' | 'direct' | 'embed';
  youtubeId?: string;
  poster?: string;
  category?: string;
  bundleId?: string;
  bundleSlug?: string;
  bundleTitle?: string;
  bundlePrice?: number;
  bundleOriginalPrice?: number;
  reelCount?: number;
  order?: number;
  likes?: number;
  views?: number;
  isActive: boolean;
  createdAt?: string;
}
