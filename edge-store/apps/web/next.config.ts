import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Served by the landing app under this path (see ../README.md). Links and routes get it automatically;
  // plain image paths in the code carry it already.
  basePath: '/EdgeStore',
  // Lets a second production build live beside the first (used for review snapshots).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  transpilePackages: ['@edge/tokens', '@edge/core', '@edge/api', '@edge/mocks'],
  images: {
    // Every photo is self-hosted under /assets (no outside image host), and next/image serves each
    // one at the size the screen needs, as AVIF or WebP. SVG logos are passed through untouched.
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  redirects: async () => [
    // There is no Home page: EdgeStore opens on the store.
    { source: '/', destination: '/store', permanent: false },
    // The address lives on the pay page now; old links keep their query.
    ...['/checkout', '/checkout/address'].map((source) => ({ source, destination: '/checkout/pay', permanent: false })),
  ],
  experimental: {
    useOffline: true,
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
