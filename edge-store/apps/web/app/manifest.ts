import type { MetadataRoute } from 'next';

/** Installable app: "Add to Home Screen" on iPhone, "Install app" on Android and desktop Chrome. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/EdgeStore',
    name: 'EdgeStore',
    short_name: 'EdgeStore',
    description: 'Shop the Reward Store with your EDGE REWARD Points.',
    start_url: '/EdgeStore/store',
    scope: '/EdgeStore',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#97144D',
    theme_color: '#97144D',
    categories: ['finance', 'lifestyle', 'shopping'],
    icons: [
      { src: '/EdgeStore/assets/app/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/EdgeStore/assets/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/EdgeStore/assets/app/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
