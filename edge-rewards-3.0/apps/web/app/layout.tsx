import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Providers } from '@/lib/providers';
import { AppShell } from '@/components/shell/app-shell';
import './globals.css';

const lato = localFont({
  variable: '--font-lato',
  display: 'swap',
  src: [
    { path: './fonts/Lato-Light.woff2', weight: '300', style: 'normal' },
    { path: './fonts/Lato-Regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/Lato-Italic.woff2', weight: '400', style: 'italic' },
    { path: './fonts/Lato-Medium.woff2', weight: '500', style: 'normal' },
    { path: './fonts/Lato-Semibold.woff2', weight: '600', style: 'normal' },
    { path: './fonts/Lato-Bold.woff2', weight: '700', style: 'normal' },
    { path: './fonts/Lato-BoldItalic.woff2', weight: '700', style: 'italic' },
    { path: './fonts/Lato-Black.woff2', weight: '900', style: 'normal' },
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
  title: { default: 'EDGE REWARDS · Axis Bank', template: '%s · EDGE REWARDS' },
  description: 'Fly, stay, shop, gift, pay bills and run subscriptions with your EDGE REWARD Points.',
  applicationName: 'EDGE REWARDS',
  icons: {
    icon: [
      { url: '/EdgeRewards3.0/assets/app/favicon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/EdgeRewards3.0/assets/app/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/EdgeRewards3.0/assets/app/apple-touch-icon.png',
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
    <html lang="en-IN" className={`${lato.variable} ${latoRupee.variable}`}>
      <body className="min-h-dvh">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
