/**
 * EDGE 3.0 design tokens — the single source of truth for web (CSS variables via theme.css)
 * and native (import these values directly in the Expo app).
 *
 * Rules baked in from the design review:
 *  - Burgundy, lavender and blush carry the brand. Green only means "done", amber only means "expiring/warning".
 *  - One type scale, one radius scale, two control heights.
 */

export const color = {
  burgundy: '#97144D', // Axis primary
  burgundyDeep: '#6E0F38',
  burgundyInk: '#4A0A26',
  cta: '#A11450', // buttons
  pink: '#C80F55', // accents, active states
  blush: '#FCEFF4', // soft brand fill
  blushStrong: '#F8DCE7',
  lavender: '#F4EBF9', // soft secondary fill
  lavenderStrong: '#E8D6F2',
  canvas: '#F1F4F7', // page background
  surface: '#FFFFFF',
  ink: '#1B1B22',
  ink2: '#4A4D57',
  ink3: '#676C79',
  line: '#E3E6EC',
  lineStrong: '#CDD2DA',
  coin: '#F5B700',
  success: '#16794A',
  successSoft: '#E7F5EC',
  warning: '#97144D',
  warningSoft: '#FCEFF4',
  danger: '#C62828',
  dangerSoft: '#FDECEC',
} as const;

/** Type scale. `web` applies ≥1024px, `phone` below. [size, lineHeight] in px. */
export const type = {
  hero: { web: [80, 84], phone: [40, 44] },
  h1: { web: [44, 50], phone: [30, 36] }, // chapter / page title (light + black-italic accent)
  h2: { web: [32, 38], phone: [24, 30] },
  h3: { web: [22, 28], phone: [20, 26] }, // sub-heading inside a chapter, never italic accent
  h4: { web: [18, 24], phone: [17, 22] },
  bodyL: { web: [18, 28], phone: [17, 26] },
  body: { web: [16, 24], phone: [16, 24] },
  bodyS: { web: [14, 20], phone: [14, 20] },
  caption: { web: [13, 18], phone: [13, 18] },
  micro: { web: [12, 16], phone: [12, 16] }, // smallest size allowed anywhere
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const control = { md: 44, lg: 56 } as const;
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64, 20: 80 } as const;
export const layout = { maxWidth: 1240, maxWidthWide: 1440, gutterWeb: 32, gutterPhone: 16, desktopBreakpoint: 1024, sectionGapWeb: 48, sectionGapPhone: 40 } as const;

export const motion = {
  fast: 150,
  base: 220,
  slow: 400,
  ease: 'cubic-bezier(.2,.8,.2,1)',
  emphasized: 'cubic-bezier(.3,0,0,1)',
} as const;

export const font = { family: 'Lato', fallback: ['LatoRupee', 'system-ui', 'sans-serif'] } as const;
