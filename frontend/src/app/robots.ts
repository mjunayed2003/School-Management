import type { MetadataRoute } from 'next';
import { getPlatformOrigin } from '@/lib/host-config';

export default function robots(): MetadataRoute.Robots {
  const isDev = process.env.NODE_ENV === 'development';
  const baseUrl = getPlatformOrigin(isDev);

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/pricing',
          '/features',
          '/institutions',
          '/apply',
          '/demo',
          '/find-institution',
          '/privacy',
          '/terms',
          '/admissions-info',
          '/notices',
          '/news',
          '/gallery',
          '/staff',
          '/contact',
        ],
        disallow: [
          '/dashboard',
          '/dashboard/*',
          '/portal',
          '/portal/*',
          '/platform',
          '/platform/*',
          '/admissions/status',
          '/2fa',
          '/account',
          '/login',
          '/reset',
          '/invite/*',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
