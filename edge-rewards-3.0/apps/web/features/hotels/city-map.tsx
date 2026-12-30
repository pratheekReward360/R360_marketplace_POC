'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * A stylised city map drawn in SVG (no map library). Geometry lives in a 0–100 design space per city;
 * the view auto-fits the pins and matches the container's aspect ratio, so pins land exactly where
 * they should at any size. Pins and labels are HTML overlays (crisp text, real buttons).
 */

type Pt = [number, number];

interface CityDef {
  base: 'land' | 'water';
  land?: Pt[][];
  water?: Pt[][];
  parks?: Pt[][];
  sand?: Pt[][];
  lakes?: [cx: number, cy: number, rx: number, ry: number][];
  greens?: [cx: number, cy: number, rx: number, ry: number][];
  rivers?: { pts: Pt[]; w: number }[];
  roads?: { pts: Pt[]; major?: boolean }[];
  rings?: { cx: number; cy: number; rx: number; ry: number; major?: boolean }[];
  /** land-coloured strokes over water (e.g. the Palm's fronds) */
  landStrokes?: { d: string; w: number }[];
  labels: { x: number; y: number; text: string; water?: boolean }[];
  /**
   * Long, thin cities (a coastline, a peninsula) leave a landscape frame mostly empty. In landscape frames the drawing
   * is turned by this many degrees so the stays run corner to corner. Labels and pins stay upright.
   */
  tilt?: number;
}

const S = 10; // design unit → svg unit

/** Catmull-Rom → cubic Bézier, for organic coastlines. */
function smooth(pts: Pt[], closed = false) {
  const p = pts.map(([x, y]) => [x * S, y * S] as Pt);
  if (p.length < 3) return `M${p.map((q) => q.join(' ')).join(' L')}`;
  const get = (i: number) => (closed ? p[(i + p.length) % p.length]! : p[Math.max(0, Math.min(p.length - 1, i))]!);
  let d = `M${p[0]![0]} ${p[0]![1]}`;
  const n = closed ? p.length : p.length - 1;
  const far = (q: Pt) => Math.abs(q[0]) >= 1500 || Math.abs(q[1]) >= 1500;
  for (let i = 0; i < n; i++) {
    const p1 = get(i);
    const p2 = get(i + 1);
    // Straight edges to the far-away corners that close sea/land polygons (no overshoot slivers).
    if (far(p1) || far(p2)) {
      d += ` L${p2[0]} ${p2[1]}`;
      continue;
    }
    const p0 = far(get(i - 1)) ? p1 : get(i - 1);
    const p3 = far(get(i + 2)) ? p2 : get(i + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return closed ? d + ' Z' : d;
}

const FAR = 400;

const CITIES: Record<string, CityDef> = {
  MAA: {
    tilt: -35,
    base: 'land',
    water: [[[70, -FAR], [70, -20], [71, 10], [70.5, 25], [69.5, 38], [68.6, 48], [68.4, 58], [69.4, 68], [70.6, 78], [71.6, 88], [72.4, 100], [73, 140], [74, FAR], [FAR, FAR], [FAR, -FAR]]],
    rivers: [
      { pts: [[20, 40], [32, 42], [44, 44], [56, 45], [64, 46], [69, 46.4]], w: 7 },
      { pts: [[18, 66], [30, 64], [42, 63], [54, 62], [62, 63.4], [69, 64]], w: 10 },
      { pts: [[64, 20], [65, 40], [64.6, 60], [65.6, 80], [67, 100]], w: 4 },
    ],
    greens: [[42, 70, 4, 3], [62, 69, 2.6, 2]],
    rings: [{ cx: 48, cy: 55, rx: 24, ry: 26 }],
    roads: [
      { pts: [[64, 30], [56, 40], [50, 50], [44, 62], [38, 72], [32, 82], [26, 100]], major: true },
      { pts: [[66, 64], [64, 76], [64, 90], [66, 110]], major: true },
      { pts: [[67.4, 40], [67, 50], [67, 60]] },
      { pts: [[40, 30], [50, 40], [58, 52], [60, 62]] },
    ],
    labels: [
      { x: 60, y: 28, text: 'George Town' },
      { x: 52, y: 39.6, text: 'Egmore' },
      { x: 60.4, y: 50.4, text: 'Marina Beach' },
      { x: 54.6, y: 60.6, text: 'Mylapore' },
      { x: 43, y: 55.4, text: 'T. Nagar' },
      { x: 40, y: 74, text: 'Guindy' },
      { x: 63, y: 74.4, text: 'Besant Nagar' },
      { x: 33, y: 85, text: 'Airport' },
      { x: 64, y: 98, text: 'Kovalam' },
      { x: 86, y: 52, text: 'Bay of Bengal', water: true },
      { x: 30, y: 61, text: 'Adyar', water: true },
    ],
  },
  HYD: {
    base: 'land',
    lakes: [[50, 43, 6, 4.6], [24, 62, 4, 2.6], [70, 30, 3, 2], [14, 46, 2.4, 1.6]],
    rivers: [{ pts: [[-20, 66], [10, 64], [26, 66], [40, 64.4], [54, 63], [70, 64], [90, 62], [140, 64]], w: 6 }],
    greens: [[25, 49, 3.6, 2.6], [40, 38, 3, 2.4], [62, 46, 2.2, 1.6]],
    rings: [{ cx: 46, cy: 52, rx: 40, ry: 36, major: true }],
    roads: [
      { pts: [[50, 47], [51, 56], [52, 66], [52, 80], [50, 100], [50, 140]], major: true },
      { pts: [[10, 34], [20, 37], [30, 40], [42, 43], [50, 43]] },
      { pts: [[56, 43], [66, 38], [78, 32], [90, 26]] },
      { pts: [[50, 47], [44, 52], [32, 50], [24, 48]] },
    ],
    labels: [
      { x: 18, y: 31, text: 'HITEC City' },
      { x: 33, y: 47.4, text: 'Jubilee Hills' },
      { x: 42, y: 50, text: 'Banjara Hills' },
      { x: 25, y: 54, text: 'Golconda' },
      { x: 62, y: 71, text: 'Charminar' },
      { x: 57, y: 82, text: 'Falaknuma' },
      { x: 50, y: 95, text: 'Airport' },
      { x: 50, y: 49.6, text: 'Hussain Sagar', water: true },
      { x: 78, y: 60, text: 'Musi', water: true },
    ],
  },
  CCU: {
    base: 'land',
    rivers: [{ pts: [[22, -40], [26, 0], [30, 18], [33, 32], [34, 44], [33, 56], [30, 68], [28, 82], [30, 100], [34, 140]], w: 18 }],
    lakes: [[58, 70, 4, 1.8], [72, 50, 3, 2]],
    greens: [[41, 54, 4.4, 5], [48, 60, 1.6, 1.2], [76, 34, 4, 3]],
    roads: [
      { pts: [[40, 0], [41, 20], [42, 36], [44, 50], [46, 62], [50, 76], [54, 100]], major: true },
      { pts: [[42, 36], [55, 36], [66, 38], [78, 40], [100, 42]], major: true },
      { pts: [[20, 38], [28, 40], [36, 41], [42, 41]] },
      { pts: [[78, 40], [79, 26], [80, 12], [82, 0]] },
      { pts: [[46, 52], [54, 58], [58, 68]] },
    ],
    labels: [
      { x: 43, y: 36, text: 'Dalhousie' },
      { x: 51.6, y: 48, text: 'Esplanade' },
      { x: 52, y: 55.6, text: 'Park Street' },
      { x: 41, y: 63, text: 'Maidan' },
      { x: 61, y: 64, text: 'Ballygunge' },
      { x: 80, y: 46, text: 'New Town' },
      { x: 81, y: 9, text: 'Airport' },
      { x: 17, y: 44, text: 'Howrah' },
      { x: 24, y: 74, text: 'Hooghly', water: true },
    ],
  },

  GOI: {
    tilt: -40,
    base: 'land',
    water: [
      [[29, -FAR], [29, -20], [30, 0], [31.5, 6], [33, 11], [33.6, 13.4], [35, 15], [35.4, 18], [36, 22], [36.4, 26], [36, 30], [35.4, 33.5], [34.2, 36.5], [33.2, 38.4], [34, 40.4], [36, 42], [38.5, 45], [38, 47.5], [37.5, 49], [39, 51], [39.6, 54], [40, 58], [40.2, 64], [40.8, 70], [41.4, 76], [43, 81], [45.5, 85], [48.5, 89], [50, 92], [51.5, 95], [53, 100], [54, 120], [56, FAR], [-FAR, FAR], [-FAR, -FAR]],
    ],
    rivers: [
      { pts: [[32.6, 12.6], [40, 12], [48, 10.5], [58, 11], [70, 9], [85, 10], [140, 8]], w: 7 },
      { pts: [[31.8, 40.2], [38, 40.6], [44, 40.8], [50, 40], [58, 38], [68, 37], [80, 35], [140, 34]], w: 13 },
      { pts: [[37.6, 52], [44, 53.5], [52, 55.5], [62, 57], [72, 60], [85, 61], [140, 60]], w: 14 },
      { pts: [[41, 74], [46, 75], [52, 73], [60, 74]], w: 5 },
    ],
    greens: [[86, 26, 12, 14], [84, 78, 12, 16], [64, 30, 5, 4]],
    roads: [
      { pts: [[56, -40], [55, 0], [52, 12], [50, 22], [49, 32], [50, 40], [49, 48], [48, 56], [47, 64], [48, 72], [52, 80], [56, 88], [60, 100], [64, 140]], major: true },
      { pts: [[38, 10], [39, 20], [39.5, 30], [39, 36], [41.5, 42], [46, 43.5], [53, 42.5], [62, 41.6]] },
      { pts: [[42, 60], [43, 70], [46, 80], [51, 90]] },
      { pts: [[44, 58], [48, 56.5]] },
      { pts: [[52, 42.5], [62, 49], [70, 50]] },
    ],
    labels: [
      { x: 40.5, y: 16.6, text: 'Vagator' },
      { x: 41.6, y: 22.4, text: 'Anjuna' },
      { x: 42, y: 29.4, text: 'Calangute' },
      { x: 41.4, y: 35.2, text: 'Candolim' },
      { x: 48.6, y: 46.6, text: 'Panjim' },
      { x: 55.4, y: 44.4, text: 'Old Goa' },
      { x: 47.6, y: 59.6, text: 'Dabolim' },
      { x: 49.6, y: 68.4, text: 'Margao' },
      { x: 46.6, y: 74.6, text: 'Benaulim' },
      { x: 55.6, y: 93.6, text: 'Palolem' },
      { x: 64, y: 50.6, text: 'Ponda' },
      { x: 16, y: 56, text: 'Arabian Sea', water: true },
      { x: 66, y: 35.6, text: 'Mandovi', water: true },
      { x: 70, y: 62.8, text: 'Zuari', water: true },
    ],
  },
  BOM: {
    tilt: -45,
    base: 'water',
    land: [
      [[30, -FAR], [30, -20], [33, 0], [36, 8], [37.5, 12], [38, 18], [37.2, 24], [36, 30], [35.6, 34], [36.6, 38], [37, 42], [36.2, 46], [36.8, 52], [37.6, 58], [38.6, 63], [39, 67], [40, 70], [39, 74], [38.6, 78], [40, 83], [42.5, 87], [44, 92], [45.2, 96], [46.4, 94], [47.6, 89], [49, 85], [51, 80], [53, 74], [55, 66], [56.5, 58], [58, 50], [60, 44], [61.5, 38], [63, 30], [65, 22], [66, 12], [67, 0], [68, -20], [68, -FAR]],
      [[75, -FAR], [74, -20], [73, 10], [75, 30], [77, 45], [80, 60], [82, 75], [85, 90], [90, 120], [92, FAR], [FAR, FAR], [FAR, -FAR]],
      [[70, 86], [73, 85], [75.5, 87.5], [74, 91], [70.6, 90.6]],
    ],
    rivers: [{ pts: [[33.6, 37.6], [40, 38.2], [46, 39], [50, 40.6]], w: 8 }],
    greens: [[54, -2, 9, 10], [49.6, 42.6, 1.6, 1.2], [44.6, 82.6, 1.4, 1]],
    roads: [
      { pts: [[45, -40], [44, 5], [43, 18], [42, 30], [41.4, 38], [40.6, 46], [41, 56], [42.6, 64], [43.6, 74], [45, 86]], major: true },
      { pts: [[36.2, 38.4], [36.8, 46.4]], major: true },
      { pts: [[57, 50], [53, 66], [49, 80], [46.6, 88]], major: true },
      { pts: [[39.4, 63.6], [40.4, 70], [41.6, 76], [44, 84]] },
      { pts: [[38, 12], [46, 16], [52, 18]] },
      { pts: [[41.2, 34], [48, 37.4], [56, 40]] },
    ],
    labels: [
      { x: 42.6, y: 10.4, text: 'Juhu' },
      { x: 40.6, y: 30.6, text: 'Bandra' },
      { x: 53.4, y: 36.2, text: 'BKC' },
      { x: 41, y: 51, text: 'Worli' },
      { x: 45.6, y: 72.6, text: 'Marine Drive' },
      { x: 50, y: 91.6, text: 'Colaba' },
      { x: 52.6, y: 15.6, text: 'Airport' },
      { x: 18, y: 58, text: 'Arabian Sea', water: true },
      { x: 64, y: 76, text: 'Mumbai Harbour', water: true },
    ],
  },
  DEL: {
    tilt: 15,
    base: 'land',
    rivers: [{ pts: [[73, -40], [72, 0], [69, 15], [68, 25], [69.5, 35], [71, 45], [73, 55], [74, 65], [73, 75], [76, 88], [80, 100], [84, 140]], w: 12 }],
    greens: [[40, 28, 5, 8], [51, 58, 2, 1.4], [57.6, 56.4, 2.2, 1.6], [47.6, 70.6, 2.4, 1.6], [42, 80, 3, 2.4], [55, 49, 1.6, 1]],
    rings: [
      { cx: 52, cy: 48, rx: 27, ry: 25, major: true },
      { cx: 48, cy: 46, rx: 42, ry: 38 },
      { cx: 52.4, cy: 42, rx: 2.2, ry: 2.2 },
      { cx: 52.4, cy: 42, rx: 3.6, ry: 3.6 },
    ],
    roads: [
      { pts: [[46, 54], [38, 64], [30, 73], [24, 80], [10, 96], [0, 110]], major: true },
      { pts: [[52.4, 45.6], [52.6, 48], [58, 48]] },
      { pts: [[52.4, 38.4], [56, 33], [61, 28.6], [65, 26]] },
      { pts: [[46, 60], [46.4, 66], [46.6, 72], [45, 82]] },
    ],
    labels: [
      { x: 62.6, y: 23.4, text: 'Old Delhi' },
      { x: 52.6, y: 46, text: 'Connaught Place' },
      { x: 42.4, y: 59.4, text: 'Chanakyapuri' },
      { x: 58.6, y: 52.6, text: 'India Gate' },
      { x: 46.6, y: 76, text: 'Hauz Khas' },
      { x: 26.4, y: 83.6, text: 'Aerocity' },
      { x: 79, y: 40, text: 'Yamuna', water: true },
    ],
  },
  BLR: {
    base: 'land',
    lakes: [[50, 20, 3, 2], [44, 33, 1.6, 1.2], [57.6, 45, 2.4, 1.6], [68, 72, 7, 3], [80, 66, 3.6, 2], [54, 66, 2.4, 1.6]],
    greens: [[49, 47.4, 3.2, 2.4], [47, 58.4, 2.6, 2.2], [44, 3, 7, 5], [52.6, 8.4, 3, 2]],
    rings: [{ cx: 55, cy: 48, rx: 26, ry: 24, major: true }],
    roads: [
      { pts: [[50, 46], [50, 30], [52, 20], [55, 10], [58, 0], [60, -40]], major: true },
      { pts: [[56, 50], [66, 50], [76, 51], [88, 52], [140, 52]], major: true },
      { pts: [[50, 49.4], [58, 49.4], [63, 48]] },
      { pts: [[54, 54], [57, 62], [60, 72], [62, 90]] },
    ],
    labels: [
      { x: 51, y: 55, text: 'Lavelle Road' },
      { x: 64.6, y: 51.6, text: 'Indiranagar' },
      { x: 88, y: 56.4, text: 'Whitefield' },
      { x: 55.4, y: 13.6, text: 'Devanahalli' },
      { x: 58.6, y: 63.6, text: 'Koramangala' },
      { x: 68, y: 77.4, text: 'Bellandur', water: true },
    ],
  },
  DXB: {
    base: 'land',
    water: [
      [[-FAR, 70], [-20, 70], [5, 63], [10, 61], [14, 57], [20, 52], [28, 47], [36, 42], [46, 36], [56, 30], [66, 24], [76, 17], [82, 13], [90, 8], [100, 3], [120, -6], [FAR, -6], [FAR, -FAR], [-FAR, -FAR]],
    ],
    sand: [[[40, 72], [70, 62], [100, 70], [130, 80], [FAR, 90], [FAR, FAR], [-FAR, FAR], [-FAR, 110], [20, 100]]],
    rivers: [{ pts: [[82, 13], [85, 17], [87, 21], [90, 25], [94, 30], [100, 34], [140, 38]], w: 8 }],
    lakes: [[64, 80, 2.4, 1.4]],
    landStrokes: [
      { d: `M${21.6 * S} ${50.6 * S} L${13 * S} ${40 * S}`, w: 14 },
      { d: `M${3 * S} ${41 * S} A ${9.6 * S} ${8 * S} 0 0 1 ${22 * S} ${33 * S}`, w: 9 },
      ...[0, 1, 2, 3, 4].map((i) => {
        const t = 0.35 + i * 0.14;
        const x = 21.6 + (13 - 21.6) * t;
        const y = 50.6 + (40 - 50.6) * t;
        return { d: `M${(x - 3.2) * S} ${(y - 0.8) * S} L${(x + 3.2) * S} ${(y + 0.8) * S}`, w: 6 };
      }),
    ],
    roads: [
      { pts: [[-40, 84], [-20, 78], [10, 70], [30, 58], [50, 46], [62, 40], [75, 30], [90, 22], [100, 16], [140, 4]], major: true },
      { pts: [[0, 86], [30, 71], [60, 53], [90, 36]] },
      { pts: [[62, 40], [66, 60], [70, 80], [72, 110]] },
    ],
    labels: [
      { x: 13, y: 46.4, text: 'Palm Jumeirah' },
      { x: 13, y: 65.4, text: 'Dubai Marina' },
      { x: 62.6, y: 44, text: 'Downtown' },
      { x: 80.4, y: 25.4, text: 'Al Fahidi' },
      { x: 73, y: 91.4, text: 'Al Marmoom' },
      { x: 95, y: 37, text: 'Airport' },
      { x: 34, y: 20, text: 'Arabian Gulf', water: true },
    ],
  },
  SIN: {
    tilt: -55,
    base: 'water',
    land: [
      [[2, 40], [8, 30], [18, 24], [30, 20], [42, 18], [55, 17], [68, 18], [80, 22], [90, 28], [97, 36], [99, 44], [95, 52], [86, 56], [76, 58], [68, 62], [63, 66], [58, 67], [54, 68], [50, 69], [44, 67], [36, 64], [26, 62], [16, 58], [8, 52], [3, 46]],
      [[38, 80], [44, 78], [50, 79], [53, 82], [50, 85], [43, 86], [38, 84]],
      [[-FAR, -FAR], [FAR, -FAR], [FAR, 10], [90, 14], [60, 8], [30, 8], [0, 14], [-FAR, 16]],
    ],
    lakes: [[59.4, 63.6, 2.6, 1.8]],
    greens: [[44, 32, 8, 6], [42, 44, 2, 1.6], [62.4, 65.6, 2, 1.2]],
    roads: [
      { pts: [[6, 44], [30, 42], [50, 40], [70, 38], [92, 36]], major: true },
      { pts: [[45, 18], [48, 40], [52, 60]], major: true },
      { pts: [[60, 64], [75, 56], [90, 46]] },
      { pts: [[46.6, 69], [45.6, 79]] },
    ],
    labels: [
      { x: 47.6, y: 49.4, text: 'Orchard' },
      { x: 63, y: 59.2, text: 'Marina Bay' },
      { x: 50.4, y: 71.6, text: 'Tanjong Pagar' },
      { x: 45.6, y: 89, text: 'Sentosa' },
      { x: 90, y: 44, text: 'Changi' },
      { x: 76, y: 82, text: 'Singapore Strait', water: true },
    ],
  },
  DPS: {
    tilt: 50,
    base: 'water',
    land: [
      [[-FAR, -FAR], [FAR, -FAR], [FAR, 30], [100, 32], [90, 38], [84, 46], [80, 56], [76, 64], [72, 70], [66, 72], [60, 72], [55, 70], [50, 66], [46, 62], [42, 58], [38, 55], [34, 51], [30, 47], [24, 42], [16, 36], [8, 30], [-FAR, 22]],
      [[46, 69], [52, 71], [58, 73], [64, 74], [70, 77], [73, 82], [70, 87], [64, 90], [56, 92], [48, 93], [41, 92], [36, 89], [35, 85], [38, 80], [42, 75]],
    ],
    greens: [[57, 9, 6, 4], [40, 10, 6, 5], [70, 20, 6, 4]],
    roads: [
      { pts: [[55, 14], [52, 30], [48, 45], [45, 56], [47, 64], [52, 72], [58, 80], [64, 82]], major: true },
      { pts: [[28, 45], [34, 52], [40, 57], [46, 62]] },
      { pts: [[50, 74], [44, 82], [40, 88]] },
      { pts: [[42.6, 67], [49, 66.4]] },
    ],
    labels: [
      { x: 55, y: 19, text: 'Ubud' },
      { x: 31, y: 52.4, text: 'Canggu' },
      { x: 40.4, y: 60.6, text: 'Seminyak' },
      { x: 41, y: 92.4, text: 'Uluwatu' },
      { x: 68, y: 86.6, text: 'Nusa Dua' },
      { x: 46, y: 70.6, text: 'Airport' },
      { x: 18, y: 80, text: 'Indian Ocean', water: true },
    ],
  },
};

const FALLBACK: CityDef = {
  base: 'land',
  rivers: [{ pts: [[20, -40], [30, 20], [45, 45], [40, 70], [55, 140]], w: 10 }],
  rings: [{ cx: 50, cy: 50, rx: 26, ry: 22, major: true }],
  roads: [
    { pts: [[0, 50], [100, 50]], major: true },
    { pts: [[50, 0], [50, 100]] },
  ],
  labels: [],
};

export const C = {
  land: '#F5F2F7',
  water: '#DCE2F0',
  green: '#E9E4EE',
  sand: '#F2EAEC',
  road: '#FFFFFF',
  roadEdge: '#E1DCE6',
};

export interface MapPin {
  id: string;
  x: number;
  y: number;
  /** price pins show text; landmarks show an icon; a dot is a quiet marker with no pill (a sold-out stay) */
  kind: 'price' | 'place' | 'landmark' | 'dot';
  label: ReactNode;
  icon?: ReactNode;
  active?: boolean;
  muted?: boolean;
  /** Fit the view to this pin even if `fit` is narrowed */
  fit?: boolean;
  onClick?: () => void;
  onHover?: (on: boolean) => void;
  title?: string;
  /** Approximate pill width in px (for nudging overlapping price pins apart) */
  w?: number;
}

type Rect = { l: number; t: number; r: number; b: number };
const hit = (a: Rect, b: Rect) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

const PILL_H = 40;
const pillW = (p: MapPin) => (p.w ?? 72) + 4;
/** Landmark label width in px (icon excluded); 0 when it has no label. */
const labelW = (p: MapPin) => (typeof p.label === 'string' && p.label ? p.label.length * 6.6 + 14 : 0);
const ICON_R = 14;
/** A landmark's icon sits exactly on its spot; the label hangs to one side. */
type Side = 'r' | 'l' | 't' | 'b' | 'icon' | 'none';
/** Label height (12px text) and its gap from the icon's centre when it sits above or below. */
const LABEL_H = 20;
const LABEL_OFF = 18;
const landmarkRect = (x: number, y: number, side: Side, lw: number): Rect => {
  const half = Math.max(ICON_R, lw / 2);
  if (side === 'r') return { l: x - ICON_R, r: x + ICON_R + 6 + lw, t: y - ICON_R, b: y + ICON_R };
  if (side === 'l') return { l: x - ICON_R - 6 - lw, r: x + ICON_R, t: y - ICON_R, b: y + ICON_R };
  if (side === 't') return { l: x - half, r: x + half, t: y - LABEL_OFF - LABEL_H, b: y + ICON_R };
  if (side === 'b') return { l: x - half, r: x + half, t: y - ICON_R, b: y + LABEL_OFF + LABEL_H };
  return { l: x - ICON_R, r: x + ICON_R, t: y - ICON_R, b: y + ICON_R };
};
/** Space kept between markers, and between any marker and the map edge. */
const GAP = 6;
/** The hotel / meeting-point pin: a 44px disc above a bold label. */
const placeLabelW = (p: MapPin) => (typeof p.label === 'string' ? p.label.length * 7.6 + 22 : 120);
const placeRects = (p: MapPin, x: number, y: number): Rect[] => [
  { l: x - 26, r: x + 26, t: y - 78, b: y - 30 },
  { l: x - placeLabelW(p) / 2, r: x + placeLabelW(p) / 2, t: y - 30, b: y + 4 },
];
const EDGE = 16;
/** A quiet dot (sold-out stay): 14px, never moves. */
const DOT_R = 8;
const dotRect = (x: number, y: number): Rect => ({ l: x - DOT_R, r: x + DOT_R, t: y - DOT_R, b: y + DOT_R });

/** How far each marker reaches from its spot, in px: left/right/up/down. */
function reach(p: MapPin) {
  if (p.kind === 'price') return { l: pillW(p) / 2, r: pillW(p) / 2, t: PILL_H, b: 6 };
  if (p.kind === 'place') {
    const half = Math.max(26, placeLabelW(p) / 2 + 4);
    return { l: half, r: half, t: 78, b: 4 };
  }
  if (p.kind === 'dot') return { l: DOT_R, r: DOT_R, t: DOT_R, b: DOT_R };
  // Labels flip to the inside, so only the icon needs room at the edge.
  return { l: ICON_R, r: ICON_R, t: ICON_R, b: ICON_R };
}

const grow = (r: Rect, g: number): Rect => ({ l: r.l - g, r: r.r + g, t: r.t - g, b: r.b + g });
const area = (o: Rect, r: Rect) => (hit(o, r) ? (Math.min(o.r, r.r) - Math.max(o.l, r.l)) * (Math.min(o.b, r.b) - Math.max(o.t, r.t)) : 0);

export interface Placed {
  dx: number;
  dy: number;
  /** Which side a landmark's label hangs on; 'none' = not drawn (it couldn't sit cleanly on its own spot) */
  side?: Side;
}

/**
 * Places every marker so none touch, all stay inside the map with an even inset, and each one clearly belongs to its
 * spot: the hotel / meeting point never moves; price pills step sideways or up (never below their dot,
 * never with their dot hidden under another pill) with a leader line back; landmarks step towards the map centre,
 * and lose their label before they would leave the map.
 */
function layout(pins: MapPin[], toPx: (x: number, y: number) => { left: number; top: number }, size: { w: number; h: number }, pad = { t: 0, r: 0, b: 0, l: 0 }) {
  const out = new Map<string, Placed>();
  const placed: Rect[] = [];
  /** What would actually hide a dot: like `placed`, but the round hotel disc only by its core (not its square corners). */
  const covers: Rect[] = [];
  /** The hotel / meeting point's own boxes. */
  const fixed: Rect[] = [];
  const dots: Rect[] = [];
  // 1px of slack: the fit puts the outermost marker exactly on the inset, and rounding must not push it "outside".
  const inside = (r: Rect) => r.l >= pad.l + EDGE - 1 && r.r <= size.w - pad.r - EDGE + 1 && r.t >= pad.t + EDGE - 1 && r.b <= size.h - pad.b - EDGE + 1;
  // Every marker's own spot, so nothing is placed over a spot whose marker hasn't been placed yet.
  const spots = pins.filter((q) => q.kind !== 'place').map((q) => {
    const { left, top } = toPx(q.x, q.y);
    return { id: q.id, r: { l: left - 5, r: left + 5, t: top - 5, b: top + 5 } };
  });
  /** Quiet dots (sold-out stays): kept clear by what's actually drawn, not by a pill's whole box. */
  const dotCores: Rect[] = [];
  /** The hotel / meeting-point discs, as circles. */
  const discs: { cx: number; cy: number; r: number }[] = [];
  const nearDisc = (q: Rect, d: { cx: number; cy: number; r: number }, g: number) => {
    const nx = Math.max(q.l, Math.min(d.cx, q.r));
    const ny = Math.max(q.t, Math.min(d.cy, q.b));
    return Math.hypot(nx - d.cx, ny - d.cy) < d.r + g;
  };
  const cost = (r: Rect, dot: Rect | null, gap = GAP, hidden = 5000, self = '', tail = false) => {
    // A pill's box includes its tail band; next to small things only the body and the thin tail matter.
    const cx = (r.l + r.r) / 2;
    const parts = tail ? [{ ...r, b: r.b - 8 }, { l: cx - 6, r: cx + 6, t: r.b - 8, b: r.b }] : [r];
    let overlap = placed.reduce((sum, o) => sum + area(grow(o, gap / 2), grow(r, gap / 2)), 0);
    overlap += dotCores.reduce((sum, d) => sum + parts.reduce((t, q) => t + area(grow(d, 3), grow(q, 3)), 0), 0);
    // A clear 8px from the hotel's round disc.
    overlap += discs.reduce((sum, d) => sum + (parts.some((q) => nearDisc(q, d, 8)) ? 600 : 0), 0);
    // Any touch at all is bad, not just a big one.
    let c = overlap + (overlap > 0 ? 3000 : 0);
    c += dots.reduce((sum, d) => sum + (hit(d, r) ? 5000 : 0), 0);
    c += spots.reduce((sum, d) => sum + (d.id !== self && parts.some((q) => hit(d.r, q)) ? 5000 : 0), 0);
    // Its own dot would be hidden (unless it sits under the hotel itself, where it can't be helped).
    if (dot && covers.some((o) => hit(o, dot)) && !fixed.some((o) => hit(o, dot))) c += hidden;
    if (!inside(r)) c += 20000;
    return c;
  };
  /** How many placed markers a leader line from a dot to its moved marker would run under. */
  const crosses = (x1: number, y1: number, x2: number, y2: number) => {
    let n = 0;
    for (const o of [...placed, ...dotCores, ...discs.map((d) => ({ l: d.cx - d.r, r: d.cx + d.r, t: d.cy - d.r, b: d.cy + d.r }))]) {
      for (let i = 3; i <= 18; i++) {
        const x = x1 + ((x2 - x1) * i) / 20;
        const y = y1 + ((y2 - y1) * i) / 20;
        if (x > o.l && x < o.r && y > o.t && y < o.b) {
          n++;
          break;
        }
      }
    }
    return n;
  };
  // 1. The hotel / meeting point never moves.
  for (const p of pins.filter((q) => q.kind === 'place')) {
    const { left: x, top: y } = toPx(p.x, p.y);
    const [disc, label] = placeRects(p, x, y);
    // The disc is round: kept as a circle so a nearby place can sit by its edge, not just outside its square.
    discs.push({ cx: x, cy: y - 54, r: 26 });
    placed.push(label!);
    covers.push({ l: x - 18, r: x + 18, t: y - 72, b: y - 36 }, label!);
    fixed.push(disc!, label!);
    out.set(p.id, { dx: 0, dy: 0 });
  }
  // 1b. Quiet dots never move either; pills keep clear of them.
  for (const p of pins.filter((q) => q.kind === 'dot')) {
    const { left, top } = toPx(p.x, p.y);
    const core = { l: left - 7, r: left + 7, t: top - 7, b: top + 7 };
    dotCores.push(core);
    covers.push(core);
    out.set(p.id, { dx: 0, dy: 0 });
  }
  // 2. Price pills: active first, then bookable, then sold out.
  const M = 48;
  for (const p of pins.filter((q) => q.kind === 'price').sort((a, b) => Number(!!b.active) - Number(!!a.active) || Number(!!a.muted) - Number(!!b.muted))) {
    const { left, top } = toPx(p.x, p.y);
    const w = pillW(p);
    const sx = Math.min(M, w * 0.6);
    // Near first; then anywhere up to ~120px away (sideways or up), so a free spot is found even in a crowd.
    const tries: [number, number][] = [[0, 0], [sx, -12], [-sx, -12], [0, -M], [sx, -M], [-sx, -M], [M, 0], [-M, 0]];
    for (const dy of [-12, -30, -48, -66, -84, -102]) for (let dx = -120; dx <= 120; dx += 24) tries.push([dx, dy]);
    for (const dx of [-120, -96, -72, 72, 96, 120]) tries.push([dx, 0]);
    let best: [number, number] = [0, 0];
    let bestCost = Infinity;
    for (const [dx, dy] of tries) {
      const r = { l: left + dx - w / 2, r: left + dx + w / 2, t: top + dy - PILL_H, b: top + dy };
      const moved = dx || dy;
      const dot = moved ? { l: left - 6, r: left + 6, t: top - 6, b: top + 6 } : null;
      // Pills keep a clear 14px apart so two prices never read as one stacked tooltip; a leader line must not run
      // under another marker; nearer is better.
      const c = cost(r, dot, 14, 5000, p.id, true) + (moved ? 10 + Math.hypot(dx, dy) / 8 + crosses(left, top, left + dx, top + dy) * 1500 : 0);
      if (c < bestCost) {
        bestCost = c;
        best = [dx, dy];
      }
      if (c === 0) break;
    }
    const pill = { l: left + best[0] - w / 2, r: left + best[0] + w / 2, t: top + best[1] - PILL_H, b: top + best[1] };
    placed.push(pill);
    covers.push(pill);
    if (best[0] || best[1]) dots.push({ l: left - 6, r: left + 6, t: top - 6, b: top + 6 });
    out.set(p.id, { dx: best[0], dy: best[1] });
  }
  // 3. Landmarks never move (no leader lines): icon on its spot, label towards the centre, else away, above or below;
  //    if no label fits, the icon alone (named by its tooltip); only if even that would cover something is it left
  //    off (the page lists it anyway). Nearest first, so the closest places win the room.
  for (const p of pins.filter((q) => q.kind === 'landmark')) {
    const { left, top } = toPx(p.x, p.y);
    const lw = labelW(p);
    const inward: 'r' | 'l' = left < size.w / 2 ? 'r' : 'l';
    const outward: 'r' | 'l' = inward === 'r' ? 'l' : 'r';
    const above: 't' | 'b' = top > size.h / 2 ? 't' : 'b';
    const below: 't' | 'b' = above === 't' ? 'b' : 't';
    const sides: Side[] = lw ? [inward, outward, above, below, 'icon'] : ['icon'];
    const side = sides.find((sd) => cost(landmarkRect(left, top, sd, lw), null, 10, 0, p.id) === 0);
    if (!side) {
      out.set(p.id, { dx: 0, dy: 0, side: 'none' });
      // Not drawn, so its spot no longer needs keeping clear.
      const i = spots.findIndex((d) => d.id === p.id);
      if (i >= 0) spots.splice(i, 1);
      continue;
    }
    const lr = landmarkRect(left, top, side, lw);
    placed.push(lr);
    covers.push(lr);
    out.set(p.id, { dx: 0, dy: 0, side });
  }
  return out;
}

/** Screen boxes every marker occupies (for hiding area names underneath). */
function pinRects(pins: MapPin[], toPx: (x: number, y: number) => { left: number; top: number }, nudge: Map<string, Placed>): Rect[] {
  return pins.flatMap((p) => {
    const { left, top } = toPx(p.x, p.y);
    const n = nudge.get(p.id) ?? { dx: 0, dy: 0 };
    const x = left + n.dx;
    const y = top + n.dy;
    if (p.kind === 'landmark') return n.side === 'none' ? [] : [grow(landmarkRect(x, y, n.side ?? 'icon', labelW(p)), 4)];
    if (p.kind === 'dot') return [grow(dotRect(x, y), 4)];
    if (p.kind === 'place') return placeRects(p, x, y).map((r) => grow(r, 4));
    const e = reach(p);
    return [grow({ l: x - e.l, r: x + e.r, t: y - e.t, b: y + e.b }, 4)];
  });
}

/** Largest scale (px per svg unit) at which every marker's reach fits in `room` px along one axis. */
function axisScale(items: { c: number; lo: number; hi: number }[], room: number, sMax: number) {
  const span = (s: number) => Math.max(...items.map((i) => i.c * s + i.hi)) - Math.min(...items.map((i) => i.c * s - i.lo));
  if (span(sMax) <= room) return sMax;
  if (span(0) > room) return 0; // markers alone are wider than the frame
  let lo = 0;
  let hi = sMax;
  for (let k = 0; k < 32; k++) {
    const mid = (lo + hi) / 2;
    if (span(mid) <= room) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Fits the view (svg units) so every marker — not just its dot — sits inside the map with an even inset, and the
 * cluster is centred. `pad` reserves space for UI drawn over the map (search pill, carousel). `extra` widens a
 * landmark's reach (px each side) so its label gets room on the next pass.
 */
function fitView(pins: MapPin[], size: { w: number; h: number }, pad: { t: number; r: number; b: number; l: number }, minSpan: number, extra: Record<string, number>) {
  const pts = pins.filter((p) => p.fit !== false);
  if (!size.w || !size.h || !pts.length) return null;
  const roomX = Math.max(40, size.w - pad.l - pad.r - 2 * EDGE);
  const roomY = Math.max(40, size.h - pad.t - pad.b - 2 * EDGE);
  // Never zoom in so far that the frame shows less than `minSpan` design units.
  const sMax = Math.min(size.w / (minSpan * S), size.h / (minSpan * S));
  const xs = pts.map((p) => ({ c: p.x * S, lo: reach(p).l + (extra[p.id] ?? 0), hi: reach(p).r + (extra[p.id] ?? 0) }));
  const ys = pts.map((p) => ({ c: p.y * S, lo: reach(p).t, hi: reach(p).b }));
  const s = Math.min(axisScale(xs, roomX, sMax), axisScale(ys, roomY, sMax));
  if (!(s > 0)) return null;
  const minL = Math.min(...xs.map((i) => i.c * s - i.lo));
  const maxR = Math.max(...xs.map((i) => i.c * s + i.hi));
  const minT = Math.min(...ys.map((i) => i.c * s - i.lo));
  const maxB = Math.max(...ys.map((i) => i.c * s + i.hi));
  // Centre the markers' box in the free area.
  const vx = ((minL + maxR) / 2 - (pad.l + (size.w - pad.r)) / 2) / s;
  const vy = ((minT + maxB) / 2 - (pad.t + (size.h - pad.b)) / 2) / s;
  return { vx, vy, vw: size.w / s, vh: size.h / s, s };
}

type View = NonNullable<ReturnType<typeof fitView>>;
const pxOf = (view: View) => (x: number, y: number) => ({ left: (x * S - view.vx) * view.s, top: (y * S - view.vy) * view.s });

/** Fit, place, and re-fit with more room for any landmark whose label had to be dropped (up to 3 passes). */
function solve(pins: MapPin[], size: { w: number; h: number }, pad: { t: number; r: number; b: number; l: number }, minSpan: number) {
  // The nearest place a ride away (pins come nearest first) must be on the map; after that, the more the better.
  const nearest = pins.find((p) => p.kind === 'landmark' && p.fit !== false);
  const attempt = (set: MapPin[], span = minSpan) => {
    let extra: Record<string, number> = {};
    let best: { view: View; shown: MapPin[]; nudge: Map<string, Placed> } | null = null;
    let bestScore = -1;
    for (let pass = 0; pass < 4; pass++) {
      const view = fitView(set, size, pad, span, extra);
      if (!view) break; // no room for more: keep the best pass so far
      const toPx = pxOf(view);
      // Markers left out of the fit (a far airport) only show when they land fully inside the frame.
      const inFrame = set.filter((p) => {
        if (p.fit !== false) return true;
        const { left, top } = toPx(p.x, p.y);
        return left > EDGE + ICON_R && left < size.w - EDGE - ICON_R && top > EDGE + ICON_R && top < size.h - EDGE - ICON_R;
      });
      const nudge = layout(inFrame, toPx, size, pad);
      const hidden = (p: MapPin) => p.kind === 'landmark' && nudge.get(p.id)?.side === 'none';
      const shown = inFrame.filter((p) => !hidden(p));
      const labelled = shown.filter((p) => p.kind === 'landmark' && nudge.get(p.id)?.side !== 'icon').length;
      const drawn = shown.filter((p) => p.kind === 'landmark').length;
      const score = (nearest && shown.some((p) => p.id === nearest.id) ? 10000 : 0) + drawn * 100 + labelled;
      // Zooming out only pays if it gets the nearest place, more places, or more labels drawn.
      if (score > bestScore) {
        best = { view, shown, nudge };
        bestScore = score;
      }
      const dropped = inFrame.filter((p) => p.fit !== false && p.kind === 'landmark' && (hidden(p) || (labelW(p) > 0 && nudge.get(p.id)?.side === 'icon')));
      if (!dropped.length) break;
      extra = { ...extra };
      for (const p of dropped) extra[p.id] = (extra[p.id] ?? 0) + labelW(p) / 2 + 12;
    }
    return { best, score: bestScore };
  };
  const first = attempt(pins);
  let out = first.best;
  if (nearest && first.score < 10000) {
    // The nearest place won't fit beside the hotel at this zoom: zoom in closer on just the two of them; farther
    // places still show if they land inside the frame.
    const tight = attempt(
      pins.map((p) => (p.kind === 'landmark' && p.id !== nearest.id ? { ...p, fit: false } : p)),
      minSpan * 0.6,
    );
    if (tight.score >= 10000) out = tight.best;
  }
  if (!out) return null;
  // Centre what is actually drawn (labels hang to one side of their icons), as long as it all stays inside.
  const toPx = pxOf(out.view);
  const boxes = pinRects(out.shown, toPx, out.nudge).map((r) => grow(r, -4));
  if (boxes.length) {
    const L = Math.min(...boxes.map((b) => b.l));
    const R = Math.max(...boxes.map((b) => b.r));
    const T = Math.min(...boxes.map((b) => b.t));
    const B = Math.max(...boxes.map((b) => b.b));
    const shiftX = (pad.l + (size.w - pad.r)) / 2 - (L + R) / 2;
    const shiftY = (pad.t + (size.h - pad.b)) / 2 - (T + B) / 2;
    const okX = L + shiftX >= EDGE + pad.l && R + shiftX <= size.w - pad.r - EDGE;
    const okY = T + shiftY >= EDGE + pad.t && B + shiftY <= size.h - pad.b - EDGE;
    const view = { ...out.view, vx: out.view.vx - (okX ? shiftX : 0) / out.view.s, vy: out.view.vy - (okY ? shiftY : 0) / out.view.s };
    // Everything drawn stays drawn (the shift keeps it inside), and nothing new pops in unplaced.
    out = { ...out, view };
  }
  return out;
}

/** Rotates a design-space point (0–100) about the centre. */
function turnBy(angle: number) {
  const rad = (angle * Math.PI) / 180;
  return (x: number, y: number) => (angle ? { x: 50 + (x - 50) * Math.cos(rad) - (y - 50) * Math.sin(rad), y: 50 + (x - 50) * Math.sin(rad) + (y - 50) * Math.cos(rad) } : { x, y });
}

export function CityMap({
  city,
  pins,
  className,
  pad = { t: 0, r: 0, b: 0, l: 0 },
  minSpan = 14,
  children,
  label,
  autoTurn = false,
}: {
  city: string;
  pins: MapPin[];
  className?: string;
  pad?: { t: number; r: number; b: number; l: number };
  minSpan?: number;
  children?: ReactNode;
  label: string;
  /** Turn the drawing when that lets the stays fill the frame much better (a wide spread in a tall phone frame). */
  autoTurn?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e!.contentRect.width), h: Math.round(e!.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const def = CITIES[city.toUpperCase()] ?? FALLBACK;
  const base = def.tilt && size.w > size.h * 1.15 ? def.tilt : 0;
  let angle = base;
  if (autoTurn && size.w && size.h) {
    const scaleAt = (a: number) => fitView(pins.map((p) => ({ ...p, ...turnBy(a)(p.x, p.y) })), size, pad, minSpan, {})?.s ?? 0;
    const s0 = scaleAt(base);
    let best = s0;
    for (const a of [-90, -60, -45, -30, 30, 45, 60, 90]) {
      const sa = a === base ? 0 : scaleAt(a);
      // Only turn for a clear gain (10%+), so the map doesn't spin for nothing.
      if (sa > best && sa > s0 * 1.1) {
        best = sa;
        angle = a;
      }
    }
  }
  const turn = turnBy(angle);
  const tpins = pins.map((p) => ({ ...p, ...turn(p.x, p.y) }));
  const solved = solve(tpins, size, pad, minSpan);
  const view = solved?.view ?? null;
  const toPx = view ? pxOf(view) : () => ({ left: 0, top: 0 });
  const labelsAt = def.labels.map((l) => ({ ...l, ...turn(l.x, l.y) }));

  return (
    <div ref={ref} role="region" aria-label={label} className={cn('relative isolate overflow-hidden', className)} style={{ background: def.base === 'water' ? C.water : C.land }}>
      {view && (
        <svg viewBox={`${view.vx} ${view.vy} ${view.vw} ${view.vh}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <g transform={angle ? `rotate(${angle} ${50 * S} ${50 * S})` : undefined}>
          {def.sand?.map((p, i) => <path key={`s${i}`} d={smooth(p, true)} fill={C.sand} />)}
          {def.water?.map((p, i) => <path key={`w${i}`} d={smooth(p, true)} fill={C.water} />)}
          {def.land?.map((p, i) => <path key={`l${i}`} d={smooth(p, true)} fill={C.land} />)}
          {def.landStrokes?.map((s, i) => <path key={`ls${i}`} d={s.d} stroke={C.land} strokeWidth={s.w} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          {def.greens?.map(([cx, cy, rx, ry], i) => <ellipse key={`g${i}`} cx={cx * S} cy={cy * S} rx={rx * S} ry={ry * S} fill={C.green} />)}
          {def.lakes?.map(([cx, cy, rx, ry], i) => <ellipse key={`k${i}`} cx={cx * S} cy={cy * S} rx={rx * S} ry={ry * S} fill={C.water} />)}
          {def.rivers?.map((r, i) => <path key={`r${i}`} d={smooth(r.pts)} stroke={C.water} strokeWidth={r.w} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          {def.rings?.map((r, i) => (
            <g key={`ring${i}`}>
              <ellipse cx={r.cx * S} cy={r.cy * S} rx={r.rx * S} ry={r.ry * S} fill="none" stroke={C.roadEdge} strokeWidth={r.major ? 7 : 4.5} vectorEffect="non-scaling-stroke" />
              <ellipse cx={r.cx * S} cy={r.cy * S} rx={r.rx * S} ry={r.ry * S} fill="none" stroke={C.road} strokeWidth={r.major ? 5 : 3} vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          {def.roads?.map((r, i) => <path key={`re${i}`} d={smooth(r.pts)} stroke={C.roadEdge} strokeWidth={r.major ? 7 : 4.5} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          {def.roads?.map((r, i) => <path key={`rd${i}`} d={smooth(r.pts)} stroke={C.road} strokeWidth={r.major ? 5 : 3} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          </g>
        </svg>
      )}
      {view &&
        (() => {
          const { shown, nudge } = solved!;
          const taken = pinRects(shown, toPx, nudge);
          const labels = labelsAt.filter((l) => {
            const p = toPx(l.x, l.y);
            const w = l.text.length * (l.water ? 7 : 8.4) + 8;
            const r = { l: p.left - w / 2, r: p.left + w / 2, t: p.top - 10, b: p.top + 10 };
            // Hide names under a pin, cut by the edge, or under what's drawn over the map (search pill, carousel).
            return r.l > pad.l + 8 && r.r < size.w - pad.r - 8 && r.t > pad.t + 8 && r.b < size.h - pad.b - 8 && !taken.some((o) => hit(o, r));
          });
          const moved = shown.filter((p) => {
            const n = nudge.get(p.id);
            return n && (n.dx || n.dy);
          });
          return (
            <>
              {labels.map((l) => {
                const p = toPx(l.x, l.y);
                return (
                  <span
                    key={l.text}
                    aria-hidden
                    className={cn('pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap select-none', l.water ? 'text-[13px] font-semibold italic text-[#7F89AD]' : 't-eyebrow !tracking-[0.08em] text-ink-3/80')}
                    style={{ left: p.left, top: p.top }}
                  >
                    {l.text}
                  </span>
                );
              })}
              {moved.length > 0 && (
                <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
                  {moved.map((p) => {
                    const o = toPx(p.x, p.y);
                    const n = nudge.get(p.id)!;
                    return <line key={p.id} x1={o.left} y1={o.top} x2={o.left + n.dx} y2={o.top + n.dy - 2} stroke={p.active ? '#97144D' : '#6E7380'} strokeWidth={1.5} strokeLinecap="round" />;
                  })}
                </svg>
              )}
              {[...shown]
                .sort((a, b) => Number(!!a.active) - Number(!!b.active))
                .map((p) => {
                  const pos = toPx(p.x, p.y);
                  const n = nudge.get(p.id);
                  return (
                    <span key={p.id}>
                      {n && (n.dx || n.dy) ? <span aria-hidden className={cn('absolute z-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white', p.active ? 'bg-burgundy' : 'bg-ink-3')} style={{ left: pos.left, top: pos.top }} /> : null}
                      <Pin pin={p} side={n?.side} style={{ left: pos.left + (n?.dx ?? 0), top: pos.top + (n?.dy ?? 0) }} />
                    </span>
                  );
                })}
            </>
          );
        })()}
      {children}
    </div>
  );
}

function Pin({ pin: p, style, side }: { pin: MapPin; style: React.CSSProperties; side?: Side }) {
  if (p.kind === 'price') {
    return (
      <button
        type="button"
        onClick={p.onClick}
        onMouseEnter={() => p.onHover?.(true)}
        onMouseLeave={() => p.onHover?.(false)}
        title={p.title}
        aria-pressed={p.active}
        className={cn(
          'tap-target absolute flex -translate-x-1/2 -translate-y-full flex-col items-center pb-0 transition-transform duration-200 ease-[var(--ease-edge)] focus-visible:z-30',
          p.active ? 'z-20 scale-110' : 'z-10 hover:z-20 hover:scale-105',
        )}
        style={style}
      >
        <span
          className={cn(
            't-num inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13px] font-bold shadow-raised ring-1',
            p.active ? 'bg-burgundy text-white ring-burgundy' : p.muted ? 'bg-canvas text-ink-3 ring-line' : 'bg-white text-ink ring-line',
          )}
        >
          {p.label}
        </span>
        <span className={cn('-mt-[5px] size-2.5 rotate-45 rounded-[2px] ring-1', p.active ? 'bg-burgundy ring-burgundy' : p.muted ? 'bg-canvas ring-line' : 'bg-white ring-line')} style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }} />
      </button>
    );
  }
  if (p.kind === 'dot') {
    return (
      <button
        type="button"
        onClick={p.onClick}
        onMouseEnter={() => p.onHover?.(true)}
        onMouseLeave={() => p.onHover?.(false)}
        title={p.title}
        aria-label={p.title}
        aria-pressed={p.active}
        className={cn('tap-target group absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center outline-none', p.active ? 'z-20' : 'z-[5]')}
        style={style}
      >
        <span
          className={cn(
            // Hollow: nothing to book here. (A moved pill's own dot is solid and has a line, so the two never read alike.)
            'block rounded-full bg-white shadow-card transition-all duration-200 ease-[var(--ease-edge)] group-focus-visible:ring-burgundy',
            p.active ? 'size-4 ring-[4px] ring-burgundy' : 'size-3.5 ring-[3px] ring-ink-3/80 group-hover:ring-ink-2',
          )}
        />
      </button>
    );
  }
  if (p.kind === 'place') {
    return (
      <span className="absolute z-20 flex -translate-x-1/2 -translate-y-full flex-col items-center" style={style}>
        <span className="grid size-11 place-items-center rounded-full bg-burgundy text-white shadow-raised ring-4 ring-white [&_svg]:size-5">{p.icon}</span>
        <span className="mt-1 whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 text-[13px] font-bold text-ink shadow-card ring-1 ring-line">{p.label}</span>
      </span>
    );
  }
  // Icon centred on the spot; label beside, above or below it (wherever it's clear), or the icon alone.
  const at = side === 'l' ? 'right-[20px] top-0 -translate-y-1/2' : side === 't' ? 'bottom-[18px] left-0 -translate-x-1/2' : side === 'b' ? 'top-[18px] left-0 -translate-x-1/2' : 'left-[20px] top-0 -translate-y-1/2';
  return (
    <span className="absolute z-10 size-0" style={style} title={p.title}>
      <span className="absolute left-0 top-0 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-burgundy shadow-card ring-1 ring-line [&_svg]:size-3.5">{p.icon}</span>
      {p.label && side !== 'none' && side !== 'icon' && (
        <span className={cn('absolute whitespace-nowrap rounded-md bg-white/90 px-1.5 text-[12px] font-semibold text-ink-2 backdrop-blur-sm', at)}>{p.label}</span>
      )}
    </span>
  );
}
