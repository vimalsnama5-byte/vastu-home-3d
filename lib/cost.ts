// End-to-end Bill of Quantities + cost + business (margin, GST, timeline, payment schedule, EMI).
import {
  CEILING, COUNTERTOP, FLOORING, FURNITURE, KITCHEN_FINISH, MAIN_DOOR, PAINT, SOIL, SPEC_LEVELS, WINDOWS,
} from './catalog';
import { autoSetbacks, buildHouse, mainRect, roomArea } from './layout';
import { buildElectrical, Electrical } from './electrical';
import { buildPlumbing, Plumbing } from './mep';
import type { Inputs } from './store';
import { buildStructure, Structure } from './structure';
import { HouseModel } from './types';
import { vastuChecks, VastuCheck } from './vastu';

const FT3 = 0.0283168;
const FT2 = 0.092903;
const CENT = 435.6;

export interface Line { item: string; qty: number; unit: string; rate: number; amount: number; labour?: number }
export interface Group { name: string; lines: Line[]; total: number }

export interface Cost {
  groups: Group[];
  subtotal: number;
  contingency: number;
  margin: number;
  gst: number;
  grand: number;
  perSqft: number;
  labour: number;
  materials: { name: string; qty: number; unit: string }[];
  timelineMonths: number;
  schedule: { stage: string; pct: number; amount: number; month: number }[];
  emi: number;
  loan: number;
}

export interface Design {
  model: HouseModel;
  structure: Structure;
  elec: Electrical;
  plumb: Plumbing;
  vastu: { checks: VastuCheck[]; score: number };
  cost: Cost;
  masonryM3: number;
}

export function areaSqftOf(i: Pick<Inputs, 'areaUnit' | 'areaValue'>) {
  return i.areaUnit === 'cent' ? i.areaValue * CENT : i.areaValue;
}

export function designFor(i: Inputs): Design {
  const areaSqft = areaSqftOf(i);
  const setbacks = i.autoSetbacks ? autoSetbacks(areaSqft) : i.setbacks;
  const model = buildHouse({ areaSqft, frontage: i.frontage, facing: i.facing, floors: i.floors, setbacks, floorHeight: i.floorHeight, variant: i.variant, bhk: i.bhk });
  const sbc = SOIL.find((s) => s.id === i.soil)!.sbc;
  const structure = buildStructure(model, sbc);
  const elec = buildElectrical(model, i.spec !== 'basic');
  const plumb = buildPlumbing(model);
  const vastu = vastuChecks(model, structure);
  const { cost, masonryM3 } = estimate(i, model, structure, elec, plumb);
  return { model, structure, elec, plumb, vastu, cost, masonryM3 };
}

function L(item: string, qty: number, unit: string, rate: number, labourShare = 0.3): Line {
  const amount = qty * rate;
  return { item, qty, unit, rate, amount, labour: amount * labourShare };
}

function estimate(i: Inputs, m: HouseModel, s: Structure, e: Electrical, p: Plumbing) {
  const R = i.rates;
  const spec = SPEC_LEVELS.find((x) => x.id === i.spec)!;
  const it = i.interior;
  const groups: Group[] = [];
  const g = (name: string, lines: Line[]) => groups.push({ name, lines, total: lines.reduce((a, l) => a + l.amount, 0) });
  const rooms = m.floors.flatMap((f) => f.rooms);
  const fpArea = (m.plot.footprint.x1 - m.plot.footprint.x0) * (m.plot.footprint.z1 - m.plot.footprint.z0);

  // ---------- wall take-off
  let masonryFt3 = 0, intPlasterFt2 = 0, extPlasterFt2 = 0, doors = 0, tDoors = 0, winFt2 = 0, toiletWallFt2 = 0;
  const wallH = m.floorHeight - m.slab - 1.25;
  for (const f of m.floors)
    for (const w of f.walls) {
      if (w.kind === 'open') continue;
      const len = w.b - w.a;
      const h = w.kind === 'parapet' ? 3.5 : wallH;
      let open = 0;
      for (const o of w.openings) {
        open += o.width * o.height;
        if (o.kind === 'door' || o.kind === 'wide') {
          const rs = w.sides.map((id) => rooms.find((r) => r.id === id));
          if (o.kind === 'door') rs.some((r) => r?.type === 'toilet' || r?.type === 'utility') ? tDoors++ : doors++;
        }
        if (o.kind === 'window' || o.kind === 'vent') winFt2 += o.width * o.height;
      }
      masonryFt3 += Math.max(0, len * h - open) * w.thickness;
      if (w.exterior) { extPlasterFt2 += len * (h + 1.25) - open; intPlasterFt2 += len * h - open; }
      else intPlasterFt2 += 2 * (len * h - open);
      if (w.sides.some((id) => rooms.find((r) => r.id === id)?.type === 'toilet')) toiletWallFt2 += len * 7;
    }
  // roof parapet
  const fp = m.plot.footprint;
  const perim = 2 * (fp.x1 - fp.x0 + fp.z1 - fp.z0);
  masonryFt3 += perim * 3 * 0.375;
  extPlasterFt2 += perim * 3 * 2;
  if (m.stairRect && m.floors.length > 1) {
    const sp = 2 * (m.stairRect.x1 - m.stairRect.x0 + m.stairRect.z1 - m.stairRect.z0);
    masonryFt3 += sp * 7.5 * 0.375; extPlasterFt2 += sp * 8.5; intPlasterFt2 += sp * 7.5;
  }
  const masonryM3 = masonryFt3 * FT3;
  const ceilingFt2 = s.slabs.reduce((a, sl) => a + (sl.rect.x1 - sl.rect.x0) * (sl.rect.z1 - sl.rect.z0), 0);

  // ---------- 1. site & foundation
  g('Site preparation & earthwork', [
    L('Site clearing & levelling', m.plot.areaSqft, 'sqft', 10, 0.9),
    L('Excavation for footings & plinth beams', s.qty.excavation, 'm³', R.excavation, 0.9),
    L('Anti-termite treatment', fpArea, 'sqft', 12, 0.4),
    L('Back-filling & plinth filling (sand/soil)', fpArea * m.plinth * FT3, 'm³', 900, 0.5),
  ]);

  // ---------- 2. RCC
  const conc = s.qty.concrete;
  g('RCC structure (M20 / Fe500D)', [
    L('PCC 1:4:8 below footings', s.qty.pcc, 'm³', 3.4 * R.cement + 0.46 * R.sand + 0.92 * R.aggregate + 1200, 0.25),
    L('Cement (OPC 53 / PPC) for RCC', s.qty.concrete * 8.06, 'bag', R.cement, 0),
    L('Steel TMT Fe500D', s.qty.steelKg, 'kg', R.steel, 0),
    L('M-sand for RCC', conc * 0.44, 'm³', R.sand, 0),
    L('20 mm aggregate', conc * 0.88, 'm³', R.aggregate, 0),
    L('RCC labour, shuttering, centering, binding', conc, 'm³', R.rccLabour, 1),
    L('Staircase railing (MS / SS)', m.floors.length > 1 ? (m.floors.length - 1) * 22 : 0, 'rft', 1300, 0.4),
  ]);

  // ---------- 3. masonry
  const mas: Line[] = [];
  if (i.masonry === 'brick') mas.push(L('Red bricks', masonryM3 * 500, 'nos', R.brick, 0));
  if (i.masonry === 'aac') mas.push(L('AAC blocks', masonryM3 * 0.95, 'm³', R.aac, 0), L('Block-joint adhesive', masonryM3 * 1.1, 'bag', 480, 0));
  if (i.masonry === 'laterite') mas.push(L('Laterite stones (15x9x6")', masonryM3 * 78, 'nos', R.laterite, 0));
  if (i.masonry === 'cement') mas.push(L('Solid cement blocks 16x8x8"', masonryM3 * 56, 'nos', R.cblock, 0));
  const mortar = i.masonry === 'aac' ? 0 : 1;
  mas.push(
    L('Cement for mortar 1:6', masonryM3 * 1.3 * mortar, 'bag', R.cement, 0),
    L('Sand for mortar', masonryM3 * 0.3 * mortar, 'm³', R.sand, 0),
    L('Masonry labour', masonryM3, 'm³', R.masonryLabour, 1),
  );
  g(`Masonry (${i.masonry})`, mas);

  // ---------- 4. plaster
  const intM2 = (intPlasterFt2 + ceilingFt2) * FT2, extM2 = extPlasterFt2 * FT2;
  g('Plastering', [
    L('Cement – plaster (12 mm int / 20 mm ext)', intM2 * 0.09 + extM2 * 0.17, 'bag', R.cement, 0),
    L('Plastering sand', intM2 * 0.015 + extM2 * 0.024, 'm³', R.sand, 0),
    L('Plaster labour (walls + ceiling)', intPlasterFt2 + ceilingFt2 + extPlasterFt2, 'sqft', R.plasterLabour, 1),
  ]);

  // ---------- 5. flooring & tiling
  const fl = FLOORING.find((x) => x.id === it.flooring)!;
  const dryArea = rooms.filter((r) => !['toilet', 'utility', 'stair', 'void'].includes(r.type)).reduce((a, r) => a + roomArea(r), 0);
  const wetArea = rooms.filter((r) => r.type === 'toilet' || r.type === 'utility').reduce((a, r) => a + roomArea(r), 0);
  const kitchenR = rooms.find((r) => r.type === 'kitchen');
  const kitchenRft = kitchenRun(kitchenR ? mainRect(kitchenR) : null, it.kitchenLayout);
  g('Flooring & tiling', [
    L(`Flooring – ${fl.name}`, dryArea * 1.06, 'sqft', fl.rate, 0.25),
    L('Skirting (4")', dryArea * 0.12, 'sqft', fl.rate, 0.3),
    L('Toilet anti-skid floor tiles', wetArea * 1.08, 'sqft', 95, 0.3),
    L('Toilet wall dado tiles (7 ft)', toiletWallFt2, 'sqft', 85, 0.3),
    L('Kitchen dado above counter (2 ft)', kitchenRft * 2, 'sqft', 95, 0.3),
    L('Staircase granite (treads + risers)', m.floors.length > 1 ? (m.floors.length - 1) * 70 : 0, 'sqft', 210, 0.3),
  ]);

  // ---------- 6. painting
  const paint = PAINT.find((x) => x.id === it.paint)!;
  g('Painting', [
    L(`Interior – ${paint.name}`, intPlasterFt2 + ceilingFt2, 'sqft', paint.rate, 0.45),
    L('Exterior weather-proof emulsion (Apex/Weathercoat class)', extPlasterFt2, 'sqft', 32, 0.45),
    L('Enamel / wood polish (doors, grills)', (doors + tDoors) * 40 + winFt2 * 0.5, 'sqft', 45, 0.5),
  ]);

  // ---------- 7. doors & windows
  const md = MAIN_DOOR.find((x) => x.id === it.mainDoor)!;
  const win = WINDOWS.find((x) => x.id === it.windows)!;
  g('Doors & windows', [
    L(`Main door – ${md.name}`, 1, 'nos', md.cost, 0.15),
    L('Internal flush doors with frames & hardware', doors, 'nos', R.doorFlush, 0.15),
    L('Toilet doors (WPC/PVC waterproof)', tDoors, 'nos', R.doorToilet, 0.15),
    L(`Windows & ventilators – ${win.name}`, winFt2, 'sqft', win.rate, 0.15),
    L('MS safety grills', winFt2 * 0.85, 'sqft', 190, 0.3),
  ]);

  // ---------- 8. waterproofing
  // ---------- style, sit-out, balcony, courtyard
  const so = m.sitout;
  const soArea = so ? (so.x1 - so.x0) * (so.z1 - so.z0) : 0;
  const roofArea = fpArea * 1.3; // incl. eaves & slope
  const cy = rooms.find((r) => r.type === 'courtyard');
  const extras: Line[] = [];
  if (so) extras.push(L('Front sit-out / porch (slab, pillars, flooring)', soArea, 'sqft', i.homeStyle === 'kerala' ? 1900 : 1650, 0.35));
  if (m.frontBalcony) extras.push(L('Projected front balcony (cantilever) per floor', soArea * (m.floors.length - 1), 'sqft', 1450, 0.35));
  if (m.frontBalcony) extras.push(L(i.homeStyle === 'contemporary' ? 'Toughened-glass balcony railing' : i.homeStyle === 'kerala' ? 'Wooden balcony railing' : 'MS / SS balcony railing', ((so!.x1 - so!.x0) + (so!.z1 - so!.z0)) * (m.floors.length - 1), 'rft', i.homeStyle === 'contemporary' ? 2600 : i.homeStyle === 'kerala' ? 2200 : 1300, 0.3));
  if (i.homeStyle === 'kerala') extras.push(L('Sloped RCC roof + Mangalore/clay tiles + truss', roofArea, 'sqft', 240, 0.35), L('Wooden eaves fascia & gable trims', 2 * (fp.x1 - fp.x0 + fp.z1 - fp.z0), 'rft', 650, 0.4));
  if (i.homeStyle === 'contemporary') extras.push(L('Elevation: wood/HPL cladding + pergola + canopy', fpArea * 0.25, 'sqft', 650, 0.35));
  if (cy) extras.push(L('Courtyard: skylight grill, pebbles, drain & tulsi thara', roomArea(cy), 'sqft', 900, 0.4));
  if (extras.length) g('Elevation, sit-out & balconies', extras);

  g('Waterproofing', [
    L('Toilet & balcony waterproofing (Dr Fixit class)', wetArea + rooms.filter((r) => r.type === 'balcony').reduce((a, r) => a + roomArea(r), 0), 'sqft', R.waterproof, 0.4),
    L('Terrace waterproofing + weather-proof course', fpArea, 'sqft', R.waterproof * 0.9, 0.4),
  ]);

  // ---------- 9. plumbing
  const sf = spec.sanitaryFactor;
  const pl = p.lengthsM;
  g('Plumbing & sanitary', [
    L('CPVC 1" (riser, pump line)', pl.cpvc1, 'm', R.cpvc1 * 1.35, 0),
    L('CPVC 3/4" (branches)', pl.cpvc34, 'm', R.cpvc34 * 1.35, 0),
    L('CPVC 1/2" (fixture & hot lines)', pl.cpvc12, 'm', R.cpvc12 * 1.35, 0),
    L('PVC SWR 110 mm (soil)', pl.pvc110, 'm', R.pvc110 * 1.3, 0),
    L('PVC SWR 75 mm (waste)', pl.pvc75, 'm', R.pvc75 * 1.3, 0),
    L('EWC with seat & concealed cistern', p.fixtures.ewc, 'nos', R.ewc * sf, 0.1),
    L('Wash basin + pillar tap', p.fixtures.basin, 'nos', R.basin * sf, 0.1),
    L('Shower + diverter (hot & cold)', p.fixtures.shower, 'nos', R.shower * sf, 0.1),
    L('Kitchen sink (SS) + tap', p.fixtures.sink, 'nos', R.sink * sf, 0.1),
    L('Taps, health faucets, floor traps', p.fixtures.tap + p.fixtures.floorTrap, 'nos', R.tap * sf, 0.1),
    L(`Overhead tank ${p.oht.litres} L (SW)`, p.oht.litres, 'L', R.ohtPerL, 0.1),
    L(`Underground RCC sump ${p.sump.litres} L (NE)`, p.sump.litres, 'L', R.sumpPerL, 0.4),
    L('Septic tank + soak pit (NW)', 1, 'ls', R.septic, 0.4),
    L('Inspection chambers', p.chambers, 'nos', 3500, 0.5),
    L('1 HP pump + controller', 1, 'nos', R.pump, 0.1),
    L('Rainwater harvesting / recharge pit', 1, 'ls', R.rwh, 0.4),
    L('Plumbing labour', p.wetAreas, 'wet area', R.plumbingLabour, 1),
  ]);

  // ---------- 10. electrical
  const ff = spec.fixtureFactor;
  const fixtures = e.counts.light * 450 * ff + e.counts.fan * 3400 * ff + e.counts.exhaust * 1800 + e.counts.geyser * 8500 * ff;
  g('Electrical', [
    L('FRLS wire 1.5 sqmm (90 m coil)', e.coils['1.5'], 'coil', R.wire15, 0),
    L('FRLS wire 2.5 sqmm (90 m coil)', e.coils['2.5'], 'coil', R.wire25, 0),
    L('FRLS wire 4 sqmm (90 m coil)', e.coils['4'], 'coil', R.wire40, 0),
    L('FRLS wire 6 sqmm sub-main risers (90 m coil)', e.coils['6'], 'coil', R.wire40 * 1.55, 0),
    L('PVC conduit 20/25 mm + bends', e.conduitM, 'm', R.conduit, 0),
    L('Modular switches, plates & boxes', e.totalPoints, 'point', spec.switchRate, 0),
    L('MCBs', e.circuits.length + e.dbCount, 'nos', R.mcb, 0),
    L('Distribution boards (per floor)', e.dbCount, 'nos', R.db, 0),
    L('RCCB 30 mA', e.dbCount, 'nos', R.rccb, 0),
    L('Earthing (2 pits) + main cable', 1, 'ls', R.earthing, 0.3),
    L('Light fittings, fans, exhausts, geysers', 1, 'ls', fixtures, 0.05),
    L('Electrical labour', e.totalPoints, 'point', R.electricalLabour, 1),
  ]);

  // ---------- 11. interiors
  if (i.business.includeInteriors) {
    const kf = KITCHEN_FINISH.find((x) => x.id === it.kitchenFinish)!;
    const ct = COUNTERTOP.find((x) => x.id === it.countertop)!;
    const furn = FURNITURE.find((x) => x.id === it.furniture)!;
    const ceil = CEILING.find((x) => x.id === it.ceiling)!;
    const beds = rooms.filter((r) => r.type === 'master' || r.type === 'bedroom');
    const furnArea = rooms.filter((r) => ['living', 'dining', 'master', 'bedroom', 'lounge'].includes(r.type)).reduce((a, r) => a + roomArea(r), 0);
    g('Interiors', [
      L(`Modular kitchen – ${it.kitchenLayout} – ${kf.name}`, kitchenRft, 'rft', kf.rate, 0.2),
      L(`Countertop – ${ct.name}`, kitchenRft * 2, 'sqft', ct.rate, 0.2),
      L('Chimney + hob (built-in)', 1, 'set', 28000 * ff, 0.05),
      L('Wardrobes (7x7 ft, laminate)', it.wardrobes ? beds.length * 49 : 0, 'sqft', 1450, 0.2),
      L(`Furniture package – ${furn.name}`, furnArea, 'sqft', furn.rate, 0.1),
      L(`False ceiling – ${ceil.name}`, furnArea, 'sqft', ceil.rate, 0.4),
      L('TV unit + pooja unit + shoe rack', 1, 'ls', 65000 * ff, 0.2),
    ]);
  }

  // ---------- 12. external works
  if (i.business.includeCompound) {
    const pPerim = 2 * (m.plot.sizeX + m.plot.sizeZ);
    g('External works', [
      L('Compound wall 5 ft (with coping)', Math.max(0, pPerim - 12), 'rft', R.compoundWall, 0.4),
      L('MS gate (sliding/swing)', 1, 'nos', R.gate, 0.2),
      L('Front yard paving (interlock)', Math.max(0, m.plot.areaSqft - fpArea) * 0.5, 'sqft', 85, 0.35),
    ]);
  }

  const subtotal = groups.reduce((a, x) => a + x.total, 0);
  const labour = groups.reduce((a, x) => a + x.lines.reduce((b, l) => b + (l.labour ?? 0), 0), 0);
  const contingency = (subtotal * i.business.contingency) / 100;
  const margin = ((subtotal + contingency) * i.business.margin) / 100;
  const gst = ((subtotal + contingency + margin) * i.business.gst) / 100;
  const grand = subtotal + contingency + margin + gst;

  const nf = m.floors.length;
  const timelineMonths = Math.round((2.5 + nf * 1.5 + 2.5 + (i.business.includeInteriors ? 1.5 : 0)) * 2) / 2;
  const stages: [string, number, number][] = [
    ['Agreement & mobilisation', 10, 0],
    ['Foundation & footing complete', 15, 1],
    ['Plinth beam & basement', 10, 2],
  ];
  const slabPct = 30 / nf;
  for (let f = 1; f <= nf; f++) stages.push([`${f === nf ? 'Roof' : `Floor ${f}`} slab cast`, slabPct, 2 + f * 1.5]);
  stages.push(['Masonry & plastering', 15, 3 + nf * 1.5], ['Flooring, plumbing & electrical', 12, 4 + nf * 1.5], ['Painting, interiors & handover', 8, timelineMonths]);
  const schedule = stages.map(([stage, pct, month]) => ({ stage, pct, amount: (grand * pct) / 100, month }));

  const loan = (grand * i.business.loanPct) / 100;
  const r = i.business.interest / 1200, n = i.business.years * 12;
  const emi = r > 0 ? (loan * r * (1 + r) ** n) / ((1 + r) ** n - 1) : loan / n;

  const cementBags = s.qty.cementBags + masonryM3 * 1.3 * mortar + intM2 * 0.09 + extM2 * 0.17;
  const materials = [
    { name: 'Cement', qty: cementBags, unit: 'bags (50 kg)' },
    { name: 'Steel TMT', qty: s.qty.steelKg / 1000, unit: 'tonnes' },
    { name: 'M-sand', qty: s.qty.sand + masonryM3 * 0.3 * mortar + intM2 * 0.015 + extM2 * 0.024, unit: 'm³' },
    { name: 'Aggregate 20 mm', qty: s.qty.aggregate, unit: 'm³' },
    { name: 'Concrete (RCC)', qty: s.qty.concrete, unit: 'm³' },
    { name: i.masonry === 'aac' ? 'AAC blocks' : 'Masonry units', qty: i.masonry === 'brick' ? masonryM3 * 500 : i.masonry === 'aac' ? masonryM3 * 0.95 : masonryM3 * (i.masonry === 'laterite' ? 78 : 56), unit: i.masonry === 'aac' ? 'm³' : 'nos' },
    { name: 'Floor tiles / finish', qty: dryArea * 1.06 + wetArea * 1.08 + toiletWallFt2, unit: 'sqft' },
    { name: 'Paint (2 coats)', qty: (intPlasterFt2 + ceilingFt2 + extPlasterFt2) / 50, unit: 'litres' },
    { name: 'Shuttering area', qty: s.qty.shutteringSqm, unit: 'm²' },
  ];
  const cost: Cost = {
    groups, subtotal, contingency, margin, gst, grand, perSqft: grand / m.builtUpSqft, labour,
    materials, timelineMonths, schedule, emi, loan,
  };
  return { cost, masonryM3 };
}

export function kitchenRun(r: { x0: number; z0: number; x1: number; z1: number } | null, layout: string) {
  if (!r) return 0;
  const a = r.x1 - r.x0, b = r.z1 - r.z0;
  const long = Math.max(a, b), short = Math.min(a, b);
  switch (layout) {
    case 'straight': return long - 1;
    case 'L': return long + short - 3;
    case 'U': return long + 2 * (short - 2) - 1;
    default: return 2 * (long - 1);
  }
}

export function compareSizes(i: Inputs, cents: number[]) {
  return cents.map((c) => {
    const d = designFor({ ...i, areaUnit: 'cent', areaValue: c, frontage: 0 });
    return { cents: c, sqft: c * CENT, builtUp: d.model.builtUpSqft, beds: d.model.bedrooms, total: d.cost.grand, perSqft: d.cost.perSqft, vastu: d.vastu.score, months: d.cost.timelineMonths };
  });
}

export const inr = (v: number) => '₹' + Math.round(v).toLocaleString('en-IN');
export const lakh = (v: number) => `₹${(v / 100000).toFixed(2)} L`;
