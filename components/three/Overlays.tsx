'use client';
import { Html, Line } from '@react-three/drei';
import type { Design } from '@/lib/cost';
import type { EPoint, PointKind, WireClass } from '@/lib/electrical';
import { useStore } from '@/lib/store';

export function StructureView({ d }: { d: Design }) {
  const s = d.structure;
  const vis = useStore((st) => st.visibleFloors);
  const maxY = d.model.plinth + Math.min(vis, d.model.floors.length) * d.model.floorHeight;
  return (
    <group>
      {s.footings.map((f, i) => (
        <group key={i}>
          <mesh position={[f.x, f.pccY + 0.17, f.z]}>
            <boxGeometry args={[f.size + 0.5, 0.33, f.size + 0.5]} />
            <meshStandardMaterial color="#9e9e9e" />
          </mesh>
          <mesh position={[f.x, f.pccY + 0.33 + f.thick / 2, f.z]} castShadow>
            <boxGeometry args={[f.size, f.thick, f.size]} />
            <meshStandardMaterial color="#8d99ae" />
          </mesh>
        </group>
      ))}
      {s.columns.map((c, i) => {
        const y1 = Math.min(c.y1, maxY);
        return (
          <mesh key={i} position={[c.x, (c.y0 + y1) / 2, c.z]} castShadow>
            <boxGeometry args={[c.w, y1 - c.y0, c.d]} />
            <meshStandardMaterial color="#e76f51" />
          </mesh>
        );
      })}
      {s.beams.filter((b) => b.y <= maxY + 0.5).map((b, i) => {
        const len = Math.abs(b.x1 - b.x0) + Math.abs(b.z1 - b.z0);
        const alongX = b.z0 === b.z1;
        return (
          <mesh key={i} position={[(b.x0 + b.x1) / 2, b.y - b.h / 2, (b.z0 + b.z1) / 2]}>
            <boxGeometry args={alongX ? [len, b.h, b.w] : [b.w, b.h, len]} />
            <meshStandardMaterial color={b.kind === 'plinth' ? '#2a9d8f' : '#f4a261'} />
          </mesh>
        );
      })}
      {s.columns.slice(0, 1).map((c) => (
        <Html key="lbl" position={[c.x, Math.min(c.y1, maxY) + 2, c.z]} center style={{ pointerEvents: 'none' }}>
          <div className="tag">C1 · {(c.w * 12).toFixed(0)}"×{(c.d * 12).toFixed(0)}"</div>
        </Html>
      ))}
    </group>
  );
}

export const WIRE_COL: Record<WireClass, string> = { light: '#f4b400', socket: '#1e88e5', power: '#e53935', ac: '#8e24aa', feeder: '#fb8c00', riser: '#111111' };
export const PCOL: Record<PointKind, string> = { light: '#ffd166', fan: '#06d6a0', s5: '#118ab2', s15: '#ef476f', ac: '#8338ec', geyser: '#ff7f11', exhaust: '#9aa5b1', tv: '#3a86ff', pump: '#ff006e' };
const RCOL = { supply: '#1e88e5', hot: '#e53935', drain: '#6d4c41', pump: '#00bcd4', wire: '#ff9800' };

/** Electrical fitting symbol in 3D */
function Fitting({ p }: { p: EPoint }) {
  const c = PCOL[p.kind];
  const onX = p.wall === 'x';
  switch (p.kind) {
    case 'light':
      return (
        <mesh position={[p.x, p.y - 0.05, p.z]}>
          <cylinderGeometry args={[0.45, 0.45, 0.1, 20]} />
          <meshStandardMaterial color="#fff8e1" emissive="#ffd166" emissiveIntensity={1.2} />
        </mesh>
      );
    case 'fan':
      return (
        <group position={[p.x, p.y, p.z]}>
          <mesh><cylinderGeometry args={[0.05, 0.05, 1, 6]} /><meshStandardMaterial color="#555" /></mesh>
          <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[0.35, 0.35, 0.25, 12]} /><meshStandardMaterial color={c} /></mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[Math.cos((i * 2 * Math.PI) / 3) * 1.4, -0.5, Math.sin((i * 2 * Math.PI) / 3) * 1.4]} rotation={[0, -(i * 2 * Math.PI) / 3, 0]}>
              <boxGeometry args={[2.2, 0.04, 0.45]} />
              <meshStandardMaterial color="#e8e8e8" />
            </mesh>
          ))}
        </group>
      );
    case 'ac':
      return <mesh position={[p.x, p.y, p.z]}><boxGeometry args={onX ? [3, 1, 0.75] : [0.75, 1, 3]} /><meshStandardMaterial color="#f5f5f5" /></mesh>;
    case 'geyser':
      return <mesh position={[p.x, p.y, p.z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.6, 0.6, 1.6, 16]} /><meshStandardMaterial color="#fafafa" /></mesh>;
    default:
      return (
        <mesh position={[p.x, p.y, p.z]}>
          <boxGeometry args={onX ? [0.55, 0.55, 0.12] : [0.12, 0.55, 0.55]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} />
        </mesh>
      );
  }
}

export function MEPView({ d }: { d: Design }) {
  const vis = useStore((s) => s.visibleFloors);
  const layer = useStore((s) => s.mepLayer);
  const sel = useStore((s) => s.selectedRoom);
  const nf = d.model.floors.length;
  const lastFloor = Math.min(vis, nf) - 1;
  const maxY = d.model.plinth + (lastFloor + 1) * d.model.floorHeight + 12;
  const { oht } = d.plumb;
  const e = d.elec;
  const showE = layer !== 'plumbing', showP = layer !== 'electrical';
  return (
    <group>
      {showP &&
        d.plumb.runs.filter((r) => r.pts.every((p) => p[1] <= maxY)).map((r, i) => (
          <Line key={`p${i}`} points={r.pts} color={RCOL[r.kind]} lineWidth={r.kind === 'drain' ? 5 : 3.5} />
        ))}
      {showE &&
        e.wires.filter((w) => w.floor <= lastFloor).map((w, i) => {
          const hi = sel ? w.room === sel : true;
          return (
            <Line key={`w${i}`} points={w.pts} color={WIRE_COL[w.cls]} lineWidth={w.cls === 'feeder' || w.cls === 'riser' ? 3.2 : hi && sel ? 3 : 2}
              transparent opacity={hi ? 1 : 0.15} dashed={w.cls === 'riser'} dashSize={0.6} gapSize={0.3} />
          );
        })}
      {showE && e.points.filter((p) => p.floor <= lastFloor).map((p, i) => <Fitting key={`f${i}`} p={p} />)}
      {showE &&
        e.boards.filter((b) => b.floor <= lastFloor).map((b, i) => (
          <mesh key={`sb${i}`} position={[b.x, b.y, b.z]}>
            <boxGeometry args={b.axis === 'x' ? [Math.max(0.8, b.modules * 0.18), 0.6, 0.1] : [0.1, 0.6, Math.max(0.8, b.modules * 0.18)]} />
            <meshStandardMaterial color="#ffffff" emissive="#9ad" emissiveIntensity={0.25} />
          </mesh>
        ))}
      {showE &&
        e.dbs.filter((db) => db.floor <= lastFloor).map((db) => (
          <group key={db.label}>
            <mesh position={[db.x, db.y, db.z]}>
              <boxGeometry args={[1.4, 1.8, 0.5]} />
              <meshStandardMaterial color="#2d3436" />
            </mesh>
            <Html position={[db.x, db.y + 1.6, db.z]} center style={{ pointerEvents: 'none' }}>
              <div className="tag">{db.label} · {db.ways}-way</div>
            </Html>
          </group>
        ))}
      {showP && (
        <>
          <mesh position={[oht.x, oht.y + oht.h / 2, oht.z]} castShadow>
            <cylinderGeometry args={[oht.r, oht.r, oht.h, 24]} />
            <meshStandardMaterial color="#1b1b1b" />
          </mesh>
          <Html position={[oht.x, oht.y + oht.h + 1.5, oht.z]} center style={{ pointerEvents: 'none' }}>
            <div className="tag blue">OHT {oht.litres} L (SW)</div>
          </Html>
        </>
      )}
    </group>
  );
}

/** Water tank always visible on roof in design mode too */
export function RoofTank({ d }: { d: Design }) {
  const { oht } = d.plumb;
  return (
    <group>
      <mesh position={[oht.x, oht.y - 0.75, oht.z]}>
        <boxGeometry args={[oht.r * 2 + 0.6, 1.5, oht.r * 2 + 0.6]} />
        <meshStandardMaterial color="#bbb" />
      </mesh>
      <mesh position={[oht.x, oht.y + oht.h / 2, oht.z]} castShadow>
        <cylinderGeometry args={[oht.r, oht.r, oht.h, 24]} />
        <meshStandardMaterial color="#1b1b1b" roughness={0.6} />
      </mesh>
    </group>
  );
}
