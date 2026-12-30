import type { NextConfig } from 'next';

/** Medusa's photos may come from its own address or a photo host. Set when the app is built. */
const medusaPhotos = process.env.STORE_BACKEND === 'medusa' ? [process.env.MEDUSA_URL, ...(process.env.MEDUSA_IMAGE_HOSTS ?? '').split(',').map((h) => h.trim() && `https://${h.trim()}`)].filter((u): u is string => !!u) : [];
/** Next.js refuses photos from a local address unless told; only a Medusa on this computer needs it. */
const medusaIsLocal = medusaPhotos.some((u) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(u).hostname));

const nextConfig: NextConfig = {
  // Served by the landing app under this path (see ../README.md). Links and routes get it automatically;
  // plain image paths in the code carry it already.
  basePath: '/EdgeStore',
  // Lets a second production build live beside the first (used for review snapshots).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  transpilePackages: ['@edge/tokens', '@edge/core', '@edge/api', '@edge/mocks', '@edge/orchestrator'],
  images: {
    // Every photo is self-hosted under /assets (no outside image host), and next/image serves each
    // one at the size the screen needs, as AVIF or WebP. SVG logos are passed through untouched.
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: medusaPhotos.map((u) => new URL('/**', u)),
    dangerouslyAllowLocalIP: medusaIsLocal,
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
