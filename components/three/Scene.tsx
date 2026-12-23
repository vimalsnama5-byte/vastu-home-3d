'use client';
import { OrbitControls, Sky } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { LIGHTING } from '@/lib/catalog';
import type { Design } from '@/lib/cost';
import { mainRect } from '@/lib/layout';
import { useStore } from '@/lib/store';
import House3D from './House3D';
import { MEPView, RoofTank, StructureView } from './Overlays';
import Site from './Site';

type V3 = [number, number, number];

function overviewPose(d: Design): { pos: V3; target: V3 } {
  const span = Math.max(d.model.plot.sizeX, d.model.plot.sizeZ);
  const h = d.model.roofY;
  return { pos: [span * 1.0, span * 0.95 + h, span * 1.2], target: [0, h * 0.35, 0] };
}

/** Smoothly flies the camera to the overview, a room's top view, or a standing-eye view inside a room. */
function CameraRig({ d }: { d: Design }) {
  const focus = useStore((s) => s.focus);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; t: number } | null>(null);

  useEffect(() => {
    let pose = overviewPose(d);
    const room = focus.room ? d.model.floors.flatMap((f) => f.rooms).find((r) => r.id === focus.room) : null;
    if (room && focus.view !== 'overview') {
      const R = mainRect(room);
      const base = d.model.floors[room.floor].baseY;
      const W = R.x1 - R.x0, D = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
      const s = Math.max(W, D, 8);
      if (focus.view === 'top') pose = { pos: [cx + s * 0.35, base + s * 1.25 + 6, cz + s * 0.85], target: [cx, base + 1.5, cz] };
      else {
        // stand just inside the door (the switchboard sits beside it) and look into the room
        const b = d.elec.boards.find((x) => x.room === room.id);
        let sx = R.x0 + 1, sz = R.z0 + 1;
        if (b) {
          const dx = cx - b.x, dz = cz - b.z, len = Math.hypot(dx, dz) || 1;
          const step = Math.min(1.8, len * 0.45);
          sx = b.x + (dx / len) * step;
          sz = b.z + (dz / len) * step;
        }
        pose = { pos: [sx, base + 5.2, sz], target: [cx + (cx - sx) * 0.4, base + 2.8, cz + (cz - sz) * 0.4] };
      }
    }
    goal.current = { pos: new THREE.Vector3(...pose.pos), target: new THREE.Vector3(...pose.target), t: 0 };
  }, [focus.nonce, focus.room, focus.view, d]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    g.t += dt;
    const k = 1 - Math.exp(-dt * 5);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (g.t > 1.6) goal.current = null; // hand control back to the user
  });
  return null;
}

export default function Scene({ d }: { d: Design }) {
  const mode = useStore((s) => s.mode);
  const hour = useStore((s) => s.sunHour);
  const lighting = useStore((s) => s.interior.lighting);
  const showRoof = useStore((s) => s.showRoof);
  const style = useStore((s) => s.homeStyle);
  const inside = useStore((s) => s.focus.view === 'inside');
  const set = useStore((s) => s.set);
  const lt = LIGHTING.find((l) => l.id === lighting)!;
  const span = Math.max(d.model.plot.sizeX, d.model.plot.sizeZ);
  const t = ((hour - 6) / 12) * Math.PI;
  const R = span * 3;
  const sun: V3 = [Math.cos(t) * R, Math.max(0.05, Math.sin(t)) * R, R * 0.35];
  const day = Math.max(0.15, Math.sin(t));
  const pose = overviewPose(d);

  return (
    <Canvas shadows camera={{ position: pose.pos, fov: inside ? 70 : 45, near: 0.2, far: 4000 }} onPointerMissed={() => set({ selectedRoom: null })} dpr={[1, 2]}>
      <Sky sunPosition={sun} turbidity={6} rayleigh={1.2} />
      <hemisphereLight args={['#dfefff', '#6f7a55', 0.55 * day + 0.15]} />
      <ambientLight color={lt.color} intensity={(inside ? 0.75 : 0.35) * lt.intensity} />
      <directionalLight
        position={sun}
        intensity={2.4 * day}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-far={R * 3}
        shadow-bias={-0.0004}
      />
      <Site d={d} />
      <House3D d={d} />
      {mode === 'structure' && <StructureView d={d} />}
      {mode === 'mep' && <MEPView d={d} />}
      {mode === 'design' && showRoof && style !== 'kerala' && <RoofTank d={d} />}
      <OrbitControls makeDefault target={pose.target} maxPolarAngle={mode === 'design' && !inside ? Math.PI * 0.495 : Math.PI * 0.75} minDistance={inside ? 0.5 : 4} maxDistance={span * 6} enableDamping />
      <CameraRig d={d} />
    </Canvas>
  );
}
