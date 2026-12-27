// The immediate answers: sparks where the paper skims past something, a ring
// for each thing won, a light carried by the jet that flares with it, and the
// lines of air that say how fast it all goes by.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';
import { COLORS } from './look';
import { CEILING } from './tuning';

export interface Effects {
  reset(): void;
  /** Flecks thrown back from a point. */
  sparks(x: number, y: number, count: number, color: number): void;
  /** One ring that opens and fades. */
  ring(x: number, y: number, size: number, color: number): void;
  /** Lights up whatever is around the jet. Kept low when the player asked for less motion. */
  flare(color: number, power: number): void;
  /** `rush` is 0 at the opening speed and rises with it. `wide` is how much of the room is in view. */
  update(dt: number, jetX: number, jetY: number, rush: number, wide: number): void;
}

interface Fleck { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number }
interface Hoop { readonly mesh: THREE.Mesh; readonly material: THREE.MeshBasicMaterial; age: number; size: number }

const FLECKS = 90;
const LINES = 34;
const RING_SECONDS = 0.42;

export function buildEffects(kit: Kit, scene: THREE.Scene): Effects {
  const hold = new THREE.Object3D();
  const tint = new THREE.Color();

  const fleckMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const flecks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.045, 0.02), fleckMaterial, FLECKS);
  flecks.frustumCulled = false;
  const list: Fleck[] = [];
  for (let i = 0; i < FLECKS; i += 1) {
    list.push({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1 });
    flecks.setColorAt(i, tint.set(0xffffff));
  }
  let next = 0;

  const lineMaterial = new THREE.MeshBasicMaterial({ color: COLORS.paper, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.022, 0.01), lineMaterial, LINES);
  lines.frustumCulled = false;
  const air: Array<{ x: number; y: number; z: number; long: number }> = [];
  for (let i = 0; i < LINES; i += 1) air.push({ x: Math.random(), y: 0.4 + Math.random() * (CEILING - 0.8), z: -1.2 - Math.random() * 1.6, long: 0.6 + Math.random() });

  const hoop = new THREE.RingGeometry(0.93, 1, 48);
  const hoops: Hoop[] = [];
  for (let i = 0; i < 4; i += 1) {
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const mesh = new THREE.Mesh(hoop, material);
    mesh.visible = false;
    scene.add(mesh);
    hoops.push({ mesh, material, age: 9, size: 1 });
  }
  let nextHoop = 0;

  const lamp = new THREE.PointLight(COLORS.paper, 0, 10, 1.4);
  scene.add(flecks, lines, lamp);
  let power = 0;

  return {
    reset() {
      for (const f of list) f.age = 9;
      for (const h of hoops) { h.age = 9; h.mesh.visible = false; }
      power = 0;
    },
    sparks(x, y, count, color) {
      const wanted = kit.quality === 'low' ? Math.ceil(count / 2) : count;
      for (let i = 0; i < wanted; i += 1) {
        const f = list[next];
        f.x = x;
        f.y = y;
        f.z = 0.1;
        f.vx = -1 - Math.random() * 5;
        f.vy = (Math.random() - 0.5) * 7;
        f.vz = Math.random() * 3;
        f.age = 0;
        f.life = 0.25 + Math.random() * 0.3;
        flecks.setColorAt(next, tint.set(color));
        next = (next + 1) % FLECKS;
      }
      if (flecks.instanceColor) flecks.instanceColor.needsUpdate = true;
    },
    ring(x, y, size, color) {
      const h = hoops[nextHoop];
      nextHoop = (nextHoop + 1) % hoops.length;
      h.age = 0;
      h.size = size;
      h.material.color.set(color);
      // Behind the play, so it never covers what is coming.
      h.mesh.position.set(x, y, -1.05);
    },
    flare(color, strength) {
      const wanted = kit.reducedMotion ? strength * 0.25 : strength;
      if (wanted < power) return;
      power = wanted;
      lamp.color.set(color);
    },
    update(dt, jetX, jetY, rush, wide) {
      power *= Math.exp(-(kit.reducedMotion ? 3 : 6) * dt);
      lamp.intensity = power * 46;
      lamp.position.set(jetX, jetY, 1.7);

      for (let i = 0; i < FLECKS; i += 1) {
        const f = list[i];
        f.age += dt;
        const left = Math.max(0, 1 - f.age / f.life);
        if (left > 0) {
          f.vy -= 9 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.z += f.vz * dt;
        }
        hold.position.set(f.x, f.y, f.z);
        hold.rotation.set(0, 0, Math.atan2(f.vy, f.vx));
        hold.scale.setScalar(left);
        hold.updateMatrix();
        flecks.setMatrixAt(i, hold.matrix);
      }
      flecks.instanceMatrix.needsUpdate = true;

      for (const h of hoops) {
        h.age += dt;
        const t = h.age / RING_SECONDS;
        h.mesh.visible = t < 1;
        if (t >= 1) continue;
        const open = kit.reducedMotion ? 1 : 0.35 + 0.65 * (1 - (1 - t) * (1 - t));
        h.mesh.scale.setScalar(h.size * open);
        h.material.opacity = 0.6 * (1 - t);
      }

      // The air stands still and the jet flies through it: a line left behind is put back in front.
      lineMaterial.opacity = kit.reducedMotion ? 0 : Math.min(0.34, rush * 0.24);
      lines.visible = lineMaterial.opacity > 0.01;
      if (!lines.visible) return;
      const span = wide * 1.3 + 6;
      const start = jetX - wide * 0.45;
      for (let i = 0; i < LINES; i += 1) {
        const a = air[i];
        const at = a.x * span - start * 1.35;
        const along = at - Math.floor(at / span) * span;
        hold.position.set(start + along, a.y, a.z);
        hold.rotation.set(0, 0, 0);
        hold.scale.set(a.long * (0.8 + rush * 1.6), 1, 1);
        hold.updateMatrix();
        lines.setMatrixAt(i, hold.matrix);
      }
      lines.instanceMatrix.needsUpdate = true;
    },
  };
}
