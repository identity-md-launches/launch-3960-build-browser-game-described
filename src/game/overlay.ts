// What the game draws over the view: points as they are won, the multiplier
// riding with the jet, and a line at the farthest the player has flown. All of
// it stays in the part of the view the kit's own display leaves free.
import type { HudLayout } from '../platform/kit/types';
import type { SideCamera } from './framing';
import { CEILING } from './tuning';

/** Seconds the points stay up after the last ones won. */
const SHOWN = 0.75;
const FONT = "'Rubik', ui-sans-serif, system-ui, sans-serif";
const INK = '#fffaf0';
const STREAK = '#ffb27f';
const SIZE = { small: 15, large: 22 } as const;

export interface OverlayState {
  readonly jetX: number;
  readonly jetY: number;
  /** A distance to mark, or 0 for none. */
  readonly farthest: number;
  /** The multiplier, and what is left of its hold from 1 to 0. */
  readonly times: number;
  readonly hold: number;
  readonly calm: boolean;
}

export class Overlay {
  private gained = 0;
  private gainAge = 9;
  private close = false;
  private raisedAge = 9;
  private readonly ctx: CanvasRenderingContext2D | null;
  private drawn = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
  }

  /** Points just won, shown over the jet. Those won close together add up in one figure. */
  gain(points: number, close: boolean): void {
    const fresh = this.gainAge >= SHOWN;
    this.gained = fresh ? points : this.gained + points;
    this.close = close || (!fresh && this.close);
    this.gainAge = 0;
    if (close) this.raisedAge = 0;
  }

  clear(): void {
    this.gainAge = 9;
    this.raisedAge = 9;
    if (this.drawn) this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawn = false;
  }

  draw(dt: number, layout: HudLayout, view: SideCamera, s: OverlayState): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.drawn) ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawn = false;
    this.gainAge += dt;
    this.raisedAge += dt;
    const gaining = this.gainAge < SHOWN;

    const mark = view.toScreen(s.farthest, CEILING);
    const marked = s.farthest > 0 && mark.x > -140 && mark.x < layout.width + 80;
    if (!marked && !gaining && s.times < 2) return;
    this.drawn = true;
    const { free } = layout;
    ctx.save();
    ctx.beginPath();
    ctx.rect(free.left, free.top, free.right - free.left, free.bottom - free.top);
    ctx.clip();
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const jet = view.toScreen(s.jetX, s.jetY);
    let labelRight = -1;
    if (marked) {
      const foot = view.toScreen(s.farthest, 0);
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(mark.x, mark.y);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.setLineDash([]);
      labelRight = mark.x + 8 + this.label(ctx, `Farthest ${Math.floor(s.farthest)} m`, mark.x + 8, Math.max(mark.y, free.top) + 18, SIZE.small, 'left', 1, INK);
    }
    // The multiplier hangs under the jet, or over it near the bottom of the view.
    const below = jet.y + 62 < free.bottom;
    if (s.times > 1) {
      const pop = s.calm ? 0 : Math.max(0, 1 - this.raisedAge * 5);
      const x = Math.max(free.left + 26, jet.x);
      const y = below ? jet.y + 36 : jet.y - 44;
      this.label(ctx, `x${s.times}`, x, y, SIZE.large + pop * 12, 'center', 1, STREAK);
      ctx.fillStyle = 'rgba(20, 26, 44, 0.9)';
      ctx.fillRect(x - 19, y + 13, 38, 7);
      ctx.fillStyle = STREAK;
      ctx.fillRect(x - 17, y + 15, 34 * s.hold, 3);
    }
    if (gaining) {
      const hop = s.calm ? 0 : 8 * Math.max(0, 1 - this.gainAge * 8);
      const text = this.close ? `Close +${this.gained}` : `+${this.gained}`;
      const clear = s.times > 1 && !below ? 72 : 40;
      // Clear of the farthest line's own label, which hangs from the ceiling.
      const crowded = labelRight > jet.x - 60 && mark.x < jet.x + 60;
      const y = Math.max(free.top + (crowded ? 42 : 14), jet.y - clear - hop);
      this.label(ctx, text, Math.max(free.left + 58, jet.x), y, SIZE.large, 'center', Math.min(1, (SHOWN - this.gainAge) * 5), this.close ? STREAK : INK);
    }
    ctx.restore();
  }

  /** Returns how wide the text came out. */
  private label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign, alpha: number, color: string): number {
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.strokeStyle = 'rgba(20, 26, 44, 0.9)';
    ctx.lineWidth = 5;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
    return ctx.measureText(text).width;
  }
}
