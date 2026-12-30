'use client';

import Image from 'next/image';
import { Cake, Clapperboard, Fuel, Heart, Leaf, Plane, Shirt, ShoppingBag, ShoppingBasket, Smartphone, Sparkles, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import type { vouchers } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { brandArt, Coin } from '@/components/ui';

/**
 * Voucher art. One treatment for every brand (design-review fix): the brand's clean logo on the soft
 * field, optically normalised (see /assets/vouchers/marks), with the brand colour as a thin accent.
 * Sizes scale with the card (container query units), so the same art works from a 64px thumbnail
 * to the 520px hero.
 */

type BrandLike = Pick<vouchers.VoucherBrand, 'id' | 'name' | 'mark' | 'color'>;

export function BrandCardArt({ brand, amount, className, label = 'E-gift card', compact }: { brand: BrandLike; amount?: number | null; className?: string; label?: string | null; compact?: boolean }) {
  return (
    <div className={cn('@container relative aspect-[1.586] w-full overflow-hidden rounded-[clamp(12px,4.5cqw,22px)] border border-line bg-[radial-gradient(120%_95%_at_50%_18%,#ffffff_0%,#F6F2F8_78%)] shadow-raised', className)}>
      {/* brand accent: one crisp band at the foot */}
      <div className="absolute inset-x-0 bottom-0 h-[3.2%] min-h-1" style={{ background: brand.color }} />
      <div className={cn('absolute left-1/2 -translate-x-1/2', compact ? 'top-[16%] h-[58%] w-[86%]' : 'top-[13%] h-[50%] w-[78%]')}>
        <Image src={brand.mark} alt={brand.name} fill sizes="(min-width:1024px) 420px, 80vw" className="object-contain" loading={!compact ? 'eager' : undefined} />
      </div>
      {!compact && label && <p className="absolute left-[6%] top-[7.5%] text-[max(12px,3.1cqw)] font-bold uppercase leading-none tracking-[0.12em] text-ink-3">{label}</p>}
      {!compact && (
        <div className="absolute inset-x-[6%] bottom-[9%] flex items-end justify-between gap-2">
          <p className={cn('t-num font-black italic leading-none text-ink transition-opacity', amount ? 'opacity-100' : 'opacity-0')} style={{ fontSize: 'max(18px, 8.4cqw)' }}>
            {amount ? fmtINR(amount) : '₹0'}
          </p>
          <span className="flex items-center gap-1 pb-[0.4cqw] text-[max(12px,2.8cqw)] font-bold text-ink-3">
            <Coin size={14} /> EDGE REWARDS
          </span>
        </div>
      )}
    </div>
  );
}

/** Mini card for lists and summaries: the same soft field + accent, logo fitted tight. */
export function BrandThumb({ brand, width = 72, className }: { brand: Pick<vouchers.VoucherBrand, 'name' | 'thumb' | 'color'>; width?: number; className?: string }) {
  return (
    <span
      className={cn('relative block shrink-0 overflow-hidden rounded-[10px] border border-line bg-[radial-gradient(120%_95%_at_50%_18%,#ffffff_0%,#F6F2F8_80%)]', className)}
      style={{ width, height: Math.round(width / 1.586) }}
    >
      <span className="absolute inset-[8%_6%_14%]">
        <Image src={brand.thumb} alt={brand.name} fill sizes={`${width * 2}px`} className="object-contain" />
      </span>
      <span className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: brand.color }} />
    </span>
  );
}

/** Square brand art for chips: the app-icon tile when the kit has one (brandArt), else the square mark on white. */
function ChipArt({ logo, name, sizes }: { logo: string; name: string; sizes: string }) {
  const src = brandArt(logo);
  const tile = src.includes('/logos/');
  return <Image src={src} alt={name} fill sizes={sizes} className={tile ? 'object-cover' : 'object-contain p-[10%]'} />;
}

/* ---------------- Categories ---------------- */

const CATEGORY_ICON: Record<string, LucideIcon> = {
  shopping: ShoppingBag,
  food: UtensilsCrossed,
  fuel: Fuel,
  electronics: Smartphone,
  fashion: Shirt,
  grocery: ShoppingBasket,
  travel: Plane,
  entertainment: Clapperboard,
  wellness: Leaf,
};

export function CategoryIcon({ icon, className }: { icon: string; className?: string }) {
  const C = CATEGORY_ICON[icon] ?? Sparkles;
  return <C className={className ?? 'size-5'} strokeWidth={2} aria-hidden />;
}

/* ---------------- Gift designs ---------------- */

type Theme = vouchers.GiftDesign['theme'];

const THEME: Record<Theme, { bg: string; ink: 'light' | 'dark'; icon: LucideIcon; dots: string[] }> = {
  celebrate: { bg: 'linear-gradient(135deg,#6E0F38 0%,#97144D 55%,#C80F55 100%)', ink: 'light', icon: Sparkles, dots: ['#FF86B5', '#F5B700', '#ffffff', '#E8D6F2'] },
  birthday: { bg: 'linear-gradient(135deg,#FCEFF4 0%,#F8DCE7 100%)', ink: 'dark', icon: Cake, dots: ['#C80F55', '#F5B700', '#97144D', '#E8D6F2'] },
  thanks: { bg: 'linear-gradient(135deg,#F4EBF9 0%,#E8D6F2 100%)', ink: 'dark', icon: Heart, dots: ['#97144D', '#C80F55', '#ffffff'] },
  festive: { bg: 'radial-gradient(120% 110% at 85% 0%,#97144D 0%,#4A0A26 70%)', ink: 'light', icon: Sparkles, dots: ['#F5B700', '#FFD970', '#F5B700', '#ffffff'] },
};

// Fixed confetti positions (no randomness during render).
const DOTS = [
  [62, 12, 1.6, 0],
  [74, 26, 1.1, 1],
  [88, 14, 1.4, 2],
  [56, 34, 0.9, 3],
  [93, 38, 1.0, 0],
  [68, 48, 1.3, 1],
  [82, 56, 0.9, 2],
  [50, 16, 0.8, 1],
  [96, 64, 1.2, 3],
  [60, 62, 0.8, 0],
] as const;

export function GiftCardArt({
  theme,
  headline,
  brand,
  amount,
  recipient,
  className,
  bare,
}: {
  theme: Theme;
  headline: string;
  brand: Pick<vouchers.VoucherBrand, 'name' | 'logo'>;
  amount?: number | null;
  recipient?: string;
  className?: string;
  /** Picker thumbnails: no text, just the design. */
  bare?: boolean;
}) {
  const t = THEME[theme];
  const light = t.ink === 'light';
  const I = t.icon;
  return (
    <div className={cn('@container relative aspect-[1.586] w-full overflow-hidden rounded-[clamp(10px,4.5cqw,22px)] shadow-raised', !light && 'ring-1 ring-inset ring-black/5', className)} style={{ background: t.bg }}>
      <svg aria-hidden viewBox="0 0 100 63" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {DOTS.map(([x, y, r, c], i) => (i % 3 === 0 ? <rect key={i} x={x} y={y} width={r * 1.6} height={r * 0.8} rx={0.3} transform={`rotate(${i * 37} ${x} ${y})`} fill={t.dots[c % t.dots.length]} opacity={0.85} /> : <circle key={i} cx={x} cy={y} r={r * 0.6} fill={t.dots[c % t.dots.length]} opacity={0.8} />))}
      </svg>
      <I className={cn('absolute', bare ? 'bottom-[10%] left-[8%] size-[30%]' : '-bottom-[14%] -right-[6%] size-[46%]', bare ? (light ? 'text-white/80' : 'text-burgundy/70') : light ? 'text-white/12' : 'text-burgundy/10')} strokeWidth={bare ? 1.8 : 1.4} aria-hidden />
      {/* brand chip */}
      <span className="absolute right-[5%] top-[7%] aspect-square w-[17%] overflow-hidden rounded-[22%] bg-white shadow-card ring-1 ring-inset ring-black/[.06]">
        <ChipArt logo={brand.logo} name={brand.name} sizes="120px" />
      </span>
      {!bare && (
        <>
          <div className="absolute left-[6%] right-[26%] top-[8%]">
            <p className={cn('font-black italic leading-[1.02] text-balance', light ? 'text-white' : 'text-burgundy')} style={{ fontSize: 'max(16px, 7.4cqw)' }}>
              {headline}
              {recipient ? `, ${recipient}` : ''}
            </p>
          </div>
          <div className="absolute inset-x-[6%] bottom-[9%]">
            <p className={cn('t-num font-black italic leading-none', light ? 'text-white' : 'text-ink')} style={{ fontSize: 'max(18px, 8.4cqw)' }}>
              {amount ? fmtINR(amount) : '₹—'}
            </p>
            <p className={cn('mt-[1.6cqw] font-bold', light ? 'text-white/80' : 'text-ink-2')} style={{ fontSize: 'max(12px, 3.2cqw)' }}>
              {brand.name} e-gift card
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/** Hand-built total: coin, big tabular number, "pts" on the number's baseline. */
export function PtsTotal({ value, size = 's', className }: { value: number; size?: 's' | 'm'; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-ink', className)}>
      <Coin size={size === 's' ? 18 : 22} />
      <span className="inline-flex items-baseline gap-1">
        <span className={size === 's' ? 't-stat-s' : 't-stat'}>{fmtNum(value)}</span>
        <span className="text-[13px] font-semibold text-ink-3">pts</span>
      </span>
    </span>
  );
}
