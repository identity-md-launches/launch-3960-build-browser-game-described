// Where the camera stands. It looks straight at the side of the room and
// slides along with the jet. The whole height of the room is always in view,
// fitted into the part of the screen the kit's own display leaves free: across
// a wide screen, or a band near the top of an upright phone.
import * as THREE from 'three';
import type { HudLayout } from '../platform/kit/types';
import { CEILING } from './tuning';

const FOV = 30;
/** The least of the room, in metres, that must fit across the view: time to see what is coming. */
const LEAST_WIDE = 12.4;
/** What the top speeds add to it: a narrow view steps back as the run speeds up, so there is still time. */
const MORE_WIDE = 5;

export interface Framing {
  /** Pixels to a metre at the depth the jet flies at. */
  scale: number;
  /** The screen height of the middle of the room. */
  middle: number;
  /** How far across the view the jet flies, 0 left to 1 right. */
  across: number;
}

export class SideCamera {
  readonly camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 160);
  private readonly now: Framing = { scale: 60, middle: 340, across: 0.24 };
  private shown = 60;
  private settled = false;
  private width = 1;
  private height = 1;
  private x = 0;
  private away = 20;

  /** How much of the room the view takes in at the jet's depth, in metres. */
  get wide(): number { return this.width / this.shown; }
  get tall(): number { return this.height / this.shown; }
  get distance(): number { return this.away; }

  /**
   * `menu` is true behind the title and the end screen, where a card covers the left of the view.
   * `rush` is 0 at the opening speed and rises with it. `kick`, 0 to 1, draws the view in for a moment.
   */
  follow(jetX: number, layout: HudLayout, menu: boolean, rush: number, shake: number, kick: number, dt: number): void {
    const want = this.wanted(layout, menu, rush);
    const turned = layout.width !== this.width || layout.height !== this.height;
    const k = this.settled && !turned ? 1 - Math.exp(-3.2 * dt) : 1;
    this.settled = true;
    this.width = layout.width;
    this.height = layout.height;
    this.now.scale += (want.scale - this.now.scale) * k;
    this.now.middle += (want.middle - this.now.middle) * k;
    this.now.across += (want.across - this.now.across) * k;
    const { middle, across } = this.now;
    const scale = this.now.scale * (1 + kick * 0.03);
    this.shown = scale;
    this.away = this.height / scale / 2 / Math.tan((FOV * Math.PI) / 360);
    this.x = jetX + ((0.5 - across) * this.width) / scale;
    const y = CEILING / 2 + (middle - this.height / 2) / scale;
    this.camera.position.set(this.x + (Math.random() - 0.5) * shake, y + (Math.random() - 0.5) * shake, this.away);
  }

  /** A point of the room at the jet's depth, in pixels of the view. */
  toScreen(x: number, y: number): { x: number; y: number } {
    return { x: this.width / 2 + (x - this.x) * this.shown, y: this.now.middle - (y - CEILING / 2) * this.shown };
  }

  private wanted(layout: HudLayout, menu: boolean, rush: number): Framing {
    const { width, height, inset, counters, pause, actions, say, objective } = layout;
    const under = objective ? objective.bottom + 6 : 0;
    const upright = layout.shape === 'upright';
    let high = Math.max(inset.top + 10, under);
    let low = height - inset.bottom - 66;
    if (upright) {
      high = Math.max(inset.top + 56, under, pause ? pause.bottom + 8 : 0);
      low = Math.min(height * 0.72, say ? say.top : height, actions ? actions.top : height) - 8;
    } else if (layout.shape === 'short') {
      high = Math.max(inset.top + 44, under, counters ? counters.bottom + 4 : 0, pause ? pause.bottom + 4 : 0);
      low = height - inset.bottom - 10;
    } else if (counters && counters.top > height / 2) {
      low = counters.top - 6;
    }
    const scale = Math.max(4, Math.min((low - high) / (CEILING + 0.3), width / (LEAST_WIDE + MORE_WIDE * Math.min(1, rush))));
    if (menu && upright) return { scale, middle: Math.max(height * 0.1, inset.top + 60) + scale * 1.4, across: 0.42 };
    return { scale, middle: (high + low) / 2, across: menu ? 0.74 : upright ? 0.2 : 0.24 };
  }
}
