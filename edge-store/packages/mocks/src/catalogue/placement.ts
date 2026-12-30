import type { Def } from '../domains/store-catalogue';
import { placeOf } from './merge';
import { TAXONOMY } from './taxonomy';

/** Current models first, and the thing a shelf is about before what goes with it. A place in the featured order, over the one the product came with. */
export const FEATURED: Record<string, number> = {
  'apple-iphone-18-pro-256-gb': 99, 'samsung-galaxy-s26-ultra-256-gb': 96, 'samsung-galaxy-s25-ultra-256-gb': 80,
  'samsung-galaxy-watch9-44-mm': 94, 'canon-pixma-g3010-wireless-printer': 62,
  'lg-446-l-double-door-fridge': 88, 'samsung-12-kg-front-load-washer-series-5': 87, 'voltas-1-5-ton-hot-and-cold-split-ac': 86, 'whirlpool-15-place-dishwasher': 74,
  'funskool-giggles-stacking-ring': 60, 'ss-vintage-elite-kashmir-willow-bat': 88,
};
/** Places that open below their neighbours: coolers after air conditioners, brush heads after brushes. */
export const AFTER: Record<string, number> = { 'air-conditioners-air-coolers': 10, 'oral-care-toothbrush-heads': 14 };

/** Where each product of the demo range sits: by its earlier shelf, then the first rule its id matches. The last rule catches the rest. */
const RULES: Record<string, [leaf: string, match?: RegExp][]> = {
  phones: [['computers-laptops', /macbook|laptop/], ['phones-tablets', /ipad|tab-s|pad-2/], ['phones-smartphones']],
  audio: [['audio-portable-speakers', /speaker|stone|soundlink/], ['audio-earbuds', /buds|airpods-(pro|4)|airdopes|nothing-ear/], ['audio-headphones']],
  wearables: [['wearables-fitness-bands', /-band$/], ['wearables-running-sports-watches', /garmin/], ['wearables-smartwatches']],
  'tv-gaming': [
    ['audio-soundbars', /soundbar/], ['tv-gaming-televisions', /-tv(-|$)/], ['tv-gaming-gaming-headsets', /gaming-headset/], ['tv-gaming-vr-headsets', /quest/],
    ['tv-gaming-gaming-mice-keyboards', /mouse|keyboard/], ['tv-gaming-controllers-wheels', /controller|wheel/], ['tv-gaming-game-consoles'],
  ],
  cameras: [['computers-printers-scanners', /printer/], ['cameras-instant-cameras', /instax/], ['cameras-action-360-cameras', /gopro|action|360/], ['cameras-compact-vlogging', /zv-1f|pocket|x100/], ['cameras-mirrorless-dslr']],
  appliances: [
    ['appliances-air-fryers-ovens', /fryer|oven/], ['appliances-coffee-machines', /espresso|coffee/], ['appliances-kettles-toasters', /kettle/], ['appliances-vacuum-cleaners', /vac/],
    ['appliances-air-purifiers', /purifier/], ['appliances-electric-cookers', /instant-pot/], ['appliances-mixers-blenders'],
  ],
  cookware: [
    ['cookware-pressure-cookers', /pressure-cooker/], ['cookware-coffee-tea-makers', /moka/], ['cookware-knives-kitchen-tools', /knife/], ['cookware-mugs-glasses', /mug|glass-set/],
    ['cookware-bottles-flasks', /thermosteel|bottle|tumbler/], ['cookware-dinner-sets-bowls', /bowl|dinner/], ['cookware-pots-pans-tawas'],
  ],
  decor: [
    ['bed-bath-cushions-covers', /cushion/], ['bed-bath-bedsheets', /bedsheet/], ['bed-bath-table-linen', /runner/], ['decor-smart-lighting', /hue|wifi/], ['decor-lamps', /lamp/], ['decor-candles-home-fragrance', /candle/],
    ['decor-vases-showpieces', /vase/], ['decor-mirrors', /mirror/], ['decor-plants-planters'],
  ],
  watches: [['wearables-smartwatches', /fastrack-reflex/], ['watches-chronographs', /chronograph/], ['watches-automatic-watches', /automatic|powermatic|presage/], ['watches-digital-sports-watches', /casio-vintage|g-shock|t-touch/], ['watches-everyday-watches']],
  footwear: [['footwear-running-shoes', /running|softride/], ['footwear-walking-shoes', /walking/], ['footwear-sandals-clogs', /clog|sandal/], ['footwear-sneakers']],
  bags: [['bags-wallets', /wallet/], ['bags-work-laptop-bags', /work-bag|laptop/], ['bags-totes', /tote/], ['bags-crossbody-sling-bags', /crossbody|sling|baggit-everyday/], ['bags-handbags-satchels']],
  accessories: [
    ['accessories-sunglasses', /sunglasses|glasses/], ['accessories-earrings', /earrings/], ['accessories-bracelets-anklets', /bracelet|anklet/], ['accessories-rings', /-ring$/], ['accessories-belts', /belt/], ['accessories-caps-hats', /cap$/],
    ['accessories-necklaces-pendants'],
  ],
  fragrance: [['fragrance-perfume-gift-sets', /gift-set/], ['fragrance-body-mists', /mist/], ['fragrance-eau-de-toilette-cologne', /toilette|cologne|eternity/], ['fragrance-eau-de-parfum']],
  grooming: [
    ['grooming-electric-toothbrushes', /toothbrush/], ['grooming-hair-removal', /ipl|epilator/], ['grooming-razors-shaving-kits', /razor|shaving-kit/], ['grooming-shavers-trimmers', /shaver|trimmer|clipper|multigroom/], ['grooming-hair-dryers-stylers'],
  ],
  skincare: [
    ['skincare-sunscreen', /sunscreen/], ['skincare-lip-care', /lip-/], ['skincare-cleansers-toners', /cleanser|toner|toning|tonic|rose-water/], ['skincare-serums-face-oils', /serum|oil|night-repair|hyaluronic-acid-2/], ['skincare-moisturisers'],
  ],
  makeup: [['makeup-mascara-kajal-eyes', /lash|kajal|eyeshadow/], ['makeup-lipstick', /lipstick/], ['makeup-foundation-face']],
  luggage: [['luggage-cabin-suitcases', /skybags-trooper/], ['luggage-luggage-sets', /set-of/], ['luggage-trunks', /trunk/], ['luggage-check-in-suitcases', /check-in|68-cm|69-cm|65-cm|28-inch/], ['luggage-cabin-suitcases']],
  // the Aktiv kit bag
  backpacks: [['backpacks-duffels-weekenders', /american-tourister-laptop-backpack-32-l/], ['backpacks-duffels-weekenders', /duffel|weekender/], ['backpacks-travel-backpacks-rucksacks', /rucksack|travel|transit/], ['backpacks-laptop-backpacks', /laptop/], ['backpacks-everyday-backpacks']],
  'accessories-travel': [
    ['accessories-travel-passport-card-holders', /passport|card-sleeve/], ['accessories-travel-neck-pillows', /pillow/], ['accessories-travel-locks-scales', /lock|scale/], ['accessories-travel-luggage-trackers', /airtag/],
    ['accessories-travel-power-banks-adapters', /power-bank|adapter/], ['accessories-travel-travel-towels', /towel/], ['accessories-travel-waist-pouches', /waist/], ['accessories-travel-packing-cubes-pouches'],
  ],
  toys: [
    ['toys-remote-control', /rc-|remote/], ['toys-dolls-playsets', /barbie|doll/], ['toys-cars-garages', /hot-wheels|maisto/], ['toys-soft-toys', /plush|jellycat/], ['toys-baby-toddler-toys', /fisher|giggles/], ['toys-art-dough', /play-doh/],
    ['toys-blasters-outdoor-play', /nerf/], ['toys-action-figures'],
  ],
  learning: [
    ['learning-puzzle-cubes', /rubiks/], ['learning-magnetic-tiles', /magna/], ['learning-building-sets', /lego/], ['learning-jigsaw-puzzles', /ravensburger/], ['learning-science-craft-kits', /kit$/], ['learning-card-games', /card-game/], ['learning-board-games'],
  ],
  'ride-ons': [['ride-ons-balance-bikes', /balance|strider/], ['ride-ons-tricycles', /tricycle|trike/], ['ride-ons-scooters', /scooter/], ['ride-ons-ride-on-cars-wagons', /wagon|coupe|car$/], ['ride-ons-kids-bikes']],
  fitness: [
    ['fitness-yoga-mats', /yoga-mat/], ['fitness-gym-gloves-shakers', /gloves|shaker/], ['fitness-dumbbells-kettlebells', /dumbbell|kettlebell/], ['fitness-treadmills-cycles', /treadmill|cycle/], ['fitness-massage-recovery', /massage|roller/], ['fitness-bands-balls'],
  ],
  sports: [['sports-table-tennis', /table-tennis/], ['sports-football', /football/], ['sports-badminton', /yonex|badminton/], ['sports-cricket', /cricket|^sg-|^ss-|mrf/], ['sports-tennis']],
  outdoor: [
    ['outdoor-electric-cycles', /electric-cycle/], ['outdoor-electric-scooters', /electric-scooter/], ['outdoor-kick-scooters', /adult-scooter/], ['outdoor-tents-camping', /tent/], ['outdoor-kayaks-water-sports', /kayak/], ['outdoor-cycling-gear', /helmet|computer/],
    ['outdoor-bicycles'],
  ],
};

/** Null for a product the store no longer shows. */
export function leafOf(d: Def) {
  const hit = RULES[d.sub!]!.find(([, re]) => !re || re.test(d.id))![0];
  const place = placeOf(d.id, hit);
  return place ? TAXONOMY.byId.get(place)! : null;
}
