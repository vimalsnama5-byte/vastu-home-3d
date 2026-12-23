// Plumbing take-off: supply (OHT -> riser -> wet rooms), hot water, drainage (stacks -> septic), tanks.
import { HouseModel, Room } from './types';
import { centre, mainRect } from './layout';

export interface Run { pts: [number, number, number][]; kind: 'supply' | 'hot' | 'drain' | 'pump' | 'wire' }

export interface Plumbing {
  oht: { x: number; z: number; y: number; litres: number; r: number; h: number };
  sump: { x: number; z: number; litres: number; s: number };
  septic: { x: number; z: number; w: number; l: number };
  rwh: { x: number; z: number };
  runs: Run[];
  lengthsM: { cpvc1: number; cpvc34: number; cpvc12: number; pvc110: number; pvc75: number };
  fixtures: { ewc: number; basin: number; shower: number; sink: number; tap: number; floorTrap: number };
  wetAreas: number;
  chambers: number;
  users: number;
  dailyDemand: number;
}

const M = 0.3048;

function nearestBoundary(x: number, z: number, m: HouseModel) {
  const fp = m.plot.footprint;
  const opts = [
    { x: fp.x0, z, d: x - fp.x0 }, { x: fp.x1, z, d: fp.x1 - x },
    { x, z: fp.z0, d: z - fp.z0 }, { x, z: fp.z1, d: fp.z1 - z },
  ].sort((a, b) => a.d - b.d);
  const o = opts[0];
  // push stack slightly outside the wall
  return { x: o.x === fp.x0 ? o.x - 0.6 : o.x === fp.x1 ? o.x + 0.6 : o.x, z: o.z === fp.z0 ? o.z - 0.6 : o.z === fp.z1 ? o.z + 0.6 : o.z };
}

export function buildPlumbing(m: HouseModel): Plumbing {
  const fp = m.plot.footprint, pr = m.plot.rect;
  const users = m.bedrooms * 2 + 1;
  const daily = users * 135;
  const ohtL = Math.max(500, Math.ceil(daily / 500) * 500);
  const sumpL = Math.max(1000, Math.ceil((daily * 1.5) / 1000) * 1000);
  const ohtH = 4.2;
  const ohtR = Math.sqrt(ohtL / 28.317 / (Math.PI * ohtH));
  const oht = { x: fp.x0 + ohtR + 1, z: fp.z1 - ohtR - 1, y: m.roofY + 1.5, litres: ohtL, r: ohtR, h: ohtH };
  const sumpS = Math.sqrt(sumpL / 28.317 / 5);
  const sump = { x: pr.x1 - sumpS / 2 - 0.8, z: pr.z0 + sumpS / 2 + 0.8, litres: sumpL, s: sumpS };
  const septic = { x: pr.x0 + 3.5, z: pr.z0 + 4, w: 4, l: 6.5 };
  const rwh = { x: pr.x1 - 2, z: pr.z0 + sumpS + 4 };

  const runs: Run[] = [];
  const L = { cpvc1: 0, cpvc34: 0, cpvc12: 0, pvc110: 0, pvc75: 0 };
  const fx = { ewc: 0, basin: 0, shower: 0, sink: 0, tap: 2, floorTrap: 0 };
  // riser from OHT down outside SW wall
  const riser = { x: fp.x0 - 0.5, z: oht.z };
  runs.push({ kind: 'supply', pts: [[oht.x, oht.y, oht.z], [riser.x, oht.y, riser.z], [riser.x, m.plinth, riser.z]] });
  L.cpvc1 += (Math.abs(oht.x - riser.x) + oht.y - m.plinth) * M;
  // pump line sump -> OHT
  runs.push({ kind: 'pump', pts: [[sump.x, 0.5, sump.z], [sump.x, 0.5, riser.z + 1], [riser.x - 0.4, 0.5, riser.z + 1], [riser.x - 0.4, oht.y + oht.h, riser.z + 1], [oht.x, oht.y + oht.h, oht.z]] });
  L.cpvc1 += (Math.abs(sump.x - riser.x) + Math.abs(sump.z - riser.z) + oht.y + oht.h) * M;

  const stacks = new Set<string>();
  let wet = 0;
  for (const fl of m.floors) {
    const ceil = fl.baseY + m.floorHeight - m.slab - 0.6;
    for (const room of fl.rooms) {
      if (!(room.type === 'toilet' || room.type === 'kitchen' || room.type === 'utility')) continue;
      wet++;
      const c = centre(mainRect(room));
      runs.push({ kind: 'supply', pts: [[riser.x, ceil, riser.z], [c.x, ceil, riser.z], [c.x, ceil, c.z], [c.x, fl.baseY + 3, c.z]] });
      L.cpvc34 += (Math.abs(c.x - riser.x) + Math.abs(c.z - riser.z)) * M;
      const st = nearestBoundary(c.x, c.z, m);
      stacks.add(`${st.x.toFixed(1)},${st.z.toFixed(1)}`);
      const big = room.type === 'toilet';
      runs.push({ kind: 'drain', pts: [[c.x, fl.baseY - 0.2, c.z], [st.x, fl.baseY - 0.2, st.z], [st.x, -0.8, st.z], [st.x, -0.8, septic.z], [septic.x, -0.8, septic.z]] });
      const horiz = (Math.abs(c.x - st.x) + Math.abs(c.z - st.z)) * M;
      const vert = (fl.baseY + 0.8) * M;
      const toSeptic = fl.index === 0 ? (Math.abs(st.x - septic.x) + Math.abs(st.z - septic.z)) * M : 0;
      if (big) {
        L.pvc110 += horiz + vert + toSeptic;
        L.pvc75 += 2 * M * 6;
        L.cpvc12 += (6 * 4) * M; // WC, basin, shower hot+cold
        runs.push({ kind: 'hot', pts: [[c.x - 0.5, fl.baseY + 6.5, c.z], [c.x - 0.5, fl.baseY + 3.5, c.z]] });
        fx.ewc++; fx.basin++; fx.shower++; fx.tap += 1; fx.floorTrap++;
        if (room.parent === undefined) fx.tap++;
      } else {
        L.pvc75 += horiz + vert + toSeptic;
        L.cpvc12 += 8 * M;
        if (room.type === 'kitchen') { fx.sink++; fx.tap++; } else { fx.tap += 2; fx.floorTrap++; }
      }
    }
  }
  L.cpvc1 *= 1.1; L.cpvc34 *= 1.15; L.cpvc12 *= 1.15; L.pvc110 *= 1.1; L.pvc75 *= 1.1;
  return {
    oht, sump, septic, rwh, runs, lengthsM: L, fixtures: fx, wetAreas: wet,
    chambers: stacks.size + 2, users, dailyDemand: daily,
  };
}

export const roomOf = (m: HouseModel, id: string): Room | undefined => m.floors.flatMap((f) => f.rooms).find((r) => r.id === id);
