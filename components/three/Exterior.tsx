'use client';
// Home-style specific exterior: front sit-out (porch), projected balconies, roofs (flat / Kerala hip / contemporary).
import { useMemo, type ReactElement } from 'react';
import * as THREE from 'three';
import { EXTERIOR_COLORS } from '@/lib/catalog';
import type { Design } from '@/lib/cost';
import { useStore } from '@/lib/store';
import type { Rect } from '@/lib/types';

type V2 = [number, number];
type Style = 'modern' | 'kerala' | 'contemporary';

function Box({ p, s, c, o = 1, r = 0.7, m = 0 }: { p: [number, number, number]; s: [number, number, number]; c: string; o?: number; r?: number; m?: number }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} transparent={o < 1} opacity={o} roughness={r} metalness={m} depthWrite={o >= 1} />
    </mesh>
  );
}

/** the three edges of a projection that are not against the house */
function outerEdges(r: Rect, houseLine: { axis: 'x' | 'z'; v: number }): [V2, V2][] {
  const all: { e: [V2, V2]; axis: 'x' | 'z'; v: number }[] = [
    { e: [[r.x0, r.z0], [r.x1, r.z0]], axis: 'x', v: r.z0 },
    { e: [[r.x0, r.z1], [r.x1, r.z1]], axis: 'x', v: r.z1 },
    { e: [[r.x0, r.z0], [r.x0, r.z1]], axis: 'z', v: r.x0 },
    { e: [[r.x1, r.z0], [r.x1, r.z1]], axis: 'z', v: r.x1 },
  ];
  return all.filter((a) => !(a.axis === houseLine.axis && Math.abs(a.v - houseLine.v) < 0.05)).map((a) => a.e);
}

function Railing({ a, b, y, style }: { a: V2; b: V2; y: number; style: Style }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const alongX = Math.abs(b[1] - a[1]) < 0.01;
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
  const H = 3.4;
  const sz = (l: number, h: number, t: number): [number, number, number] => (alongX ? [l, h, t] : [t, h, l]);
  const at = (u: number): [number, number] => (alongX ? [a[0] + u, a[1]] : [a[0], a[1] + u]);
  const items = [<Box key="top" p={[cx, y + H, cz]} s={sz(len, 0.15, 0.25)} c={style === 'kerala' ? '#6b3a1e' : style === 'contemporary' ? '#222' : '#555'} m={style === 'modern' ? 0.6 : 0} />];
  if (style === 'contemporary') items.push(<Box key="glass" p={[cx, y + H / 2, cz]} s={sz(len, H - 0.2, 0.06)} c="#a9d2e6" o={0.35} r={0.05} />);
  else {
    const step = style === 'kerala' ? 0.7 : 0.45;
    for (let u = step / 2; u < len; u += step) {
      const [x, z] = at(u);
      items.push(<Box key={u} p={[x, y + H / 2, z]} s={style === 'kerala' ? [0.22, H, 0.22] : [0.07, H, 0.07]} c={style === 'kerala' ? '#7a4421' : '#333'} m={style === 'modern' ? 0.6 : 0} />);
    }
    if (style === 'kerala') items.push(<Box key="mid" p={[cx, y + 0.4, cz]} s={sz(len, 0.2, 0.3)} c="#6b3a1e" />);
  }
  return <group>{items}</group>;
}

function HipRoof({ rect, y, over, color, pitch = 0.33 }: { rect: Rect; y: number; over: number; color: string; pitch?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(1, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    return g;
  }, []);
  const W = rect.x1 - rect.x0 + 2 * over, D = rect.z1 - rect.z0 + 2 * over;
  const h = Math.min(W, D) * pitch;
  return (
    <group>
      <mesh geometry={geo} position={[(rect.x0 + rect.x1) / 2, y + h / 2, (rect.z0 + rect.z1) / 2]} scale={[W / Math.SQRT2, h, D / Math.SQRT2]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.85} flatShading />
      </mesh>
      {/* wooden fascia / eaves board */}
      <Box p={[(rect.x0 + rect.x1) / 2, y - 0.15, (rect.z0 + rect.z1) / 2]} s={[W, 0.35, D]} c="#5a3318" />
    </group>
  );
}

export default function Exterior({ d, shownFloors, ghost }: { d: Design; shownFloors: number; ghost: boolean }) {
  const style = useStore((s) => s.homeStyle);
  const showRoof = useStore((s) => s.showRoof);
  const exteriorId = useStore((s) => s.interior.exterior);
  const ext = EXTERIOR_COLORS.find((c) => c.id === exteriorId)!;
  const m = d.model;
  const fp = m.plot.footprint;
  const nf = m.floors.length;
  const top = shownFloors >= nf;
  const roofShown = top && showRoof && !ghost;
  const so = m.sitout;
  const o = ghost ? 0.15 : 1;
  const facing = m.plot.facing;
  const houseLine: { axis: 'x' | 'z'; v: number } =
    facing === 'East' ? { axis: 'z', v: fp.x1 } : facing === 'West' ? { axis: 'z', v: fp.x0 } : facing === 'North' ? { axis: 'x', v: fp.z0 } : { axis: 'x', v: fp.z1 };
  const items: ReactElement[] = [];

  if (so) {
    const cx = (so.x0 + so.x1) / 2, cz = (so.z0 + so.z1) / 2, W = so.x1 - so.x0, D = so.z1 - so.z0;
    // platform + steps
    items.push(<Box key="so-plat" p={[cx, m.plinth / 2, cz]} s={[W, m.plinth, D]} c={style === 'kerala' ? '#8a5a44' : '#bdb5a6'} o={o} />);
    // pillars at the two outer corners
    const outerCorners: V2[] =
      facing === 'East' ? [[so.x1 - 0.6, so.z0 + 0.6], [so.x1 - 0.6, so.z1 - 0.6]]
      : facing === 'West' ? [[so.x0 + 0.6, so.z0 + 0.6], [so.x0 + 0.6, so.z1 - 0.6]]
      : facing === 'North' ? [[so.x0 + 0.6, so.z0 + 0.6], [so.x1 - 0.6, so.z0 + 0.6]]
      : [[so.x0 + 0.6, so.z1 - 0.6], [so.x1 - 0.6, so.z1 - 0.6]];
    const pTop = nf > 1 ? m.floors[1].baseY - m.slab : m.roofY - m.slab;
    if (shownFloors >= 1)
      outerCorners.forEach(([x, z], i) => {
        const h = pTop - m.plinth;
        if (style === 'kerala') {
          items.push(
            <mesh key={`pil${i}`} position={[x, m.plinth + h / 2, z]} castShadow>
              <cylinderGeometry args={[0.32, 0.38, h, 16]} />
              <meshStandardMaterial color="#6b3a1e" roughness={0.5} transparent={ghost} opacity={o} />
            </mesh>,
            <Box key={`pb${i}`} p={[x, m.plinth + 0.4, z]} s={[1.1, 0.8, 1.1]} c="#7d7468" o={o} />,
          );
        } else items.push(<Box key={`pil${i}`} p={[x, m.plinth + h / 2, z]} s={style === 'contemporary' ? [0.45, h, 0.45] : [1, h, 1]} c={style === 'contemporary' ? '#2b2b2b' : ext.hex} o={o} />);
      });
    // Kerala charupady (built-in wooden bench) on the side edges
    if (style === 'kerala' && !ghost) {
      const side = (facing === 'East' || facing === 'West')
        ? [[cx, so.z0 + 0.6, W - 1.4, 1.2], [cx, so.z1 - 0.6, W - 1.4, 1.2]]
        : [[so.x0 + 0.6, cz, 1.2, D - 1.4], [so.x1 - 0.6, cz, 1.2, D - 1.4]];
      side.forEach(([x, z, sx, sz], i) => items.push(<Box key={`bench${i}`} p={[x, m.plinth + 0.9, z]} s={[sx, 0.25, sz]} c="#6b3a1e" />));
    }
    // porch roof for single-storey houses
    if (nf === 1 && roofShown) {
      if (style === 'kerala') items.push(<HipRoof key="porch-roof" rect={so} y={m.roofY - 0.6} over={1.2} color="#a5472b" pitch={0.28} />);
      else items.push(<Box key="porch-slab" p={[cx, m.roofY - m.slab / 2, cz]} s={[W + 1, m.slab, D + 1]} c={style === 'contemporary' ? '#2b2b2b' : '#d3ccbf'} />);
    }
    // projected balconies on every upper floor
    for (let f = 1; f < Math.min(nf, shownFloors); f++) {
      const y = m.floors[f].baseY;
      items.push(<Box key={`bal-s${f}`} p={[cx, y - m.slab / 2, cz]} s={[W, m.slab, D]} c={style === 'contemporary' ? '#3a3a3a' : '#cfc8bb'} o={o} />);
      items.push(<Box key={`bal-f${f}`} p={[cx, y + 0.02, cz]} s={[W - 0.2, 0.04, D - 0.2]} c={style === 'kerala' ? '#9c3b2a' : '#cdbfa8'} o={o} />);
      if (!ghost) outerEdges(so, houseLine).forEach((e, i) => items.push(<Railing key={`rail${f}-${i}`} a={e[0]} b={e[1]} y={y} style={style} />));
      if (!ghost) {
        items.push(<Box key={`bc1${f}`} p={[cx - 0.8, y + 0.9, cz - 0.6]} s={[1.5, 1.8, 1.5]} c="#7a5332" />);
        items.push(
          <mesh key={`bpl${f}`} position={[cx + 1, y + 1.6, cz + 0.6]} castShadow>
            <sphereGeometry args={[0.8, 10, 8]} />
            <meshStandardMaterial color="#3f7d3a" />
          </mesh>,
        );
      }
    }
    // canopy over the top balcony
    if (nf > 1 && roofShown && style !== 'kerala') items.push(<Box key="canopy" p={[cx, m.roofY - m.slab / 2, cz]} s={[W + 1, m.slab, D + 1]} c={style === 'contemporary' ? '#2b2b2b' : '#d3ccbf'} />);
  }

  // contemporary: horizontal fins over windows on every floor, all round
  if (style === 'contemporary' && !ghost)
    for (let f = 0; f < shownFloors; f++) {
      const y = m.floors[f].baseY + 8.2;
      const W = fp.x1 - fp.x0, D = fp.z1 - fp.z0, cx = (fp.x0 + fp.x1) / 2, cz = (fp.z0 + fp.z1) / 2;
      items.push(
        <Box key={`fin${f}a`} p={[cx, y, fp.z0 - 0.9]} s={[W + 3.6, 0.3, 1.8]} c="#2b2b2b" />,
        <Box key={`fin${f}b`} p={[cx, y, fp.z1 + 0.9]} s={[W + 3.6, 0.3, 1.8]} c="#2b2b2b" />,
        <Box key={`fin${f}c`} p={[fp.x0 - 0.9, y, cz]} s={[1.8, 0.3, D]} c="#2b2b2b" />,
        <Box key={`fin${f}d`} p={[fp.x1 + 0.9, y, cz]} s={[1.8, 0.3, D]} c="#2b2b2b" />,
      );
    }

  // roofs
  if (roofShown) {
    if (style === 'kerala') {
      items.push(<HipRoof key="hip" rect={fp} y={m.roofY} over={2.5} color="#a5472b" />);
    } else {
      for (const [i, s] of d.structure.slabs.filter((sl) => sl.level === nf).entries())
        items.push(<Box key={`rs${i}`} p={[(s.rect.x0 + s.rect.x1) / 2, s.y - s.t / 2, (s.rect.z0 + s.rect.z1) / 2]} s={[s.rect.x1 - s.rect.x0 + 0.02, s.t, s.rect.z1 - s.rect.z0 + 0.02]} c="#c9c2b5" />);
      const W = fp.x1 - fp.x0, D = fp.z1 - fp.z0, cx = (fp.x0 + fp.x1) / 2, cz = (fp.z0 + fp.z1) / 2;
      items.push(
        <Box key="pp1" p={[cx, m.roofY + 1.5, fp.z0]} s={[W + 0.75, 3, 0.375]} c={ext.hex} />,
        <Box key="pp2" p={[cx, m.roofY + 1.5, fp.z1]} s={[W + 0.75, 3, 0.375]} c={ext.hex} />,
        <Box key="pp3" p={[fp.x0, m.roofY + 1.5, cz]} s={[0.375, 3, D]} c={ext.hex} />,
        <Box key="pp4" p={[fp.x1, m.roofY + 1.5, cz]} s={[0.375, 3, D]} c={ext.hex} />,
      );
      const sr = m.stairRect;
      if (sr && nf > 1)
        items.push(<Box key="mumty" p={[(sr.x0 + sr.x1) / 2, m.roofY + 4.25, (sr.z0 + sr.z1) / 2]} s={[sr.x1 - sr.x0 + 0.75, 8.5, sr.z1 - sr.z0 + 0.75]} c={style === 'contemporary' ? '#6f5a48' : ext.hex} />);
      if (style === 'contemporary') {
        // pergola over the NE terrace (light & open in NE)
        const px0 = cx, px1 = fp.x1 - 1, pz0 = fp.z0 + 1, pz1 = cz;
        for (let x = px0; x <= px1; x += 1.5) items.push(<Box key={`pg${x}`} p={[x, m.roofY + 8, (pz0 + pz1) / 2]} s={[0.25, 0.5, pz1 - pz0]} c="#7a5332" />);
        [[px0, pz0], [px1, pz0], [px0, pz1], [px1, pz1]].forEach(([x, z], i) => items.push(<Box key={`pp${i}x`} p={[x, m.roofY + 4, z]} s={[0.4, 8, 0.4]} c="#2b2b2b" />));
      }
    }
  }
  return <group>{items}</group>;
}
