import { BundleProduct } from '@/types';

export interface CategoryItem {
  id?: string;
  name: string;
  slug: string;
  count?: number;
  icon?: string;
  bg?: string;
  border?: string;
  iconColor?: string;
  description?: string;
  aliases?: string[];
  keywords?: string[];
  created_at?: string;
  is_custom?: boolean;
}

export const COMPETITOR_CATEGORIES: CategoryItem[] = [
  {
    name: 'AI Reels',
    slug: 'ai-reels',
    icon: '🤖',
    keywords: ['ai', 'artificial intelligence', 'chatgpt', 'gigglee', 'avatar', 'synthetic', 'robot'],
    aliases: ['ai'],
  },
  {
    name: 'Story Reels',
    slug: 'story-reels',
    icon: '📖',
    keywords: ['story', 'stories', 'kahani', 'tale', 'history', 'patal lok', 'narrative', 'hindi story'],
    aliases: ['hindi-story-reels', 'hindi-stories'],
  },
  {
    name: 'Aesthetic Reels',
    slug: 'aesthetic-reels',
    icon: '✨',
    keywords: ['aesthetic', 'mood', 'sunset', 'rain', 'snow', 'trees', 'ocean', 'ghibli', 'dark aesthetic', 'clouds'],
  },
  {
    name: 'Entertainment Reels',
    slug: 'entertainment-reels',
    icon: '🎬',
    keywords: ['entertainment', 'miniature', 'magic', 'movie', 'trick', 'clips', 'retro', 'webseries'],
  },
  {
    name: 'Comedy Reels',
    slug: 'comedy-reels',
    icon: '🎭',
    keywords: ['comedy', 'funny', 'fails', 'cringe', 'reaction', 'comments', 'bala', 'joke', 'humor', 'laugh'],
  },
  {
    name: 'Animals Reels',
    slug: 'animals-reels',
    icon: '🐾',
    keywords: ['animal', 'animals', 'cat', 'cats', 'dog', 'dogs', 'pet', 'pets', 'monkey', 'wildlife'],
    aliases: ['animals-and-nature-reels'],
  },
  {
    name: 'Animation Reels',
    slug: 'animation-reels',
    icon: '🎨',
    keywords: ['animation', 'cartoon', 'animated', 'stickman', '2d', '3d', 'anime', 'ghibli', 'sharko', 'toons'],
    aliases: ['art-and-animation-reels', 'art-animation-reels'],
  },
  {
    name: 'Fitness Reels',
    slug: 'fitness-reels',
    icon: '💪',
    keywords: ['fitness', 'gym', 'workout', 'calisthenics', 'exercise', 'athletic', 'cycling', 'muscle'],
    aliases: ['fitness-and-sports', 'fitness-sports', 'fitness-amp'],
  },
  {
    name: 'Gaming Reels',
    slug: 'gaming-reels',
    icon: '🎮',
    keywords: ['gaming', 'game', 'games', 'gta', 'gta 6', 'gta6', 'gta vi', 'vice city', 'pubg', 'bgmi', 'free fire', 'cod', 'call of duty', 'fortnite', 'valorant', 'clash'],
    aliases: ['gaming-and-trending-reels'],
  },
  {
    name: 'DIY Reels',
    slug: 'diy-reels',
    icon: '🛠️',
    keywords: ['diy', 'craft', 'woodwork', 'restoration', 'art & craft', 'paper art', 'handmade'],
    aliases: ['diy-crafts', 'diy-and-crafts', 'diy-amp'],
  },
  {
    name: 'Fantasy Reels',
    slug: 'fantasy-reels',
    icon: '🔮',
    keywords: ['fantasy', 'mythical', 'superhero', 'hulk', 'twisted', 'ulti pulti', 'god', 'yamraj', 'magic'],
  },
  {
    name: 'Nature Reels',
    slug: 'nature-reels',
    icon: '🌿',
    keywords: ['nature', 'ocean', 'sunset', 'rain', 'snow', 'trees', 'scenery', 'wildlife', 'cloud', 'forest'],
    aliases: ['nature-wildlife', 'nature-and-wildlife', 'nature-amp'],
  },
  {
    name: 'Sports Reels',
    slug: 'sports-reels',
    icon: '⚽',
    keywords: ['sport', 'sports', 'cricket', 'football', 'basketball', 'athletic', 'cycling', 'trick shots'],
    aliases: ['sports-fitness', 'sports-and-fitness', 'sports-amp'],
  },
  {
    name: 'Horror Reels',
    slug: 'horror-reels',
    icon: '👻',
    keywords: ['horror', 'scary', 'spooky', 'patal lok', 'dark aesthetic', 'narkh', 'yamraj', 'creepy'],
  },
  {
    name: 'Lifestyle Reels',
    slug: 'lifestyle-reels',
    icon: '💎',
    keywords: ['lifestyle', 'luxury', 'billionaire', 'living', 'car & luxury', 'mafia', 'rich', 'wealth'],
    aliases: ['lifestyle-luxury', 'lifestyle-and-luxury', 'lifestyle-andamp', 'lifestyle-amp'],
  },
  {
    name: 'Craft Reels',
    slug: 'craft-reels',
    icon: '✂️',
    keywords: ['craft', 'crafts', 'art & craft', 'paper art', 'woodwork', 'diy'],
  },
  {
    name: 'Model Reels',
    slug: 'model-reels',
    icon: '💃',
    keywords: ['model', 'models', 'runway', 'girls', 'glamour', 'korean girl', 'anushka', 'foreign models'],
  },
  {
    name: 'Motivation Reels',
    slug: 'motivation-reels',
    icon: '🔥',
    keywords: ['motivation', 'motivational', 'motivate', 'mindset', 'stoic', 'sigma', 'success', 'growth', 'testosterone', 'discipline'],
    aliases: ['motivational-reels', 'motivation-mindset', 'motivation-and-mindset', 'motivation-amp'],
  },
  {
    name: 'Anime Reels',
    slug: 'anime-reels',
    icon: '⚡',
    keywords: ['anime', 'ghibli', 'manga', 'naruto', 'otaku', 'japanese'],
  },
  {
    name: 'Art & Craft',
    slug: 'art-and-craft',
    icon: '🎨',
    keywords: ['art', 'paper art', 'art & craft', 'craft', 'drawing', 'painting'],
    aliases: ['art-craft', 'art-and-craft-reels', 'art-reels', 'art-amp'],
  },
  {
    name: 'ASMR Reels',
    slug: 'asmr-reels',
    icon: '🎧',
    keywords: ['asmr', 'satisfying', 'glass cutting', 'restoration', 'whisper', 'relaxing'],
  },
  {
    name: 'Baby Reels',
    slug: 'baby-reels',
    icon: '👶',
    keywords: ['baby', 'babies', 'cute kids', 'baby podcast', 'baby dancing', 'baby food'],
  },
  {
    name: 'Business Reels',
    slug: 'business-reels',
    icon: '💼',
    keywords: ['business', 'entrepreneur', 'stock market', 'stock', 'growth', 'finance', 'startup', 'wealth'],
    aliases: ['business-finance', 'business-and-finance', 'business-amp'],
  },
  {
    name: 'Cars Reels',
    slug: 'cars-reels',
    icon: '🚗',
    keywords: ['car', 'cars', 'f1', 'vehicle', 'automotive', 'mafia cars', 'supercar'],
    aliases: ['cars-vehicles', 'cars-and-vehicles', 'cars-luxury', 'cars-and-luxury', 'cars-amp'],
  },
  {
    name: 'Cartoons & Animation',
    slug: 'cartoons-and-animation',
    icon: '📺',
    keywords: ['cartoon', 'cartoons', '3d cartoon', 'sharko', 'stickman', 'toons'],
    aliases: ['cartoon-reels', 'cartoons', 'cartoons-and-animation-reels', 'cartoon-amp'],
  },
  {
    name: 'Fashion Reels',
    slug: 'fashion-reels',
    icon: '👗',
    keywords: ['fashion', 'model', 'runway', 'outfit', 'style', 'glamour', 'korean'],
  },
  {
    name: 'Health Reels',
    slug: 'health-reels',
    icon: '🩺',
    keywords: ['health', 'skeleton', 'wellness', 'diet', 'doctor', 'fitness', 'medical'],
  },
  {
    name: 'Kids Reels',
    slug: 'kids-reels',
    icon: '🧸',
    keywords: ['kid', 'kids', 'baby', 'babies', 'children', 'cartoon', 'child'],
    aliases: ['kids-and-baby-reels', 'kids-baby', 'kids-amp'],
  },
  {
    name: 'Relationship Reels',
    slug: 'relationship-reels',
    icon: '❤️',
    keywords: ['couple', 'dosti', 'friendship', 'relationship', 'love', 'romantic', 'relatable', 'adult talks'],
  },
  {
    name: 'Celebrity Reels',
    slug: 'celebrity-reels',
    icon: '🌟',
    keywords: ['celebrity', 'anushka', 'famous', 'actor', 'star'],
  },
  {
    name: 'Devotional Reels',
    slug: 'devotional-reels',
    icon: '🙏',
    keywords: ['devotional', 'premanand', 'sanatan', 'god', 'krishna', 'shiva', 'bhakti', 'islamic', 'spiritual'],
    aliases: ['devotional-and-spiritual'],
  },
  {
    name: 'Education Reels',
    slug: 'education-reels',
    icon: '📚',
    keywords: ['education', 'tips', 'camera tips', 'tools', 'tips', 'learn', 'course'],
  },
  {
    name: 'Finance Reels',
    slug: 'finance-reels',
    icon: '💰',
    keywords: ['finance', 'stock market', 'invest', 'money', 'wealth', 'trading'],
  },
  {
    name: 'Influencer Reels',
    slug: 'influencer-reels',
    icon: '📱',
    keywords: ['influencer', 'viral influencer', 'creator', 'social media'],
  },
  {
    name: 'Luxury Reels',
    slug: 'luxury-reels',
    icon: '👑',
    keywords: ['luxury', 'billionaire', 'mafia cars', 'car & luxury', 'mansions'],
  },
  {
    name: 'Mindset Reels',
    slug: 'mindset-reels',
    icon: '🧠',
    keywords: ['mindset', 'stoic', 'sigma', 'attitude', 'discipline', 'mental'],
  },
  {
    name: 'Movie Reels',
    slug: 'movie-reels',
    icon: '🍿',
    keywords: ['movie', 'cinema', 'bollywood', 'webseries', 'hollywood', 'clips', 'film'],
  },
  {
    name: 'Religious Reels',
    slug: 'religious-reels',
    icon: '🛕',
    keywords: ['religious', 'premanand', 'sanatan', 'god', 'islamic', 'spiritual', 'dharma'],
  },
  {
    name: 'Spiritual & Devotional',
    slug: 'spiritual-and-devotional',
    icon: '🕉️',
    keywords: ['spiritual', 'premanand', 'sanatan', 'god', 'bhakti', 'soul'],
    aliases: ['spiritual-devotional', 'spiritual-reels', 'spiritual-amp'],
  },
  {
    name: 'Tech Reels',
    slug: 'tech-reels',
    icon: '💻',
    keywords: ['tech', 'technology', 'ai tech', 'gadget', 'gadgets', 'coding', 'software'],
  },
  {
    name: 'Tools & Tips',
    slug: 'tools-and-tips',
    icon: '🔧',
    keywords: ['tools', 'tools tips', 'camera tips', 'tips', 'utilities'],
    aliases: ['tools-tips', 'tools-reels', 'tools-amp'],
  },
  {
    name: 'Travel Reels',
    slug: 'travel-reels',
    icon: '✈️',
    keywords: ['travel', 'tourism', 'trip', 'explore', 'vacation', 'destination'],
  },
  {
    name: 'AI Story Reels',
    slug: 'ai-story-reels',
    icon: '📜',
    keywords: ['ai story', 'ai funny story', 'ai story chats', 'ai kahani'],
  },
  {
    name: 'Attitude Reels',
    slug: 'attitude-reels',
    icon: '🕶️',
    keywords: ['attitude', 'sigma', 'testosterone', 'male', 'swagger'],
  },
  {
    name: 'Car Reels',
    slug: 'car-reels',
    icon: '🚘',
    keywords: ['car', 'cars', 'f1', 'vehicle'],
  },
  {
    name: 'Collectibles Reels',
    slug: 'collectibles-reels',
    icon: '🏆',
    keywords: ['collectibles', 'unboxing', 'mini car', 'miniature'],
  },
  {
    name: 'Dance Reels',
    slug: 'dance-reels',
    icon: '💃',
    keywords: ['dance', 'dancing', 'dancer', 'dancers', 'baby dancing'],
  },
  {
    name: 'Emotional & Drama',
    slug: 'emotional-and-drama',
    icon: '🥺',
    keywords: ['emotional', 'dosti', 'friendship', 'sad', 'heart', 'feelings'],
    aliases: ['emotional-drama', 'emotional-reels', 'emotional-and-drama-reels', 'emotional-amp'],
  },
  {
    name: 'Inspirational Reels',
    slug: 'inspirational-reels',
    icon: '💫',
    keywords: ['inspiration', 'inspirational', 'humanity', 'kindness', 'motivation', 'motivational', 'uplifting'],
  },
  {
    name: 'Podcast Reels',
    slug: 'podcast-reels',
    icon: '🎙️',
    keywords: ['podcast', 'podcasts', 'interview', 'talk show'],
  },
  {
    name: 'Satisfying & ASMR',
    slug: 'satisfying-and-asmr',
    icon: '✨',
    keywords: ['satisfying', 'asmr', 'glass cutting', 'restoration'],
    aliases: ['satisfying-asmr', 'satisfying-reels', 'satisfying-and-asmr-reels', 'satisfying-amp'],
  },
  {
    name: 'Space & Universe',
    slug: 'space-and-universe',
    icon: '🌌',
    keywords: ['space', 'universe', 'cosmic', 'galaxy', 'astronomy'],
    aliases: ['space-universe', 'space-reels', 'space-and-universe-reels', 'space-amp'],
  },
  {
    name: 'Trending Reels',
    slug: 'trending-reels',
    icon: '📈',
    keywords: ['stop scrolling'],
  },
  {
    name: 'Unboxing Reels',
    slug: 'unboxing-reels',
    icon: '📦',
    keywords: ['unboxing', 'mini car', 'unpacking'],
  },
];

export function cleanCategoryName(name: string): string {
  return String(name || '')
    .replace(/&amp;?/gi, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Safely normalizes category slugs or names for reliable comparison.
 */
export function normalizeCategorySlug(str: string): string {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/&amp;?/gi, 'and')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const CATEGORY_REDIRECT_MAP: Record<string, string> = {
  'business-amp': 'business-reels',
  'business-finance': 'business-reels',
  'business-and-finance': 'business-reels',
  'cars-amp': 'cars-reels',
  'cars-vehicles': 'cars-reels',
  'cars-and-vehicles': 'cars-reels',
  'cars-luxury': 'cars-reels',
  'cars-and-luxury': 'cars-reels',
  'motivation-amp': 'motivation-reels',
  'motivation-mindset': 'motivation-reels',
  'motivation-and-mindset': 'motivation-reels',
  'motivational-reels': 'motivation-reels',
  'diy-amp': 'diy-reels',
  'diy-crafts': 'diy-reels',
  'diy-and-crafts': 'diy-reels',
  'lifestyle-amp': 'lifestyle-reels',
  'lifestyle-andamp': 'lifestyle-reels',
  'lifestyle-luxury': 'lifestyle-reels',
  'lifestyle-and-luxury': 'lifestyle-reels',
  'nature-amp': 'nature-reels',
  'nature-wildlife': 'nature-reels',
  'nature-and-wildlife': 'nature-reels',
  'sports-amp': 'sports-reels',
  'sports-fitness': 'sports-reels',
  'sports-and-fitness': 'sports-reels',
  'fitness-amp': 'fitness-reels',
  'fitness-sports': 'fitness-reels',
  'fitness-and-sports': 'fitness-reels',
  'kids-amp': 'kids-reels',
  'kids-baby': 'kids-reels',
  'kids-and-baby-reels': 'kids-reels',
  'art-animation-reels': 'animation-reels',
  'art-and-animation-reels': 'animation-reels',
  'animals-nature-reels': 'animals-reels',
  'animals-and-nature-reels': 'animals-reels',
  'devotional-spiritual': 'devotional-reels',
  'devotional-and-spiritual': 'devotional-reels',
  'gaming-trending-reels': 'gaming-reels',
  'gaming-and-trending-reels': 'gaming-reels',
  'art-amp': 'art-and-craft',
  'art-reels': 'art-and-craft',
  'art-craft': 'art-and-craft',
  'art-and-craft-reels': 'art-and-craft',
  'cartoon-amp': 'cartoons-and-animation',
  'cartoon-reels': 'cartoons-and-animation',
  cartoons: 'cartoons-and-animation',
  'cartoons-and-animation-reels': 'cartoons-and-animation',
  'spiritual-amp': 'spiritual-and-devotional',
  'spiritual-reels': 'spiritual-and-devotional',
  'spiritual-devotional': 'spiritual-and-devotional',
  'tools-amp': 'tools-and-tips',
  'tools-reels': 'tools-and-tips',
  'tools-tips': 'tools-and-tips',
  'tools-and-tips-reels': 'tools-and-tips',
  'emotional-amp': 'emotional-and-drama',
  'emotional-reels': 'emotional-and-drama',
  'emotional-drama': 'emotional-and-drama',
  'emotional-and-drama-reels': 'emotional-and-drama',
  'satisfying-amp': 'satisfying-and-asmr',
  'satisfying-reels': 'satisfying-and-asmr',
  'satisfying-asmr': 'satisfying-and-asmr',
  'satisfying-and-asmr-reels': 'satisfying-and-asmr',
  'space-amp': 'space-and-universe',
  'space-reels': 'space-and-universe',
  'space-universe': 'space-and-universe',
  'space-and-universe-reels': 'space-and-universe',
};

/**
 * Resolves raw category slug or name to a canonical non-amp category slug.
 */
export function canonicalizeCategorySlug(rawSlug?: string, rawName?: string): string {
  const cleanName = cleanCategoryName(rawName || '');
  const baseSlug = normalizeCategorySlug(rawSlug || cleanName);
  if (!baseSlug) return '';
  if (CATEGORY_REDIRECT_MAP[baseSlug]) {
    return CATEGORY_REDIRECT_MAP[baseSlug];
  }
  const byName = cleanName ? normalizeCategorySlug(cleanName) : '';
  if (byName && CATEGORY_REDIRECT_MAP[byName]) {
    return CATEGORY_REDIRECT_MAP[byName];
  }
  if (baseSlug.endsWith('-amp') && cleanName.includes('&')) {
    return normalizeCategorySlug(cleanName);
  }
  return baseSlug;
}

const CATEGORY_STOP_WORDS = new Set([
  'and',
  'or',
  'of',
  'the',
  'for',
  'with',
  'in',
  'to',
  'on',
  'by',
  'reels',
  'reel',
  'bundle',
  'bundles',
  'pack',
  'packs',
  'video',
  'videos',
  'short',
  'shorts',
  'clip',
  'clips',
  'hd',
  '4k',
  'full',
  'viral',
  'hot',
  'best',
  'new',
  'top',
  'free',
  'mega',
  'ultimate',
  'trending',
  'all',
  'amp',
  '&',
  '-',
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textContainsKeyword(corpus: string, rawKw: string): boolean {
  const kw = String(rawKw || '').trim().toLowerCase();
  if (!kw || CATEGORY_STOP_WORDS.has(kw) || /^[^a-z0-9]+$/i.test(kw)) {
    return false;
  }
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(kw)}(?:$|[^a-z0-9])`, 'i');
  return pattern.test(corpus);
}

/**
 * Checks if a given product belongs to a specific category slug or name.
 */
export function productMatchesCategory(
  product: BundleProduct | any,
  targetCategorySlug: string,
  categoriesList?: CategoryItem[]
): boolean {
  if (!targetCategorySlug || targetCategorySlug === 'all') return true;
  if (!product) return false;

  const targetClean = String(targetCategorySlug).trim().toLowerCase();
  const targetNorm = canonicalizeCategorySlug(targetCategorySlug) || normalizeCategorySlug(targetCategorySlug);

  // Trending Reels category includes featured/hot bundles
  if (targetNorm === 'trending-reels' && product.isHot) {
    return true;
  }

  // 1. Direct slug or category match on product fields (canonicalized)
  const prodSlug = String(product.categorySlug || '').toLowerCase();
  const prodSlugNorm = canonicalizeCategorySlug(product.categorySlug) || normalizeCategorySlug(product.categorySlug);
  if (prodSlug && (prodSlug === targetClean || prodSlugNorm === targetNorm)) {
    return true;
  }

  const prodCatName = cleanCategoryName(String(product.category || '')).toLowerCase();
  const prodCatNorm = canonicalizeCategorySlug(undefined, product.category) || normalizeCategorySlug(product.category);
  if (prodCatName && (prodCatName === targetClean || prodCatNorm === targetNorm)) {
    return true;
  }

  // 2. Extra category lists on product (from admin portal or tags)
  if (Array.isArray(product.categorySlugs)) {
    if (
      product.categorySlugs.some((s: any) => {
        if (typeof s !== 'string') return false;
        const sClean = s.toLowerCase();
        return sClean === targetClean || normalizeCategorySlug(s) === targetNorm;
      })
    ) {
      return true;
    }
  }

  if (Array.isArray(product.categories)) {
    if (
      product.categories.some((c: any) => {
        if (typeof c !== 'string') return false;
        const cClean = c.toLowerCase();
        return cClean === targetClean || normalizeCategorySlug(c) === targetNorm;
      })
    ) {
      return true;
    }
  }

  // 3. Find Category Definition across custom + competitor lists
  const lookup = categoriesList && categoriesList.length > 0 ? categoriesList : COMPETITOR_CATEGORIES;
  const catDef = lookup.find((c) => {
    if (!c) return false;
    const cSlug = String(c.slug || '').toLowerCase();
    const cName = String(c.name || '').toLowerCase();
    const cNorm = normalizeCategorySlug(c.slug);
    const cNameNorm = normalizeCategorySlug(c.name);

    if (cSlug === targetClean || cNorm === targetNorm) return true;
    if (cName === targetClean || cNameNorm === targetNorm) return true;
    if (c.id && (String(c.id).toLowerCase() === targetClean || normalizeCategorySlug(c.id) === targetNorm)) return true;
    if (Array.isArray(c.aliases)) {
      return c.aliases.some((a) => {
        const aClean = String(a).toLowerCase();
        return aClean === targetClean || normalizeCategorySlug(a) === targetNorm;
      });
    }
    return false;
  });

  // If category definition found, test product category against definition's names and aliases
  if (catDef) {
    const validSlugs = new Set([
      String(catDef.slug || '').toLowerCase(),
      normalizeCategorySlug(catDef.slug),
      String(catDef.name || '').toLowerCase(),
      normalizeCategorySlug(catDef.name),
      ...(Array.isArray(catDef.aliases) ? catDef.aliases.map((a) => String(a).toLowerCase()) : []),
      ...(Array.isArray(catDef.aliases) ? catDef.aliases.map(normalizeCategorySlug) : []),
    ]);

    if (prodSlug && validSlugs.has(prodSlug)) return true;
    if (prodSlugNorm && validSlugs.has(prodSlugNorm)) return true;
    if (prodCatName && validSlugs.has(prodCatName)) return true;
    if (prodCatNorm && validSlugs.has(prodCatNorm)) return true;

    if (Array.isArray(product.categories)) {
      if (product.categories.some((c: any) => typeof c === 'string' && (validSlugs.has(c.toLowerCase()) || validSlugs.has(normalizeCategorySlug(c))))) {
        return true;
      }
    }
  }

  // 4. Whole-word / boundary keyword and text corpus fallback
  const tagsList = Array.isArray(product.tags) ? product.tags : [];
  const extraCategoriesList = Array.isArray(product.categories) ? product.categories : [];
  const textCorpus = [
    String(product.title || ''),
    String(product.slug || ''),
    prodCatName,
    String(product.shortDescription || ''),
    ...tagsList.map(String),
    ...extraCategoriesList.map(String),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // For custom categories whose keywords were auto-generated by splitting the name,
  // avoid matching unrelated bundles by a single broad word (e.g. "story" in "Long Cartoon Story Bundle").
  if (catDef?.is_custom) {
    const cleanDefName = cleanCategoryName(catDef.name || '').toLowerCase();
    const meaningfulNameTokens = cleanDefName
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !CATEGORY_STOP_WORDS.has(w) && w !== 'long' && w !== 'story');

    const rawKws = Array.isArray(catDef.keywords)
      ? catDef.keywords.map((k) => String(k).trim().toLowerCase()).filter((k) => k && !CATEGORY_STOP_WORDS.has(k) && !/^[^a-z0-9]+$/.test(k))
      : [];

    const nameTokensSet = new Set(cleanDefName.split(/\s+/).filter(Boolean));
    const looksLikeAutoSplit =
      rawKws.length === 0 ||
      rawKws.every((k) => nameTokensSet.has(k));

    if (looksLikeAutoSplit) {
      if (cleanDefName && textContainsKeyword(textCorpus, cleanDefName)) {
        return true;
      }
      if (meaningfulNameTokens.length >= 2) {
        return meaningfulNameTokens.every((tok) => textContainsKeyword(textCorpus, tok));
      }
      if (meaningfulNameTokens.length === 1) {
        return textContainsKeyword(textCorpus, meaningfulNameTokens[0]);
      }
      return false;
    }

    return rawKws.some((kw) => textContainsKeyword(textCorpus, kw));
  }

  const keywordsToCheck: string[] = [];
  if (catDef && Array.isArray(catDef.keywords) && catDef.keywords.length > 0) {
    keywordsToCheck.push(...catDef.keywords);
  }
  if (catDef && catDef.name) {
    const derivedNameTerms = cleanCategoryName(catDef.name)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !CATEGORY_STOP_WORDS.has(w));
    keywordsToCheck.push(...derivedNameTerms);
  }
  const derivedTerms = targetNorm
    .split('-')
    .filter((w) => w.length > 2 && !CATEGORY_STOP_WORDS.has(w));
  keywordsToCheck.push(...derivedTerms);

  const filteredKeywords = Array.from(
    new Set(
      keywordsToCheck
        .map((k) => String(k).trim().toLowerCase())
        .filter((k) => k && !CATEGORY_STOP_WORDS.has(k) && !/^[^a-z0-9]+$/.test(k))
    )
  );

  if (filteredKeywords.length > 0) {
    return filteredKeywords.some((kw) => textContainsKeyword(textCorpus, kw));
  }

  return false;
}

/**
 * Computes live product counts for each category.
 */
export function calculateCategoryCounts(
  products: (BundleProduct | any)[],
  categoriesList?: CategoryItem[]
): Record<string, number> {
  const safeProducts = Array.isArray(products) ? products.filter(Boolean) : [];
  const lookup = categoriesList && categoriesList.length > 0 ? categoriesList : COMPETITOR_CATEGORIES;
  const counts: Record<string, number> = {
    all: safeProducts.length,
  };

  try {
    for (const cat of lookup) {
      let matchCount = 0;
      for (const prod of safeProducts) {
        if (productMatchesCategory(prod, cat.slug, lookup)) {
          matchCount++;
        }
      }
      counts[cat.slug] = matchCount;
    }
  } catch (err) {
    console.error('Error calculating category counts:', err);
  }

  return counts;
}

let cachedCustomCategories: CategoryItem[] | null = null;
let lastCatFetchTime = 0;

export function getDeletedCategoriesSync(): Set<string> {
  const set = new Set<string>();
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('vaultzet_deleted_categories');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((k) => set.add(String(k).toLowerCase()));
        }
      }
    } catch {}
  }
  return set;
}

export function getLocalCategoriesSync(): CategoryItem[] {
  const deleted = getDeletedCategoriesSync();
  const base = COMPETITOR_CATEGORIES.filter((c) => !deleted.has(c.slug.toLowerCase()));
  if (typeof window === 'undefined') return base;
  try {
    const raw = localStorage.getItem('vaultzet_custom_categories');
    if (!raw) return base;
    const custom = JSON.parse(raw);
    if (Array.isArray(custom) && custom.length > 0) {
      const validCustom = custom
        .filter((c: any) => c && c.name && !c.is_deleted && !deleted.has(String(c.slug || '').toLowerCase()) && (!c.id || !deleted.has(String(c.id).toLowerCase())))
        .map((c: any) => ({
          ...c,
          slug: canonicalizeCategorySlug(c.slug, c.name),
          name: cleanCategoryName(c.name),
          is_custom: true,
          count: Number(c.count || 0),
          icon: c.icon || '✨',
          bg: c.bg || '#fef2f2',
          border: c.border || '#fecaca',
          iconColor: c.iconColor || '#dc2626',
        }));

      // Sort newest first
      validCustom.sort((a: any, b: any) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return timeB - timeA;
      });

      const customSlugs = new Set(validCustom.map((c: any) => String(c.slug || '').toLowerCase()));
      const initialFiltered = base.filter((c) => !customSlugs.has(c.slug.toLowerCase()));
      return [...validCustom, ...initialFiltered];
    }
  } catch {}
  return base;
}

export async function fetchCustomCategories(force = false): Promise<CategoryItem[]> {
  const now = Date.now();
  if (!force && cachedCustomCategories && now - lastCatFetchTime < 15000) {
    return cachedCustomCategories;
  }

  const deletedSet = getDeletedCategoriesSync();
  const customCategoriesMap = new Map<string, CategoryItem>();

  const [{ getFirebaseDb }, { collection, getDocs, doc, getDoc }] = await Promise.all([
    import('@/lib/firebase'),
    import('firebase/firestore'),
  ]);
  const db = getFirebaseDb();

  // 1. Fetch from guaranteed cloud registry in products collection
  if (db) {
    try {
      const regSnap = await getDoc(doc(db, 'products', 'category-registry-v1'));
      if (regSnap.exists()) {
        const regData = regSnap.data();
        if (regData && typeof regData.description === 'string' && regData.description.trim()) {
          try {
            const parsed = JSON.parse(regData.description);
            let items: any[] = [];
            if (Array.isArray(parsed)) {
              items = parsed;
            } else if (parsed && typeof parsed === 'object') {
              if (Array.isArray(parsed.deleted_slugs)) {
                parsed.deleted_slugs.forEach((s: string) => deletedSet.add(String(s).toLowerCase()));
              }
              if (Array.isArray(parsed.categories)) {
                items = parsed.categories;
              }
            }
            items.forEach((c: any) => {
              const rawSlug = String(c.slug || '').toLowerCase();
              const slug = canonicalizeCategorySlug(c.slug, c.name);
              const id = String(c.id || slug).toLowerCase();
              if (c && c.name && !c.is_deleted && slug && !deletedSet.has(slug) && !deletedSet.has(rawSlug) && !deletedSet.has(id)) {
                customCategoriesMap.set(slug, {
                  id: c.id || slug,
                  name: cleanCategoryName(c.name),
                  slug,
                  count: Number(c.count || 0),
                  icon: c.icon || '✨',
                  bg: c.bg || '#fef2f2',
                  border: c.border || '#fecaca',
                  iconColor: c.iconColor || '#dc2626',
                  description: c.description || '',
                  keywords: Array.isArray(c.keywords) ? c.keywords : cleanCategoryName(c.name).toLowerCase().split(/\s+/),
                  created_at: c.created_at || c.createdAt || new Date().toISOString(),
                  is_custom: true,
                });
              }
            });
          } catch {}
        }
      }
    } catch (e) {
      // ignore
    }

    // 2. Fetch from secondary cloud backup in store_settings/branding
    try {
      const brandSnap = await getDoc(doc(db, 'store_settings', 'branding'));
      if (brandSnap.exists()) {
        const bData = brandSnap.data();
        if (bData && typeof bData.maintenance_message === 'string' && bData.maintenance_message.trim()) {
          try {
            const parsed = JSON.parse(bData.maintenance_message);
            let items: any[] = [];
            if (Array.isArray(parsed)) {
              items = parsed;
            } else if (parsed && typeof parsed === 'object') {
              if (Array.isArray(parsed.deleted_slugs)) {
                parsed.deleted_slugs.forEach((s: string) => deletedSet.add(String(s).toLowerCase()));
              }
              if (Array.isArray(parsed.categories)) {
                items = parsed.categories;
              }
            }
            items.forEach((c: any) => {
              const rawSlug = String(c.slug || '').toLowerCase();
              const slug = canonicalizeCategorySlug(c.slug, c.name);
              const id = String(c.id || slug).toLowerCase();
              if (c && c.name && !c.is_deleted && slug && !deletedSet.has(slug) && !deletedSet.has(rawSlug) && !deletedSet.has(id) && !customCategoriesMap.has(slug)) {
                customCategoriesMap.set(slug, {
                  id: c.id || slug,
                  name: cleanCategoryName(c.name),
                  slug,
                  count: Number(c.count || 0),
                  icon: c.icon || '✨',
                  bg: c.bg || '#fef2f2',
                  border: c.border || '#fecaca',
                  iconColor: c.iconColor || '#dc2626',
                  description: c.description || '',
                  keywords: Array.isArray(c.keywords) ? c.keywords : cleanCategoryName(c.name).toLowerCase().split(/\s+/),
                  created_at: c.created_at || c.createdAt || new Date().toISOString(),
                  is_custom: true,
                });
              }
            });
          } catch {}
        }
      }
    } catch (e) {
      // ignore
    }

    // 3. Fetch from direct categories collection (if accessible)
    try {
      const snap = await getDocs(collection(db, 'categories'));
      snap.docs.forEach((d) => {
        const data = d.data();
        const id = d.id.toLowerCase();
        const name = cleanCategoryName(String(data.name || 'Category'));
        const rawSlug = String(data.slug || '').toLowerCase();
        const slug = canonicalizeCategorySlug(data.slug, name);
        const isDeleted = Boolean(data.is_deleted || name === '[DELETED]');

        if (isDeleted) {
          deletedSet.add(id);
          if (slug) deletedSet.add(slug);
          if (rawSlug) deletedSet.add(rawSlug);
          if (slug) customCategoriesMap.delete(slug);
        } else if (slug && !deletedSet.has(id) && !deletedSet.has(slug) && !deletedSet.has(rawSlug)) {
          if (!customCategoriesMap.has(slug)) {
            customCategoriesMap.set(slug, {
              id: d.id,
              name,
              slug,
              count: Number(data.count || 0),
              icon: data.icon || '✨',
              bg: data.bg || '#fef2f2',
              border: data.border || '#fecaca',
              iconColor: data.iconColor || '#dc2626',
              description: data.description || '',
              keywords: Array.isArray(data.keywords) && data.keywords.length > 0 ? data.keywords : name.toLowerCase().split(/\s+/),
              created_at: data.created_at || data.createdAt || '',
              is_custom: true,
            });
          }
        }
      });
    } catch (e) {
      // direct categories collection might not have open rules yet
    }
  }

  // 4. Merge any local categories
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('vaultzet_custom_categories');
      if (raw) {
        const custom = JSON.parse(raw);
        if (Array.isArray(custom)) {
          custom.forEach((c: any) => {
            const rawSlug = String(c.slug || '').toLowerCase();
            const slug = canonicalizeCategorySlug(c.slug, c.name);
            const id = String(c.id || slug).toLowerCase();
            if (c && c.name && !c.is_deleted && slug && !deletedSet.has(slug) && !deletedSet.has(rawSlug) && !deletedSet.has(id) && !customCategoriesMap.has(slug)) {
              customCategoriesMap.set(slug, {
                id: c.id || slug,
                name: cleanCategoryName(c.name),
                slug,
                count: Number(c.count || 0),
                icon: c.icon || '✨',
                bg: c.bg || '#fef2f2',
                border: c.border || '#fecaca',
                iconColor: c.iconColor || '#dc2626',
                description: c.description || '',
                keywords: Array.isArray(c.keywords) ? c.keywords : cleanCategoryName(c.name).toLowerCase().split(/\s+/),
                created_at: c.created_at || c.createdAt || new Date().toISOString(),
                is_custom: true,
              });
            }
          });
        }
      }
    } catch {}
  }

  // Convert custom categories to array and sort newest first
  const customList = Array.from(customCategoriesMap.values());
  customList.sort((a, b) => {
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return timeB - timeA;
  });

  // Sync back to local storage for instant offline / reload access
  if (typeof window !== 'undefined') {
    try {
      if (customList.length > 0) {
        localStorage.setItem('vaultzet_custom_categories', JSON.stringify(customList));
      }
      if (deletedSet.size > 0) {
        localStorage.setItem('vaultzet_deleted_categories', JSON.stringify(Array.from(deletedSet)));
      }
    } catch {}
  }

  // 5. Combine: Place custom categories at the FRONT, followed by competitor categories
  const customSlugs = new Set(customList.map((c) => c.slug.toLowerCase()));
  const remainingCompetitor = COMPETITOR_CATEGORIES.filter(
    (cc) => !customSlugs.has(cc.slug.toLowerCase()) && !deletedSet.has(cc.slug.toLowerCase())
  );

  const combinedList = [...customList, ...remainingCompetitor];
  cachedCustomCategories = combinedList;
  lastCatFetchTime = now;
  return combinedList;
}


