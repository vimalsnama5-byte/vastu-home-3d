'use client';
import { Html } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { EXTERIOR_COLORS, FLOORING, MAIN_DOOR, WALL_COLORS, WINDOWS } from '@/lib/catalog';
import type { Design } from '@/lib/cost';
import { mainRect, roomArea } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { floorTexture, smallTile, worldPlane } from '@/lib/textures';
import type { FloorPlan, Rect, Room, Wall } from '@/lib/types';
import Exterior from './Exterior';
import Furniture from './Furniture';

interface Piece { p: [number, number, number]; s: [number, number, number] }

/** Split a wall into solid boxes around its openings. Local coords: u along wall, v up. */
function wallPieces(w: Wall, baseY: number, H: number): Piece[] {
  const out: Piece[] = [];
  const box = (u0: number, u1: number, v0: number, v1: number) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
    const uc = (u0 + u1) / 2, vc = baseY + (v0 + v1) / 2;
    const len = u1 - u0, h = v1 - v0;
    if (w.axis === 'x') out.push({ p: [uc, vc, w.line], s: [len, h, w.thickness] });
    else out.push({ p: [w.line, vc, uc], s: [w.thickness, h, len] });
  };
  // extend exterior walls by half thickness at ends so corners close
  const ext = w.exterior ? w.thickness / 2 : 0;
  let cur = w.a - ext;
  const ops = [...w.openings].sort((a, b) => a.center - b.center);
  for (const o of ops) {
    const o0 = o.center - o.width / 2, o1 = o.center + o.width / 2;
    box(cur, o0, 0, H);
    box(o0, o1, 0, o.sill);
    box(o0, o1, o.sill + o.height, H);
    cur = o1;
  }
  box(cur, w.b + ext, 0, H);
  return out;
}

function outerFace(w: Wall) {
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z
  if (!w.exterior) return -1;
  if (w.axis === 'x') return w.sides[0] === null ? 5 : 4;
  return w.sides[0] === null ? 1 : 0;
}

function Walls({ fl, H, ghost, intColor, extColor, cut }: { fl: FloorPlan; H: number; ghost: boolean; intColor: string; extColor: string; cut?: number }) {
  const mats = useMemo(() => {
    const common = { transparent: ghost, opacity: ghost ? 0.12 : 1, depthWrite: !ghost };
    const int = new THREE.MeshStandardMaterial({ color: intColor, roughness: 0.85, ...common });
    const ext = new THREE.MeshStandardMaterial({ color: extColor, roughness: 0.9, ...common });
    const top = new THREE.MeshStandardMaterial({ color: '#bdb6aa', roughness: 0.9, ...common });
    return { int, ext, top };
  }, [ghost, intColor, extColor]);
  return (
    <group>
      {fl.walls.map((w, wi) => {
        if (w.kind === 'open') return null;
        const h = w.kind === 'parapet' ? 3.5 : cut ?? H;
        const of = outerFace(w);
        const arr = [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? mats.top : i === of ? mats.ext : mats.int));
        return wallPieces(w, fl.baseY, h).map((pc, i) => (
          <mesh key={`${wi}-${i}`} position={pc.p} material={arr} castShadow={!ghost} receiveShadow>
            <boxGeometry args={pc.s} />
          </mesh>
        ));
      })}
    </group>
  );
}

function Openings({ fl, ghost, cut }: { fl: FloorPlan; ghost: boolean; cut?: number }) {
  const it = useStore((s) => s.interior);
  const win = WINDOWS.find((w) => w.id === it.windows)!;
  const md = MAIN_DOOR.find((d) => d.id === it.mainDoor)!;
  if (ghost) return null;
  return (
    <group>
      {fl.walls.flatMap((w, wi) =>
        w.openings.map((o, oi) => {
          const along = w.axis === 'x';
          if (cut !== undefined && (o.sill >= cut - 0.3 || o.kind === 'door' || o.kind === 'main')) return null;
          if (cut !== undefined && o.kind !== 'wide') {
            const hh = Math.min(o.height, cut - o.sill);
            const yc = fl.baseY + o.sill + hh / 2;
            return (
              <mesh key={`${wi}-${oi}`} position={along ? [o.center, yc, w.line] : [w.line, yc, o.center]}>
                <boxGeometry args={along ? [o.width, hh, 0.08] : [0.08, hh, o.width]} />
                <meshPhysicalMaterial color="#9fc6dd" transparent opacity={0.35} roughness={0.05} />
              </mesh>
            );
          }
          const y = fl.baseY + o.sill + o.height / 2;
          const pos: [number, number, number] = along ? [o.center, y, w.line] : [w.line, y, o.center];
          if (o.kind === 'window' || o.kind === 'vent') {
            const s: [number, number, number] = along ? [o.width, o.height, 0.08] : [0.08, o.height, o.width];
            const f: [number, number, number] = along ? [o.width + 0.2, 0.2, w.thickness + 0.1] : [w.thickness + 0.1, 0.2, o.width + 0.2];
            return (
              <group key={`${wi}-${oi}`}>
                <mesh position={pos}>
                  <boxGeometry args={s} />
                  <meshPhysicalMaterial color="#9fc6dd" transparent opacity={0.35} roughness={0.05} metalness={0.1} />
                </mesh>
                <mesh position={[pos[0], fl.baseY + o.sill - 0.1, pos[2]]}>
                  <boxGeometry args={f} />
                  <meshStandardMaterial color={win.frame} />
                </mesh>
                <mesh position={[pos[0], fl.baseY + o.sill + o.height + 0.1, pos[2]]}>
                  <boxGeometry args={f} />
                  <meshStandardMaterial color={win.frame} />
                </mesh>
                {/* sunshade (chajja) on exterior windows */}
                {w.exterior && (
                  <mesh position={[pos[0] + (along ? 0 : w.sides[0] === null ? -0.9 : 0.9), fl.baseY + o.sill + o.height + 0.5, pos[2] + (along ? (w.sides[0] === null ? -0.9 : 0.9) : 0)]} castShadow>
                    <boxGeometry args={along ? [o.width + 1, 0.25, 1.8] : [1.8, 0.25, o.width + 1]} />
                    <meshStandardMaterial color="#d8d2c4" />
                  </mesh>
                )}
              </group>
            );
          }
          if (o.kind === 'wide') return null;
          // door leaf, slightly ajar
          const isMain = o.kind === 'main';
          const color = isMain ? md.color : '#b08a5e';
          const hinge: [number, number, number] = along ? [o.center - o.width / 2, fl.baseY + o.height / 2, w.line] : [w.line, fl.baseY + o.height / 2, o.center - o.width / 2];
          return (
            <group key={`${wi}-${oi}`} position={hinge} rotation={[0, along ? -0.5 : 0.5 - Math.PI / 2, 0]}>
              <mesh position={[o.width / 2 - 0.05, 0, 0]} castShadow>
                <boxGeometry args={[o.width - 0.1, o.height - 0.05, isMain ? 0.22 : 0.14]} />
                <meshStandardMaterial color={color} roughness={0.55} />
              </mesh>
              <mesh position={[o.width - 0.4, -0.3, 0.14]}>
                <sphereGeometry args={[0.08, 8, 8]} />
                <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
              </mesh>
            </group>
          );
        }),
      )}
    </group>
  );
}

function FloorFinish({ room, baseY, onSelect, selected, ghost }: { room: Room; baseY: number; onSelect: (id: string) => void; selected: boolean; ghost: boolean }) {
  const it = useStore((s) => s.interior);
  const opt = FLOORING.find((f) => f.id === it.flooring)!;
  const { map, period, rough } = useMemo(() => {
    if (room.type === 'toilet' || room.type === 'utility') return { ...smallTile('#b9c7cf'), rough: 0.6 };
    if (room.type === 'balcony') return { ...floorTexture(FLOORING.find((f) => f.id === 'oxide')!), rough: 0.6 };
    if (room.type === 'stair') return { ...floorTexture(FLOORING.find((f) => f.id === 'granite')!), rough: 0.3 };
    if (room.type === 'courtyard') return { ...floorTexture(FLOORING.find((f) => f.id === 'granite')!), rough: 0.8 };
    return { ...floorTexture(opt), rough: opt.rough };
  }, [room.type, opt]);
  const geos = useMemo(() => room.rects.map((r) => worldPlane(r.x0, r.z0, r.x1, r.z1, period)), [room.rects, period]);
  return (
    <group>
      {room.rects.map((r, i) => (
        <mesh
          key={i}
          geometry={geos[i]}
          position={[0, baseY + 0.02, 0]}
          receiveShadow
          onClick={(e) => { e.stopPropagation(); onSelect(room.id); }}
        >
          <meshStandardMaterial map={map} roughness={rough} color={selected ? "#ffe08a" : "#ffffff"} transparent={ghost} opacity={ghost ? 0.18 : 1} depthWrite={!ghost} />
        </mesh>
      ))}
    </group>
  );
}

function Stair({ r, baseY, FH }: { r: Rect; baseY: number; FH: number }) {
  const W = r.x1 - r.x0, D = r.z1 - r.z0;
  const alongX = W >= D;
  const L = alongX ? W : D, S = alongX ? D : W;
  const landing = Math.min(S / 2 + 0.3, L * 0.4);
  const run = L - landing;
  const n = Math.round(FH / 2 / 0.5);
  const tread = run / n, rise = FH / 2 / n;
  const steps: Piece[] = [];
  const toWorld = (u: number, v: number, y: number, su: number, sv: number, sy: number): Piece =>
    alongX ? { p: [r.x0 + u, y, r.z0 + v], s: [su, sy, sv] } : { p: [r.x0 + v, y, r.z0 + u], s: [sv, sy, su] };
  for (let k = 0; k < n; k++) {
    const top = rise * (k + 1);
    steps.push(toWorld(tread * (k + 0.5), S / 4, baseY + top / 2, tread, S / 2 - 0.1, top));
  }
  steps.push(toWorld(run + landing / 2, S / 2, baseY + FH / 4, landing, S, FH / 2));
  for (let k = 0; k < n; k++) {
    const top = FH / 2 + rise * (k + 1);
    steps.push(toWorld(run - tread * (k + 0.5), (3 * S) / 4, baseY + top - 0.45, tread, S / 2 - 0.1, 0.9));
  }
  return (
    <group>
      {steps.map((s, i) => (
        <mesh key={i} position={s.p} castShadow receiveShadow>
          <boxGeometry args={s.s} />
          <meshStandardMaterial color={i === n ? '#8d8478' : '#6f6a64'} roughness={0.4} />
        </mesh>
      ))}
      {/* central railing */}
      <mesh position={alongX ? [r.x0 + run / 2, baseY + FH / 2 + 1.5, r.z0 + S / 2] : [r.x0 + S / 2, baseY + FH / 2 + 1.5, r.z0 + run / 2]}>
        <boxGeometry args={alongX ? [run, 0.1, 0.1] : [0.1, 0.1, run]} />
        <meshStandardMaterial color="#c0c0c0" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Label({ room, y }: { room: Room; y: number }) {
  const r = mainRect(room);
  const sel = useStore((s) => s.selectedRoom === room.id);
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  return (
    <Html position={[(r.x0 + r.x1) / 2, y + 0.3, (r.z0 + r.z1) / 2]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`room-label ${sel ? 'sel' : ''}`}>
        <b>{room.name}</b>
        <span>
          {room.rects.length === 1 ? `${w.toFixed(1)}' × ${d.toFixed(1)}'` : `${roomArea(room).toFixed(0)} sqft`} · {room.zone}
        </span>
      </div>
    </Html>
  );
}

export default function House3D({ d }: { d: Design }) {
  const { model } = d;
  const view = useStore();
  const ghost = view.mode !== 'design';
  const int = WALL_COLORS.find((c) => c.id === view.interior.wallColor)!.hex;
  const ext = EXTERIOR_COLORS.find((c) => c.id === view.interior.exterior)!;
  const H = model.floorHeight - model.slab;
  const fp = model.plot.footprint;
  const shown = model.floors.filter((f) => f.index < view.visibleFloors);
  const top = shown.length === model.floors.length;
  const roofSlabs = d.structure.slabs.filter((s) => s.level === model.floors.length);
  const select = (id: string) => view.set({ selectedRoom: view.selectedRoom === id ? null : id });
  // dollhouse cut: lower the walls of the top visible floor so rooms can be seen from above
  const cut = view.cutWalls && !ghost && !(top && view.showRoof) && view.focus.view !== 'inside' ? 4.5 : undefined;

  return (
    <group>
      {/* plinth */}
      <mesh position={[(fp.x0 + fp.x1) / 2, model.plinth / 2, (fp.z0 + fp.z1) / 2]} receiveShadow castShadow>
        <boxGeometry args={[fp.x1 - fp.x0 + 0.8, model.plinth, fp.z1 - fp.z0 + 0.8]} />
        <meshStandardMaterial color={ext.trim} roughness={0.9} transparent={ghost} opacity={ghost ? 0.25 : 1} />
      </mesh>
      {shown.map((fl) => (
        <group key={fl.index}>
          {fl.index > 0 &&
            d.structure.slabs.filter((s) => s.level === fl.index).map((s, i) => (
              <mesh key={i} position={[(s.rect.x0 + s.rect.x1) / 2, s.y - s.t / 2, (s.rect.z0 + s.rect.z1) / 2]} receiveShadow castShadow>
                <boxGeometry args={[s.rect.x1 - s.rect.x0 + 0.02, s.t, s.rect.z1 - s.rect.z0 + 0.02]} />
                <meshStandardMaterial color="#cfc8bb" transparent={ghost} opacity={ghost ? 0.08 : 1} depthWrite={!ghost} />
              </mesh>
            ))}
          {fl.rooms.map((r) => (
            <group key={r.id}>
              {r.type !== 'stair' && r.type !== 'void' && <FloorFinish room={r} baseY={fl.baseY} onSelect={select} selected={view.selectedRoom === r.id} ghost={ghost} />}
              {r.type === 'stair' && <Stair r={r.rects[0]} baseY={fl.baseY} FH={model.floorHeight} />}
              {view.showLabels && !(top && view.showRoof && !ghost) && fl.index === shown.length - 1 && <Label room={r} y={fl.baseY} />}
              {view.showFurniture && !ghost && <Furniture room={r} baseY={fl.baseY} H={H} cut={cut !== undefined && fl.index === shown.length - 1} />}
            </group>
          ))}
          <Walls fl={fl} H={H} ghost={ghost} intColor={int} extColor={ext.hex} cut={fl.index === shown.length - 1 ? cut : undefined} />
          <Openings fl={fl} ghost={ghost} cut={fl.index === shown.length - 1 ? cut : undefined} />
          {/* floor band (exterior trim) */}
          {!ghost && fl.index > 0 && (
            <mesh position={[(fp.x0 + fp.x1) / 2, fl.baseY - 0.25, (fp.z0 + fp.z1) / 2]}>
              <boxGeometry args={[fp.x1 - fp.x0 + 1.0, 0.6, fp.z1 - fp.z0 + 1.0]} />
              <meshStandardMaterial color={ext.trim} />
            </mesh>
          )}
        </group>
      ))}
      <Exterior d={d} shownFloors={shown.length} ghost={ghost} />
    </group>
  );
}
