import {
  Armchair,
  Bell,
  Car,
  CreditCard,
  Flag,
  Flame,
  Gift,
  Headset,
  Home,
  Landmark,
  Package,
  Plane,
  ReceiptIndianRupee as Receipt,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Ticket,
  Trophy,
  Tv,
  Users,
  Wifi,
  Zap,
  Droplet,
  type LucideIcon,
} from 'lucide-react';

/** API icon names → one consistent outline icon set (Lucide, 2px stroke). */
const map: Record<string, LucideIcon> = {
  'credit-card': CreditCard,
  zap: Zap,
  smartphone: Smartphone,
  wifi: Wifi,
  car: Car,
  plane: Plane,
  tag: Tag,
  users: Users,
  trophy: Trophy,
  armchair: Armchair,
  flag: Flag,
  headset: Headset,
  gift: Gift,
  bag: ShoppingBag,
  ticket: Ticket,
  receipt: Receipt,
  tv: Tv,
  gas: Flame,
  water: Droplet,
  home: Home,
  bank: Landmark,
  shield: ShieldCheck,
  package: Package,
  bell: Bell,
  sparkles: Sparkles,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  const C = map[name] ?? Sparkles;
  return <C className={className ?? 'size-5'} strokeWidth={2} aria-hidden />;
}

/** Icon in a soft brand tile — the one style for list icons. */
export function IconTile({ name, className, tone = 'blush' }: { name: string; className?: string; tone?: 'blush' | 'lavender' | 'burgundy' | 'warning' }) {
  const t = { blush: 'bg-blush text-burgundy', lavender: 'bg-lavender text-burgundy', burgundy: 'bg-burgundy text-white', warning: 'bg-warning-soft text-warning' }[tone];
  return (
    <span className={`grid size-11 shrink-0 place-items-center rounded-[14px] ${t} ${className ?? ''}`}>
      <Icon name={name} className="size-[20px]" />
    </span>
  );
}
