import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const disallowedPaths = [
    '/api/',
    '/admin/',
    '/cart',
    '/checkout',
    '/my-order',
    '/order-status',
    '/order-success',
    '/broad',
    '/earn/dashboard',
    '/earn/wallet',
    '/earn/orders',
    '/earn/settings',
    '/earn/login',
    '/earn/signup',
  ];

  const searchAndAiCrawlers = [
    // Major Search Engines
    'Googlebot',
    'Googlebot-Image',
    'Googlebot-Video',
    'Google-InspectionTool',
    'Bingbot',
    'msnbot',
    'Applebot',
    'DuckDuckBot',
    'YandexBot',
    'PetalBot',
    // OpenAI / ChatGPT Search
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    // Perplexity AI
    'PerplexityBot',
    'Perplexity-User',
    // Anthropic / Claude
    'ClaudeBot',
    'Claude-Web',
    'Claude-SearchBot',
    'Anthropic-AI',
    // Google AI / Gemini / Vertex
    'Google-Extended',
    'Google-CloudVertexBot',
    'GoogleOther',
    // Apple Intelligence
    'Applebot-Extended',
    // Meta AI
    'Meta-ExternalAgent',
    'Meta-ExternalFetcher',
    'FacebookBot',
    // xAI / Grok
    'xAI-Grok',
    'GrokBot',
    // DeepSeek, Mistral, Cohere, Amazon, ByteDance, DuckAssist, You, CommonCrawl, Research AI
    'DeepSeekBot',
    'MistralAI-User',
    'cohere-ai',
    'Amazonbot',
    'Bytespider',
    'DuckAssistBot',
    'YouBot',
    'CCBot',
    'Diffbot',
    'Timpibot',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/llms.txt', '/llms-full.txt'],
        disallow: disallowedPaths,
      },
      ...searchAndAiCrawlers.map((bot) => ({
        userAgent: bot,
        allow: ['/', '/llms.txt', '/llms-full.txt'],
        disallow: disallowedPaths,
      })),
    ],
    sitemap: [
      `${baseUrl}/sitemap.xml`,
      `${baseUrl}/sitemap-pages.xml`,
      `${baseUrl}/sitemap-categories.xml`,
      `${baseUrl}/sitemap-products.xml`,
    ],
    host: baseUrl,
  };
}
