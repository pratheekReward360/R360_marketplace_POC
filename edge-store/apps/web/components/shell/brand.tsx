/* eslint-disable @next/next/no-img-element */
import { cn } from '@/lib/cn';

/** Axis Bank block: burgundy panel with the white Axis logo and the signature curve. */
export function AxisBlock({ height = 72, logoHeight = 26, className }: { height?: number; logoHeight?: number; className?: string }) {
  return (
    <span className={cn('flex shrink-0', className)} style={{ height }}>
      <span className="flex items-center bg-burgundy pl-[max(32px,calc((100vw-var(--page))/2))] pr-2 max-lg:pl-4">
        <img src="/EdgeStore/assets/brand/axis_logo_white.svg" alt="Axis Bank" style={{ height: logoHeight }} />
      </span>
      <img src="/EdgeStore/assets/brand/menu_curve.svg" alt="" aria-hidden className="-ml-px" style={{ height, width: (height * 56) / 59 + 1 }} />
    </span>
  );
}

/** "open | EDGE REWARDS" wordmark. */
export function EdgeWordmark({ height = 22, white, className }: { height?: number; white?: boolean; className?: string }) {
  return <img src={white ? '/EdgeStore/assets/brand/open_edge_rewards_white.svg' : '/EdgeStore/assets/brand/open_edge_rewards.svg'} alt="open EDGE REWARDS" className={className} style={{ height }} />;
}

/** "EDGE STORE" wordmark: Lato Bold Italic outlines, as in "EDGE REWARDS". `height` is the height of the capitals. */
export function StoreWordmark({ height = 18, white, className }: { height?: number; white?: boolean; className?: string }) {
  return <img src={white ? '/EdgeStore/assets/brand/edge_store_white.svg' : '/EdgeStore/assets/brand/edge_store.svg'} alt="Edge Store" className={className} style={{ height }} />;
}
