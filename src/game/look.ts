// The one look of the office: its colours, its painted surfaces and the
// helpers that build things out of coloured parts. After hours, at dusk: the
// room is blue and quiet, and what the jet can hit is brighter than what it cannot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Kit } from '../platform/kit/types';
import { CEILING } from './tuning';

export const COLORS = {
  haze: 0x56648f,
  slab: 0x141a2c,
  paper: 0xfffaf0,
  cabinet: 0x2f9a8d,
  drawer: 0x45b8a6,
  metal: 0xd9dfe8,
  dark: 0x20283f,
  lamp: 0xf4633a,
  bulb: 0xffe2a0,
  desk: 0xc98a55,
  deskLeg: 0x8d5b3a,
  fan: 0xffcf5c,
  radiator: 0xf2ede2,
  laptop: 0xb9c3d6,
  screen: 0x9fe3ff,
  ball: 0xe8488f,
  ballBand: 0xffa3cb,
  ballDeep: 0xa92f78,
  vent: 0xcfeefc,
  warm: 0xff8a34,
  cold: 0x62c8ff,
  clip: 0xffd65a,
  // The multiplier, wherever it shows: the jet's trail, its sparks, the read-outs. The kit's accent.
  streak: 0xff8a4c,
  // The furniture behind, which nothing can touch: close to the wall in tone.
  backWood: 0x5f628c,
  backCloth: 0x4d6296,
  backDark: 0x39426b,
  backLeaf: 0x3f7780,
  backScreen: 0x7fa6d8,
} as const;

/** Wide enough for one stretch of wall and the furniture in front of it, both of which repeat. */
export const BAY = 24;

function pen(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  return ctx;
}

function finish(canvas: HTMLCanvasElement, color: boolean, x = 1, y = 1): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(x, y);
  texture.anisotropy = 4;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Fine speckle: the tooth of painted metal, card and cloth. Used for colour and for relief. */
export function grainTexture(kit: Kit, low: number, size: number): THREE.CanvasTexture {
  const canvas = kit.canvas2d(128, 128);
  const ctx = pen(canvas);
  for (let y = 0; y < 128; y += 1) {
    for (let x = 0; x < 128; x += 1) {
      const v = Math.round(low + Math.random() * (255 - low));
      ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return finish(canvas, true, size, size);
}

/** Ruled paper, for the jet. */
export function paperTexture(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(256, 256);
  const ctx = pen(canvas);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#9fc3ea';
  for (let y = 16; y < 256; y += 20) ctx.fillRect(0, y, 256, 3);
  ctx.fillStyle = '#ef7d6a';
  ctx.fillRect(0, 122, 256, 5);
  return finish(canvas, true);
}

export function carpetTexture(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(256, 256);
  const ctx = pen(canvas);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const tile = (x < 128) === (y < 128) ? 0 : 10;
      const v = 62 + tile + Math.random() * 22;
      ctx.fillStyle = `rgb(${Math.round(v * 0.95)}, ${Math.round(v * 1.08)}, ${Math.round(v * 1.65)})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finish(canvas, true, 40, 4);
}

export function ceilingTexture(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(256, 256);
  const ctx = pen(canvas);
  ctx.fillStyle = '#7683ad';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(40, 50, 90, 0.35)';
  for (let i = 0; i < 700; i += 1) ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  ctx.strokeStyle = '#4c587f';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, 256, 256);
  return finish(canvas, true, 60, 5);
}

export interface WallPaint { color: THREE.CanvasTexture; glow: THREE.CanvasTexture }

/** One bay of the back wall: windows on a city at dusk, a clock and a pinboard. The glow is the windows alone. */
export function wallPaint(kit: Kit): WallPaint {
  const scale = 2048 / BAY;
  const height = Math.round(CEILING * scale);
  const canvas = kit.canvas2d(2048, height);
  const glowCanvas = kit.canvas2d(2048, height);
  const ctx = pen(canvas);
  const glow = pen(glowCanvas);
  const wall = ctx.createLinearGradient(0, 0, 0, height);
  wall.addColorStop(0, '#55649a');
  wall.addColorStop(1, '#46548a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 2048, height);
  ctx.fillStyle = '#384574';
  ctx.fillRect(0, height - 34, 2048, 34);
  glow.fillStyle = '#000';
  glow.fillRect(0, 0, 2048, height);

  const px = (v: number): number => v * scale;
  const down = (v: number): number => height - v * scale;
  for (const [left, wide] of [[1, 6.4], [8.4, 6.4], [17.4, 5.6]]) {
    const x = px(left);
    const y = down(8.7);
    const w = px(wide);
    const h = px(5);
    ctx.fillStyle = '#2f3a66';
    ctx.fillRect(x - 12, y - 12, w + 24, h + 24);
    const sky = ctx.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, '#4a4f95');
    sky.addColorStop(0.45, '#a8659b');
    sky.addColorStop(0.75, '#ee8f72');
    sky.addColorStop(1, '#ffc27c');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);
    // The city, two rows deep, with some of its lights on.
    for (const [shade, tall] of [['#8a5d90', 0.62], ['#534a80', 0.42]] as const) {
      let at = x;
      while (at < x + w) {
        const bw = Math.min(x + w - at, 34 + Math.random() * 62);
        const bh = h * tall * (0.45 + Math.random() * 0.55);
        ctx.fillStyle = shade;
        ctx.fillRect(at, y + h - bh, bw, bh);
        ctx.fillStyle = 'rgba(255, 214, 140, 0.8)';
        for (let wy = y + h - bh + 9; wy < y + h - 8; wy += 15) {
          for (let wx = at + 7; wx < at + bw - 8; wx += 13) if (Math.random() < 0.24) ctx.fillRect(wx, wy, 5, 6);
        }
        at += bw;
      }
    }
    glow.drawImage(canvas, x, y, w, h, x, y, w, h);
    for (const target of [ctx, glow]) {
      target.fillStyle = target === ctx ? '#2f3a66' : '#000';
      for (let i = 1; i < 3; i += 1) target.fillRect(x + (w * i) / 3 - 5, y, 10, h);
      target.fillRect(x, y + h * 0.3, w, 7);
    }
    ctx.fillStyle = '#6a79ab';
    ctx.fillRect(x - 20, y + h + 12, w + 40, 14);
  }
  // The clock between two windows.
  ctx.fillStyle = '#2f3a66';
  ctx.beginPath();
  ctx.arc(px(16.1), down(7.3), px(0.62), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9cfe4';
  ctx.beginPath();
  ctx.arc(px(16.1), down(7.3), px(0.52), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2f3a66';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(px(16.1), down(7.68));
  ctx.lineTo(px(16.1), down(7.3));
  ctx.lineTo(px(16.36), down(7.1));
  ctx.stroke();
  // Papers pinned up under it.
  for (const [x, y, tint] of [[15.4, 5.6, '#8b95bf'], [16.2, 5.8, '#b08fa8'], [15.6, 4.7, '#a29abf'], [16.4, 4.8, '#8b95bf']] as const) {
    ctx.fillStyle = tint;
    ctx.fillRect(px(x), down(y), px(0.62), px(0.78));
  }
  return { color: finish(canvas, true), glow: finish(glowCanvas, true) };
}

/** A soft round light, white in the middle and nothing at the edge. */
export function softTexture(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(128, 128);
  const ctx = pen(canvas);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.3)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finish(canvas, true);
}

/** What shiny things reflect: a dusk room with a bright window and a few lamps. */
export function reflections(kit: Kit): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x39446f);
  const light = (color: number, power: number, x: number, y: number, z: number, w: number, h: number): void => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.set(color).multiplyScalar(power);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  light(0xffb27a, 5, -6, 3, 6, 5, 4);
  light(0xdfe8ff, 4, 3, 7, 4, 6, 3);
  light(0x9fb4ff, 2, 7, 1, -3, 4, 5);
  const generator = new THREE.PMREMGenerator(kit.renderer);
  const texture = generator.fromScene(scene, 0.04).texture;
  generator.dispose();
  return texture;
}

/** One part of a thing: a shape, where it goes, and its colour. */
export function part(geometry: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.translate(x, y, z);
  const tint = new THREE.Color(color);
  const count = flat.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flat;
}

export function box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  return part(new THREE.BoxGeometry(w, h, d), color, x, y, z);
}

/** Parts joined into one shape, so a whole desk is a single draw. */
export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const whole = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return whole;
}
