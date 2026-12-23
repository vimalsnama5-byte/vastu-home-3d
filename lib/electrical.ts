// Electrical design: points per room, a switchboard beside every room door, conduit routing
// (lights/fans through the ceiling slab, sockets through the walls), room feeders to the floor DB,
// sub-main risers between floor DBs, circuit schedule, wire & conduit take-off and load.
import { centre, mainRect, roomArea } from './layout';
import { HouseModel, Room, RoomType, Wall } from './types';

export type PointKind = 'light' | 'fan' | 's5' | 's15' | 'ac' | 'geyser' | 'exhaust' | 'tv' | 'pump';
type V3 = [number, number, number];

export interface EPoint { kind: PointKind; x: number; y: number; z: number; floor: number; room: string; watt: number; gauge: 1.5 | 2.5 | 4; circuit: string; wall?: 'x' | 'z' }
export interface Switchboard { x: number; y: number; z: number; floor: number; room: string; axis: 'x' | 'z'; modules: number }
export type WireClass = 'light' | 'socket' | 'power' | 'ac' | 'feeder' | 'riser';
export interface WireRun { pts: V3[]; cls: WireClass; floor: number; room: string; len: number }
export interface DB { x: number; y: number; z: number; floor: number; label: string; ways: number }
export interface RoomElec { id: string; name: string; floor: number; lights: number; fans: number; sockets: number; power: number; ac: number; watt: number; feederM: number }

export interface Electrical {
  points: EPoint[];
  boards: Switchboard[];
  dbs: DB[];
  db: { x: number; y: number; z: number };
  wires: WireRun[];
  rooms: RoomElec[];
  counts: Record<PointKind, number>;
  totalPoints: number;
  connectedKW: number;
  demandKW: number;
  phase: '1-phase' | '3-phase';
  circuits: { name: string; gauge: number; mcb: string; points: number; floor: number; cls: WireClass }[];
  wireM: Record<'1.5' | '2.5' | '4' | '6', number>;
  conduitM: number;
  coils: Record<'1.5' | '2.5' | '4' | '6', number>;
  dbCount: number;
}

const WATT: Record<PointKind, number> = { light: 12, fan: 40, s5: 100, s15: 1000, ac: 1500, geyser: 2000, exhaust: 40, tv: 150, pump: 750 };
const GAUGE: Record<PointKind, 1.5 | 2.5 | 4> = { light: 1.5, fan: 1.5, s5: 1.5, exhaust: 1.5, tv: 1.5, s15: 2.5, geyser: 2.5, pump: 2.5, ac: 4 };
const CLS: Record<PointKind, WireClass> = { light: 'light', fan: 'light', exhaust: 'light', s5: 'socket', tv: 'socket', s15: 'power', geyser: 'power', pump: 'power', ac: 'ac' };
const M = 0.3048;

function pointsFor(t: RoomType, a: number, withAC: boolean): Partial<Record<PointKind, number>> {
  switch (t) {
    case 'living': return { light: a > 180 ? 5 : 3, fan: a > 200 ? 2 : 1, s5: 4, s15: 1, tv: 1, ac: withAC ? 1 : 0 };
    case 'dining': return { light: a > 150 ? 3 : 2, fan: 1, s5: 2, s15: 1 };
    case 'kitchen': return { light: 2, exhaust: 1, s5: 3, s15: 3 };
    case 'master': return { light: 3, fan: 1, s5: 3, s15: 1, ac: withAC ? 1 : 0 };
    case 'bedroom': return { light: 2, fan: 1, s5: 3, s15: 1, ac: withAC ? 1 : 0 };
    case 'toilet': return { light: 1, exhaust: 1, geyser: 1, s5: 1 };
    case 'utility': return { light: 1, exhaust: 1, s15: 1, s5: 1 };
    case 'pooja': return { light: 1, s5: 1 };
    case 'stair': return { light: 2 };
    case 'lounge': return { light: 3, fan: 1, s5: 3, s15: 1, tv: 1 };
    case 'balcony': return { light: 1, s5: 1 };
    case 'study': return { light: 1, fan: 1, s5: 2 };
    case 'courtyard': return { light: 2 };
    default: return {};
  }
}

const plen = (pts: V3[]) => pts.slice(1).reduce((s, p, i) => s + Math.abs(p[0] - pts[i][0]) + Math.abs(p[1] - pts[i][1]) + Math.abs(p[2] - pts[i][2]), 0);

/** door of a room -> switchboard position just beside it, on the room side of the wall */
function boardFor(room: Room, walls: Wall[], baseY: number): Switchboard {
  for (const w of walls) {
    const side = w.sides[0] === room.id ? 0 : w.sides[1] === room.id ? 1 : -1;
    if (side < 0) continue;
    const o = w.openings.find((op) => op.kind === 'door' || op.kind === 'wide' || op.kind === 'main');
    if (!o) continue;
    let u = o.center + o.width / 2 + 0.8;
    if (u > w.b - 0.4) u = o.center - o.width / 2 - 0.8;
    const n = side === 0 ? -0.3 : 0.3; // side 0 = north/west of wall line
    return w.axis === 'x'
      ? { x: u, y: baseY + 4.25, z: w.line + n, floor: room.floor, room: room.id, axis: 'x', modules: 0 }
      : { x: w.line + n, y: baseY + 4.25, z: u, floor: room.floor, room: room.id, axis: 'z', modules: 0 };
  }
  // open-plan room: board on its north wall near the west corner
  const R = mainRect(room);
  return { x: R.x0 + 1.5, y: baseY + 4.25, z: R.z0 + 0.3, floor: room.floor, room: room.id, axis: 'x', modules: 0 };
}

function mainDoor(m: HouseModel) {
  const fp = m.plot.footprint;
  for (const w of m.floors[0].walls) {
    const o = w.openings.find((op) => op.kind === 'main');
    if (!o) continue;
    const inward = (v: number, lo: number) => (Math.abs(v - lo) < 0.1 ? v + 0.4 : v - 0.4);
    // DB beside the main door, inside, on the same wall
    if (w.axis === 'z') return { x: inward(w.line, fp.x0), z: o.center + o.width / 2 + 2.2 };
    return { x: o.center - o.width / 2 - 2.2, z: inward(w.line, fp.z0) };
  }
  return centre(mainRect(m.floors[0].rooms[0]));
}

export function buildElectrical(m: HouseModel, withAC: boolean): Electrical {
  const dp = mainDoor(m);
  const dbs: DB[] = m.floors.map((f) => ({ x: dp.x, y: f.baseY + 5, z: dp.z, floor: f.index, label: f.index === 0 ? 'Main DB (G)' : `Sub DB (F${f.index})`, ways: 0 }));
  const points: EPoint[] = [];
  const boards: Switchboard[] = [];
  const wires: WireRun[] = [];
  const rooms: RoomElec[] = [];
  const wireM = { '1.5': 0, '2.5': 0, '4': 0, '6': 0 };
  let conduitFt = 0;
  const addWire = (pts: V3[], cls: WireClass, floor: number, room: string, cores: [keyof typeof wireM, number][]) => {
    const len = plen(pts);
    wires.push({ pts, cls, floor, room, len });
    conduitFt += len;
    for (const [g, n] of cores) wireM[g] += len * M * n * 1.1;
    return len;
  };

  for (const fl of m.floors) {
    const ceil = fl.baseY + m.floorHeight - m.slab - 0.15;
    const db = dbs[fl.index];
    for (const room of fl.rooms) {
      const spec = pointsFor(room.type, roomArea(room), withAC);
      const total = Object.values(spec).reduce((a, b) => a + (b ?? 0), 0);
      if (!total) continue;
      const R = mainRect(room);
      const W = R.x1 - R.x0, D = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
      const sb = boardFor(room, fl.walls, fl.baseY);
      // keep the board inside the main rect footprint
      sb.x = Math.min(R.x1 - 0.3, Math.max(R.x0 + 0.3, sb.x));
      sb.z = Math.min(R.z1 - 0.3, Math.max(R.z0 + 0.3, sb.z));
      boards.push(sb);
      const re: RoomElec = { id: room.id, name: room.name, floor: fl.index, lights: 0, fans: 0, sockets: 0, power: 0, ac: 0, watt: 0, feederM: 0 };
      let wallSlot = 0;
      const wallPos = (y: number): { x: number; z: number; wall: 'x' | 'z' } => {
        // walk round the room perimeter: S, E, N, W walls
        const k = wallSlot++ % 4;
        const t = 0.3 + 0.4 * ((Math.floor(wallSlot / 4) % 2) ? 0.25 : 0.75);
        if (k === 0) return { x: R.x0 + W * t, z: R.z1 - 0.25, wall: 'x' };
        if (k === 1) return { x: R.x1 - 0.25, z: R.z0 + D * t, wall: 'z' };
        if (k === 2) return { x: R.x1 - W * t, z: R.z0 + 0.25, wall: 'x' };
        return { x: R.x0 + 0.25, z: R.z1 - D * t, wall: 'z' };
      };
      for (const [k, n] of Object.entries(spec) as [PointKind, number][]) {
        for (let i = 0; i < n; i++) {
          let p: EPoint;
          const base = { kind: k, floor: fl.index, room: room.id, watt: WATT[k], gauge: GAUGE[k], circuit: '' };
          if (k === 'light') {
            const cols = Math.min(n, W > D ? Math.ceil(n / 2) + (n > 2 ? 0 : 0) : 1);
            const rows = Math.ceil(n / cols);
            const ci = i % cols, ri = Math.floor(i / cols);
            p = { ...base, x: R.x0 + (W * (ci + 1)) / (cols + 1), y: ceil, z: R.z0 + (D * (ri + 1)) / (rows + 1) };
          } else if (k === 'fan') {
            p = { ...base, x: n > 1 ? R.x0 + (W * (i + 1)) / (n + 1) : cx, y: ceil - 1, z: cz };
          } else if (k === 'exhaust') {
            const q = wallPos(0);
            p = { ...base, x: q.x, y: fl.baseY + 7, z: q.z, wall: q.wall };
          } else if (k === 'ac') {
            p = { ...base, x: cx, y: fl.baseY + 7.6, z: R.z0 + 0.4, wall: 'x' };
          } else if (k === 'geyser') {
            p = { ...base, x: R.x0 + 0.6, y: fl.baseY + 6.5, z: cz, wall: 'z' };
          } else {
            const q = wallPos(0);
            const y = fl.baseY + (k === 'tv' ? 3.5 : k === 's15' && room.type === 'kitchen' ? 3.8 : 1);
            p = { ...base, x: q.x, y, z: q.z, wall: q.wall };
          }
          points.push(p);
          re.watt += p.watt;
          if (k === 'light' || k === 'exhaust') re.lights++;
          if (k === 'fan') re.fans++;
          if (k === 's5' || k === 'tv') re.sockets++;
          if (k === 's15' || k === 'geyser') re.power++;
          if (k === 'ac') re.ac++;
          sb.modules += k === 'ac' || k === 'geyser' ? 2 : 1;
          const cls = CLS[k];
          if (cls === 'light' || cls === 'ac') {
            // board -> up the wall -> ceiling conduit -> drop to point
            const pts: V3[] = [[sb.x, sb.y, sb.z], [sb.x, ceil, sb.z], [p.x, ceil, sb.z], [p.x, ceil, p.z]];
            if (Math.abs(p.y - ceil) > 0.05) pts.push([p.x, p.y, p.z]);
            addWire(pts, cls, fl.index, room.id, cls === 'ac' ? [['4', 2], ['2.5', 1]] : [['1.5', 2]]);
          } else {
            // board -> down the wall -> along walls / floor -> socket
            const low = Math.min(p.y, fl.baseY + 1);
            const pts: V3[] = [[sb.x, sb.y, sb.z], [sb.x, low, sb.z], [p.x, low, sb.z], [p.x, low, p.z]];
            if (Math.abs(p.y - low) > 0.05) pts.push([p.x, p.y, p.z]);
            addWire(pts, cls, fl.index, room.id, cls === 'power' ? [['2.5', 3]] : [['1.5', 3]]);
          }
        }
      }
      // room feeder: board -> ceiling -> DB riser -> DB
      const fpts: V3[] = [[sb.x, sb.y, sb.z], [sb.x, ceil, sb.z], [db.x, ceil, sb.z], [db.x, ceil, db.z], [db.x, db.y, db.z]];
      const cores: [keyof typeof wireM, number][] = [['1.5', 2]];
      if (re.sockets + re.power) cores.push(['2.5', 3]);
      if (re.ac) cores.push(['4', 2]);
      re.feederM = addWire(fpts, 'feeder', fl.index, room.id, cores) * M;
      rooms.push(re);
    }
  }
  // sub-main risers main DB -> each floor DB (6 sqmm, 3 cores)
  for (let f = 1; f < dbs.length; f++) addWire([[dbs[0].x, dbs[0].y, dbs[0].z], [dbs[f].x, dbs[f].y, dbs[f].z]], 'riser', f, 'riser', [['6', 3]]);

  // outdoor: gate lights + sump pump
  const pr = m.plot.rect;
  const out: EPoint[] = [
    { kind: 'light', x: m.plot.facing === 'East' ? pr.x1 - 0.5 : m.plot.facing === 'West' ? pr.x0 + 0.5 : 0, y: 5.5, z: m.plot.facing === 'North' ? pr.z0 + 0.5 : m.plot.facing === 'South' ? pr.z1 - 0.5 : 0, floor: 0, room: 'outdoor', watt: 20, gauge: 1.5, circuit: 'Outdoor + pump' },
    { kind: 'pump', x: pr.x1 - 2, y: 1, z: pr.z0 + 2, floor: 0, room: 'outdoor', watt: 750, gauge: 2.5, circuit: 'Outdoor + pump' },
  ];
  for (const p of out) {
    points.push(p);
    addWire([[dbs[0].x, 1, dbs[0].z], [p.x, -0.5, dbs[0].z], [p.x, -0.5, p.z], [p.x, p.y, p.z]], 'power', 0, 'outdoor', [['2.5', 3]]);
  }

  // circuits per floor
  const circuits: Electrical['circuits'] = [];
  for (const fl of m.floors) {
    const pf = points.filter((p) => p.floor === fl.index && p.room !== 'outdoor');
    const group = (pred: (p: EPoint) => boolean, size: number, label: string, gauge: number, mcb: string, cls: WireClass) => {
      const ps = pf.filter(pred);
      for (let i = 0; i < ps.length; i += size) {
        const name = `F${fl.index} ${label} ${Math.floor(i / size) + 1}`;
        ps.slice(i, i + size).forEach((p) => (p.circuit = name));
        circuits.push({ name, gauge, mcb, points: Math.min(size, ps.length - i), floor: fl.index, cls });
      }
    };
    group((p) => ['light', 'fan', 'exhaust'].includes(p.kind), 10, 'Lighting', 1.5, '6A SP B-curve', 'light');
    group((p) => p.kind === 's5' || p.kind === 'tv', 8, '6A sockets', 2.5, '10A SP', 'socket');
    group((p) => p.kind === 's15', 2, '16A power', 2.5, '20A SP', 'power');
    group((p) => p.kind === 'geyser', 1, 'Geyser', 2.5, '16A SP', 'power');
    group((p) => p.kind === 'ac', 1, 'AC', 4, '20A SP C-curve', 'ac');
    dbs[fl.index].ways = [4, 8, 12, 16, 24].find((w) => w >= circuits.filter((c) => c.floor === fl.index).length + 2) ?? 24;
  }
  circuits.push({ name: 'Outdoor + pump', gauge: 2.5, mcb: '16A SP', points: 2, floor: 0, cls: 'power' });

  const counts = { light: 0, fan: 0, s5: 0, s15: 0, ac: 0, geyser: 0, exhaust: 0, tv: 0, pump: 0 } as Record<PointKind, number>;
  points.forEach((p) => counts[p.kind]++);
  const connectedKW = points.reduce((s, p) => s + p.watt, 0) / 1000;
  const demandKW = Math.ceil(connectedKW * 0.55 * 2) / 2;
  const coils = { '1.5': Math.ceil(wireM['1.5'] / 90), '2.5': Math.ceil(wireM['2.5'] / 90), '4': Math.ceil(wireM['4'] / 90), '6': Math.ceil(wireM['6'] / 90) };
  return {
    points, boards, dbs, db: { x: dbs[0].x, y: dbs[0].y, z: dbs[0].z }, wires, rooms, counts,
    totalPoints: points.length, connectedKW, demandKW, phase: demandKW > 5 ? '3-phase' : '1-phase',
    circuits, wireM, conduitM: conduitFt * M * 1.05, coils, dbCount: dbs.length,
  };
}
