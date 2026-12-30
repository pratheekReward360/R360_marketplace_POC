import localFont from 'next/font/local';

/**
 * The Lato weights a page can start without: the browser fetches each one when text first uses it, instead of every
 * page preloading all nine. The constant is called `lato` on purpose: next/font names the family after it, so these
 * weights join the family declared in app/layout.tsx.
 */
const lato = localFont({
  variable: '--font-lato-more',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  src: [
    { path: './Lato-Italic.woff2', weight: '400', style: 'italic' },
    { path: './Lato-Medium.woff2', weight: '500', style: 'normal' },
    { path: './Lato-Semibold.woff2', weight: '600', style: 'normal' },
    { path: './Lato-BoldItalic.woff2', weight: '700', style: 'italic' },
    { path: './Lato-Black.woff2', weight: '900', style: 'normal' },
  ],
});

export const moreWeights = lato;
