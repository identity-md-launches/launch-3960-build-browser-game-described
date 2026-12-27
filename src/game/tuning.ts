// Every number that decides how Paper Jet plays. One world unit is one metre
// on the score, and the room is ten of them from carpet to ceiling.

export const CEILING = 10;

/** Forward speed at the start of a run, in metres a second. */
export const START_SPEED = 7;
/** How fast the speed grows with distance. It has no upper limit. */
const SPEED_GAIN = 0.24;

/** Vertical speed the jet settles at while climb is held, and while it is let go. */
export const CLIMB = 6.2;
export const DIVE = 7;
/** How quickly the jet reaches those speeds. Higher is snappier. */
export const RESPONSE = 5.5;
/** Extra rise in the middle of warm air: about enough to float with climb let go. */
export const WARM_LIFT = 7.6;

/** The opening glide: level flight until the first hold, or until this many seconds are up. */
export const GLIDE_SECONDS = 3;
export const START_HEIGHT = 5.4;
export const FIRST_GATE = 27;

export const CLIP_POINTS = 3;
export const CLIP_REACH = 0.62;

/** Seconds between the crash and the end screen, so the player sees what was hit. */
export const CRASH_SECONDS = 0.8;

export function speedAt(distance: number): number {
  return START_SPEED + SPEED_GAIN * Math.sqrt(Math.max(0, distance));
}

/** The run's progress: 0 at the start, closing on 1 as the speed rises, and never down. */
export function progressAt(distance: number): number {
  const gained = speedAt(distance) - START_SPEED;
  return gained / (gained + 6);
}

/** 0 at the start of a run, closing on 1: how tight the gaps are and how soon the next one comes. */
export function squeezeAt(distance: number): number {
  return 1 - Math.exp(-Math.max(0, distance) / 650);
}
