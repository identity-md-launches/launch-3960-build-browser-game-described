// How the jet flies. One input: hold to climb, let go to dive. No drawing here.
import { CLIMB, DIVE, RESPONSE, START_HEIGHT, START_SPEED } from './tuning';

export interface Flight {
  x: number;
  y: number;
  vy: number;
  /** Nose up is positive, in radians. */
  pitch: number;
  /** Level flight at the start of a run, before the player takes over. */
  gliding: boolean;
}

export interface Spot { readonly along: number; readonly up: number; readonly radius: number }

/** The parts of the jet that count as touching something. A little inside the paper you can see. */
export const HULL: readonly Spot[] = [
  { along: 0.58, up: 0, radius: 0.1 },
  { along: 0.1, up: 0, radius: 0.17 },
  { along: -0.42, up: 0, radius: 0.17 },
];

export function newFlight(): Flight {
  return { x: 0, y: START_HEIGHT, vy: 0, pitch: 0, gliding: true };
}

/** `lift` is what the air adds: up over heat, down under a vent. `speed` is the run's forward speed. */
export function stepFlight(f: Flight, climbing: boolean, lift: number, speed: number, dt: number): void {
  // The controls quicken a little with the speed, so the jet still turns when it is going fast.
  const quick = Math.pow(speed / START_SPEED, 0.4);
  const target = f.gliding ? 0 : ((climbing ? CLIMB : -DIVE) + lift) * quick;
  f.vy += (target - f.vy) * (1 - Math.exp(-RESPONSE * quick * dt));
  f.y += f.vy * dt;
  // A climb costs a little ground speed and a dive gives it back.
  f.x += speed * (1 - 0.05 * Math.max(-1, Math.min(1, f.vy / CLIMB))) * dt;
  const lean = Math.atan2(f.vy, speed) * 1.05;
  f.pitch += (lean - f.pitch) * (1 - Math.exp(-16 * dt));
}
