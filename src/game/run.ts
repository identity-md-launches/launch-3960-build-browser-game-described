// One run, from the launch to the crash: the rules, the score and what the
// player is told. The jet's flying is in flight.ts, what stands in its way in
// course.ts, and how it all looks and sounds in the files beside them.
import * as THREE from 'three';
import type { Game, InputState, Kit } from '../platform/kit/types';
import { createSound } from './audio';
import { Course, type Hit } from './course';
import { newFlight, stepFlight, type Flight } from './flight';
import { SideCamera } from './framing';
import { buildJet } from './jet';
import { buildOffice } from './office';
import { Overlay } from './overlay';
import { buildProps } from './props';
import { CEILING, CLIMB, CLIP_POINTS, CRASH_SECONDS, GLIDE_SECONDS, progressAt, speedAt, START_SPEED, WARM_LIFT } from './tuning';

/** passing: behind the title, the jet flies itself. */
type Mode = 'passing' | 'flying' | 'crashing' | 'down';

const STEP = 1 / 120;

const ENDINGS: Record<Hit, { title: string; what: string }> = {
  cabinet: { title: 'Filed away', what: 'You hit a filing cabinet' },
  lamp: { title: 'Lights out', what: 'You hit a desk lamp' },
  fan: { title: 'Fanned out', what: 'You flew into a ceiling fan' },
  laptop: { title: 'Screen time', what: 'You hit a laptop' },
  radiator: { title: 'Too close to the heat', what: 'You hit a radiator' },
  desk: { title: 'Back on the desk', what: 'You hit a desk' },
  floor: { title: 'Grounded', what: 'You dived into the carpet' },
  ceiling: { title: 'Hit the ceiling', what: 'You climbed into the ceiling tiles' },
};

const HOW: Record<InputState['device'], string> = {
  keyboard: 'Hold Space or the mouse button to climb. Let go to dive.',
  touch: 'Hold the Climb button to climb. Let go to dive.',
  gamepad: 'Hold A or the right trigger to climb. Let go to dive.',
};

function saved(kit: Kit, key: string): number {
  const value = kit.store.get(key);
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** Climb is one action, on whatever is nearest: the Climb button, Space or A, or up on a stick or the arrow keys. */
function wantsClimb(input: InputState): boolean {
  return input.held('primary') || input.held('jump') || input.move.y > 0.35;
}

export function setupRun(kit: Kit): Game {
  const scene = new THREE.Scene();
  const view = new SideCamera();
  const office = buildOffice(kit, scene);
  const props = buildProps(kit, scene);
  const jet = buildJet(kit, scene);
  const sound = createSound(kit);
  const overlay = new Overlay(kit.hud.canvas);

  let mode: Mode = 'passing';
  let course = new Course(1);
  let flight: Flight = newFlight();
  let clock = 0;
  let seconds = 0;
  let spare = 0;
  let climbing = false;
  let clips = 0;
  let inRow = 0;
  let lastClipX = 0;
  let distance = 0;
  let hit: Hit = 'floor';
  let crashAge = 0;
  let fallX = 0;
  let crumple = 0;
  let bestScore = 0;
  let farthest = 0;
  let passedBest = false;
  let told = false;

  const score = (): number => Math.floor(distance) + clips * CLIP_POINTS;

  const lay = (): void => {
    // Far enough ahead for the widest view, and kept until it is out of sight behind.
    course.extend(flight.x - view.wide - 6, flight.x + view.wide * 1.3 + 12);
    props.sync(course);
  };

  const restart = (next: Mode): void => {
    mode = next;
    course = new Course(Math.floor(Math.random() * 0xffffffff));
    flight = newFlight();
    seconds = 0;
    spare = 0;
    climbing = false;
    clips = 0;
    inRow = 0;
    lastClipX = 0;
    distance = 0;
    crumple = 0;
    passedBest = false;
    jet.reset(flight.x, flight.y);
    lay();
  };

  const draw = (dt: number, menu: boolean): void => {
    clock += dt;
    const layout = kit.hud.layout();
    const shaking = mode === 'crashing' && !kit.reducedMotion ? Math.max(0, 0.35 - crashAge) * 0.9 : 0;
    view.follow(flight.x, layout, menu, shaking, dt);
    office.update(view.camera.position.x, view.camera.position.y, view.wide, view.tall, view.distance);
    props.update(clock);
    jet.update(dt, clock, { x: flight.x, y: flight.y, pitch: flight.pitch, effort: Math.max(-1, Math.min(1, flight.vy / CLIMB)), crumple });

    let fan = 0;
    for (const p of course.pieces) if (p.kind === 'fan') fan = Math.max(fan, 1 - Math.hypot(p.x - flight.x, p.height - flight.y) / 5);
    const flying = mode === 'flying';
    sound.update(dt, {
      rush: (speedAt(distance) - START_SPEED) / 8,
      climbing: flying && climbing,
      warm: flying ? Math.min(1, course.liftAt(flight.x, flight.y) / WARM_LIFT) : 0,
      fan: flying ? fan : 0,
      flying,
    });
  };

  const readouts = (dt: number): void => {
    const hud = kit.hud;
    hud.counter('clips', 'Clips', String(clips));
    hud.counter('speed', 'Speed', `${speedAt(distance).toFixed(1)} m/s`);
    hud.counter('best', 'Best', String(Math.max(bestScore, score())));
    hud.counter('score', 'Score', String(score()));
    overlay.draw(dt, hud.layout(), view, flight.x, flight.y, farthest >= 40 ? farthest : 0, kit.reducedMotion);
  };

  const crash = (what: Hit): void => {
    mode = 'crashing';
    hit = what;
    crashAge = 0;
    fallX = -1.6;
    flight.vy = what === 'floor' ? 1.5 : Math.min(1.5, flight.vy * 0.2);
    sound.crash();
    jet.burst(flight.x + 0.4, flight.y);
    kit.store.set('best', Math.max(bestScore, score()));
    kit.store.set('farthest', Math.max(farthest, Math.floor(distance)));
  };

  /** The jet crumples and drops onto whatever is under it. */
  const fall = (dt: number): void => {
    crashAge += dt;
    crumple = Math.min(1, crumple + dt * 5);
    fallX *= Math.exp(-2.5 * dt);
    flight.x += fallX * dt;
    flight.vy -= 20 * dt;
    flight.y = Math.min(CEILING - 0.3, flight.y + flight.vy * dt);
    const rest = course.restUnder(flight.x, flight.y) + 0.18;
    if (flight.y <= rest) {
      flight.y = rest;
      flight.vy = 0;
      fallX = 0;
    } else flight.pitch -= dt * 5;
  };

  const collect = (): void => {
    for (let clip = course.takeClip(flight); clip; clip = course.takeClip(flight)) {
      clips += 1;
      inRow = clip.x - lastClipX < 4 ? inRow + 1 : 0;
      lastClipX = clip.x;
      sound.clip(inRow);
      overlay.gain(CLIP_POINTS);
    }
    if (!passedBest && bestScore > 0 && score() > bestScore) {
      passedBest = true;
      sound.best();
      kit.hud.say('New best score', 2);
    }
  };

  const finish = (): void => {
    mode = 'down';
    overlay.clear();
    const ending = ENDINGS[hit];
    kit.end({
      won: false,
      title: ending.title,
      reason: `${ending.what} after ${Math.floor(distance)} m.`,
      results: [
        { label: 'Distance', value: `${Math.floor(distance)} m` },
        { label: 'Paper clips', value: `${clips} (+${clips * CLIP_POINTS})` },
        { label: 'Top speed', value: `${speedAt(distance).toFixed(1)} m/s` },
        { label: 'Time', value: `${seconds.toFixed(1)} s` },
      ],
    });
  };

  restart('passing');

  return {
    scene,
    camera: view.camera,
    start() {
      bestScore = saved(kit, 'best');
      farthest = saved(kit, 'farthest');
      overlay.clear();
      restart('flying');
      told = false;
      sound.launch();
    },
    update(dt, input) {
      if (!told) {
        told = true;
        kit.hud.say(HOW[input.device], 5);
      }
      if (mode === 'flying') {
        seconds += dt;
        climbing = wantsClimb(input);
        if (climbing || seconds > GLIDE_SECONDS) flight.gliding = false;
        // Small fixed steps, so nothing is flown through at any speed or frame rate.
        spare += dt;
        while (spare >= STEP && mode === 'flying') {
          spare -= STEP;
          stepFlight(flight, climbing, course.liftAt(flight.x, flight.y), STEP);
          distance = Math.max(distance, flight.x);
          collect();
          const touched = course.touching(flight);
          if (touched) crash(touched);
        }
        lay();
      } else fall(dt);
      draw(dt, false);
      readouts(dt);
      if (mode === 'crashing' && crashAge >= CRASH_SECONDS) finish();
    },
    idle(dt) {
      // Back at the title from the pause menu: that run is over.
      if (mode === 'flying' || mode === 'crashing') {
        overlay.clear();
        restart('passing');
      }
      if (mode === 'passing') {
        const before = flight.y;
        flight.x += 5.5 * dt;
        flight.y = course.wayAt(flight.x);
        flight.vy = dt > 0 ? (flight.y - before) / dt : 0;
        flight.pitch = Math.atan2(flight.vy, 5.5);
        while (course.takeClip(flight)) { /* the jet sweeps up as it passes */ }
        lay();
      } else fall(dt);
      draw(dt, true);
    },
    snapshot() {
      const alive = mode !== 'crashing' && mode !== 'down';
      return {
        score: mode === 'passing' ? 0 : score(),
        progress: mode === 'passing' ? 0 : progressAt(distance),
        health: alive ? 1 : 0,
        stats: {
          lives: alive ? 1 : 0,
          speed: Number(speedAt(distance).toFixed(2)),
          distance: Math.floor(distance),
          height: Number(flight.y.toFixed(2)),
          clips,
          clipPoints: CLIP_POINTS,
          climbing: climbing ? 1 : 0,
        },
      };
    },
  };
}
