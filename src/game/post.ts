// The picture after the scene is drawn: bright things (bulbs, screens, the
// ceiling lights, clips, sparks and the jet's line) bleed a soft glow. At low
// quality the scene is drawn straight to the view and none of this runs.
// Passes: the scene, bloom, then tone mapping and colour (OutputPass). The
// target is not multisampled: on a weak graphics chip that costs more than the
// bloom itself, and the kit's pixel ratio already sharpens a dense screen.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Kit } from '../platform/kit/types';

export interface Post {
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void;
  /** 0 to 1: an event that should glow harder for a moment. */
  flash(amount: number): void;
}

const STRENGTH = 0.5;
const RADIUS = 0.42;
const THRESHOLD = 0.9;

export function buildPost(kit: Kit): Post {
  const size = new THREE.Vector2();
  kit.renderer.getDrawingBufferSize(size);
  // A target of the drawing buffer's own size, so the composer works in real pixels.
  const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
    type: THREE.HalfFloatType,
    samples: 0,
  });
  const composer = new EffectComposer(kit.renderer, target);
  let pass: RenderPass | null = null;
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), STRENGTH, RADIUS, THRESHOLD);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let width = 0;
  let height = 0;
  let extra = 0;

  return {
    render(renderer, scene, camera) {
      if (kit.quality === 'low') {
        renderer.render(scene, camera);
        return;
      }
      if (!pass) {
        pass = new RenderPass(scene, camera);
        composer.insertPass(pass, 0);
      }
      // The kit may change the drawing buffer at any time (a turn, a quality change, a slow patch): follow it.
      renderer.getDrawingBufferSize(size);
      if (size.x !== width || size.y !== height) {
        width = size.x;
        height = size.y;
        composer.setSize(Math.max(1, width), Math.max(1, height));
      }
      extra *= 0.9;
      bloom.strength = STRENGTH + (kit.reducedMotion ? extra * 0.3 : extra);
      composer.render();
    },
    flash(amount) {
      extra = Math.max(extra, amount);
    },
  };
}
