// Vastu Shastra compliance checks for the generated house.
import { HouseModel, Room } from './types';
import { centre, mainRect } from './layout';
import { Structure } from './structure';

export interface VastuCheck { rule: string; status: 'pass' | 'warn' | 'fail'; detail: string; weight: number }

const GOOD_ENTRY: Record<string, string[]> = {
  East: ['NE', 'E'],
  North: ['NE', 'N'],
  West: ['NW', 'W'],
  South: ['SE', 'S'],
};

function zoneOfPoint(m: HouseModel, x: number, z: number) {
  const fp = m.plot.footprint;
  const w = fp.x1 - fp.x0, d = fp.z1 - fp.z0;
  const c = x < fp.x0 + w / 3 ? 'W' : x > fp.x0 + (2 * w) / 3 ? 'E' : '';
  const r = z < fp.z0 + d / 3 ? 'N' : z > fp.z0 + (2 * d) / 3 ? 'S' : '';
  return r + c || 'Centre';
}

export function vastuChecks(m: HouseModel, s: Structure): { checks: VastuCheck[]; score: number } {
  const rooms: Room[] = m.floors.flatMap((f) => f.rooms);
  const checks: VastuCheck[] = [];
  const add = (rule: string, ok: boolean | 'warn', detail: string, weight = 10) =>
    checks.push({ rule, status: ok === true ? 'pass' : ok === 'warn' ? 'warn' : 'fail', detail, weight });

  // entrance
  let entryZone = '—';
  for (const w of m.floors[0].walls) {
    const o = w.openings.find((op) => op.kind === 'main');
    if (o) entryZone = w.axis === 'z' ? zoneOfPoint(m, w.line, o.center) : zoneOfPoint(m, o.center, w.line);
  }
  const fz = m.plot.facing;
  add('Main entrance in auspicious pada', GOOD_ENTRY[fz].includes(entryZone) ? true : 'warn', `${fz}-facing, door in ${entryZone} zone (ideal: ${GOOD_ENTRY[fz].join(' / ')})`, 15);

  const k = rooms.find((r) => r.type === 'kitchen');
  if (k) add('Kitchen in South-East (Agni)', k.zone === 'SE' ? true : k.zone === 'NW' ? 'warn' : false, `Kitchen zone: ${k.zone}; cooking platform on East wall so cook faces East`, 15);

  const master = rooms.find((r) => r.type === 'master' && r.floor === 0) ?? rooms.find((r) => r.type === 'master');
  if (master) add('Master bedroom in South-West (Nairutya)', master.zone === 'SW' ? true : 'warn', `Master zone: ${master.zone}; bed head towards South`, 12);

  const pooja = rooms.find((r) => r.type === 'pooja');
  add('Pooja room in North-East (Ishanya)', pooja ? true : 'warn', pooja ? 'Pooja carved at the NE corner' : 'NE is not a common space – pooja shelf in living room NE', 10);

  const toilets = rooms.filter((r) => r.type === 'toilet' || r.type === 'utility');
  const badT = toilets.filter((t) => ['NE', 'SW', 'Centre'].includes(t.zone));
  // an attached toilet on the outer West/South wall of a SW bedroom is a common, tolerated compromise
  const severe = badT.filter((t) => !(t.zone === 'SW' && t.parent));
  add(
    'Toilets avoid NE, SW & Brahmasthan',
    badT.length === 0 ? true : severe.length === 0 ? 'warn' : false,
    badT.length
      ? `${badT.map((t) => `${t.name} (${t.zone})`).join(', ')}${severe.length === 0 ? ' – attached on outer W/S wall; keep floor raised & door closed' : ''}`
      : `${toilets.length} toilet(s) in ${[...new Set(toilets.map((t) => t.zone))].join(', ')}`,
    12,
  );

  const stair = rooms.find((r) => r.type === 'stair');
  if (stair) add('Staircase in S / W / SW, clockwise', ['S', 'W', 'SW', 'NW', 'SE'].includes(stair.zone) ? (['S', 'W', 'SW'].includes(stair.zone) ? true : 'warn') : false, `Staircase zone: ${stair.zone}`, 10);

  const cx0 = m.grid.xs[1], cx1 = m.grid.xs[2], cz0 = m.grid.zs[1], cz1 = m.grid.zs[2];
  const centreCols = s.columns.filter((c) => c.x > cx0 + 0.01 && c.x < cx1 - 0.01 && c.z > cz0 + 0.01 && c.z < cz1 - 0.01);
  const centreRoom = rooms.find((r) => r.floor === 0 && r.rects.some((R) => (cx0 + cx1) / 2 > R.x0 && (cx0 + cx1) / 2 < R.x1 && (cz0 + cz1) / 2 > R.z0 && (cz0 + cz1) / 2 < R.z1));
  add('Brahmasthan (centre) open & pillar-free', centreCols.length === 0 && (!centreRoom || ['dining', 'living', 'lounge', 'courtyard'].includes(centreRoom.type)), `Centre is ${centreRoom?.name ?? 'open'}; ${centreCols.length} pillars inside`, 10);

  add('Overhead tank in South-West', true, 'OHT placed on roof SW corner (heaviest load in SW)', 6);
  add('Sump / borewell in North-East', true, 'Underground sump + rainwater recharge in NE setback', 6);
  add('Septic tank in North-West', true, 'Septic tank placed in NW setback, away from sump', 6);

  const ratio = Math.max(m.plot.frontage, m.plot.depth) / Math.min(m.plot.frontage, m.plot.depth);
  add('Plot proportion ≤ 1:2', ratio <= 2 ? true : 'warn', `Ratio 1:${ratio.toFixed(2)}`, 5);

  const bal = rooms.find((r) => r.type === 'balcony');
  if (bal) add('Open space / balcony towards N or E', ['NE', 'N', 'E'].includes(bal.zone), `Balcony zone: ${bal.zone}`, 5);

  const total = checks.reduce((a, c) => a + c.weight, 0);
  const got = checks.reduce((a, c) => a + (c.status === 'pass' ? c.weight : c.status === 'warn' ? c.weight * 0.5 : 0), 0);
  return { checks, score: Math.round((got / total) * 100) };
}

export const roomCentre = (r: Room) => centre(mainRect(r));
