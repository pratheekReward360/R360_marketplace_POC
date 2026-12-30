import { Blocks, Dumbbell, Headphones, House, Luggage, Package, Refrigerator, Smartphone, Sparkles, Watch, type LucideIcon } from 'lucide-react';

/** The category data names its icon; a name this app does not know yet shows a plain box. */
const ICONS: Record<string, LucideIcon> = {
  phone: Smartphone,
  headphones: Headphones,
  home: House,
  watch: Watch,
  sparkles: Sparkles,
  luggage: Luggage,
  blocks: Blocks,
  dumbbell: Dumbbell,
  fridge: Refrigerator,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const I = ICONS[name] ?? Package;
  return <I className={className} aria-hidden />;
}
