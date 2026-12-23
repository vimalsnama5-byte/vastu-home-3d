'use client';
import { Html } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { Design } from '@/lib/cost';
import { useStore } from '@/lib/store';
import { grassTexture } from '@/lib/textures';

export default function Site({ d }: { d: Design }) {
  const { plot } = d.model;
  const p = plot.rect;
  const mode = useStore((s) => s.mode);
  const incCompound = useStore((s) => s.business.includeCompound);
  const xray = mode !== 'design';
  const grass = useMemo(() => {
    const t = grassTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(plot.sizeX / 6, plot.sizeZ / 6);
    return t;
  }, [plot.sizeX, plot.sizeZ]);

  // road on facing side
  const RW = 20;
  const road = {
    East: { p: [p.x1 + RW / 2, 0.02, 0], s: [RW, p.z1 - p.z0 + 120] },
    West: { p: [p.x0 - RW / 2, 0.02, 0], s: [RW, p.z1 - p.z0 + 120] },
    North: { p: [0, 0.02, p.z0 - RW / 2], s: [p.x1 - p.x0 + 120, RW] },
    South: { p: [0, 0.02, p.z1 + RW / 2], s: [p.x1 - p.x0 + 120, RW] },
  }[plot.facing];

  // compound wall segments with a gate gap on the road side (gate toward N/E – auspicious)
  const segs: { p: [number, number, number]; s: [number, number, number] }[] = [];
  const H = 5, T = 0.6, G = 12;
  const addX = (z: number, a: number, b: number) => b - a > 0.1 && segs.push({ p: [(a + b) / 2, H / 2, z], s: [b - a, H, T] });
  const addZ = (x: number, a: number, b: number) => b - a > 0.1 && segs.push({ p: [x, H / 2, (a + b) / 2], s: [T, H, b - a] });
  const gateAt = (lo: number, hi: number, towardHigh: boolean) => {
    const c = towardHigh ? hi - G / 2 - 2 : lo + G / 2 + 2;
    return [c - G / 2, c + G / 2];
  };
  let gate: [number, number, number] = [0, 0, 0];
  let gateAlongX = true;
  if (plot.facing === 'East' || plot.facing === 'West') {
    const x = plot.facing === 'East' ? p.x1 : p.x0;
    const [g0, g1] = gateAt(p.z0, p.z1, false); // toward North
    addZ(x, p.z0, g0); addZ(x, g1, p.z1);
    addZ(plot.facing === 'East' ? p.x0 : p.x1, p.z0, p.z1);
    addX(p.z0, p.x0, p.x1); addX(p.z1, p.x0, p.x1);
    gate = [x, 3, (g0 + g1) / 2]; gateAlongX = false;
  } else {
    const z = plot.facing === 'North' ? p.z0 : p.z1;
    const [g0, g1] = gateAt(p.x0, p.x1, true); // toward East
    addX(z, p.x0, g0); addX(z, g1, p.x1);
    addX(plot.facing === 'North' ? p.z1 : p.z0, p.x0, p.x1);
    addZ(p.x0, p.z0, p.z1); addZ(p.x1, p.z0, p.z1);
    gate = [(g0 + g1) / 2, 3, z];
  }

  const { sump, septic, rwh } = d.plumb;
  const span = Math.max(plot.sizeX, plot.sizeZ);

  return (
    <group>
      {/* surrounding ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[span * 8, span * 8]} />
        <meshStandardMaterial color="#9bb57a" transparent={xray} opacity={xray ? 0.25 : 1} depthWrite={!xray} />
      </mesh>
      {/* plot lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[plot.sizeX, plot.sizeZ]} />
        <meshStandardMaterial map={grass} transparent={xray} opacity={xray ? 0.3 : 1} depthWrite={!xray} />
      </mesh>
      {/* road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={road.p as [number, number, number]} receiveShadow>
        <planeGeometry args={road.s as [number, number]} />
        <meshStandardMaterial color="#3b3d41" roughness={0.95} />
      </mesh>
      {incCompound && segs.map((s, i) => (
        <mesh key={i} position={s.p} castShadow receiveShadow>
          <boxGeometry args={s.s} />
          <meshStandardMaterial color="#d9cdb4" transparent={xray} opacity={xray ? 0.2 : 1} />
        </mesh>
      ))}
      {incCompound && (
        <mesh position={gate}>
          <boxGeometry args={gateAlongX ? [G, 5.5, 0.2] : [0.2, 5.5, G]} />
          <meshStandardMaterial color="#2b2b2b" metalness={0.7} roughness={0.4} wireframe />
        </mesh>
      )}
      {/* sump (NE), septic (NW), RWH pit – covers at ground, tanks visible in MEP/structure view */}
      <mesh position={[sump.x, xray ? -2.5 : 0.1, sump.z]}>
        <boxGeometry args={[sump.s, xray ? 5 : 0.2, sump.s]} />
        <meshStandardMaterial color="#4f8fc0" transparent opacity={xray ? 0.7 : 1} />
      </mesh>
      <mesh position={[septic.x, xray ? -2.5 : 0.1, septic.z]}>
        <boxGeometry args={[septic.w, xray ? 5 : 0.2, septic.l]} />
        <meshStandardMaterial color="#7a6a55" transparent opacity={xray ? 0.7 : 1} />
      </mesh>
      <mesh position={[rwh.x, 0.1, rwh.z]}>
        <cylinderGeometry args={[1.2, 1.2, 0.2, 16]} />
        <meshStandardMaterial color="#5e9bb5" />
      </mesh>
      <Html position={[sump.x, 1.5, sump.z]} center style={{ pointerEvents: 'none' }}><div className="tag blue">Sump {sump.litres} L (NE)</div></Html>
      <Html position={[septic.x, 1.5, septic.z]} center style={{ pointerEvents: 'none' }}><div className="tag brown">Septic (NW)</div></Html>

      {/* compass */}
      {(['N', 'E', 'S', 'W'] as const).map((c) => {
        const off = span / 2 + 14;
        const pos: [number, number, number] = c === 'N' ? [0, 1, -off] : c === 'S' ? [0, 1, off] : c === 'E' ? [off, 1, 0] : [-off, 1, 0];
        return (
          <Html key={c} position={pos} center style={{ pointerEvents: 'none' }}>
            <div className={`compass ${c === 'N' ? 'north' : ''}`}>{c}</div>
          </Html>
        );
      })}
      <Html position={road.p as [number, number, number]} center style={{ pointerEvents: 'none' }}>
        <div className="tag road">ROAD ({plot.facing} facing)</div>
      </Html>
    </group>
  );
}

export const _three = THREE;
