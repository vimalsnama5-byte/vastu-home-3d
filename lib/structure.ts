// Thumb-rule RCC frame generator: columns at Vastu grid intersections (Brahmasthan kept pillar-free),
// plinth + floor beams, isolated footings sized from tributary load and soil SBC.
// Indicative only – final design must be done/verified by a licensed structural engineer (IS 456 / IS 1893).
import { HouseModel, Rect } from './types';
import { area } from './layout';

export interface Column { x: number; z: number; w: number; d: number; y0: number; y1: number; trib: number; loadKN: number }
export interface Beam { x0: number; z0: number; x1: number; z1: number; y: number; w: number; h: number; kind: 'plinth' | 'floor' }
export interface Footing { x: number; z: number; size: number; thick: number; topY: number; pccY: number }
export interface Slab { rect: Rect; y: number; t: number; level: number }

export interface Structure {
  columns: Column[];
  beams: Beam[];
  footings: Footing[];
  slabs: Slab[];
  xs: number[];
  zs: number[];
  qty: {
    excavation: number; pcc: number; footing: number; column: number; plinthBeam: number; beam: number; slab: number; stair: number;
    concrete: number; steelKg: number; cementBags: number; sand: number; aggregate: number; shutteringSqm: number;
  };
  rebar: { member: string; size: string; main: string; ties: string }[];
  maxSpan: number;
}

const FT3 = 0.0283168; // ft3 -> m3
const FT2 = 0.092903; // ft2 -> m2

function densify(lines: number[], maxSpan: number) {
  const out: number[] = [lines[0]];
  for (let i = 1; i < lines.length; i++) {
    const a = lines[i - 1], b = lines[i];
    const n = Math.ceil((b - a) / maxSpan);
    for (let k = 1; k < n; k++) out.push(+(a + ((b - a) * k) / n).toFixed(2));
    out.push(b);
  }
  return out;
}

export function buildStructure(m: HouseModel, sbc: number): Structure {
  const floors = m.floors.length;
  const xs = densify(m.grid.xs, 13);
  const zs = densify(m.grid.zs, 13);
  const cx0 = m.grid.xs[1], cx1 = m.grid.xs[2], cz0 = m.grid.zs[1], cz1 = m.grid.zs[2];
  const inBrahma = (x: number, z: number) => x > cx0 + 0.01 && x < cx1 - 0.01 && z > cz0 + 0.01 && z < cz1 - 0.01;
  const colW = 0.75, colD = floors >= 3 ? 1.25 : 1.0; // 9"x12" / 9"x15"
  const depth = 5; // founding depth ft
  const roofTop = m.roofY;

  const columns: Column[] = [];
  const footings: Footing[] = [];
  xs.forEach((x, i) =>
    zs.forEach((z, j) => {
      if (inBrahma(x, z)) return;
      const wx = ((xs[i + 1] ?? x) - (xs[i - 1] ?? x)) / 2;
      const wz = ((zs[j + 1] ?? z) - (zs[j - 1] ?? z)) / 2;
      const trib = wx * wz;
      const loadKN = trib * FT2 * 13 * floors * 1.1; // ~13 kN/m2 per floor incl. walls + 10% self weight
      let size = Math.sqrt(loadKN / sbc) / 0.3048; // ft
      size = Math.max(3.5, Math.ceil(size * 4) / 4);
      const thick = size > 5 ? 1.5 : 1.25;
      columns.push({ x, z, w: colW, d: colD, y0: -depth + thick, y1: roofTop, trib, loadKN });
      footings.push({ x, z, size, thick, topY: -depth + thick, pccY: -depth });
    }),
  );

  const beams: Beam[] = [];
  const has = (x: number, z: number) => columns.some((c) => Math.abs(c.x - x) < 0.01 && Math.abs(c.z - z) < 0.01);
  const levels: { y: number; kind: Beam['kind']; h: number }[] = [{ y: m.plinth - 0.1, kind: 'plinth', h: 1.0 }];
  for (let f = 1; f <= floors; f++) levels.push({ y: m.plinth + f * m.floorHeight - m.slab, kind: 'floor', h: 1.25 });
  let maxSpan = 0;
  for (const lv of levels) {
    for (const z of zs) {
      const cols = xs.filter((x) => has(x, z));
      for (let i = 0; i < cols.length - 1; i++) {
        const span = cols[i + 1] - cols[i];
        maxSpan = Math.max(maxSpan, span);
        beams.push({ x0: cols[i], z0: z, x1: cols[i + 1], z1: z, y: lv.y, w: 0.75, h: lv.kind === 'floor' && span > 12 ? 1.5 : lv.h, kind: lv.kind });
      }
    }
    for (const x of xs) {
      const cols = zs.filter((z) => has(x, z));
      for (let i = 0; i < cols.length - 1; i++) {
        const span = cols[i + 1] - cols[i];
        maxSpan = Math.max(maxSpan, span);
        beams.push({ x0: x, z0: cols[i], x1: x, z1: cols[i + 1], y: lv.y, w: 0.75, h: lv.kind === 'floor' && span > 12 ? 1.5 : lv.h, kind: lv.kind });
      }
    }
  }

  // slabs: every floor level above ground, minus the stair well (except roof over top floor is solid except mumty access)
  const slabs: Slab[] = [];
  for (let f = 1; f <= floors; f++) {
    // a floor slab is the floor of the rooms above it; the roof covers the top floor's rooms
    const fl = f < floors ? m.floors[f] : m.floors[f - 1];
    for (const r of fl.rooms) {
      if (r.type === 'stair' && f < floors) continue; // stair well opening
      if (r.type === 'courtyard' || r.type === 'void') continue; // open-to-sky courtyard
      for (const R of r.rects) slabs.push({ rect: R, y: m.plinth + f * m.floorHeight, t: m.slab, level: f });
    }
  }
  if (m.stairRect && floors > 1) slabs.push({ rect: m.stairRect, y: m.roofY + 8.5, t: m.slab, level: floors + 1 }); // mumty roof

  // quantities (m3)
  const v = { excavation: 0, pcc: 0, footing: 0, column: 0, plinthBeam: 0, beam: 0, slab: 0, stair: 0 };
  for (const f of footings) {
    v.excavation += (f.size + 1.5) ** 2 * depth * FT3;
    v.pcc += (f.size + 0.5) ** 2 * 0.33 * FT3;
    v.footing += f.size * f.size * f.thick * FT3;
  }
  for (const c of columns) v.column += c.w * c.d * (c.y1 - c.y0) * FT3;
  for (const b of beams) {
    const len = Math.abs(b.x1 - b.x0) + Math.abs(b.z1 - b.z0);
    const vol = len * b.w * (b.h - (b.kind === 'floor' ? m.slab : 0)) * FT3;
    if (b.kind === 'plinth') { v.plinthBeam += vol; v.excavation += len * 1.5 * 1.5 * FT3; } else v.beam += vol;
  }
  for (const s of slabs) v.slab += area(s.rect) * s.t * FT3;
  v.stair = floors > 1 ? (floors - 1) * 1.35 + 0.6 : 0;
  const concrete = v.footing + v.column + v.plinthBeam + v.beam + v.slab + v.stair;
  const steelKg = v.footing * 60 + v.column * 185 + v.plinthBeam * 120 + v.beam * 150 + v.slab * 90 + v.stair * 110;
  const cementBags = concrete * 8.06 + v.pcc * 3.4;
  const sand = concrete * 0.44 + v.pcc * 0.46;
  const aggregate = concrete * 0.88 + v.pcc * 0.92;
  const shutteringSqm =
    columns.reduce((s, c) => s + 2 * (c.w + c.d) * (c.y1 - c.y0), 0) * FT2 +
    beams.reduce((s, b) => s + (Math.abs(b.x1 - b.x0) + Math.abs(b.z1 - b.z0)) * (b.w + 2 * b.h), 0) * FT2 +
    slabs.reduce((s, sl) => s + area(sl.rect), 0) * FT2;

  const heavy = floors >= 3;
  const rebar = [
    { member: 'Footing', size: 'per column', main: `#12 @ ${heavy ? 125 : 150} c/c both ways`, ties: '—' },
    { member: 'Column', size: heavy ? '230 x 380 mm' : '230 x 300 mm', main: heavy ? '6 – #16' : '4 – #12 + 2 – #12', ties: '#8 @ 150 c/c (100 at ends)' },
    { member: 'Plinth beam', size: '230 x 300 mm', main: '2 – #12 top, 2 – #12 bottom', ties: '#8 @ 150 c/c' },
    { member: 'Floor beam', size: maxSpan > 12 ? '230 x 450 mm' : '230 x 380 mm', main: maxSpan > 12 ? '2 – #12 top, 3 – #16 bottom' : '2 – #12 top, 3 – #12 bottom', ties: '#8 @ 150 c/c (100 near supports)' },
    { member: 'Roof / floor slab', size: '125 mm (5")', main: '#8 @ 150 c/c main, #8 @ 200 dist.', ties: '—' },
    { member: 'Staircase waist slab', size: '150 mm', main: '#10 @ 150 c/c', ties: '#8 @ 200 dist.' },
  ];

  return {
    columns, beams, footings, slabs, xs, zs, maxSpan, rebar,
    qty: { ...v, concrete, steelKg, cementBags, sand, aggregate, shutteringSqm },
  };
}
