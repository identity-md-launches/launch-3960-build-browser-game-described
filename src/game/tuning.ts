// Every number that decides how Paper Jet plays. One world unit is one metre
// on the score, and the room is ten of them from carpet to ceiling.

export const CEILING = 10;

/** Forward speed of speed 1, in metres a second. */
export const START_SPEED = 7;
/** What each speed step adds. There is always another step. */
const STEP_GAIN = 0.55;
/** How long a step lasts, in seconds of flying. */
const STEP_SECONDS = 10;
/** Metres over which a step comes in, so it is felt and not a jolt. */
const STEP_RAMP = 10;

/** Vertical speed the jet settles at while climb is held, and while it is let go. */
export const CLIMB = 6.2;
export const DIVE = 7;
/** How quickly the jet reaches those speeds. Higher is snappier. */
export const RESPONSE = 5.5;
/** Extra rise in the middle of warm air: about enough to float with climb let go. */
export const WARM_LIFT = 7.6;
/** Push down under a cold vent: climbing still gains height there, slowly. */
export const COLD_PUSH = -3.8;

/** The opening glide: level flight until the first hold, or until this many seconds are up. */
export const GLIDE_SECONDS = 2.5;
export const START_HEIGHT = 5.4;
export const FIRST_GATE = 25;

export const CLIP_POINTS = 3;
export const CLIP_REACH = 0.62;

/** Passing a thing with less than this between it and the paper is a close call. */
export const CLOSE = 0.7;
export const CLOSE_POINTS = 5;
/** Seconds a multiplier holds before it drops by one, and what a paper clip adds back. */
export const STREAK_SECONDS = 7;
export const CLIP_SECONDS = 1;

/** The speeds at which each new thing joins the course. */
export const BALLS_FROM = 2;
export const VENTS_FROM = 4;

/** Seconds between the crash and the end screen, so the player sees what was hit. */
export const CRASH_SECONDS = 0.8;
/** The part of them the picture holds still for. */
export const HIT_STOP = 0.07;

/** A difficulty is where on the one ladder of speeds a run starts, and how far its multiplier can go. */
export interface Rules { readonly startAt: number; readonly most: number }

const CALM: Rules = { startAt: 1, most: 5 };
const RULES = new Map<string, Rules>([
  ['calm', CALM],
  ['fast', { startAt: 4, most: 7 }],
  ['wild', { startAt: 8, most: 10 }],
]);

export function rulesFor(difficulty: string | undefined): Rules {
  return RULES.get(difficulty ?? '') ?? CALM;
}

const speedOf = (step: number): number => START_SPEED + STEP_GAIN * (step - 1);

/** The ladder of speeds along one run. Everything about it follows from the distance flown. */
export class Pace {
  constructor(private readonly startAt: number) {}

  /** How far into the run a step begins, in metres. */
  begins(step: number): number {
    const n = Math.max(0, step - this.startAt);
    return STEP_SECONDS * (n * speedOf(this.startAt) + (STEP_GAIN * n * (n - 1)) / 2);
  }

  /** Steps climbed since the start of the run, as a number that only ever grows. */
  private climbed(distance: number): number {
    const a = STEP_GAIN / 2;
    const b = speedOf(this.startAt) - a;
    return (Math.sqrt(b * b + (4 * a * Math.max(0, distance)) / STEP_SECONDS) - b) / (2 * a);
  }

  stepAt(distance: number): number {
    return this.startAt + Math.floor(this.climbed(distance) + 1e-9);
  }

  /** Forward speed in metres a second. It has no upper limit. */
  speedAt(distance: number): number {
    const step = this.stepAt(distance);
    const now = speedOf(step);
    if (step === this.startAt) return now;
    return now - STEP_GAIN * (1 - Math.min(1, (distance - this.begins(step)) / STEP_RAMP));
  }

  /** The run's progress: 0 at the start, closing on 1 as the speed rises, and never down. */
  progressAt(distance: number): number {
    const n = this.climbed(distance);
    return n / (n + 9);
  }

  /** 0 at speed 1, closing on 1: how tight the gaps are and how soon the next one comes. */
  squeezeAt(distance: number): number {
    return 1 - Math.exp(-(this.startAt - 1 + this.climbed(distance)) / 17);
  }

  /** 1 at speed 1 and soon gone: the room a new player is given to find the feel of it. */
  welcomeAt(distance: number): number {
    return Math.exp(-(this.startAt - 1 + this.climbed(distance)) / 1.6);
  }
}
