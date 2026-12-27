// The risk that pays. A close call raises the multiplier, paper clips keep it
// up, and left alone it drops one step at a time. Every metre, clip and close
// call is worth the multiplier.
import { CLIP_SECONDS, STREAK_SECONDS } from './tuning';

export class Streak {
  times = 1;
  /** The highest multiplier of the run, and how many close calls it took. */
  peak = 1;
  calls = 0;
  private left = 0;

  constructor(readonly most: number) {}

  /** What is left of the hold, 1 just after a close call to 0. */
  get hold(): number { return this.times > 1 ? this.left / STREAK_SECONDS : 0; }

  /** A close call. True if the multiplier went up, false if it was already as high as it goes. */
  raise(): boolean {
    const before = this.times;
    this.calls += 1;
    this.times = Math.min(this.most, this.times + 1);
    this.peak = Math.max(this.peak, this.times);
    this.left = STREAK_SECONDS;
    return this.times > before;
  }

  /** A paper clip. */
  feed(): void {
    if (this.times > 1) this.left = Math.min(STREAK_SECONDS, this.left + CLIP_SECONDS);
  }

  /** True on the step the multiplier drops. */
  step(dt: number): boolean {
    if (this.times === 1) return false;
    this.left -= dt;
    if (this.left > 0) return false;
    this.times -= 1;
    this.left = this.times > 1 ? STREAK_SECONDS : 0;
    return true;
  }
}
