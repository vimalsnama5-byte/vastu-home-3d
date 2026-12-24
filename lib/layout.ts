// Vastu layout engine: plot -> footprint -> 3x3 Vastu grid -> rooms per floor -> walls + openings.
import { Facing, FloorPlan, Grid, HouseModel, Opening, Plot, Rect, Room, RoomType, Setbacks, Wall } from './types';

export const CENT_SQFT = 435.6;
const r2 = (v: number) => Math.round(v * 100) / 100;
export const area = (r: Rect) => (r.x1 - r.x0) * (r.z1 - r.z0);
export const roomArea = (room: Room) => room.rects.reduce((s, r) => s + area(r), 0);
export const mainRect = (room: Room) => room.rects.reduce((b, r) => (area(r) > area(b) ? r : b), room.rects[0]);
export const centre = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });

// ------------------------------------------------------------------ plot
export function autoSetbacks(areaSqft: number): Setbacks {
  // Indicative small-plot setbacks (ft). Always verify with local panchayat / municipality bye-laws.
  // Scales smoothly from 1 cent (tight) to 5 cents+ (generous) so bigger plots never lose usable area.
  const t = Math.min(1, Math.max(0, (areaSqft - 435) / 1745));
  const h = (a: number, b: number) => Math.round((a + (b - a) * t) * 2) / 2;
  return { front: h(3, 10), rear: h(2, 5), side: h(1.5, 4.5) };
}

export function computePlot(areaSqft: number, frontageIn: number, facing: Facing, sb: Setbacks): Plot {
  const frontage = frontageIn > 0 ? frontageIn : Math.round(Math.sqrt(areaSqft / 1.4) * 2) / 2;
  const depth = r2(areaSqft / frontage);
  const ew = facing === 'East' || facing === 'West' ? depth : frontage;
  const ns = facing === 'East' || facing === 'West' ? frontage : depth;
  const rect: Rect = { x0: -ew / 2, z0: -ns / 2, x1: ew / 2, z1: ns / 2 };
  let n = sb.side, s = sb.side, e = sb.side, w = sb.side;
  if (facing === 'East') { e = sb.front; w = sb.rear; }
  if (facing === 'West') { w = sb.front; e = sb.rear; }
  if (facing === 'North') { n = sb.front; s = sb.rear; }
  if (facing === 'South') { s = sb.front; n = sb.rear; }
  const footprint: Rect = { x0: r2(rect.x0 + w), z0: r2(rect.z0 + n), x1: r2(rect.x1 - e), z1: r2(rect.z1 - s) };
  return { areaSqft, cents: areaSqft / CENT_SQFT, frontage, depth, sizeX: ew, sizeZ: ns, rect, footprint, setbacks: sb, facing };
}

export function zoneOf(x: number, z: number, fp: Rect): string {
  const w = fp.x1 - fp.x0, d = fp.z1 - fp.z0;
  const c = x < fp.x0 + w / 3 ? 'W' : x > fp.x0 + (2 * w) / 3 ? 'E' : '';
  const r = z < fp.z0 + d / 3 ? 'N' : z > fp.z0 + (2 * d) / 3 ? 'S' : '';
  return r + c || 'Centre';
}

function makeGrid(fp: Rect): Grid {
  const split = (a: number, b: number) => {
    const len = b - a;
    const cf = Math.min(0.34, Math.max(0.26, 8 / len));
    const o = (1 - cf) / 2;
    return [a, r2(a + o * len), r2(a + (o + cf) * len), b];
  };
  return { xs: split(fp.x0, fp.x1), zs: split(fp.z0, fp.z1) };
}

// ------------------------------------------------------------------ Vastu tables
// rows: N, Centre, S  |  cols: W, Centre, E   (compass, independent of road side)
type Tbl = string[][];
const GROUND: Record<Facing, Tbl> = {
  East: [['B2', 'D', 'L'], ['U', 'D', 'L'], ['B1', 'D', 'K']],
  North: [['B2', 'L', 'L'], ['D', 'D', 'D'], ['B1', 'U', 'K']],
  West: [['L', 'D', 'D'], ['L', 'D', 'D'], ['B1', 'U', 'K']],
  South: [['B2', 'D', 'D'], ['U', 'D', 'D'], ['B1', 'L', 'K']],
};
const UPPER: Record<Facing, Tbl> = {
  East: [['Ba', 'F', 'O'], ['U', 'F', 'Bb'], ['M', 'F', 'Bb']],
  North: [['Ba', 'Ba', 'O'], ['F', 'F', 'F'], ['M', 'U', 'Bb']],
  West: [['Ba', 'F', 'O'], ['M', 'F', 'Bb'], ['M', 'U', 'Bb']],
  South: [['Ba', 'F', 'O'], ['U', 'F', 'Bb'], ['M', 'F', 'Bb']],
};

// Plan C: kitchen in NW (the accepted alternate Agni position), bedroom takes the SE
const GROUND_C: Record<Facing, Tbl> = {
  East: [['K', 'D', 'L'], ['U', 'D', 'L'], ['B1', 'D', 'B2']],
  North: [['K', 'L', 'L'], ['D', 'D', 'D'], ['B1', 'U', 'B2']],
  West: [['K', 'D', 'D'], ['L', 'D', 'D'], ['B1', 'U', 'B2']],
  South: [['K', 'D', 'D'], ['U', 'D', 'D'], ['B1', 'L', 'B2']],
};

// ---- fixed BHK plans: every bedroom gets its own attached bathroom.
// Cells sharing a code merge into one rectangle. W = utility / store. Same table on every floor
// (stair cell must line up); upper floors become independent rental units with their own kitchen.
export type BhkMode = 'auto' | '1' | '2';
const BHK1: Record<Facing, Tbl> = {
  East: [['W', 'D', 'L'], ['B1', 'D', 'L'], ['B1', 'D', 'K']],
  North: [['W', 'L', 'L'], ['D', 'D', 'D'], ['B1', 'B1', 'K']],
  West: [['W', 'D', 'D'], ['L', 'D', 'D'], ['B1', 'B1', 'K']],
  South: [['W', 'D', 'D'], ['B1', 'D', 'D'], ['B1', 'L', 'K']],
};
const BHK1_STAIR: Record<Facing, Tbl> = {
  East: [['U', 'D', 'L'], ['B1', 'D', 'L'], ['B1', 'D', 'K']],
  North: [['U', 'L', 'L'], ['D', 'D', 'D'], ['B1', 'B1', 'K']],
  West: [['U', 'D', 'D'], ['L', 'D', 'D'], ['B1', 'B1', 'K']],
  South: [['U', 'D', 'D'], ['B1', 'D', 'D'], ['B1', 'L', 'K']],
};
const BHK2: Record<Facing, Tbl> = {
  East: [['B2', 'B2', 'L'], ['D', 'D', 'L'], ['B1', 'B1', 'K']],
  North: [['B2', 'L', 'L'], ['B2', 'D', 'D'], ['B1', 'B1', 'K']],
  West: [['B2', 'B2', 'D'], ['L', 'L', 'D'], ['B1', 'B1', 'K']],
  South: [['B2', 'B2', 'D'], ['B1', 'L', 'D'], ['B1', 'L', 'K']],
};
const BHK2_STAIR: Record<Facing, Tbl> = {
  East: [['B2', 'B2', 'L'], ['U', 'D', 'L'], ['B1', 'B1', 'K']],
  North: [['B2', 'L', 'L'], ['B2', 'D', 'D'], ['B1', 'U', 'K']],
  West: [['B2', 'B2', 'D'], ['L', 'L', 'D'], ['B1', 'U', 'K']],
  South: [['B2', 'B2', 'D'], ['U', 'L', 'D'], ['B1', 'L', 'K']],
};
// preferred clear size (ft) of each room code along one axis, used to size grid bands
const NEED: Record<string, number> = { B1: 11, B2: 10.5, M: 11, K: 7.5, L: 10, D: 8, U: 7.5, W: 5, F: 8, O: 5 };
/** Grid whose bands are proportional to what the rooms in them need (bedrooms get room for an attached bath). */
function makeGridFor(fp: Rect, tbl: Tbl): Grid {
  const span = (code: string, axis: 'r' | 'c') => {
    const idx = new Set<number>();
    tbl.forEach((row, ri) => row.forEach((c, ci) => { if (c === code) idx.add(axis === 'r' ? ri : ci); }));
    return idx.size;
  };
  const bands = (axis: 'r' | 'c', a: number, b: number) => {
    const need = [0, 1, 2].map((k) => {
      const codes = axis === 'c' ? tbl.map((row) => row[k]) : tbl[k];
      return Math.max(4, ...codes.map((c) => (NEED[c] ?? 8) / span(c, axis)));
    });
    const tot = need.reduce((x, y) => x + y, 0), len = b - a;
    const l1 = r2(a + (need[0] / tot) * len), l2 = r2(a + ((need[0] + need[1]) / tot) * len);
    return [a, l1, l2, b];
  };
  return { xs: bands('c', fp.x0, fp.x1), zs: bands('r', fp.z0, fp.z1) };
}
export const BHK_MODES: { id: BhkMode; name: string; desc: string }[] = [
  { id: 'auto', name: 'Auto', desc: 'Max bedrooms the plot allows' },
  { id: '1', name: '1 BHK', desc: '1 bedroom + attached bath' },
  { id: '2', name: '2 BHK', desc: '2 bedrooms, both with attached bath' },
];

export type PlanVariant = 'A' | 'B' | 'C';
export const PLAN_VARIANTS: { id: PlanVariant; name: string; desc: string }[] = [
  { id: 'A', name: 'Plan A · Classic', desc: 'Kitchen SE, master SW, open dining at centre' },
  { id: 'B', name: 'Plan B · Nadumuttam', desc: 'Open-to-sky central courtyard (Brahmasthan) with void above' },
  { id: 'C', name: 'Plan C · Kitchen NW', desc: 'Alternate Agni zone – kitchen NW, extra bedroom SE' },
];

/** Rect minus another rect -> up to 4 rects. */
function subtract(R: Rect, C: Rect): Rect[] {
  if (C.x1 <= R.x0 || C.x0 >= R.x1 || C.z1 <= R.z0 || C.z0 >= R.z1) return [R];
  const out: Rect[] = [];
  if (C.z0 > R.z0) out.push({ x0: R.x0, z0: R.z0, x1: R.x1, z1: C.z0 });
  if (C.z1 < R.z1) out.push({ x0: R.x0, z0: C.z1, x1: R.x1, z1: R.z1 });
  const z0 = Math.max(R.z0, C.z0), z1 = Math.min(R.z1, C.z1);
  if (C.x0 > R.x0) out.push({ x0: R.x0, z0, x1: C.x0, z1 });
  if (C.x1 < R.x1) out.push({ x0: C.x1, z0, x1: R.x1, z1 });
  return out;
}

function addCourtyard(rooms: Room[], grid: Grid, floor: number) {
  const C: Rect = { x0: grid.xs[1], x1: grid.xs[2], z0: grid.zs[1], z1: grid.zs[2] };
  const g = 3; // gallery width around the void on upper floors
  const upperVoid = Math.min(C.x1 - C.x0, C.z1 - C.z0) >= 4 + 2 * g;
  if (floor > 0 && !upperVoid) return; // too small: courtyard gets a skylit slab above
  for (const r of rooms) r.rects = r.rects.flatMap((R) => subtract(R, C));
  for (let i = rooms.length - 1; i >= 0; i--) if (rooms[i].rects.length === 0) rooms.splice(i, 1);
  if (floor === 0) {
    rooms.push({ id: `f${floor}-CY`, type: 'courtyard', name: 'Nadumuttam (open courtyard)', floor, rects: [C], zone: 'Centre' });
    return;
  }
  const V: Rect = { x0: C.x0 + g, x1: C.x1 - g, z0: C.z0 + g, z1: C.z1 - g };
  rooms.push(
    { id: `f${floor}-VD`, type: 'void', name: 'Courtyard void', floor, rects: [V], zone: 'Centre' },
    {
      id: `f${floor}-GL`, type: 'lounge', name: 'Gallery (around courtyard)', floor, zone: 'Centre',
      rects: [
        { x0: C.x0, x1: C.x1, z0: C.z0, z1: V.z0 },
        { x0: C.x0, x1: C.x1, z0: V.z1, z1: C.z1 },
        { x0: C.x0, x1: V.x0, z0: V.z0, z1: V.z1 },
        { x0: V.x1, x1: C.x1, z0: V.z0, z1: V.z1 },
      ],
    },
  );
}

// small footprints (< ~550 sqft): fewer, larger rooms upstairs (stair cell unchanged)
const UPPER_COMPACT: Record<Facing, Tbl> = {
  East: [['Ba', 'Ba', 'Ba'], ['U', 'F', 'F'], ['M', 'M', 'M']],
  South: [['Ba', 'Ba', 'Ba'], ['U', 'F', 'F'], ['M', 'M', 'M']],
  North: [['Ba', 'F', 'O'], ['M', 'F', 'O'], ['M', 'U', 'O']],
  West: [['Ba', 'F', 'O'], ['M', 'F', 'O'], ['M', 'U', 'O']],
};

const HUBS: RoomType[] = ['living', 'dining', 'lounge'];
const isHub = (t?: RoomType | null) => !!t && HUBS.includes(t);
export const isWet = (t: RoomType) => t === 'toilet' || t === 'kitchen' || t === 'utility';

const ZONE_TOILET_SCORE: Record<string, number> = { NW: 6, W: 5, S: 3, N: 2, SE: 2, E: 0, Centre: -6, NE: -12, SW: -8 };

interface Ctx {
  fp: Rect;
  facing: Facing;
  floors: number;
  bedCounter: { n: number };
  warnings: string[];
}

function codeToRoom(code: string, floor: number, ctx: Ctx, footArea: number): { type: RoomType; name: string } {
  switch (code) {
    case 'L': return { type: 'living', name: 'Living Room' };
    case 'D': return { type: 'dining', name: 'Dining + Family' };
    case 'K': return { type: 'kitchen', name: 'Kitchen' };
    case 'F': return { type: 'lounge', name: 'Family Lounge' };
    case 'O': return { type: 'balcony', name: 'Balcony / Sit-out' };
    case 'W': return { type: 'utility', name: 'Utility / Store' };
    case 'U':
      if (ctx.floors > 1) return { type: 'stair', name: 'Staircase' };
      if (footArea >= 520) return { type: 'bedroom', name: `Bedroom ${++ctx.bedCounter.n}` };
      return { type: 'utility', name: 'Utility + Common Toilet' };
    case 'B1':
      ctx.bedCounter.n++;
      return { type: 'master', name: 'Master Bedroom' };
    case 'M':
      return { type: 'master', name: `Bedroom ${++ctx.bedCounter.n} (Suite)` };
    default:
      return { type: 'bedroom', name: `Bedroom ${++ctx.bedCounter.n}` };
  }
}

function tableRooms(tbl: Tbl, grid: Grid, floor: number, ctx: Ctx, footArea: number): Room[] {
  const seen = new Map<string, { r0: number; r1: number; c0: number; c1: number }>();
  tbl.forEach((row, ri) =>
    row.forEach((code, ci) => {
      const s = seen.get(code);
      if (!s) seen.set(code, { r0: ri, r1: ri, c0: ci, c1: ci });
      else { s.r0 = Math.min(s.r0, ri); s.r1 = Math.max(s.r1, ri); s.c0 = Math.min(s.c0, ci); s.c1 = Math.max(s.c1, ci); }
    }),
  );
  const rooms: Room[] = [];
  // deterministic order: N->S, W->E
  [...seen.entries()]
    .sort((a, b) => a[1].r0 - b[1].r0 || a[1].c0 - b[1].c0)
    .forEach(([code, s]) => {
      const rect: Rect = { x0: grid.xs[s.c0], x1: grid.xs[s.c1 + 1], z0: grid.zs[s.r0], z1: grid.zs[s.r1 + 1] };
      const { type, name } = codeToRoom(code, floor, ctx, footArea);
      const c = centre(rect);
      rooms.push({ id: `f${floor}-${code}`, type, name, floor, rects: [rect], zone: zoneOf(c.x, c.z, ctx.fp) });
    });
  return rooms;
}

/** Carve a sub-room out of a corner of `src`. Returns the carved rect (and mutates src.rects). */
function carve(src: Room, w: number, d: number, score: (t: Rect, parent: Rect) => number): Rect | null {
  let best: { t: Rect; ri: number; s: number } | null = null;
  src.rects.forEach((R, ri) => {
    const RW = R.x1 - R.x0, RD = R.z1 - R.z0;
    for (const [tw, td] of [[w, d], [d, w]]) {
      if (RW < tw + 2.5 || RD < td + 2.5) continue;
      const cands: Rect[] = [
        { x0: R.x0, z0: R.z0, x1: R.x0 + tw, z1: R.z0 + td },
        { x0: R.x1 - tw, z0: R.z0, x1: R.x1, z1: R.z0 + td },
        { x0: R.x0, z0: R.z1 - td, x1: R.x0 + tw, z1: R.z1 },
        { x0: R.x1 - tw, z0: R.z1 - td, x1: R.x1, z1: R.z1 },
      ];
      for (const t of cands) {
        const s = score(t, R);
        if (!best || s > best.s) best = { t: { x0: r2(t.x0), z0: r2(t.z0), x1: r2(t.x1), z1: r2(t.z1) }, ri, s };
      }
    }
  });
  if (!best) return null;
  const { t, ri } = best as { t: Rect; ri: number; s: number };
  const R = src.rects[ri];
  const atW = t.x0 === R.x0, atN = t.z0 === R.z0;
  // full-depth strip beside the carve + remainder in line with it
  const strip: Rect = atW ? { x0: t.x1, z0: R.z0, x1: R.x1, z1: R.z1 } : { x0: R.x0, z0: R.z0, x1: t.x0, z1: R.z1 };
  const rest: Rect = atN ? { x0: t.x0, z0: t.z1, x1: t.x1, z1: R.z1 } : { x0: t.x0, z0: R.z0, x1: t.x1, z1: t.z0 };
  src.rects.splice(ri, 1, strip, rest);
  return t;
}

function onBoundary(t: Rect, fp: Rect) {
  const e = 0.01;
  return Math.abs(t.x0 - fp.x0) < e || Math.abs(t.x1 - fp.x1) < e || Math.abs(t.z0 - fp.z0) < e || Math.abs(t.z1 - fp.z1) < e;
}

/** BHK mode: every bedroom gets an attached bathroom; no separate common toilet unless none fits. */
function addAttachedBaths(rooms: Room[], floor: number, ctx: Ctx) {
  const score = (t: Rect) => {
    const c = centre(t);
    return (ZONE_TOILET_SCORE[zoneOf(c.x, c.z, ctx.fp)] ?? 0) + (onBoundary(t, ctx.fp) ? 4 : -4);
  };
  const extra: Room[] = [];
  for (const room of rooms) {
    if (room.type !== 'master' && room.type !== 'bedroom') continue;
    const a = roomArea(room);
    // bath size follows the bedroom: 5'x8' for large rooms, 4.5'x7', compact 4'x6' for small ones
    const [bw, bd] = a >= 170 ? [5, 8] : a >= 125 ? [4.5, 7] : [4, 6];
    const t = carve(room, bw, bd, score) ?? carve(room, 4, 6, score);
    if (!t) {
      ctx.warnings.push(`${room.name}: too small for an attached bathroom – choose a bigger plot or 1 BHK.`);
      continue;
    }
    const c = centre(t);
    extra.push({
      id: `${room.id}-T`, type: 'toilet', name: `Attached Bath (${room.name.replace(/ \(Suite\)/, '')})`, floor, rects: [t],
      parent: room.id, zone: zoneOf(c.x, c.z, ctx.fp),
    });
  }
  rooms.push(...extra);
  if (!rooms.some((r) => r.type === 'toilet')) addToilets(rooms, floor, ctx);
}

function addToilets(rooms: Room[], floor: number, ctx: Ctx) {
  const toiletScore = (t: Rect) => {
    const c = centre(t);
    return (ZONE_TOILET_SCORE[zoneOf(c.x, c.z, ctx.fp)] ?? 0) + (onBoundary(t, ctx.fp) ? 4 : -4);
  };
  const extra: Room[] = [];
  for (const room of rooms) {
    if (room.type !== 'master' && room.type !== 'bedroom') continue;
    const a = roomArea(room);
    const R = room.rects[0];
    if (a < 125 || Math.min(R.x1 - R.x0, R.z1 - R.z0) < 9) continue;
    const big = a >= 150;
    const t = carve(room, big ? 5 : 4.5, big ? 7.5 : 6.5, toiletScore);
    if (t) {
      const c = centre(t);
      extra.push({ id: `${room.id}-T`, type: 'toilet', name: `Toilet (${room.name.replace(/ \(Suite\)/, '')})`, floor, rects: [t], parent: room.id, zone: zoneOf(c.x, c.z, ctx.fp) });
    }
  }
  rooms.push(...extra);
  const hasToilet = rooms.some((r) => r.type === 'toilet' || r.type === 'utility');
  if (!hasToilet) {
    const byArea = (a: Room, b: Room) => roomArea(b) - roomArea(a);
    const hosts = [
      ...rooms.filter((r) => isHub(r.type)).sort(byArea),
      ...rooms.filter((r) => r.type === 'master' || r.type === 'bedroom').sort(byArea),
    ];
    let done = false;
    for (const host of hosts) {
      const t = carve(host, 4, 6, toiletScore);
      if (!t) continue;
      const c = centre(t);
      const attached = !isHub(host.type);
      rooms.push({
        id: `f${floor}-CT`, type: 'toilet', name: attached ? `Toilet (${host.name})` : 'Common Toilet', floor, rects: [t],
        parent: attached ? host.id : undefined, zone: zoneOf(c.x, c.z, ctx.fp),
      });
      done = true;
      break;
    }
    if (!done) ctx.warnings.push(`Floor ${floor}: no space for a toilet – increase plot or reduce setbacks.`);
  }
}

function addPooja(rooms: Room[], floor: number, ctx: Ctx) {
  const ne = { x: ctx.fp.x1 - 0.1, z: ctx.fp.z0 + 0.1 };
  const host = rooms.find((r) => r.rects.some((R) => ne.x > R.x0 && ne.x < R.x1 && ne.z > R.z0 && ne.z < R.z1));
  if (!host || !isHub(host.type)) {
    ctx.warnings.push('Pooja: NE corner is not a common space – using a pooja niche/shelf in the living room.');
    return;
  }
  const R = host.rects[0];
  const p = Math.max(3.5, Math.min(5.5, Math.min(R.x1 - R.x0, R.z1 - R.z0) * 0.38));
  // force exact NE corner
  const t = carve(host, p, p, (t) => (t.x1 >= ctx.fp.x1 - 0.01 && t.z0 <= ctx.fp.z0 + 0.01 ? 10 : -10));
  if (t && t.x1 >= ctx.fp.x1 - 0.01 && t.z0 <= ctx.fp.z0 + 0.01) {
    rooms.push({ id: `f${floor}-P`, type: 'pooja', name: 'Pooja (NE)', floor, rects: [t], parent: host.id, zone: 'NE' });
  }
}

// ------------------------------------------------------------------ walls
function roomAt(rooms: Room[], x: number, z: number): Room | null {
  for (const r of rooms) for (const R of r.rects) if (x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1) return r;
  return null;
}

function openPair(a: RoomType, b: RoomType) {
  const s = new Set([a, b]);
  if (s.size === 1) return false;
  if (s.has('living') && s.has('dining')) return true;
  if (s.has('stair') && (s.has('living') || s.has('dining') || s.has('lounge'))) return true;
  if (s.has('courtyard') && (s.has('living') || s.has('dining') || s.has('lounge'))) return true;
  return false;
}

function buildWalls(rooms: Room[], floor: number, ctx: Ctx): Wall[] {
  const lines = new Map<string, { axis: 'x' | 'z'; line: number; iv: [number, number][] }>();
  const push = (axis: 'x' | 'z', line: number, a: number, b: number) => {
    const k = `${axis}:${line.toFixed(2)}`;
    if (!lines.has(k)) lines.set(k, { axis, line, iv: [] });
    lines.get(k)!.iv.push([a, b]);
  };
  for (const r of rooms)
    for (const R of r.rects) {
      push('x', R.z0, R.x0, R.x1); push('x', R.z1, R.x0, R.x1);
      push('z', R.x0, R.z0, R.z1); push('z', R.x1, R.z0, R.z1);
    }
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const walls: Wall[] = [];
  for (const { axis, line, iv } of lines.values()) {
    const pts = [...new Set(iv.flatMap(([a, b]) => [r2(a), r2(b)]))].sort((p, q) => p - q);
    let cur: Wall | null = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], m = (a + b) / 2;
      if (!iv.some(([p, q]) => m > p && m < q)) { cur = null; continue; }
      const s0 = axis === 'x' ? roomAt(rooms, m, line - 0.05) : roomAt(rooms, line - 0.05, m);
      const s1 = axis === 'x' ? roomAt(rooms, m, line + 0.05) : roomAt(rooms, line + 0.05, m);
      if (s0 === s1) { cur = null; continue; }
      const sides: [string | null, string | null] = [s0?.id ?? null, s1?.id ?? null];
      if (cur && cur.b === a && cur.sides[0] === sides[0] && cur.sides[1] === sides[1]) { cur.b = b; continue; }
      const exterior = !s0 || !s1;
      const inner = s0 ?? s1!;
      let kind: Wall['kind'] = 'full';
      if (exterior && inner.type === 'balcony') kind = 'parapet';
      if (!exterior && openPair(s0!.type, s1!.type)) kind = 'open';
      if (!exterior && (s0!.type === 'void' || s1!.type === 'void')) kind = 'parapet';
      cur = { floor, axis, line, a, b, thickness: exterior ? 0.75 : 0.375, exterior, kind, sides, openings: [] };
      walls.push(cur);
    }
  }

  const overlaps = (w: Wall, c: number, width: number) => w.openings.some((o) => Math.abs(o.center - c) < (o.width + width) / 2 + 0.4);
  const place = (w: Wall, op: Omit<Opening, 'center'>, prefer: 'a' | 'b' | 'mid' = 'a') => {
    const len = w.b - w.a;
    let width = op.width;
    if (len < width + 0.6) width = len - 0.6;
    if (width < 1.8) return false;
    const off = Math.min(len / 2, width / 2 + 0.9);
    const cands = prefer === 'mid' ? [w.a + len / 2] : prefer === 'a' ? [w.a + off, w.b - off, w.a + len / 2] : [w.b - off, w.a + off, w.a + len / 2];
    for (const c of cands) if (!overlaps(w, c, width)) { w.openings.push({ ...op, width, center: c }); return true; }
    return false;
  };

  // main entrance on the road side, in the auspicious pada
  const fp = ctx.fp;
  const front = ctx.facing === 'East' ? { axis: 'z', line: fp.x1 } : ctx.facing === 'West' ? { axis: 'z', line: fp.x0 } : ctx.facing === 'North' ? { axis: 'x', line: fp.z0 } : { axis: 'x', line: fp.z1 };
  const entryCands = walls
    .filter((w) => w.exterior && w.axis === front.axis && Math.abs(w.line - front.line) < 0.01)
    .filter((w) => { const r = byId.get((w.sides[0] ?? w.sides[1])!); return r && (r.type === 'living' || r.type === 'dining' || r.type === 'lounge'); })
    .sort((p, q) => (q.b - q.a) - (p.b - p.a));
  if (floor === 0 && entryCands[0]) {
    const prefer = ctx.facing === 'East' || ctx.facing === 'West' ? 'a' : 'b'; // toward North / toward East
    place(entryCands[0], { kind: 'main', width: 3.5, sill: 0, height: 7.25 }, prefer);
  }

  // internal doors
  const priority = (room: Room, other: Room | undefined) => {
    if (!other) return 99;
    if (room.parent) return other.id === room.parent ? 0 : 99;
    if (other.parent && other.type === 'toilet') return 99; // never enter someone's attached toilet
    if (room.type === 'balcony') return isHub(other.type) ? 1 : other.type === 'master' || other.type === 'bedroom' ? 3 : 50;
    if (other.type === 'dining') return 1;
    if (other.type === 'living' || other.type === 'lounge') return 2;
    if (other.type === 'stair') return 5;
    if (other.type === 'kitchen' && (room.type === 'utility' || room.type === 'toilet')) return 6;
    if (other.type === 'balcony') return 40;
    return 30;
  };
  const doorFor = (t: RoomType): Omit<Opening, 'center'> => {
    if (t === 'toilet' || t === 'utility') return { kind: 'door', width: 2.5, sill: 0, height: 7 };
    if (t === 'pooja') return { kind: 'door', width: 2.75, sill: 0, height: 7 };
    if (t === 'kitchen') return { kind: 'wide', width: 4, sill: 0, height: 7 };
    if (t === 'balcony') return { kind: 'door', width: 4, sill: 0, height: 7 };
    if (t === 'stair') return { kind: 'wide', width: 3.5, sill: 0, height: 7 };
    return { kind: 'door', width: 3, sill: 0, height: 7 };
  };
  for (const room of rooms) {
    if (isHub(room.type) || room.type === 'void') continue;
    const cands = walls
      .filter((w) => !w.exterior && (w.sides[0] === room.id || w.sides[1] === room.id))
      .map((w) => {
        const other = byId.get((w.sides[0] === room.id ? w.sides[1] : w.sides[0])!);
        return { w, p: priority(room, other) };
      })
      .filter((c) => c.p < 99);
    if (cands.some((c) => c.w.kind === 'open' && c.p <= 5)) continue; // already open to a hub
    cands.sort((p, q) => p.p - q.p || (q.w.b - q.w.a) - (p.w.b - p.w.a));
    let ok = false;
    for (const c of cands) if (c.w.kind === 'full' && place(c.w, doorFor(room.type))) { ok = true; break; }
    if (!ok) ctx.warnings.push(`${room.name} (floor ${floor}): no door position found.`);
  }

  // windows / ventilators on exterior walls
  for (const w of walls) {
    if (!w.exterior || w.kind !== 'full') continue;
    const room = byId.get((w.sides[0] ?? w.sides[1])!)!;
    const len = w.b - w.a;
    let op: Omit<Opening, 'center'> | null = null;
    switch (room.type) {
      case 'toilet': case 'utility': op = { kind: 'vent', width: 2, sill: 5.25, height: 1.5 }; break;
      case 'kitchen': op = { kind: 'window', width: 3.5, sill: 3.5, height: 3.5 }; break;
      case 'stair': op = { kind: 'window', width: 2.5, sill: 4, height: 4 }; break;
      case 'pooja': op = { kind: 'window', width: 2, sill: 3.5, height: 3 }; break;
      default: op = { kind: 'window', width: len > 9 ? 4 : 3, sill: 3, height: 4 };
    }
    const n = len >= 13 && op.kind === 'window' ? 2 : len >= op.width + 1 ? 1 : 0;
    for (let k = 1; k <= n; k++) {
      const c = w.a + (len * k) / (n + 1);
      if (!overlaps(w, c, op.width)) w.openings.push({ ...op, center: c });
    }
  }
  return walls;
}

// ------------------------------------------------------------------ model
export interface LayoutInput {
  areaSqft: number;
  frontage: number;
  facing: Facing;
  floors: number;
  setbacks: Setbacks;
  floorHeight: number;
  variant?: PlanVariant;
  bhk?: BhkMode;
}

export function buildHouse(inp: LayoutInput): HouseModel {
  const plot = computePlot(inp.areaSqft, inp.frontage, inp.facing, inp.setbacks);
  const fp = plot.footprint;
  const warnings: string[] = [];
  const fw = fp.x1 - fp.x0, fd = fp.z1 - fp.z0;
  if (fw < 10 || fd < 10) warnings.push('Footprint is very small after setbacks – reduce setbacks or increase plot size.');
  const footArea = fw * fd;
  const bhkTbl = inp.bhk && inp.bhk !== 'auto'
    ? (inp.bhk === '1' ? (inp.floors > 1 ? BHK1_STAIR : BHK1) : inp.floors > 1 ? BHK2_STAIR : BHK2)[inp.facing]
    : null;
  const grid = bhkTbl ? makeGridFor(fp, bhkTbl) : makeGrid(fp);
  if (bhkTbl && footArea < (inp.bhk === '2' ? 520 : 330))
    warnings.push(`Footprint is ${footArea.toFixed(0)} sqft – a comfortable ${inp.bhk} BHK with attached baths needs about ${inp.bhk === '2' ? 550 : 350} sqft per floor.`);
  const ctx: Ctx = { fp, facing: inp.facing, floors: inp.floors, bedCounter: { n: 0 }, warnings };
  const plinth = 1.5, slab = 0.42, FH = inp.floorHeight;
  const floors: FloorPlan[] = [];
  for (let f = 0; f < inp.floors; f++) {
    const variant = inp.variant ?? 'A';
    const bhk = inp.bhk ?? 'auto';
    const tbl = bhkTbl ?? (f === 0 ? (variant === 'C' ? GROUND_C : GROUND)[inp.facing] : footArea < 650 ? UPPER_COMPACT[inp.facing] : UPPER[inp.facing]);
    const rooms = tableRooms(tbl, grid, f, ctx, footArea);
    if (bhk !== 'auto' && f > 0)
      for (const r of rooms) if (!['stair', 'master', 'bedroom'].includes(r.type)) r.name = `${r.name} · Unit ${f + 1}`;
    if (variant === 'B' && !bhkTbl) {
      const cw = grid.xs[2] - grid.xs[1], cd = grid.zs[2] - grid.zs[1];
      if (cw >= 6 && cd >= 6) addCourtyard(rooms, grid, f);
      else if (f === 0) warnings.push('Courtyard skipped – centre cell is smaller than 6 ft; choose a bigger plot for Plan B.');
    }
    if (f === 0) addPooja(rooms, f, ctx);
    if (bhk !== 'auto') addAttachedBaths(rooms, f, ctx);
    else addToilets(rooms, f, ctx);
    const walls = buildWalls(rooms, f, ctx);
    floors.push({ index: f, baseY: plinth + f * FH, rooms, walls });
  }
  // front sit-out (porch) in the front setback + projected balcony above it
  let sitout: Rect | null = null;
  const sbFront = inp.setbacks.front;
  const mainWall = floors[0].walls.find((w) => w.openings.some((o) => o.kind === 'main'));
  if (mainWall && sbFront >= 3.5) {
    const dep = Math.min(sbFront - 1.5, 7);
    const o = mainWall.openings.find((op) => op.kind === 'main')!;
    const half = Math.max(4, Math.min((mainWall.b - mainWall.a) / 2, 7));
    const a0 = Math.max(mainWall.a, Math.min(o.center - half, mainWall.b - 2 * half));
    const a1 = Math.min(mainWall.b, a0 + 2 * half);
    const L = mainWall.line;
    sitout = inp.facing === 'East' ? { x0: L, x1: L + dep, z0: a0, z1: a1 }
      : inp.facing === 'West' ? { x0: L - dep, x1: L, z0: a0, z1: a1 }
      : inp.facing === 'North' ? { x0: a0, x1: a1, z0: L - dep, z1: L }
      : { x0: a0, x1: a1, z0: L, z1: L + dep };
    // balcony door on every upper floor facing the projection
    if (inp.floors > 1)
      for (const fl of floors.slice(1)) {
        const byId = new Map(fl.rooms.map((r) => [r.id, r]));
        const ov = (w: Wall) => Math.min(w.b, a1) - Math.max(w.a, a0);
        const cands = fl.walls
          .filter((w) => w.exterior && w.kind === 'full' && w.axis === mainWall.axis && Math.abs(w.line - L) < 0.01 && ov(w) > 4.5)
          .filter((w) => { const r = byId.get((w.sides[0] ?? w.sides[1])!); return !!r && !['toilet', 'stair', 'utility', 'pooja'].includes(r.type); })
          .sort((p, q) => ov(q) - ov(p));
        const w = cands[0];
        if (w) {
          const c = (Math.max(w.a, a0) + Math.min(w.b, a1)) / 2;
          w.openings = w.openings.filter((op) => Math.abs(op.center - c) > op.width / 2 + 2.3);
          w.openings.push({ kind: 'door', center: c, width: 4, sill: 0, height: 7 });
        }
      }
  }

  // undersized bedrooms become study / store rooms (honest BHK count)
  for (const fl of floors)
    for (const r of fl.rooms)
      if ((r.type === 'master' || r.type === 'bedroom') && roomArea(r) < 70) { r.type = 'study'; r.name = 'Study / Store'; }
  // size checks (NBC 2016 minimums, approx)
  for (const fl of floors)
    for (const r of fl.rooms) {
      const a = roomArea(r);
      if ((r.type === 'master' || r.type === 'bedroom') && a < 90) warnings.push(`${r.name}: ${a.toFixed(0)} sqft is below NBC habitable minimum (~102 sqft).`);
      if (r.type === 'kitchen' && a < 50) warnings.push(`Kitchen: ${a.toFixed(0)} sqft is below the 54 sqft guideline.`);
      if (r.type === 'stair') {
        const R = r.rects[0];
        if (Math.min(R.x1 - R.x0, R.z1 - R.z0) < 6.5) warnings.push('Staircase cell is narrow (<6.5 ft) – consider a straight/spiral stair or wider frontage.');
      }
    }
  const stairRoom = floors[0]?.rooms.find((r) => r.type === 'stair');
  if ((inp.bhk ?? 'auto') !== 'auto' && inp.floors > 1)
    warnings.push(`Each floor is a separate ${inp.bhk} BHK unit (own kitchen) – good for rental income; stair is shared.`);
  const bedrooms = floors.reduce((s, f) => s + f.rooms.filter((r) => (r.type === 'master' || r.type === 'bedroom') && roomArea(r) >= 70).length, 0);
  if (bhkTbl) {
    const want = Number(inp.bhk) * inp.floors;
    if (bedrooms < want)
      warnings.unshift(`Only ${bedrooms} of ${want} bedrooms fit with attached baths on this plot – the rest became Study / Store. Try a bigger plot, fewer floors or 1 BHK.`);
  }
  const builtUpSqft = footArea * inp.floors + (stairRoom ? area(stairRoom.rects[0]) : 0);
  const carpetSqft = floors.reduce((s, f) => s + f.rooms.reduce((t, r) => t + roomArea(r), 0), 0) * 0.86;
  return {
    plot, grid, floors, floorHeight: FH, plinth, slab,
    roofY: plinth + inp.floors * FH,
    stairRect: stairRoom ? stairRoom.rects[0] : null,
    sitout, frontBalcony: sitout && inp.floors > 1 ? sitout : null, variant: inp.variant ?? 'A',
    bedrooms, builtUpSqft, carpetSqft, warnings: [...new Set(warnings)],
  };
}
