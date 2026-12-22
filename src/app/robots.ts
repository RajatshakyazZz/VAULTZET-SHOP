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

  const aiCrawlers = [
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'ClaudeBot',
    'Anthropic-AI',
    'Google-Extended',
    'Applebot-Extended',
    'CCBot',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: disallowedPaths,
      },
      ...aiCrawlers.map((bot) => ({
        userAgent: bot,
        allow: ['/', '/llms.txt', '/llms-full.txt'],
        disallow: disallowedPaths,
      })),
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
