// The office, laid out ahead of the jet as it flies: what stands where, what
// it touches, where the warm air rises and where the paper clips hang.
// Numbers only, no drawing, so a run can be reasoned about on its own.
//
// Each gate has a clear way through, and the next gate's way through is never
// further up or down than the jet can fly in the time between the two.
import { HULL, type Flight } from './flight';
import { CEILING, CLIMB, CLIP_REACH, FIRST_GATE, START_HEIGHT, WARM_LIFT, speedAt, squeezeAt } from './tuning';

export type PieceKind = 'cabinet' | 'lamp' | 'fan' | 'laptop' | 'radiator';
export type Hit = PieceKind | 'desk' | 'floor' | 'ceiling';

export interface Block { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number; readonly hit: Hit }

export interface Piece {
  readonly kind: PieceKind;
  readonly x: number;
  /** The top of a thing that stands on the floor, or the blades' height for a fan. */
  readonly height: number;
  readonly blocks: readonly Block[];
}

export interface WarmAir { readonly x: number; readonly half: number; readonly base: number; readonly reach: number }

export interface Clip { readonly x: number; readonly y: number; taken: boolean }

interface Way { readonly x: number; readonly y: number }

export const DRAWER = 1.1;
export const DESK_TOP = 2;
export const FAN_RADIUS = 1.45;
export const RADIATOR_TOP = 1.3;
export const LAPTOP_TOP = 2.68;

function randomFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class Course {
  readonly pieces: Piece[] = [];
  readonly warm: WarmAir[] = [];
  readonly clips: Clip[] = [];
  private readonly ways: Way[] = [{ x: 0, y: START_HEIGHT }, { x: FIRST_GATE - 14, y: START_HEIGHT }];
  private readonly random: () => number;
  private gates = 0;

  constructor(seed: number) {
    this.random = randomFrom(seed);
  }

  /** Lays the office out as far as `toX`, and clears away what is behind `fromX`. */
  extend(fromX: number, toX: number): void {
    while (this.ways[this.ways.length - 1].x < toX) this.addGate();
    while (this.pieces.length > 0 && this.pieces[0].x < fromX) this.pieces.shift();
    while (this.warm.length > 0 && this.warm[0].x < fromX) this.warm.shift();
    while (this.clips.length > 0 && this.clips[0].x < fromX) this.clips.shift();
    while (this.ways.length > 2 && this.ways[1].x < fromX) this.ways.shift();
  }

  /** The height of the clear way through at x. */
  wayAt(x: number): number {
    for (let i = 1; i < this.ways.length; i += 1) {
      const b = this.ways[i];
      if (x > b.x) continue;
      const a = this.ways[i - 1];
      return a.y + (b.y - a.y) * ease(clamp((x - a.x) / Math.max(0.01, b.x - a.x), 0, 1));
    }
    return this.ways[this.ways.length - 1].y;
  }

  /** How strongly warm air lifts at a point, in metres a second. */
  liftAt(x: number, y: number): number {
    let lift = 0;
    for (const w of this.warm) {
      const across = Math.abs(x - w.x) / w.half;
      const up = (y - w.base) / w.reach;
      if (across >= 1 || up < 0 || up >= 1) continue;
      lift = Math.max(lift, WARM_LIFT * Math.min(1, (1 - across) * 3) * Math.min(1, (1 - up) * 2.5));
    }
    return lift;
  }

  /** What the jet is touching, or null. */
  touching(f: Flight): Hit | null {
    const c = Math.cos(f.pitch);
    const s = Math.sin(f.pitch);
    for (const spot of HULL) {
      const x = f.x + spot.along * c - spot.up * s;
      const y = f.y + spot.along * s + spot.up * c;
      if (y - spot.radius <= 0) return 'floor';
      if (y + spot.radius >= CEILING) return 'ceiling';
      for (const piece of this.pieces) {
        if (piece.x - x > 4) break;
        for (const b of piece.blocks) {
          const dx = x - clamp(x, b.x0, b.x1);
          const dy = y - clamp(y, b.y0, b.y1);
          if (dx * dx + dy * dy < spot.radius * spot.radius) return b.hit;
        }
      }
    }
    return null;
  }

  /** The top of whatever is under a point: the floor, or the thing standing there. */
  restUnder(x: number, y: number): number {
    let rest = 0;
    for (const piece of this.pieces) for (const b of piece.blocks) if (x > b.x0 && x < b.x1 && b.y1 <= y + 0.3) rest = Math.max(rest, b.y1);
    return rest;
  }

  /** The first clip within reach of the jet, taken off the course. */
  takeClip(f: Flight): Clip | null {
    for (const clip of this.clips) {
      if (clip.x - f.x > 2) break;
      if (clip.taken || Math.hypot(clip.x - f.x, clip.y - f.y) > CLIP_REACH) continue;
      clip.taken = true;
      return clip;
    }
    return null;
  }

  private between(low: number, high: number): number {
    return low + (high - low) * this.random();
  }

  private addGate(): void {
    const last = this.ways[this.ways.length - 1];
    const first = this.gates === 0;
    const squeeze = squeezeAt(last.x);
    const seconds = 1.8 - 0.6 * squeeze;
    const x = first ? FIRST_GATE : last.x + speedAt(last.x) * seconds * this.between(0.95, 1.12);
    const gap = 4.5 - 1.8 * squeeze;
    const room = CLIMB * (seconds - 0.3) * 0.72;

    // Somewhere new, but within reach: a gate straight ahead of the last asks nothing of the player.
    const lowest = DRAWER * 2 + gap / 2;
    const highest = CEILING - 0.9 - gap / 2;
    const step = this.between(1.4, Math.max(1.6, room));
    let y = last.y + (this.random() < 0.5 ? -step : step);
    if (y < lowest || y > highest) y = last.y + (last.y - y);
    y = clamp(y, lowest, highest);

    const roll = first ? 0 : this.random();
    if (roll < 0.36) {
      // A stack of filing cabinets under a fan.
      const drawers = clamp(Math.round((y - gap / 2) / DRAWER), 1, 6);
      y = drawers * DRAWER + gap / 2;
      this.addCabinet(x, drawers);
      this.addFan(x + this.between(-0.5, 0.5), y + gap / 2);
    } else if (roll < 0.68) {
      // A desk lamp under a fan.
      const head = clamp(y - gap / 2, DESK_TOP + 1.2, 5.6);
      y = head + gap / 2;
      this.addLamp(x, head);
      if (y + gap / 2 < CEILING - 0.6) this.addFan(x + this.between(-0.4, 0.8), y + gap / 2);
    } else if (roll < 0.85) {
      // Cabinets stacked high, with nothing above them.
      const drawers = clamp(Math.round((y - 1.5) / DRAWER), 2, 6);
      y = Math.min(CEILING - 1.4, drawers * DRAWER + 1.6);
      this.addCabinet(x, drawers);
      if (squeeze > 0.3 && this.random() < 0.6) this.addCabinet(x + 1.62, Math.max(1, drawers - 1));
    } else {
      // A fan hung low, with nothing under it.
      const under = clamp(y + 1.5, 3.4, 5.6);
      y = under - 1.6;
      this.addFan(x, under);
    }
    y = clamp(y, 1.4, CEILING - 1.2);

    this.ways.push({ x, y });
    this.addWarmAir(last, { x, y }, squeeze);
    this.addClips(last, { x, y }, gap);
    this.pieces.sort((a, b) => a.x - b.x);
    this.gates += 1;
  }

  /** A radiator or a laptop between two gates, and the warm air above it. */
  private addWarmAir(from: Way, to: Way, squeeze: number): void {
    const x = from.x + (to.x - from.x) * 0.5;
    if (to.x - from.x < 9) return;
    const rising = to.y > from.y + 0.8;
    // Early on it only ever helps. Later it also rises where the way through goes down.
    if (this.gates > 1 && this.random() > (rising ? 0.85 : squeeze * 0.6)) return;
    if (!rising && this.gates > 0 && squeeze < 0.15) return;
    const way = this.wayAt(x);
    if (way > LAPTOP_TOP + 1.3 && this.random() < 0.55) {
      this.pieces.push({
        kind: 'laptop', x, height: LAPTOP_TOP,
        blocks: [
          { x0: x - 1.4, x1: x + 1.4, y0: 0, y1: DESK_TOP, hit: 'desk' },
          { x0: x - 0.5, x1: x + 0.5, y0: DESK_TOP, y1: LAPTOP_TOP, hit: 'laptop' },
        ],
      });
      this.warm.push({ x, half: 1.45, base: DESK_TOP, reach: 6.6 });
    } else if (way > RADIATOR_TOP + 1.1) {
      this.pieces.push({ kind: 'radiator', x, height: RADIATOR_TOP, blocks: [{ x0: x - 1.3, x1: x + 1.3, y0: 0, y1: RADIATOR_TOP, hit: 'radiator' }] });
      this.warm.push({ x, half: 1.7, base: RADIATOR_TOP, reach: 7.2 });
    }
  }

  /** A line of clips along the clear way, and sometimes one hung close to an edge. */
  private addClips(from: Way, to: Way, gap: number): void {
    const found: Clip[] = [];
    const spacing = 1.25;
    if (this.gates < 2 || this.random() < 0.55) {
      const count = Math.min(5, Math.floor((to.x - from.x - 5) / spacing));
      const start = (from.x + to.x) / 2 - ((count - 1) * spacing) / 2;
      for (let i = 0; i < count; i += 1) {
        const x = start + i * spacing;
        found.push({ x, y: this.wayAt(x), taken: false });
      }
    }
    if (this.random() < 0.5) {
      const near = Math.max(0.5, gap / 2 - 0.85);
      found.push({ x: to.x, y: to.y + (this.random() < 0.5 ? -near : near), taken: false });
    }
    for (const clip of found) {
      const clear = clip.y > 0.7 && clip.y < CEILING - 0.7 && !this.pieces.some((p) => p.blocks.some((b) => clip.x > b.x0 - 0.45 && clip.x < b.x1 + 0.45 && clip.y > b.y0 - 0.45 && clip.y < b.y1 + 0.45));
      if (clear) this.clips.push(clip);
    }
    this.clips.sort((a, b) => a.x - b.x);
  }

  private addCabinet(x: number, drawers: number): void {
    const height = drawers * DRAWER;
    this.pieces.push({ kind: 'cabinet', x, height, blocks: [{ x0: x - 0.75, x1: x + 0.75, y0: 0, y1: height, hit: 'cabinet' }] });
  }

  private addLamp(x: number, height: number): void {
    this.pieces.push({
      kind: 'lamp', x, height,
      blocks: [
        { x0: x - 1.4, x1: x + 1.4, y0: 0, y1: DESK_TOP, hit: 'desk' },
        { x0: x + 0.42, x1: x + 0.56, y0: DESK_TOP, y1: height - 0.1, hit: 'lamp' },
        { x0: x - 0.52, x1: x + 0.5, y0: height - 0.62, y1: height - 0.04, hit: 'lamp' },
      ],
    });
  }

  /** `under` is the lowest point of the fan. */
  private addFan(x: number, under: number): void {
    const blades = under + 0.28;
    this.pieces.push({
      kind: 'fan', x, height: blades,
      blocks: [
        { x0: x - FAN_RADIUS, x1: x + FAN_RADIUS, y0: blades - 0.08, y1: blades + 0.08, hit: 'fan' },
        { x0: x - 0.3, x1: x + 0.3, y0: under, y1: blades + 0.36, hit: 'fan' },
        { x0: x - 0.06, x1: x + 0.06, y0: blades, y1: CEILING, hit: 'fan' },
      ],
    });
  }
}
