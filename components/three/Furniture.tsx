'use client';
import { COUNTERTOP, FURNITURE, KITCHEN_FINISH, LIGHTING, CEILING } from '@/lib/catalog';
import { mainRect } from '@/lib/layout';
import { useStore } from '@/lib/store';
import type { Room } from '@/lib/types';
import type { ReactElement } from 'react';

type V3 = [number, number, number];

function B({ p, s, c, r = 0.6, m = 0, e }: { p: V3; s: V3; c: string; r?: number; m?: number; e?: string }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={r} metalness={m} emissive={e ?? '#000000'} emissiveIntensity={e ? 1.2 : 0} />
    </mesh>
  );
}

function Cyl({ p, rad, h, c }: { p: V3; rad: number; h: number; c: string }) {
  return (
    <mesh position={p} castShadow>
      <cylinderGeometry args={[rad, rad, h, 16]} />
      <meshStandardMaterial color={c} roughness={0.5} />
    </mesh>
  );
}

function Plant({ x, z, y }: { x: number; z: number; y: number }) {
  return (
    <group>
      <Cyl p={[x, y + 0.6, z]} rad={0.45} h={1.2} c="#9c5b3a" />
      <mesh position={[x, y + 2, z]} castShadow>
        <sphereGeometry args={[0.9, 12, 10]} />
        <meshStandardMaterial color="#3f7d3a" roughness={0.9} />
      </mesh>
    </group>
  );
}

export default function Furniture({ room, baseY: y, H, cut }: { room: Room; baseY: number; H: number; cut?: boolean }) {
  const it = useStore((s) => s.interior);
  const st = FURNITURE.find((f) => f.id === it.furniture)!;
  const kf = KITCHEN_FINISH.find((k) => k.id === it.kitchenFinish)!;
  const ct = COUNTERTOP.find((k) => k.id === it.countertop)!;
  const light = LIGHTING.find((l) => l.id === it.lighting)!;
  const ceil = CEILING.find((c) => c.id === it.ceiling)!;
  const R = mainRect(room);
  const g = 0.5; // gap from wall centre-line
  const x0 = R.x0 + g, x1 = R.x1 - g, z0 = R.z0 + g, z1 = R.z1 - g;
  const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (W < 2 || D < 2) return null;
  const items: ReactElement[] = [];
  const k = (n: string) => `${room.id}-${n}-${items.length}`;
  const lux = it.furniture === 'luxury';
  const trad = it.furniture === 'traditional';

  const tray = () => {
    if (cut || ceil.id === 'none' || W < 6 || D < 6) return;
    const t = 1.4, yy = y + H - 0.9, col = ceil.id === 'wood' ? '#7a4a26' : '#f4f2ee';
    items.push(
      <B key={k('fc1')} p={[cx, yy, z0 + t / 2]} s={[W, 0.35, t]} c={col} />,
      <B key={k('fc2')} p={[cx, yy, z1 - t / 2]} s={[W, 0.35, t]} c={col} />,
      <B key={k('fc3')} p={[x0 + t / 2, yy, cz]} s={[t, 0.35, D - 2 * t]} c={col} />,
      <B key={k('fc4')} p={[x1 - t / 2, yy, cz]} s={[t, 0.35, D - 2 * t]} c={col} />,
    );
    if (ceil.id === 'cove') {
      items.push(
        <B key={k('led1')} p={[cx, yy + 0.2, z0 + t + 0.05]} s={[W - 2 * t, 0.06, 0.08]} c={light.color} e={light.color} />,
        <B key={k('led2')} p={[cx, yy + 0.2, z1 - t - 0.05]} s={[W - 2 * t, 0.06, 0.08]} c={light.color} e={light.color} />,
      );
    }
  };

  const sofa = (alongX: boolean, atLow: boolean, len: number) => {
    // seat against a wall; alongX => sofa runs along x, backed against z0 (atLow) or z1
    const dpt = 2.8, h = 1.4;
    if (alongX) {
      const zc = atLow ? z0 + dpt / 2 : z1 - dpt / 2, zb = atLow ? z0 + 0.3 : z1 - 0.3;
      items.push(<B key={k('sofa')} p={[cx, y + h / 2, zc]} s={[len, h, dpt]} c={st.fabric} r={0.95} />);
      items.push(<B key={k('sofab')} p={[cx, y + 1.5, zb]} s={[len, 1.6, 0.6]} c={st.fabric} r={0.95} />);
      if (lux) items.push(<B key={k('sofaL')} p={[cx + len / 2 - 1.4, y + 0.7, zc + (atLow ? 2.5 : -2.5)]} s={[2.8, 1.4, 2.6]} c={st.fabric} r={0.95} />);
    } else {
      const xc = atLow ? x0 + dpt / 2 : x1 - dpt / 2, xb = atLow ? x0 + 0.3 : x1 - 0.3;
      items.push(<B key={k('sofa')} p={[xc, y + h / 2, cz]} s={[dpt, h, len]} c={st.fabric} r={0.95} />);
      items.push(<B key={k('sofab')} p={[xb, y + 1.5, cz]} s={[0.6, 1.6, len]} c={st.fabric} r={0.95} />);
    }
  };

  const tvUnit = (alongX: boolean, atLow: boolean, len: number) => {
    if (alongX) {
      const z = atLow ? z0 + 0.8 : z1 - 0.8;
      items.push(<B key={k('tvu')} p={[cx, y + 0.8, z]} s={[len, 1.6, 1.4]} c={st.wood} />);
      items.push(<B key={k('tv')} p={[cx, y + 4, atLow ? z0 + 0.15 : z1 - 0.15]} s={[Math.min(4.6, len * 0.7), 2.6, 0.12]} c="#0d0d10" r={0.2} m={0.4} />);
    } else {
      const x = atLow ? x0 + 0.8 : x1 - 0.8;
      items.push(<B key={k('tvu')} p={[x, y + 0.8, cz]} s={[1.4, 1.6, len]} c={st.wood} />);
      items.push(<B key={k('tv')} p={[atLow ? x0 + 0.15 : x1 - 0.15, y + 4, cz]} s={[0.12, 2.6, Math.min(4.6, len * 0.7)]} c="#0d0d10" r={0.2} m={0.4} />);
    }
  };

  switch (room.type) {
    case 'living':
    case 'lounge': {
      const alongX = W >= D;
      const len = Math.min(alongX ? W : D, 8) - 1;
      if ((alongX ? D : W) >= 8) {
        sofa(alongX, false, len);
        tvUnit(alongX, true, len);
      } else sofa(alongX, false, len);
      items.push(<B key={k('rug')} p={[cx, y + 0.04, cz]} s={[Math.min(W - 2, 7), 0.04, Math.min(D - 2, 5)]} c={st.accent} r={1} />);
      items.push(<B key={k('ct')} p={[cx, y + 0.8, cz]} s={[Math.min(4, W / 3), 0.25, Math.min(2.2, D / 4)]} c={lux ? '#efeae0' : st.wood} r={0.3} />);
      if (trad) items.push(<Cyl key={k('lamp')} p={[x1 - 0.6, y + 1.8, z0 + 0.6]} rad={0.25} h={3.6} c={st.metal} />);
      if (W > 9 && D > 9) items.push(<Plant key={k('pl')} x={x0 + 0.8} z={z0 + 0.8} y={y} />);
      tray();
      break;
    }
    case 'dining': {
      const tl = Math.min(6, Math.max(3.5, Math.max(W, D) - 4)), tw = 3;
      const alongX = W >= D;
      const seats = tl >= 5.5 ? 3 : 2;
      items.push(<B key={k('tab')} p={[cx, y + 2.5, cz]} s={alongX ? [tl, 0.2, tw] : [tw, 0.2, tl]} c={lux ? '#f1ede6' : st.wood} r={0.3} />);
      items.push(<B key={k('leg')} p={[cx, y + 1.2, cz]} s={alongX ? [tl - 1, 2.4, 0.4] : [0.4, 2.4, tl - 1]} c={st.metal} m={0.6} />);
      for (let i = 0; i < seats; i++)
        for (const sgn of [-1, 1]) {
          const u = -tl / 2 + (tl * (i + 0.5)) / seats;
          const p: V3 = alongX ? [cx + u, y + 0.9, cz + sgn * (tw / 2 + 0.8)] : [cx + sgn * (tw / 2 + 0.8), y + 0.9, cz + u];
          items.push(<B key={k('ch')} p={p} s={[1.5, 1.8, 1.5]} c={st.fabric} r={0.9} />);
          items.push(<B key={k('chb')} p={alongX ? [p[0], y + 2.4, p[2] + sgn * 0.7] : [p[0] + sgn * 0.7, y + 2.4, p[2]]} s={alongX ? [1.5, 1.6, 0.2] : [0.2, 1.6, 1.5]} c={st.wood} />);
        }
      if (!cut) items.push(<B key={k('pend')} p={[cx, y + H - 2, cz]} s={[1.6, 0.3, 0.6]} c={light.color} e={light.color} />);
      tray();
      break;
    }
    case 'kitchen': {
      const dpt = 2, h = 2.85;
      const runs: { side: 'E' | 'W' | 'N' | 'S' }[] = [];
      const lay = it.kitchenLayout;
      runs.push({ side: 'E' }); // cook faces East (Vastu)
      if (lay === 'L' || lay === 'U') runs.push({ side: 'S' });
      if (lay === 'U') runs.push({ side: 'N' });
      if (lay === 'parallel') runs.push({ side: 'W' });
      for (const r of runs) {
        const vertical = r.side === 'E' || r.side === 'W';
        const len = vertical ? D : W - (r.side !== 'E' ? dpt : 0);
        const p: V3 = r.side === 'E' ? [x1 - dpt / 2, y + h / 2, cz] : r.side === 'W' ? [x0 + dpt / 2, y + h / 2, cz] : r.side === 'S' ? [cx - dpt / 2, y + h / 2, z1 - dpt / 2] : [cx - dpt / 2, y + h / 2, z0 + dpt / 2];
        const s: V3 = vertical ? [dpt, h, len] : [len, h, dpt];
        items.push(<B key={k('base')} p={p} s={s} c={kf.color} r={kf.id === 'acrylic' ? 0.15 : 0.6} />);
        items.push(<B key={k('top')} p={[p[0], y + h + 0.06, p[2]]} s={[s[0] + 0.05, 0.12, s[2] + 0.05]} c={ct.color} r={0.2} />);
        const wp: V3 = r.side === 'E' ? [x1 - 0.6, y + 6.5, cz] : r.side === 'W' ? [x0 + 0.6, y + 6.5, cz] : r.side === 'S' ? [cx - dpt / 2, y + 6.5, z1 - 0.6] : [cx - dpt / 2, y + 6.5, z0 + 0.6];
        if (!cut) items.push(<B key={k('wall')} p={wp} s={vertical ? [1.2, 2.2, len * 0.85] : [len * 0.85, 2.2, 1.2]} c={kf.color} r={0.5} />);
      }
      // hob on east run, sink on north/west (water element)
      items.push(<B key={k('hob')} p={[x1 - 1, y + h + 0.16, cz]} s={[1.6, 0.06, 2.2]} c="#111" r={0.1} m={0.5} />);
      if (!cut) items.push(<B key={k('chim')} p={[x1 - 0.9, y + 6.3, cz]} s={[1.6, 1.2, 2.4]} c="#9a9a9a" m={0.8} r={0.3} />);
      const sinkP: V3 = runs.some((r) => r.side === 'N') ? [cx, y + h + 0.05, z0 + 1] : runs.some((r) => r.side === 'S') ? [cx - 1, y + h + 0.05, z1 - 1] : [x1 - 1, y + h + 0.05, z0 + 1.5];
      items.push(<B key={k('sink')} p={sinkP} s={[1.8, 0.1, 1.4]} c="#c9ccd1" m={0.9} r={0.2} />);
      items.push(<B key={k('fridge')} p={[x0 + 1.2, y + 3, z0 + 1.2]} s={[2.2, 6, 2.2]} c="#d8dbe0" m={0.5} r={0.3} />);
      break;
    }
    case 'master':
    case 'bedroom': {
      const king = room.type === 'master';
      const bw = king ? 6 : 5, bl = 6.6;
      // Vastu: head towards South (or West when room is too shallow)
      const headSouth = D >= bl + 2.5 && W >= bw + 1;
      if (headSouth) {
        items.push(<B key={k('bed')} p={[cx, y + 0.9, z1 - bl / 2]} s={[bw, 1.4, bl]} c={st.wood} />);
        items.push(<B key={k('mat')} p={[cx, y + 1.75, z1 - bl / 2]} s={[bw - 0.2, 0.5, bl - 0.3]} c="#f5f3ef" r={1} />);
        items.push(<B key={k('quilt')} p={[cx, y + 2.05, z1 - bl / 2 + 0.8]} s={[bw - 0.1, 0.12, bl - 2.2]} c={st.accent} r={1} />);
        items.push(<B key={k('head')} p={[cx, y + 2.4, z1 - 0.15]} s={[bw + (lux ? 1.5 : 0.4), lux ? 4.2 : 3.2, 0.3]} c={lux ? st.fabric : st.wood} r={0.9} />);
        for (const sx of [-1, 1]) if (W > bw + 3.5) items.push(<B key={k('side')} p={[cx + sx * (bw / 2 + 0.9), y + 1, z1 - 0.9]} s={[1.5, 2, 1.5]} c={st.wood} />);
        if (it.wardrobes && W >= 6 && D > bl + 4.5) items.push(<B key={k('ward')} p={[cx, y + 3.5, z0 + 1.1]} s={[Math.min(7, W - 1), 7, 2]} c={st.wood} r={0.5} />);
        else if (it.wardrobes && W > bw + 4) items.push(<B key={k('ward')} p={[x0 + 1, y + 3.5, cz - 1]} s={[2, 7, Math.min(6, D - 3)]} c={st.wood} r={0.5} />);
      } else {
        items.push(<B key={k('bed')} p={[x0 + bl / 2, y + 0.9, cz]} s={[bl, 1.4, Math.min(bw, D - 1)]} c={st.wood} />);
        items.push(<B key={k('mat')} p={[x0 + bl / 2, y + 1.75, cz]} s={[bl - 0.3, 0.5, Math.min(bw, D - 1) - 0.2]} c="#f5f3ef" r={1} />);
        items.push(<B key={k('quilt')} p={[x0 + bl / 2 + 0.8, y + 2.05, cz]} s={[bl - 2.2, 0.12, Math.min(bw, D - 1) - 0.1]} c={st.accent} r={1} />);
        items.push(<B key={k('head')} p={[x0 + 0.15, y + 2.4, cz]} s={[0.3, 3.2, Math.min(bw, D - 1) + 0.4]} c={st.wood} />);
        if (it.wardrobes && W > bl + 3) items.push(<B key={k('ward')} p={[x1 - 1, y + 3.5, cz]} s={[2, 7, Math.min(6, D - 1)]} c={st.wood} r={0.5} />);
      }
      tray();
      break;
    }
    case 'toilet':
    case 'utility': {
      items.push(<B key={k('wc')} p={[x0 + 0.9, y + 0.75, z0 + 1.1]} s={[1.3, 1.5, 2]} c="#fafafa" r={0.15} />);
      items.push(<B key={k('cist')} p={[x0 + 0.9, y + 2, z0 + 0.25]} s={[1.3, 1, 0.4]} c="#fafafa" r={0.15} />);
      if (W > 2.6) items.push(<B key={k('basin')} p={[x1 - 0.8, y + 2.7, z0 + 0.6]} s={[1.4, 0.4, 1.1]} c="#ffffff" r={0.1} />);
      if (D > 5) items.push(<mesh key={k('glass')} position={[cx, y + 3.5, z1 - 2.6]}><boxGeometry args={[W, 7, 0.05]} /><meshPhysicalMaterial color="#cde3ea" transparent opacity={0.3} roughness={0} /></mesh>);
      if (D > 5) items.push(<Cyl key={k('shw')} p={[cx, y + 6.6, z1 - 1.2]} rad={0.35} h={0.08} c="#c0c0c0" />);
      if (room.type === 'utility') items.push(<B key={k('wm')} p={[x1 - 1.2, y + 1.5, z1 - 1.2]} s={[2, 3, 2]} c="#e6e8ec" m={0.3} />);
      break;
    }
    case 'pooja': {
      // deity faces East: unit on West wall
      items.push(<B key={k('mandir')} p={[x0 + 0.8, y + 2.5, cz]} s={[1.4, 5, Math.min(3, D - 0.6)]} c={trad || lux ? '#6b3a1e' : '#e9dcc0'} />);
      items.push(<B key={k('dome')} p={[x0 + 0.8, y + 5.3, cz]} s={[1.2, 0.6, Math.min(2.6, D - 0.8)]} c="#d4af37" m={0.9} r={0.25} />);
      items.push(<B key={k('diya')} p={[x0 + 1.7, y + 2.3, cz]} s={[0.25, 0.25, 0.25]} c="#ffb347" e="#ff9a1f" />);
      break;
    }
    case 'balcony': {
      items.push(<B key={k('c1')} p={[cx - 1, y + 0.9, cz]} s={[1.6, 1.8, 1.6]} c={st.wood} />);
      items.push(<B key={k('c2')} p={[cx + 1.2, y + 0.9, cz]} s={[1.6, 1.8, 1.6]} c={st.wood} />);
      items.push(<Cyl key={k('tbl')} p={[cx + 0.1, y + 1.2, cz + 1.4]} rad={0.6} h={0.1} c={st.metal} />);
      items.push(<Plant key={k('p1')} x={x1 - 0.8} z={z0 + 0.8} y={y} />);
      items.push(<Plant key={k('p2')} x={x0 + 0.8} z={z0 + 0.8} y={y} />);
      break;
    }
    case 'courtyard': {
      // Nadumuttam: sunken pebble bed, tulsi thara at centre, plants in corners
      items.push(<B key={k('peb')} p={[cx, y + 0.05, cz]} s={[W - 1.2, 0.1, D - 1.2]} c="#8d8a80" r={1} />);
      items.push(<B key={k('thara')} p={[cx, y + 0.9, cz]} s={[1.6, 1.8, 1.6]} c="#c9b28a" />);
      items.push(<B key={k('thara2')} p={[cx, y + 1.9, cz]} s={[1.9, 0.2, 1.9]} c="#a5472b" />);
      items.push(
        <mesh key={k('tulsi')} position={[cx, y + 2.6, cz]} castShadow>
          <sphereGeometry args={[0.6, 10, 8]} />
          <meshStandardMaterial color="#2f6b2a" />
        </mesh>,
      );
      if (W > 7) { items.push(<Plant key={k('cp1')} x={x0 + 0.9} z={z0 + 0.9} y={y} />); items.push(<Plant key={k('cp2')} x={x1 - 0.9} z={z1 - 0.9} y={y} />); }
      break;
    }
    case 'study': {
      // desk on East wall so the user faces East
      const dl = Math.min(4, D - 0.5);
      items.push(<B key={k('desk')} p={[x1 - 1, y + 2.4, cz]} s={[2, 0.15, dl]} c={st.wood} />);
      items.push(<B key={k('dleg')} p={[x1 - 1, y + 1.2, cz]} s={[1.8, 2.3, 0.2]} c={st.metal} />);
      items.push(<B key={k('chair')} p={[x1 - 2.6, y + 1, cz]} s={[1.4, 2, 1.4]} c={st.fabric} r={0.9} />);
      if (W > 4) items.push(<B key={k('shelf')} p={[x0 + 0.6, y + 3, cz]} s={[1, 6, Math.min(4, D - 1)]} c={st.wood} />);
      break;
    }
  }
  return <group>{items}</group>;
}
