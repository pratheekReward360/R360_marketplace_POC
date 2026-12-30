import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Providers } from '@/lib/providers';
import { moreWeights } from './fonts/more-weights';
import { AppShell } from '@/components/shell/app-shell';
import './globals.css';

/** The weights every page opens with, preloaded. The others are in fonts/more-weights.ts. */
const lato = localFont({
  variable: '--font-lato',
  display: 'swap',
  src: [
    { path: './fonts/Lato-Light.woff2', weight: '300', style: 'normal' },
    { path: './fonts/Lato-Regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/Lato-Bold.woff2', weight: '700', style: 'normal' },
    { path: './fonts/Lato-BlackItalic.woff2', weight: '900', style: 'italic' },
  ],
});

/** Lato 1.x lacks ₹ and arrows in most weights; this tiny face fills just those glyphs. */
const latoRupee = localFont({
  variable: '--font-lato-rupee',
  display: 'swap',
  src: [
    { path: './fonts/LatoRupee-Medium.woff2', weight: '100 500', style: 'normal' },
    { path: './fonts/LatoRupee-Semibold.woff2', weight: '600 900', style: 'normal' },
  ],
  declarations: [{ prop: 'unicode-range', value: 'U+20B9, U+2190-2193' }],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: { default: 'EdgeStore · Axis Bank', template: '%s · EdgeStore' },
  description: 'Shop the Reward Store with your EDGE REWARD Points.',
  applicationName: 'EDGE REWARDS',
  icons: {
    icon: [
      { url: '/EdgeStore/assets/app/favicon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/EdgeStore/assets/app/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/EdgeStore/assets/app/apple-touch-icon.png',
  },
  // Home-screen app on iPhone: full screen, its own name under the icon.
  appleWebApp: { capable: true, title: 'EDGE', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#97144D',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${lato.variable} ${latoRupee.variable} ${moreWeights.variable}`}>
      <body className="min-h-dvh">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
