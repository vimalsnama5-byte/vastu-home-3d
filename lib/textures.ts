'use client';
// Procedural textures (no external assets needed). One texture tile == `period` feet in world space.
import * as THREE from 'three';
import { FlooringOpt } from './catalog';

const cache = new Map<string, THREE.Texture>();

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function finish(c: HTMLCanvasElement, key: string) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

export function floorTexture(o: FlooringOpt): { map: THREE.Texture; period: number } {
  const key = 'floor:' + o.id;
  const period = o.pattern === 'plank' ? 4 : o.pattern === 'oxide' ? 2 : o.tile * 2;
  if (cache.has(key)) return { map: cache.get(key)!, period };
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const r = rng(o.id.length * 977 + 13);
  g.fillStyle = o.base;
  g.fillRect(0, 0, S, S);
  if (o.pattern === 'tile' || o.pattern === 'marble' || o.pattern === 'granite') {
    const n = o.pattern === 'tile' && o.tile === 4 ? 1 : 2; // 2x4 tiles -> 1 per half
    // speckles / veins
    if (o.pattern === 'granite') {
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = r() > 0.5 ? o.accent : '#111';
        g.globalAlpha = 0.5 * r();
        g.fillRect(r() * S, r() * S, 2 + r() * 3, 2 + r() * 3);
      }
    } else if (o.pattern === 'marble') {
      g.strokeStyle = o.accent;
      for (let v = 0; v < 7; v++) {
        g.globalAlpha = 0.15 + r() * 0.35;
        g.lineWidth = 0.6 + r() * 2;
        g.beginPath();
        let x = r() * S, y = 0;
        g.moveTo(x, y);
        while (y < S) { x += (r() - 0.5) * 60; y += 20 + r() * 30; g.lineTo(x, y); }
        g.stroke();
      }
    } else {
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = o.accent;
        g.globalAlpha = 0.15 * r();
        g.fillRect(r() * S, r() * S, 3, 3);
      }
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(90,80,70,0.55)';
    g.lineWidth = 3;
    const step = S / n;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, S); g.stroke();
      if (!(o.pattern === 'tile' && o.tile === 4)) { g.beginPath(); g.moveTo(0, i * step); g.lineTo(S, i * step); g.stroke(); }
    }
    if (o.pattern === 'tile' && o.tile === 4) { g.beginPath(); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(S, 0); g.stroke(); }
  } else if (o.pattern === 'plank') {
    const rows = 8;
    const h = S / rows;
    for (let i = 0; i < rows; i++) {
      const shade = 0.82 + r() * 0.3;
      g.fillStyle = shadeHex(o.base, shade);
      g.fillRect(0, i * h, S, h);
      g.strokeStyle = o.accent;
      g.globalAlpha = 0.25;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, i * h + r() * h); g.bezierCurveTo(S / 3, i * h + r() * h, (2 * S) / 3, i * h + r() * h, S, i * h + r() * h); g.stroke(); }
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(40,25,10,0.6)';
      g.fillRect(0, i * h, S, 2);
      const off = (i % 2) * S * 0.5 + r() * 40;
      g.fillRect(off % S, i * h, 2, h);
    }
  } else {
    // oxide / Athangudi: base with circular motif
    const n = 2, step = S / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const cx = i * step + step / 2, cy = j * step + step / 2;
        g.strokeStyle = o.accent;
        g.lineWidth = 10;
        g.beginPath(); g.arc(cx, cy, step * 0.32, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#1f2f4a';
        g.beginPath(); g.arc(cx, cy, step * 0.14, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = 3;
        g.strokeRect(i * step, j * step, step, step);
      }
  }
  return { map: finish(c, key), period };
}

export function smallTile(color = '#cfd8dc'): { map: THREE.Texture; period: number } {
  const key = 'small:' + color;
  if (cache.has(key)) return { map: cache.get(key)!, period: 2 };
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 2;
  for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo((i * S) / 2, 0); g.lineTo((i * S) / 2, S); g.stroke(); g.beginPath(); g.moveTo(0, (i * S) / 2); g.lineTo(S, (i * S) / 2); g.stroke(); }
  return { map: finish(c, key), period: 2 };
}

export function grassTexture(): THREE.Texture {
  const key = 'grass';
  if (cache.has(key)) return cache.get(key)!;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6c9a4a';
  g.fillRect(0, 0, S, S);
  const r = rng(7);
  for (let i = 0; i < 4000; i++) { g.fillStyle = r() > 0.5 ? '#5d8a3e' : '#80ad5a'; g.fillRect(r() * S, r() * S, 2, 2); }
  return finish(c, key);
}

export function shadeHex(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${cl((n >> 16) & 255)},${cl((n >> 8) & 255)},${cl(n & 255)})`;
}

/** A horizontal plane geometry with world-space UVs so textures tile consistently across rooms. */
export function worldPlane(x0: number, z0: number, x1: number, z1: number, period: number) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array([x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1]);
  const uv = new Float32Array([x0 / period, -z0 / period, x1 / period, -z0 / period, x1 / period, -z1 / period, x0 / period, -z1 / period]);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  g.computeVertexNormals();
  return g;
}
