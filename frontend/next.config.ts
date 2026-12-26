import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  ...(process.env.BUILD_STANDALONE === 'true' ? { output: 'standalone' as const } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  transpilePackages: ['@smart-campus/shared'],
  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.extensionAlias = {
      '.js': ['.ts', '.tsx', '.js'],
      '.jsx': ['.tsx', '.jsx'],
    };
    return config;
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  compress: true,
  experimental: {
    optimizePackageImports: ['@smart-campus/shared'],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async rewrites() {
    const rawTarget =
      process.env.INTERNAL_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:4000/api/v1';
    const trimmedTarget = rawTarget.replace(/\/+$/, '');
    const target = trimmedTarget.endsWith('/api/v1') ? trimmedTarget : `${trimmedTarget}/api/v1`;

    return [
      // Direct pass-through for requests already prefixed with /api/v1/
      {
        source: '/api/v1/:path*',
        destination: `${target}/:path*`,
      },
      // Rewrite requests prefixed with /api/ (e.g. /api/auth/login -> http://localhost:4000/api/v1/auth/login)
      {
        source: '/api/:path*',
        destination: `${target}/:path*`,
      },
      // Rewrite branding assets directly if accessed without /api prefix
      {
        source: '/branding/assets/:path*',
        destination: `${target}/branding/assets/:path*`,
      },
      // Rewrite tenant-scoped public CMS uploads safely to host-verified backend endpoint
      {
        source: '/uploads/:tenantId/cms/:category/:fileName',
        destination: `${target}/cms/public/uploads/:tenantId/cms/:category/:fileName`,
      },
      // Rewrite public endpoints (e.g. /public/v1/plans -> http://localhost:4000/api/v1/public/v1/plans)
      {
        source: '/public/v1/:path*',
        destination: `${target}/public/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
