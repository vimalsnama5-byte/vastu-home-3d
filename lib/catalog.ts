// Market-available interior & finish options (indicative Indian market rates, 2026, INR, installed).
// Every rate is editable in the Cost panel; these are only defaults.

export interface FlooringOpt {
  id: string;
  name: string;
  rate: number; // per sqft incl. laying
  pattern: 'tile' | 'plank' | 'marble' | 'granite' | 'oxide';
  base: string;
  accent: string;
  tile: number; // tile size ft
  rough: number;
}

export const FLOORING: FlooringOpt[] = [
  { id: 'vit2x2', name: 'Vitrified tiles 2x2 ft (Kajaria/Somany class)', rate: 120, pattern: 'tile', base: '#e8dfd0', accent: '#cfc4b0', tile: 2, rough: 0.35 },
  { id: 'dcv2x4', name: 'Double-charge GVT 2x4 ft (glossy)', rate: 175, pattern: 'tile', base: '#d9d9d6', accent: '#b9b9b4', tile: 4, rough: 0.15 },
  { id: 'granite', name: 'Granite (Black Galaxy / Tan Brown)', rate: 230, pattern: 'granite', base: '#3b3633', accent: '#8a7a6a', tile: 4, rough: 0.2 },
  { id: 'marble', name: 'Italian marble (Statuario look)', rate: 480, pattern: 'marble', base: '#f3f1ec', accent: '#9a9a9a', tile: 4, rough: 0.12 },
  { id: 'laminate', name: 'Wooden laminate flooring (8 mm AC4)', rate: 190, pattern: 'plank', base: '#a87b50', accent: '#7c5532', tile: 4, rough: 0.6 },
  { id: 'oxide', name: 'Red oxide / Athangudi tiles (traditional)', rate: 150, pattern: 'oxide', base: '#9c3b2a', accent: '#c9a56a', tile: 1, rough: 0.5 },
];

export interface PaintOpt {
  id: string;
  name: string;
  rate: number; // per sqft (putty + primer + 2 coats)
  sheen: number;
}

export const PAINT: PaintOpt[] = [
  { id: 'tractor', name: 'Economy emulsion (Tractor / Bison class)', rate: 18, sheen: 0.9 },
  { id: 'premium', name: 'Premium emulsion (Apcolite / Lustre class)', rate: 28, sheen: 0.7 },
  { id: 'royale', name: 'Luxury washable (Royale / Velvet Touch class)', rate: 42, sheen: 0.5 },
];

export const WALL_COLORS = [
  { id: 'ivory', name: 'Ivory White', hex: '#f4efe4' },
  { id: 'sand', name: 'Desert Sand', hex: '#e6d3b3' },
  { id: 'sage', name: 'Sage Green', hex: '#c9d4c0' },
  { id: 'sky', name: 'Sky Blue', hex: '#cfe0ea' },
  { id: 'peach', name: 'Soft Peach', hex: '#f1d2bf' },
  { id: 'grey', name: 'Warm Grey', hex: '#d3cfc9' },
  { id: 'lilac', name: 'Lilac Mist', hex: '#ddd3e6' },
];

export const EXTERIOR_COLORS = [
  { id: 'cream', name: 'Cream + Terracotta', hex: '#efe3cc', trim: '#b5562d' },
  { id: 'white', name: 'White + Charcoal', hex: '#f5f5f2', trim: '#3a3a3a' },
  { id: 'yellow', name: 'Sunflower + White', hex: '#f0cf6f', trim: '#ffffff' },
  { id: 'grey', name: 'Modern Grey + Wood', hex: '#9fa3a6', trim: '#7a5332' },
];

export interface KitchenOpt {
  id: 'straight' | 'L' | 'U' | 'parallel';
  name: string;
  walls: number;
}

export const KITCHEN_LAYOUTS: KitchenOpt[] = [
  { id: 'straight', name: 'Straight (single wall)', walls: 1 },
  { id: 'L', name: 'L-shaped', walls: 2 },
  { id: 'U', name: 'U-shaped', walls: 3 },
  { id: 'parallel', name: 'Parallel (galley)', walls: 2 },
];

export const KITCHEN_FINISH = [
  { id: 'laminate', name: 'Marine ply + Laminate', rate: 3200, color: '#d9c7a7' },
  { id: 'acrylic', name: 'High-gloss Acrylic', rate: 5200, color: '#b8282f' },
  { id: 'pu', name: 'PU Lacquer (matte)', rate: 7200, color: '#2f4a3a' },
  { id: 'membrane', name: 'Membrane / Duco (white)', rate: 4200, color: '#f2f2f0' },
]; // rate per running ft (base + wall units)

export const COUNTERTOP = [
  { id: 'granite', name: 'Granite (Jet black)', rate: 260, color: '#1d1d1f' },
  { id: 'quartz', name: 'Quartz (white)', rate: 650, color: '#eeeeea' },
  { id: 'kota', name: 'Kota / Kadappa stone', rate: 140, color: '#5b6b62' },
]; // per sqft (2 ft depth)

export interface FurnitureStyle {
  id: string;
  name: string;
  rate: number; // furniture package per sqft of carpet area
  wood: string;
  fabric: string;
  metal: string;
  accent: string;
}

export const FURNITURE: FurnitureStyle[] = [
  { id: 'minimal', name: 'Minimal (light oak + white)', rate: 320, wood: '#d8b98c', fabric: '#ecebe6', metal: '#c9c9c9', accent: '#7fa38a' },
  { id: 'modern', name: 'Modern (walnut + grey)', rate: 560, wood: '#5e4330', fabric: '#7d828a', metal: '#2a2a2a', accent: '#d9a441' },
  { id: 'traditional', name: 'Traditional Kerala (teak + brass)', rate: 780, wood: '#6b3a1e', fabric: '#a8322d', metal: '#c8a04a', accent: '#2f6b3a' },
  { id: 'luxury', name: 'Luxury (velvet + gold + marble)', rate: 1250, wood: '#2b2b33', fabric: '#2c3e6b', metal: '#d4af37', accent: '#e9e4da' },
];

export const CEILING = [
  { id: 'none', name: 'No false ceiling (plastered + painted)', rate: 0 },
  { id: 'gypsum', name: 'Gypsum false ceiling (Saint-Gobain/Gyproc)', rate: 95 },
  { id: 'cove', name: 'Gypsum + cove LED + profile lights', rate: 150 },
  { id: 'wood', name: 'Wooden rafters / panel ceiling', rate: 260 },
];

export const MAIN_DOOR = [
  { id: 'teak', name: 'Teak wood main door (carved)', cost: 65000, color: '#6b3a1e' },
  { id: 'wpc', name: 'WPC / steel safety door', cost: 32000, color: '#4a4a4a' },
  { id: 'ply', name: 'Flush door with veneer', cost: 18000, color: '#a6784b' },
];

export const WINDOWS = [
  { id: 'upvc', name: 'UPVC sliding (with mesh)', rate: 650, frame: '#f4f4f4' },
  { id: 'alu', name: 'Aluminium sliding (powder coated)', rate: 480, frame: '#3a3a3a' },
  { id: 'wood', name: 'Wooden casement (Anjili/teak)', rate: 950, frame: '#6b3a1e' },
]; // per sqft

export const LIGHTING = [
  { id: 'warm', name: 'Warm white 3000K', color: '#ffd9a0', intensity: 1.0 },
  { id: 'neutral', name: 'Neutral 4000K', color: '#fff1dc', intensity: 1.05 },
  { id: 'cool', name: 'Cool daylight 6500K', color: '#e8f1ff', intensity: 1.1 },
];

export const SPEC_LEVELS = [
  { id: 'basic', name: 'Basic', switchRate: 550, fixtureFactor: 0.8, sanitaryFactor: 0.75 },
  { id: 'standard', name: 'Standard', switchRate: 750, fixtureFactor: 1, sanitaryFactor: 1 },
  { id: 'premium', name: 'Premium', switchRate: 1150, fixtureFactor: 1.5, sanitaryFactor: 1.9 },
] as const;

export type SpecId = (typeof SPEC_LEVELS)[number]['id'];

export const MASONRY = [
  { id: 'brick', name: 'Red clay bricks (9"x4"x3")' },
  { id: 'aac', name: 'AAC blocks (600x200x200)' },
  { id: 'laterite', name: 'Laterite stone (Kerala)' },
  { id: 'cement', name: 'Solid cement blocks (8")' },
] as const;

export type MasonryId = (typeof MASONRY)[number]['id'];

export const SOIL = [
  { id: 'soft', name: 'Soft clay / filled soil', sbc: 100 },
  { id: 'medium', name: 'Medium (laterite / murram)', sbc: 150 },
  { id: 'hard', name: 'Hard soil / soft rock', sbc: 220 },
] as const; // safe bearing capacity kN/m2

export type SoilId = (typeof SOIL)[number]['id'];

// Base material & labour rates (editable)
export const DEFAULT_RATES = {
  cement: 420, // per 50kg bag
  steel: 68, // per kg (Fe500D TMT)
  sand: 2300, // per m3 (M-sand)
  aggregate: 1900, // per m3 (20mm)
  brick: 11, // per brick
  aac: 4800, // per m3
  laterite: 55, // per stone
  cblock: 48, // per 8" block
  excavation: 380, // per m3
  rccLabour: 3800, // per m3 incl. shuttering & centering
  masonryLabour: 1400, // per m3
  plasterLabour: 32, // per sqft
  waterproof: 55, // per sqft
  doorFlush: 11000, // each incl. frame & hardware
  doorToilet: 7500, // WPC/PVC
  wire15: 2100, // 90 m coil 1.5 sqmm FRLS
  wire25: 3300, // 90 m coil 2.5 sqmm
  wire40: 5200, // 90 m coil 4 sqmm
  conduit: 28, // per m
  mcb: 380,
  db: 3600,
  rccb: 2900,
  earthing: 7500,
  cpvc1: 240, // per m
  cpvc34: 150,
  cpvc12: 95,
  pvc110: 230,
  pvc75: 160,
  ewc: 9500,
  basin: 3800,
  shower: 7000,
  sink: 6000,
  tap: 1400,
  ohtPerL: 9,
  sumpPerL: 18,
  septic: 48000,
  pump: 9500,
  rwh: 18000,
  compoundWall: 950, // per running ft (5 ft high)
  gate: 28000,
  electricalLabour: 180, // per point
  plumbingLabour: 9000, // per wet area
};

export type Rates = typeof DEFAULT_RATES;
