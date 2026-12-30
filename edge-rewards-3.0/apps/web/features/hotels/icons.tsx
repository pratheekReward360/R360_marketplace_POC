import {
  Anchor,
  Baby,
  Beer,
  Bike,
  Bird,
  Briefcase,
  Building,
  Building2,
  Bus,
  BusFront,
  Castle,
  Coffee,
  ConciergeBell,
  CookingPot,
  Dog,
  Dumbbell,
  Fish,
  Flower2,
  House,
  Landmark,
  Laptop,
  Leaf,
  Map,
  MapPin,
  Moon,
  Music,
  PawPrint,
  Plane,
  PlugZap,
  Sailboat,
  ShoppingBag,
  Sparkles,
  SquareParking,
  Sun,
  Sunrise,
  Sunset,
  TrainFront,
  TramFront,
  Trees,
  Umbrella,
  UtensilsCrossed,
  VolumeX,
  Waves,
  Wheat,
  Wifi,
  Wind,
  Wine,
  type LucideIcon,
} from 'lucide-react';

const FEATURE: Record<string, LucideIcon> = {
  waves: Waves,
  sunset: Sunset,
  sunrise: Sunrise,
  leaf: Leaf,
  home: House,
  baby: Baby,
  castle: Castle,
  utensils: UtensilsCrossed,
  landmark: Landmark,
  coffee: Coffee,
  map: Map,
  trees: Trees,
  dog: Dog,
  umbrella: Umbrella,
  sailboat: Sailboat,
  fish: Fish,
  anchor: Anchor,
  wine: Wine,
  'concierge-bell': ConciergeBell,
  building: Building,
  'building-2': Building2,
  'cooking-pot': CookingPot,
  briefcase: Briefcase,
  dumbbell: Dumbbell,
  plane: Plane,
  'volume-x': VolumeX,
  'train-front': TrainFront,
  'tram-front': TramFront,
  'shopping-bag': ShoppingBag,
  moon: Moon,
  laptop: Laptop,
  beer: Beer,
  bike: Bike,
  bus: Bus,
  sun: Sun,
  bird: Bird,
  sparkles: Sparkles,
  wind: Wind,
  music: Music,
  wheat: Wheat,
};

export function FeatureIcon({ name, className }: { name: string; className?: string }) {
  const C = FEATURE[name] ?? Sparkles;
  return <C className={className ?? 'size-5'} strokeWidth={2} aria-hidden />;
}

const AMENITY: Record<string, LucideIcon> = {
  pool: Waves,
  spa: Flower2,
  beach: Umbrella,
  wifi: Wifi,
  gym: Dumbbell,
  breakfast: Coffee,
  restaurant: UtensilsCrossed,
  bar: Wine,
  parking: SquareParking,
  'airport-shuttle': BusFront,
  'kids-club': Baby,
  'pet-friendly': PawPrint,
  butler: ConciergeBell,
  'ev-charging': PlugZap,
};

export function AmenityIcon({ id, className }: { id: string; className?: string }) {
  const C = AMENITY[id] ?? Sparkles;
  return <C className={className ?? 'size-5'} strokeWidth={2} aria-hidden />;
}

const LANDMARK: Record<string, LucideIcon> = {
  beach: Umbrella,
  airport: Plane,
  sight: Landmark,
  food: UtensilsCrossed,
  transit: TrainFront,
  shopping: ShoppingBag,
};

export function LandmarkIcon({ kind, className }: { kind: string; className?: string }) {
  const C = LANDMARK[kind] ?? MapPin;
  return <C className={className ?? 'size-4'} strokeWidth={2} aria-hidden />;
}
