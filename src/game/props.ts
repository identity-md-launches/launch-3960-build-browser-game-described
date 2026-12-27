// What the jet can touch or catch, as models: cabinets, desk lamps, fans,
// laptops, radiators, rubber band balls, cold vents, the moving air that goes
// with some of them, and the paper clips.
// The course says what stands where; this keeps a model on each.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';
import { BALL_RADIUS, ballHeight, bounceAt, DESK_TOP, DRAWER, FAN_RADIUS, VENT_BOTTOM, type Course, type MovingAir, type Piece, type PieceKind } from './course';
import { box, COLORS, grainTexture, join, part, softTexture } from './look';
import { CEILING } from './tuning';

interface Model { readonly group: THREE.Group; place(piece: Piece): void; turn(time: number, jetX: number): void }

export interface Props {
  /** Puts a model on everything the course has, and takes back those it no longer has. */
  sync(course: Course): void;
  update(time: number, jetX: number): void;
}

const still = (): void => {};

function deskParts(wide: number): THREE.BufferGeometry[] {
  const c = COLORS;
  return [
    box(wide, 0.16, 1.9, c.desk, 0, DESK_TOP - 0.08, 0),
    box(wide - 0.2, 1.3, 0.08, c.deskLeg, 0, DESK_TOP - 0.8, 0.55),
    box(0.8, DESK_TOP - 0.16, 1.5, c.desk, wide / 2 - 0.5, (DESK_TOP - 0.16) / 2, 0),
    box(0.6, 0.06, 0.05, c.metal, wide / 2 - 0.5, 1.5, 0.78),
    box(0.6, 0.06, 0.05, c.metal, wide / 2 - 0.5, 0.9, 0.78),
    box(0.14, DESK_TOP - 0.16, 1.5, c.deskLeg, -wide / 2 + 0.15, (DESK_TOP - 0.16) / 2, 0),
  ];
}

export function buildProps(kit: Kit, scene: THREE.Scene): Props {
  const c = COLORS;
  const grain = grainTexture(kit, 222, 1);
  const soft = softTexture(kit);
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: 0.3, roughness: 0.48, metalness: 0.08 });
  const rubber = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: 0.6, roughness: 0.62, emissive: c.ball, emissiveIntensity: 0.22 });
  const bulb = new THREE.MeshStandardMaterial({ color: c.bulb, emissive: c.bulb, emissiveIntensity: 1.5, roughness: 0.4 });
  const screen = new THREE.MeshStandardMaterial({ color: 0x223344, map: grain, emissive: c.screen, emissiveMap: grain, emissiveIntensity: 0.95, roughness: 0.3 });
  const halo = new THREE.MeshBasicMaterial({ map: soft, color: c.bulb, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const blur = new THREE.MeshBasicMaterial({ color: c.fan, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false });

  const solid = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // The shapes are made once and shared by every model of a kind.
  const drawerShape = join([
    box(1.5, DRAWER - 0.02, 1.5, c.cabinet, 0, DRAWER / 2, 0),
    box(1.34, DRAWER - 0.16, 0.08, c.drawer, 0, DRAWER / 2, 0.76),
    box(0.62, 0.1, 0.1, c.metal, 0, DRAWER * 0.42, 0.84),
    box(0.46, 0.2, 0.03, c.paper, 0, DRAWER * 0.7, 0.81),
  ]);
  const deskShape = join(deskParts(2.8));
  const lampFoot = join([
    part(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 20), c.lamp, 0.35, DESK_TOP + 0.05, 0),
    box(0.62, 0.07, 0.45, c.paper, -0.75, DESK_TOP + 0.035, 0.2),
  ]);
  const lampStem = part(new THREE.CylinderGeometry(0.055, 0.055, 1, 10), c.metal, 0.49, 0.5, 0);
  const shade = new THREE.CylinderGeometry(0.16, 0.46, 0.5, 22, 1, false);
  const lampHead = join([
    part(shade, c.lamp, -0.06, -0.3, 0),
    part(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 14), c.metal, -0.06, -0.05, 0),
    box(0.5, 0.09, 0.09, c.metal, 0.26, -0.12, 0),
  ]);
  const bulbShape = new THREE.CylinderGeometry(0.4, 0.4, 0.03, 20);
  const fanHub = join([
    part(new THREE.CylinderGeometry(0.3, 0.24, 0.3, 18), c.dark, 0, 0.14, 0),
    part(new THREE.SphereGeometry(0.22, 16, 10), c.metal, 0, -0.08, 0),
  ]);
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const blade = box(FAN_RADIUS - 0.25, 0.05, 0.42, c.fan, (FAN_RADIUS + 0.25) / 2, 0, 0);
    blade.rotateX(0.16);
    blade.rotateY((i * Math.PI) / 2);
    blades.push(blade);
  }
  const fanBlades = join(blades);
  const fanDisc = new THREE.CylinderGeometry(FAN_RADIUS, FAN_RADIUS, 0.09, 32);
  const fanRod = part(new THREE.CylinderGeometry(0.05, 0.05, 1, 10), c.metal, 0, 0.5, 0);
  const laptopBase = join([box(1, 0.06, 0.7, c.laptop, 0, DESK_TOP + 0.03, 0.15), box(0.96, 0.62, 0.05, c.laptop, 0, DESK_TOP + 0.36, -0.2)]);
  const laptopScreen = new THREE.BoxGeometry(0.84, 0.5, 0.02);
  const fins: THREE.BufferGeometry[] = [box(2.5, 0.12, 0.3, c.metal, 0, 0.2, 0), box(2.5, 0.12, 0.3, c.metal, 0, 1.08, 0)];
  for (let i = 0; i < 9; i += 1) fins.push(part(new THREE.CapsuleGeometry(0.115, 1.02, 4, 10), c.radiator, -1.18 + i * 0.295, 0.66, 0.06));
  const radiatorShape = join(fins);

  // Rubber bands wound into a ball, each at its own angle.
  const bands: THREE.BufferGeometry[] = [part(new THREE.SphereGeometry(BALL_RADIUS * 0.94, 22, 16), c.ballDeep)];
  for (let i = 0; i < 9; i += 1) {
    const band = new THREE.TorusGeometry(BALL_RADIUS * 0.93, 0.055, 6, 30);
    band.scale(1, 1, 1.5);
    band.rotateX(i * 0.9);
    band.rotateY(i * 1.7);
    bands.push(part(band, i % 3 === 0 ? c.ballBand : c.ball));
  }
  const ballShape = join(bands);
  const slats: THREE.BufferGeometry[] = [box(2.2, CEILING - VENT_BOTTOM, 1.9, c.vent, 0, (CEILING + VENT_BOTTOM) / 2, 0)];
  for (let i = 0; i < 5; i += 1) slats.push(box(1.9, 0.05, 0.06, c.dark, 0, VENT_BOTTOM + 0.12 + i * 0.09, 0.96));
  slats.push(box(1.9, 0.05, 1.5, c.cold, 0, VENT_BOTTOM - 0.01, 0));
  const ventShape = join(slats);

  const makers: Record<PieceKind, () => Model> = {
    cabinet() {
      const group = new THREE.Group();
      const drawers: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i += 1) {
        const d = solid(drawerShape, paint);
        d.position.y = i * DRAWER;
        drawers.push(d);
        group.add(d);
      }
      return { group, turn: still, place(piece) { drawers.forEach((d, i) => { d.visible = (i + 0.5) * DRAWER < piece.height; }); } };
    },
    lamp() {
      const group = new THREE.Group();
      const stem = solid(lampStem, paint);
      stem.position.y = DESK_TOP;
      const head = new THREE.Group();
      const light = new THREE.Mesh(bulbShape, bulb);
      light.position.set(-0.06, -0.56, 0);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), halo);
      glow.position.set(-0.06, -0.9, 0.5);
      head.add(solid(lampHead, paint), light, glow);
      group.add(solid(deskShape, paint), solid(lampFoot, paint), stem, head);
      return { group, turn: still, place(piece) { stem.scale.y = piece.height - 0.1 - DESK_TOP; head.position.y = piece.height; } };
    },
    fan() {
      const group = new THREE.Group();
      const rod = solid(fanRod, paint);
      const spin = new THREE.Group();
      spin.add(solid(fanBlades, paint));
      group.add(rod, solid(fanHub, paint), spin, new THREE.Mesh(fanDisc, blur));
      return { group, turn(time) { spin.rotation.y = time * 9; }, place(piece) { group.position.y = piece.height; rod.scale.y = CEILING - piece.height; } };
    },
    laptop() {
      const group = new THREE.Group();
      const face = new THREE.Mesh(laptopScreen, screen);
      face.position.set(0, DESK_TOP + 0.37, -0.165);
      group.add(solid(deskShape, paint), solid(laptopBase, paint), face);
      return { group, turn: still, place: still };
    },
    radiator() {
      const group = new THREE.Group();
      group.add(solid(radiatorShape, paint));
      return { group, turn: still, place: still };
    },
    ball() {
      const group = new THREE.Group();
      const ball = solid(ballShape, rubber);
      group.add(ball);
      let of: Piece | null = null;
      return {
        group,
        place(piece) { of = piece; },
        turn(time, jetX) {
          if (!of?.bounce) return;
          const t = bounceAt(of, of.bounce, jetX);
          // Flattened for a moment where it meets the floor, and drawn out as it leaves it.
          const flat = Math.max(0, 1 - Math.min(t, 1 - t) / 0.07);
          ball.scale.set(1 + flat * 0.22, 1 - flat * 0.3, 1 + flat * 0.22);
          ball.position.y = ballHeight(of, of.bounce, jetX) - flat * 0.3 * BALL_RADIUS;
          ball.rotation.z = -time * 2.4;
        },
      };
    },
    vent() {
      const group = new THREE.Group();
      group.add(solid(ventShape, paint));
      return { group, turn: still, place: still };
    },
  };

  const spare: Record<PieceKind, Model[]> = { cabinet: [], lamp: [], fan: [], laptop: [], radiator: [], ball: [], vent: [] };
  const standing = new Map<Piece, Model>();

  // Moving air: streaks that leave their source and fade, orange over heat and blue under a vent.
  const airTime = { value: 0 };
  const streaks = (color: number): THREE.ShaderMaterial => new THREE.ShaderMaterial({
    uniforms: { uTime: airTime, uColor: { value: new THREE.Color(color) } },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying float vSeed; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vSeed = fract(modelMatrix[3].x * 0.137); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: [
      'uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vSeed;',
      'void main() {',
      '  float t = uTime + vSeed * 20.0;',
      '  float x = vUv.x + 0.045 * sin(vUv.y * 9.0 - t * 3.2) + 0.02 * sin(vUv.y * 21.0 - t * 5.0);',
      '  float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);',
      '  float strand = pow(0.5 + 0.5 * cos((x - 0.5) * 6.2832 * 4.0), 5.0);',
      '  float dash = 0.35 + 0.65 * smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(vUv.y * 16.0 - t * 7.0 + floor(x * 4.0 + 0.5) * 2.1));',
      '  float fade = smoothstep(0.0, 0.05, vUv.y) * pow(1.0 - vUv.y, 0.8);',
      '  gl_FragColor = vec4(uColor, edge * fade * (0.13 + 0.62 * strand * dash));',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  const warmMaterial = streaks(c.warm);
  const coldMaterial = streaks(c.cold);
  const airShape = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const airSpare: THREE.Mesh[] = [];
  const airUp = new Map<MovingAir, THREE.Mesh>();

  // A paper clip: one wire, bent.
  const wire: THREE.Vector3[] = [];
  const bend = (x: number, y: number, r: number, from: number, to: number): void => {
    for (let i = 0; i <= 6; i += 1) {
      const a = from + ((to - from) * i) / 6;
      wire.push(new THREE.Vector3(x + Math.cos(a) * r, y + Math.sin(a) * r, 0));
    }
  };
  wire.push(new THREE.Vector3(-0.06, -0.12, 0));
  bend(0.03, 0.2, 0.09, Math.PI, 0);
  bend(0, -0.26, 0.12, 0, -Math.PI);
  bend(0.04, 0.3, 0.16, Math.PI, 0);
  wire.push(new THREE.Vector3(0.2, -0.2, 0));
  const clipShape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire, false, 'catmullrom', 0.2), 46, 0.036, 5);
  clipShape.scale(1.15, 1.15, 1.15);
  const clipMaterial = new THREE.MeshStandardMaterial({ color: c.clip, emissive: c.clip, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.6, bumpMap: grain, bumpScale: 0.1 });
  const clips = new THREE.InstancedMesh(clipShape, clipMaterial, 96);
  clips.frustumCulled = false;
  clips.castShadow = true;
  clips.count = 0;
  scene.add(clips);

  let shown: Course | null = null;
  const at = new THREE.Matrix4();
  const spinY = new THREE.Matrix4();

  return {
    sync(course) {
      shown = course;
      for (const [piece, model] of standing) {
        if (course.pieces.includes(piece)) continue;
        model.group.visible = false;
        spare[piece.kind].push(model);
        standing.delete(piece);
      }
      for (const piece of course.pieces) {
        if (standing.has(piece)) continue;
        let model = spare[piece.kind].pop();
        if (!model) {
          model = makers[piece.kind]();
          scene.add(model.group);
        }
        model.group.visible = true;
        model.group.position.set(piece.x, 0, 0);
        model.place(piece);
        standing.set(piece, model);
      }
      for (const [air, mesh] of airUp) {
        if (course.air.includes(air)) continue;
        mesh.visible = false;
        airSpare.push(mesh);
        airUp.delete(air);
      }
      for (const air of course.air) {
        if (airUp.has(air)) continue;
        let mesh = airSpare.pop();
        if (!mesh) {
          mesh = new THREE.Mesh(airShape, warmMaterial);
          scene.add(mesh);
        }
        mesh.visible = true;
        mesh.position.set(air.x, air.base, 0.1);
        // Under a vent the same sheet hangs upside down.
        mesh.material = air.push > 0 ? warmMaterial : coldMaterial;
        mesh.scale.set(air.half * 2, air.push > 0 ? Math.min(air.reach, CEILING - air.base) : -air.reach, 1);
        airUp.set(air, mesh);
      }
    },
    update(time, jetX) {
      airTime.value = time;
      for (const [piece, model] of standing) model.turn(time + piece.x, jetX);
      let n = 0;
      if (shown) {
        for (const clip of shown.clips) {
          if (clip.taken || n >= 96) continue;
          at.makeTranslation(clip.x, clip.y + Math.sin(time * 3 + clip.x) * 0.05, 0);
          at.multiply(spinY.makeRotationY(Math.sin(time * 2.2 + clip.x * 0.5) * 0.9));
          clips.setMatrixAt(n, at);
          n += 1;
        }
      }
      clips.count = n;
      clips.instanceMatrix.needsUpdate = true;
    },
  };
}
