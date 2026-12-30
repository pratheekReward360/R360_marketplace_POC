/* eslint-disable @next/next/no-img-element */
import { cn } from '@/lib/cn';

/** Axis Bank block: burgundy panel with the white Axis logo and the signature curve. */
export function AxisBlock({ height = 72, logoHeight = 26, className }: { height?: number; logoHeight?: number; className?: string }) {
  return (
    <span className={cn('flex shrink-0', className)} style={{ height }}>
      <span className="flex items-center bg-burgundy pl-[max(16px,calc((100vw-1240px)/2))] pr-2 max-lg:pl-4">
        <img src="/EdgeRewards3.0/assets/brand/axis_logo_white.svg" alt="Axis Bank" style={{ height: logoHeight }} />
      </span>
      <img src="/EdgeRewards3.0/assets/brand/menu_curve.svg" alt="" aria-hidden className="-ml-px" style={{ height, width: (height * 56) / 59 + 1 }} />
    </span>
  );
}

/** "open | EDGE REWARDS" wordmark. */
export function EdgeWordmark({ height = 22, white, className }: { height?: number; white?: boolean; className?: string }) {
  return <img src={white ? '/EdgeRewards3.0/assets/brand/open_edge_rewards_white.svg' : '/EdgeRewards3.0/assets/brand/open_edge_rewards.svg'} alt="open EDGE REWARDS" className={className} style={{ height }} />;
}

export function VersionChip({ className }: { className?: string }) {
  return <span className={cn('inline-flex h-5 items-center rounded-md bg-lavender px-1.5 text-[12px] font-bold text-burgundy', className)}>3.0</span>;
}
