// The room behind the play: walls, windows, carpet, ceiling, the desks nobody
// is at, the storeys above and below, and the light. It travels with the
// camera and repeats, so it never ends. Nothing here can be touched.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';
import { BAY, box, carpetTexture, ceilingTexture, COLORS, grainTexture, join, part, reflections, wallPaint } from './look';
import { CEILING } from './tuning';

const SLAB = 1.5;
const STOREY = CEILING + SLAB;
const WALL_Z = -6.5;
const EDGE_Z = 2.4;

export interface Office {
  /**
   * `x` and `y` are the middle of the view, `wide` and `tall` its size, `away` how far off the camera stands.
   * `pulse` is 0 to 1: the ceiling lights and the cut edges brighten when the speed steps up.
   */
  update(x: number, y: number, wide: number, tall: number, away: number, pulse: number): void;
}

/** One bay of desks, partitions and plants, a few steps behind the jet. */
function furniture(): THREE.BufferGeometry {
  const c = COLORS;
  const parts: THREE.BufferGeometry[] = [];
  const desk = (x: number): void => {
    parts.push(box(4, 0.14, 1.5, c.backWood, x, 1.9, -3.6), box(0.16, 1.9, 1.3, c.backDark, x - 1.8, 0.95, -3.6), box(1, 1.8, 1.3, c.backDark, x + 1.45, 0.9, -3.6));
    parts.push(box(4.6, 2.9, 0.14, c.backCloth, x, 1.45, -4.6), box(4.7, 0.1, 0.22, c.backDark, x, 2.94, -4.6));
  };
  const monitor = (x: number): void => {
    parts.push(box(1.35, 0.85, 0.08, c.backDark, x, 2.75, -3.9), box(1.22, 0.72, 0.02, c.backScreen, x, 2.75, -3.85), box(0.12, 0.4, 0.1, c.backDark, x, 2.15, -3.95), box(0.5, 0.04, 0.35, c.backDark, x, 1.99, -3.9));
  };
  const chair = (x: number): void => {
    parts.push(box(1, 0.16, 1, c.backCloth, x, 1.1, -2.7), box(0.95, 1.2, 0.14, c.backCloth, x, 1.95, -2.25), box(0.12, 0.9, 0.12, c.backDark, x, 0.6, -2.7), box(1, 0.08, 0.14, c.backDark, x, 0.14, -2.7), box(0.14, 0.08, 1, c.backDark, x, 0.14, -2.7));
  };
  const plant = (x: number): void => {
    parts.push(part(new THREE.CylinderGeometry(0.42, 0.32, 0.8, 12), c.backDark, x, 0.4, -4));
    for (let i = 0; i < 9; i += 1) {
      const leaf = new THREE.SphereGeometry(0.5, 6, 4);
      leaf.scale(0.32, 1.5, 0.12);
      leaf.translate(0, 0.7, 0);
      leaf.rotateZ(Math.sin(i * 2.4) * 0.7);
      leaf.rotateY(i * 0.7);
      parts.push(part(leaf, c.backLeaf, x, 0.8, -4));
    }
  };
  desk(3.2);
  monitor(2.6);
  chair(3);
  desk(8.4);
  monitor(8.1);
  monitor(9.6);
  plant(12.2);
  // A bookcase.
  parts.push(box(2.6, 4.4, 0.8, c.backDark, 14.9, 2.2, -4.8));
  for (let row = 0; row < 4; row += 1) {
    parts.push(box(2.4, 0.08, 0.1, c.backWood, 14.9, 0.3 + row * 1.05, -4.36));
    for (let i = 0; i < 7; i += 1) {
      const tall = 0.55 + 0.25 * Math.abs(Math.sin(i * 3 + row * 1.7));
      parts.push(box(0.24, tall, 0.1, [c.backCloth, c.backWood, c.backScreen][(i + row) % 3], 13.95 + i * 0.3, 0.34 + tall / 2 + row * 1.05, -4.36));
    }
  }
  desk(19.4);
  monitor(18.9);
  chair(20.1);
  plant(22.8);
  return join(parts);
}

export function buildOffice(kit: Kit, scene: THREE.Scene): Office {
  scene.background = new THREE.Color(COLORS.haze);
  const fog = new THREE.Fog(COLORS.haze, 20, 60);
  scene.fog = fog;
  scene.environment = reflections(kit);
  scene.environmentIntensity = 0.4;

  // The three storeys share one wall and one bay of furniture. The outer ones
  // are drawn only while the view reaches them, behind a veil, so the play stands out.
  const bays = 4;
  const paint = wallPaint(kit);
  const grain = grainTexture(kit, 205, 1);
  const wallMaterial = new THREE.MeshStandardMaterial({ map: paint.color, emissiveMap: paint.glow, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.95 });
  const clothMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: 0.4, roughness: 0.85 });
  const wallShape = new THREE.PlaneGeometry(BAY, CEILING);
  const deskShape = furniture();
  const long = BAY * bays;
  const deep = EDGE_Z - WALL_Z;
  const middle = (EDGE_Z + WALL_Z) / 2;
  const floorShape = new THREE.PlaneGeometry(long, deep).rotateX(-Math.PI / 2);
  const roofShape = new THREE.PlaneGeometry(long, deep).rotateX(Math.PI / 2);
  const carpet = new THREE.MeshStandardMaterial({ map: carpetTexture(kit), roughness: 1 });
  const tiles = new THREE.MeshStandardMaterial({ map: ceilingTexture(kit), roughness: 0.9 });
  const slab = new THREE.MeshStandardMaterial({ color: COLORS.slab, map: grain, roughness: 0.9 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x6f7fb5, emissive: COLORS.streak, emissiveIntensity: 0, map: grain, roughness: 0.7 });
  const panel = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8efff, emissiveIntensity: 1.2, roughness: 0.6 });
  const panelShape = new THREE.BoxGeometry(3, 0.06, 0.7);
  const slabShape = new THREE.BoxGeometry(long, SLAB, 0.3);
  const lipShape = new THREE.BoxGeometry(long, 0.07, 0.34);
  const lamps = long / 8;
  const at = new THREE.Matrix4();
  const repeating = new THREE.Group();
  const storeys: Array<{ group: THREE.Group; middle: number }> = [];
  const veil = new THREE.MeshBasicMaterial({ color: COLORS.slab, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  const veilShape = new THREE.PlaneGeometry(long, CEILING);
  for (const level of [0, -1, 1, -2]) {
    const storey = new THREE.Group();
    storey.position.y = level * STOREY;
    const walls = new THREE.InstancedMesh(wallShape, wallMaterial, bays);
    const desks = new THREE.InstancedMesh(deskShape, clothMaterial, bays);
    const panels = new THREE.InstancedMesh(panelShape, panel, lamps);
    for (let i = 0; i < bays; i += 1) {
      // Each storey is shifted along, so the same desk is never above itself.
      const x = (i - bays / 2) * BAY + level * 7;
      walls.setMatrixAt(i, at.makeTranslation(x + BAY / 2, CEILING / 2, WALL_Z));
      desks.setMatrixAt(i, at.makeTranslation(x, 0, 0));
    }
    for (let i = 0; i < lamps; i += 1) panels.setMatrixAt(i, at.makeTranslation((i - lamps / 2) * 8 + 4, CEILING - 0.02, -2.6));
    for (const mesh of [walls, desks, panels]) mesh.frustumCulled = false;
    // The furniture on the jet's own storey stands in the sun's light and leaves its shadow on the carpet and the wall.
    desks.castShadow = level === 0;
    desks.receiveShadow = level === 0;
    walls.receiveShadow = level === 0;
    const floor = new THREE.Mesh(floorShape, carpet);
    floor.position.z = middle;
    floor.receiveShadow = level === 0;
    const roof = new THREE.Mesh(roofShape, tiles);
    roof.position.set(0, CEILING, middle);
    // Where the building is cut open: the slab under the storey, with a bright lip along each side of it.
    const cut = new THREE.Mesh(slabShape, slab);
    cut.position.set(0, -SLAB / 2, EDGE_Z);
    const lip = new THREE.Mesh(lipShape, edge);
    lip.position.set(0, -0.035, EDGE_Z);
    const rim = new THREE.Mesh(lipShape, edge);
    rim.position.set(0, -SLAB + 0.035, EDGE_Z);
    storey.add(walls, desks, panels, floor, roof, cut, lip, rim);
    repeating.add(storey);
    storeys.push({ group: storey, middle: level * STOREY + CEILING / 2 });
    if (level !== 0) {
      const dim = new THREE.Mesh(veilShape, veil);
      dim.position.set(0, CEILING / 2, EDGE_Z);
      storey.add(dim);
    }
  }
  // The slab over the middle storey shows even when the storey above does not.
  const lid = new THREE.Mesh(slabShape, slab);
  lid.position.set(0, STOREY - SLAB / 2, EDGE_Z);
  const lidRim = new THREE.Mesh(lipShape, edge);
  lidRim.position.set(0, CEILING + 0.035, EDGE_Z);
  repeating.add(lid, lidRim);
  scene.add(repeating);

  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0xa294c4, 1.6));
  const sun = new THREE.DirectionalLight(0xffe3c2, 2.5);
  sun.castShadow = true;
  const detail = kit.quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(detail, detail);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 50;
  scene.add(sun, sun.target);

  return {
    update(x, y, wide, tall, away, pulse) {
      panel.emissiveIntensity = 1.2 + pulse * 1.6;
      edge.emissiveIntensity = pulse;
      // The back wall is farther off than the jet, so the view takes in more of it.
      const seen = (tall / 2) * (1 - WALL_Z / away) + CEILING / 2 + SLAB;
      for (const storey of storeys) storey.group.visible = Math.abs(storey.middle - y) < seen;
      repeating.position.x = Math.round(x / BAY) * BAY;
      fog.near = away + 1;
      fog.far = away + 21;
      const reach = Math.min(22, wide / 2 + 3);
      const step = (reach * 2) / detail;
      const sx = Math.round(x / step) * step;
      sun.target.position.set(sx, 4, 0);
      sun.position.set(sx - 5, 19, 15);
      const lens = sun.shadow.camera;
      if (Math.abs(lens.right - reach) > 0.01) {
        lens.left = -reach;
        lens.right = reach;
        lens.top = 10;
        lens.bottom = -10;
        lens.updateProjectionMatrix();
      }
    },
  };
}
