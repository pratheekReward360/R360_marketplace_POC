import { TAXONOMY } from './taxonomy';

/**
 * The store has nine departments. Products that were stocked for a department it no longer has are looked at one by one:
 * those that belong in one of the nine are placed there, the rest (furniture among them) are not shown. Nothing is deleted from range/, so a
 * product comes back by giving it a place here.
 */

/** Shelves that moved whole: every product on them belongs in the new place. */
const SHELVES: Record<string, string> = {
  // Car & bike, music → Electronics, Mobile
  'car-accessories-dash-cams': 'cameras-dash-cams',
  'car-accessories-phone-mounts': 'phones-phone-holders',
  'studio-microphones': 'audio-microphones',
  'studio-audio-interfaces': 'audio-audio-interfaces',
  'studio-studio-monitors': 'audio-studio-monitors',
  // Garden → Home & Kitchen
  'gardening-pots-planters': 'decor-plants-planters',
  'outdoor-living-outdoor-lights': 'decor-outdoor-lights',
  // Car & bike → Appliances
  'car-care-vacuum-cleaners': 'appliances-vacuum-cleaners',
  'car-care-washers': 'appliances-pressure-washers',
  // Car & bike → Travel
  'motorbike-saddle-bags': 'luggage-bike-touring-bags',
  // Health, baby → Beauty & Personal Care
  'health-monitors-weighing-scales': 'personal-care-weighing-scales',
  'mobility-heating-pads': 'personal-care-heating-pads',
  'baby-care-baby-skincare': 'personal-care-baby-skincare',
  'baby-care-wipes': 'personal-care-wet-wipes',
  // Health → Sports & Outdoors
  'supplements-protein': 'fitness-sports-nutrition',
  'mobility-back-knee-supports': 'fitness-knee-supports',
};

/** Single products: a new place, or null for one that stays out although its shelf moved. Matched on the product id, first match wins. */
const PRODUCTS: Record<string, [match: RegExp, leaf: string | null][]> = {
  // Beds and blankets that warm are bedding; the pads and bottles are personal care.
  'mobility-heating-pads': [[/blanket|bed-warmer/, 'bed-bath-quilts-blankets']],
  // Knee supports are worn for sport. Back belts and posture braces are medical.
  'mobility-back-knee-supports': [[/back|posture/, null]],
  // Building sets that teach how things work.
  'learning-building-sets': [[/^(blix|smartivity|zephyr)-|gear-builders/, 'learning-science-craft-kits']],
  'studio-stands': [[/monitor|speaker/, 'audio-studio-monitors'], [/tablet|smartphone/, 'phones-phone-holders'], [/music-stand|guitar/, null], [/./, 'audio-microphone-stands']],
  // The kids' keyboards and drum kit are toys; stage pianos and guitars are not.
  'keyboards-portable-keyboards': [[/casio-sa-|harmony-32|junior/, 'toys-musical-toys']],
  'percussion-electronic-drums': [[/junior/, 'toys-musical-toys']],
  'childrens-books-picture-books': [[/noisy-sound-book/, 'toys-baby-toddler-toys']],
  'fittings-switches-sockets': [[/power-plate|power-strip|chargecube|powerbox|extension|socket-tower/, 'computers-power-strips']],
  // Cans and sprayers for house plants; hoses, sprinklers and timers are for a garden.
  'gardening-watering': [[/watering-can|plant-sprayer/, 'decor-plants-planters']],
  'gardening-pots-planters': [[/grow-bag|raised-garden-bed/, null]],
  'car-accessories-air-fresheners': [[/car-and-home/, 'decor-candles-home-fragrance']],
  'car-care-microfibre-cloths': [[/everyday|multipurpose|glass-cleaning/, 'home-storage-mops-brushes']],
  'baby-care-baby-bath': [[/bubble-bath-with/, 'personal-care-baby-skincare']],
};

/** Where a product is shown, or null when it belongs in none of the nine departments. */
export function placeOf(id: string, leaf: string): string | null {
  const own = PRODUCTS[leaf]?.find(([re]) => re.test(id));
  const place = own ? own[1] : (SHELVES[leaf] ?? leaf);
  return place && TAXONOMY.byId.has(place) ? place : null;
}

for (const place of [...Object.values(SHELVES), ...Object.values(PRODUCTS).flatMap((l) => l.flatMap(([, leaf]) => leaf ?? []))])
  if (TAXONOMY.byId.get(place)?.level !== 3) throw new Error(`No category ${place}`);
