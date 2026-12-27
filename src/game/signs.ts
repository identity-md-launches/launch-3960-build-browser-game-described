// The boards hung along the back of the office, one where each speed begins.
// The next one is dim until the jet reaches it, then it lights.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';
import { COLORS } from './look';
import type { Pace } from './tuning';

export interface Signs {
  /** `camera` is where the view stands, so a board lines up with the jet as it is reached. */
  update(pace: Pace, step: number, cameraX: number, away: number): void;
}

const WIDE = 5.6;
const TALL = 1.4;
const DEPTH = -5.4;

interface Board { readonly mesh: THREE.Mesh; readonly material: THREE.MeshStandardMaterial; write(step: number): void }

export function buildSigns(kit: Kit, scene: THREE.Scene): Signs {
  const shape = new THREE.PlaneGeometry(WIDE, TALL);
  const make = (): Board => {
    const canvas = kit.canvas2d(1024, 256);
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.8 });
    const mesh = new THREE.Mesh(shape, material);
    scene.add(mesh);
    let written = 0;
    return {
      mesh,
      material,
      write(step) {
        if (written === step || !ctx) return;
        written = step;
        ctx.fillStyle = '#26315a';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = '#ff8a4c';
        ctx.lineWidth = 14;
        ctx.strokeRect(14, 14, 996, 228);
        ctx.fillStyle = '#fffaf0';
        ctx.font = "800 160px 'Rubik', ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Speed ${step}`, 512, 138);
        texture.needsUpdate = true;
      },
    };
  };
  const reached = make();
  const coming = make();
  const tint = new THREE.Color(COLORS.paper);

  return {
    update(pace, step, cameraX, away) {
      const put = (board: Board, which: number, lit: boolean): void => {
        board.write(which);
        const back = (away - DEPTH) / away;
        board.mesh.position.set(cameraX + (pace.begins(which) - cameraX) * back, 8.9, DEPTH);
        board.material.emissiveIntensity = lit ? 0.85 : 0.12;
        board.material.color.copy(tint).multiplyScalar(lit ? 1 : 0.7);
      };
      put(reached, step, true);
      // The board where a run begins would say nothing new.
      reached.mesh.visible = pace.begins(step) > 0;
      put(coming, step + 1, false);
    },
  };
}
