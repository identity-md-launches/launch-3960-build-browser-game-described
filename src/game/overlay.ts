// What the game draws over the view: the points a clip gave, and a line at the
// farthest the player has flown. Both are kept to the part of the view the
// kit's own display leaves free.
import type { HudLayout } from '../platform/kit/types';
import type { SideCamera } from './framing';
import { CEILING } from './tuning';

/** Seconds the points stay up after the last clip. */
const SHOWN = 0.6;
const FONT = "'Rubik', ui-sans-serif, system-ui, sans-serif";

export class Overlay {
  private gained = 0;
  private gainAge = 9;
  private readonly ctx: CanvasRenderingContext2D | null;
  private drawn = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
  }

  /** Points just won, shown over the jet. Clips caught close together add up in one figure. */
  gain(points: number): void {
    this.gained = this.gainAge < SHOWN ? this.gained + points : points;
    this.gainAge = 0;
  }

  clear(): void {
    this.gainAge = 9;
    if (this.drawn) this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawn = false;
  }

  /** `farthest` is a distance to mark, or 0 for none. */
  draw(dt: number, layout: HudLayout, view: SideCamera, jetX: number, jetY: number, farthest: number, reducedMotion: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.drawn) ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawn = false;
    this.gainAge += dt;
    const gaining = this.gainAge < SHOWN;

    const mark = view.toScreen(farthest, CEILING);
    const marked = farthest > 0 && mark.x > -80 && mark.x < layout.width + 80;
    if (!marked && !gaining) return;
    this.drawn = true;
    const { free } = layout;
    ctx.save();
    ctx.beginPath();
    ctx.rect(free.left, free.top, free.right - free.left, free.bottom - free.top);
    ctx.clip();
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (marked) {
      const foot = view.toScreen(farthest, 0);
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(mark.x, mark.y);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.setLineDash([]);
      this.label(ctx, `Farthest ${Math.floor(farthest)} m`, mark.x + 8, Math.max(mark.y, free.top) + 18, 15, 'left', 1);
    }
    if (gaining) {
      const s = view.toScreen(jetX, jetY);
      const hop = reducedMotion ? 0 : 8 * Math.max(0, 1 - this.gainAge * 8);
      this.label(ctx, `+${this.gained}`, s.x, Math.max(free.top + 14, s.y - 40 - hop), 20, 'center', Math.min(1, (SHOWN - this.gainAge) * 5));
    }
    ctx.restore();
  }

  private label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign, alpha: number): void {
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.strokeStyle = 'rgba(20, 26, 44, 0.9)';
    ctx.lineWidth = 5;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fffaf0';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }
}
