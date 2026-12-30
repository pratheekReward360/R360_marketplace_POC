import type { MetadataRoute } from 'next';

/** Installable app: "Add to Home Screen" on iPhone, "Install app" on Android and desktop Chrome. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/EdgeRewards3.0',
    name: 'EDGE REWARDS',
    short_name: 'EDGE',
    description: 'Fly, stay, shop, gift, pay bills and run subscriptions with your EDGE REWARD Points.',
    start_url: '/EdgeRewards3.0',
    scope: '/EdgeRewards3.0',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#97144D',
    theme_color: '#97144D',
    categories: ['finance', 'lifestyle', 'travel', 'shopping'],
    icons: [
      { src: '/EdgeRewards3.0/assets/app/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/EdgeRewards3.0/assets/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/EdgeRewards3.0/assets/app/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
