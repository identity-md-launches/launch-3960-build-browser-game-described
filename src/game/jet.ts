// The paper jet: the folded sheet itself, the dotted line it leaves, and the
// scraps that fly when it hits something.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';
import { COLORS, paperTexture } from './look';

export interface JetPose {
  readonly x: number;
  readonly y: number;
  readonly pitch: number;
  /** -1 diving to 1 climbing. */
  readonly effort: number;
  /** 0 whole, 1 crumpled. */
  readonly crumple: number;
  /** 0 to 1: lit up by something that just happened. */
  readonly glow: number;
  /** 0 to 1: how high the multiplier is, shown by the line it leaves. */
  readonly heat: number;
}

export interface Jet {
  /** Puts the jet somewhere at once and wipes its line. */
  reset(x: number, y: number): void;
  update(dt: number, time: number, pose: JetPose): void;
  burst(x: number, y: number): void;
}

const DOTS = 26;
const DOT_GAP = 0.42;
const SCRAPS = 22;

/** A dart folded from one sheet: two wings and the keel between them. The nose points along x. */
function fold(): THREE.BufferGeometry {
  const nose = [0.86, 0.02, 0];
  const keel = [-0.62, -0.3, 0];
  const points: number[] = [];
  const uvs: number[] = [];
  const face = (a: number[], b: number[], c: number[]): void => {
    for (const p of [a, b, c]) {
      points.push(p[0], p[1], p[2]);
      uvs.push((p[0] + 0.7) / 1.6, 0.5 + p[2] * 0.62 + p[1] * 0.3);
    }
  };
  for (const side of [1, -1]) {
    const crease = [-0.66, 0.08, side * 0.07];
    const tip = [-0.7, 0.2, side * 0.72];
    const shoulder = [-0.28, 0.14, side * 0.46];
    face(nose, crease, shoulder);
    face(shoulder, crease, tip);
    face(nose, keel, crease);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shape.computeVertexNormals();
  return shape;
}

export function buildJet(kit: Kit, scene: THREE.Scene): Jet {
  const paper = paperTexture(kit);
  const sheet = new THREE.MeshStandardMaterial({ map: paper, bumpMap: paper, bumpScale: 0.2, color: COLORS.paper, emissive: COLORS.paper, emissiveIntensity: 0.2, roughness: 0.8, side: THREE.DoubleSide });
  const body = new THREE.Mesh(fold(), sheet);
  body.castShadow = true;
  body.rotation.order = 'ZXY';
  scene.add(body);

  const dotMaterial = new THREE.MeshBasicMaterial({ color: COLORS.paper, transparent: true, opacity: 0.75, fog: false });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), dotMaterial, DOTS);
  const cool = new THREE.Color(COLORS.paper);
  const hot = new THREE.Color(COLORS.streak);
  dots.frustumCulled = false;
  scene.add(dots);
  const line: Array<{ x: number; y: number }> = [];

  const scraps = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.15), sheet, SCRAPS);
  scraps.frustumCulled = false;
  scraps.visible = false;
  scene.add(scraps);
  const flying: Array<{ at: THREE.Vector3; v: THREE.Vector3; turn: THREE.Vector3; roll: number }> = [];
  for (let i = 0; i < SCRAPS; i += 1) flying.push({ at: new THREE.Vector3(), v: new THREE.Vector3(), turn: new THREE.Vector3(1, 0, 0), roll: 0 });
  let scrapAge = 9;

  const hold = new THREE.Object3D();
  let bank = 0;

  return {
    reset(x, y) {
      line.length = 0;
      scrapAge = 9;
      scraps.visible = false;
      bank = 0;
      body.position.set(x, y, 0);
    },
    burst(x, y) {
      scrapAge = 0;
      scraps.visible = true;
      for (const s of flying) {
        const a = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 5;
        s.at.set(x, y, 0);
        s.v.set(Math.cos(a) * speed - 1.5, Math.sin(a) * speed + 2, (Math.random() - 0.3) * 5);
        s.turn.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
        s.roll = Math.random() * 6;
      }
    },
    update(dt, time, pose) {
      bank += (pose.effort - bank) * (1 - Math.exp(-7 * dt));
      body.position.set(pose.x, pose.y, 0);
      // Rolled toward the camera, so the wing shows from the side, and further when it climbs.
      body.rotation.set(0.62 + bank * 0.22 + Math.sin(time * 7) * 0.03, 0.1, pose.pitch);
      const c = pose.crumple;
      body.scale.set(1.12 * (1 - 0.35 * c), 1.12 * (1 + 0.25 * c), 1.12 * (1 - 0.45 * c));

      sheet.emissiveIntensity = 0.2 + pose.glow * 0.7;
      const warmth = Math.min(1, pose.heat * 1.6);
      sheet.emissive.lerpColors(cool, hot, pose.glow * warmth * 0.7);
      dotMaterial.color.lerpColors(cool, hot, warmth);

      const last = line[line.length - 1];
      if (c === 0 && (!last || Math.hypot(pose.x - last.x, pose.y - last.y) > DOT_GAP)) {
        line.push({ x: pose.x - 0.75 * Math.cos(pose.pitch), y: pose.y - 0.75 * Math.sin(pose.pitch) });
        if (line.length > DOTS) line.shift();
      }
      for (let i = 0; i < line.length; i += 1) {
        hold.position.set(line[i].x, line[i].y, 0);
        hold.rotation.set(0, 0, 0);
        hold.scale.setScalar((0.15 + 0.85 * ((i + 1) / DOTS)) * (1 + pose.heat * 0.9));
        hold.updateMatrix();
        dots.setMatrixAt(i, hold.matrix);
      }
      dots.count = line.length;
      dots.instanceMatrix.needsUpdate = true;

      if (!scraps.visible) return;
      scrapAge += dt;
      if (scrapAge > 2.4) scraps.visible = false;
      for (let i = 0; i < SCRAPS; i += 1) {
        const s = flying[i];
        s.v.multiplyScalar(Math.exp(-1.6 * dt));
        s.v.y -= 5 * dt;
        s.at.addScaledVector(s.v, dt);
        if (s.at.y < 0.04) { s.at.y = 0.04; s.v.set(0, 0, 0); } else s.roll += dt * 6;
        hold.position.copy(s.at);
        hold.quaternion.setFromAxisAngle(s.turn, s.roll);
        hold.scale.setScalar(Math.min(1, (2.4 - scrapAge) * 2));
        hold.updateMatrix();
        scraps.setMatrixAt(i, hold.matrix);
      }
      scraps.instanceMatrix.needsUpdate = true;
    },
  };
}
