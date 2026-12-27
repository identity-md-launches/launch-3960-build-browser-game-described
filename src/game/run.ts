// One run, from the launch to the crash: the rules, the score and what the
// player is told. The jet's flying is in flight.ts, what stands in its way in
// course.ts, the multiplier in streak.ts, and how it all looks and sounds in
// the files beside them.
import * as THREE from 'three';
import type { Game, InputState, Kit } from '../platform/kit/types';
import { createSound } from './audio';
import { ballHeight, Course, landed, type Hit, type PieceKind } from './course';
import { buildEffects } from './effects';
import { newFlight, stepFlight, type Flight } from './flight';
import { SideCamera } from './framing';
import { buildJet } from './jet';
import { COLORS } from './look';
import { buildOffice } from './office';
import { Overlay } from './overlay';
import { buildPost } from './post';
import { buildProps } from './props';
import { buildSigns } from './signs';
import { Streak } from './streak';
import { CEILING, CLIMB, CLIP_POINTS, CLOSE, CLOSE_POINTS, COLD_PUSH, CRASH_SECONDS, GLIDE_SECONDS, HIT_STOP, Pace, rulesFor, START_SPEED, WARM_LIFT, type Rules } from './tuning';

/** passing: behind the title, the jet flies itself. */
type Mode = 'passing' | 'flying' | 'crashing' | 'down';

const STEP = 1 / 120;

const ENDINGS: Record<Hit, { title: string; what: string }> = {
  cabinet: { title: 'Filed away', what: 'You hit a filing cabinet' },
  lamp: { title: 'Lights out', what: 'You hit a desk lamp' },
  fan: { title: 'Fanned out', what: 'You flew into a ceiling fan' },
  laptop: { title: 'Screen time', what: 'You hit a laptop' },
  radiator: { title: 'Too close to the heat', what: 'You hit a radiator' },
  ball: { title: 'Bounced out', what: 'You hit a rubber band ball' },
  vent: { title: 'Out cold', what: 'You hit an air vent' },
  desk: { title: 'Back on the desk', what: 'You hit a desk' },
  floor: { title: 'Grounded', what: 'You dived into the carpet' },
  ceiling: { title: 'Hit the ceiling', what: 'You climbed into the ceiling tiles' },
};

const HOW: Record<InputState['device'], string> = {
  keyboard: 'Hold Space or the mouse button to climb. Let go to dive.',
  touch: 'Hold the Climb button to climb. Let go to dive.',
  gamepad: 'Hold A or the right trigger to climb. Let go to dive.',
};
const SKIM = 'Skim close to things to raise your multiplier.';
/** Said once each, when the thing first comes into view. */
const MEET = new Map<PieceKind, string>([
  ['ball', 'Rubber band balls bounce. Go over or under.'],
  ['vent', 'Cold air pushes you down. Climb early.'],
]);

function saved(kit: Kit, key: string): number {
  const value = kit.store.get(key);
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

const count = (n: number): string => n.toLocaleString('en-US');

/** Climb is one action, on whatever is nearest: the Climb button, Space or A, or up on a stick or the arrow keys. */
function wantsClimb(input: InputState): boolean {
  return input.held('primary') || input.held('jump') || input.move.y > 0.35;
}

export function setupRun(kit: Kit): Game {
  const scene = new THREE.Scene();
  const view = new SideCamera();
  const office = buildOffice(kit, scene);
  const signs = buildSigns(kit, scene);
  const props = buildProps(kit, scene);
  const jet = buildJet(kit, scene);
  const effects = buildEffects(kit, scene);
  const sound = createSound(kit);
  const overlay = new Overlay(kit.hud.canvas);
  const post = buildPost(kit);

  let mode: Mode = 'passing';
  let rules: Rules = rulesFor('calm');
  let pace = new Pace(rules.startAt);
  let streak = new Streak(rules.most);
  let course = new Course(1, pace);
  let flight: Flight = newFlight();
  let clock = 0;
  let seconds = 0;
  let spare = 0;
  let climbing = false;
  let points = 0;
  let clips = 0;
  let inRow = 0;
  let lastClipX = 0;
  let distance = 0;
  let step = 1;
  let hit: Hit = 'floor';
  let crashAge = 0;
  let fallX = 0;
  let crumple = 0;
  let bestScore = 0;
  let farthest = 0;
  let passedBest = false;
  let sparkIn = 0;
  // What is still fading from the last thing that happened: the jet's own light, the room's, and the view's.
  let glow = 0;
  let pulse = 0;
  let kick = 0;
  // What this player has been told since the page opened. A restart is not a lesson.
  const told = new Set<string>();
  let shownTimes = 0;

  const score = (): number => Math.floor(points);
  const rush = (): number => (pace.speedAt(distance) - START_SPEED) / 9;

  const say = (text: string, forSeconds: number): void => {
    if (told.has(text)) return;
    told.add(text);
    kit.hud.say(text, forSeconds);
  };

  const lay = (): void => {
    // Far enough ahead for the widest view, and kept until it is out of sight behind.
    course.extend(flight.x - view.wide - 6, flight.x + view.wide * 1.3 + 12);
    props.sync(course);
  };

  /** A run that was left counts as far as it got. */
  const keep = (): void => {
    if (mode !== 'flying') return;
    kit.store.set('best', Math.max(bestScore, score()));
    kit.store.set('farthest', Math.max(farthest, Math.floor(distance)));
  };

  const restart = (next: Mode, difficulty: string | undefined): void => {
    mode = next;
    rules = rulesFor(difficulty);
    pace = new Pace(rules.startAt);
    streak = new Streak(rules.most);
    course = new Course(Math.floor(Math.random() * 0xffffffff), pace);
    flight = newFlight();
    step = rules.startAt;
    seconds = 0;
    spare = 0;
    climbing = false;
    points = 0;
    clips = 0;
    inRow = 0;
    lastClipX = 0;
    distance = 0;
    crumple = 0;
    crashAge = 0;
    passedBest = false;
    glow = 0;
    pulse = 0;
    kick = 0;
    shownTimes = 0;
    jet.reset(flight.x, flight.y);
    effects.reset();
    lay();
  };

  const draw = (dt: number, menu: boolean): void => {
    clock += dt;
    glow *= Math.exp(-5 * dt);
    pulse *= Math.exp(-2.2 * dt);
    kick *= Math.exp(-7 * dt);
    const calm = kit.reducedMotion;
    const shaking = mode === 'crashing' && !calm ? Math.max(0, 0.35 - crashAge) * 0.9 : 0;
    view.follow(flight.x, kit.hud.layout(), menu, menu ? 0 : rush(), shaking, calm ? 0 : kick, dt);
    const { x, y } = view.camera.position;
    office.update(x, y, view.wide, view.tall, view.distance, calm ? pulse * 0.3 : pulse);
    signs.update(pace, step, x, view.distance);
    props.update(clock, flight.x);
    jet.update(dt, clock, {
      x: flight.x, y: flight.y, pitch: flight.pitch, effort: Math.max(-1, Math.min(1, flight.vy / CLIMB)), crumple,
      glow: calm ? glow * 0.4 : glow, heat: (streak.times - 1) / Math.max(1, rules.most - 1),
    });
    effects.update(dt, flight.x, flight.y, mode === 'flying' ? 0.15 + rush() + pulse * 0.6 : 0, view.wide);

    let fan = 0;
    for (const p of course.pieces) if (p.kind === 'fan') fan = Math.max(fan, 1 - Math.hypot(p.x - flight.x, p.height - flight.y) / 5);
    const flying = mode === 'flying';
    const lift = flying ? course.liftAt(flight.x, flight.y) : 0;
    sound.update(dt, {
      rush: rush() * 1.1,
      climbing: flying && climbing,
      warm: Math.max(0, Math.min(1, lift / WARM_LIFT)),
      cold: Math.max(0, Math.min(1, lift / COLD_PUSH)),
      fan: flying ? fan : 0,
      flying,
    });
  };

  const readouts = (dt: number): void => {
    const hud = kit.hud;
    const now = score();
    hud.objective(passedBest ? 'New best. Keep flying' : bestScore > 0 ? `Beat ${count(bestScore)}` : 'Fly as far as you can');
    if (shownTimes !== streak.times) {
      // The label carries the multiplier, so the row is made again when it changes.
      shownTimes = streak.times;
      hud.meter('streak', '', null);
    }
    hud.meter('streak', streak.times === rules.most ? `Max x${streak.times}` : `Multiplier x${streak.times}`, streak.hold);
    hud.counter('clips', 'Clips', String(clips));
    hud.counter('speed', 'Speed', String(step));
    hud.counter('best', 'Best', count(Math.max(bestScore, now)));
    hud.counter('score', 'Score', count(now));
    overlay.draw(dt, hud.layout(), view, {
      jetX: flight.x, jetY: flight.y, farthest: farthest >= 40 ? farthest : 0,
      times: mode === 'flying' ? streak.times : 1, hold: streak.hold, calm: kit.reducedMotion,
    });
  };

  const crash = (what: Hit): void => {
    keep();
    mode = 'crashing';
    hit = what;
    crashAge = 0;
    fallX = -1.6;
    flight.vy = what === 'floor' ? 1.5 : Math.min(1.5, flight.vy * 0.2);
    sound.crash();
    jet.burst(flight.x + 0.4, flight.y);
    const { x, y } = course.near;
    const at = what === 'floor' ? { x: flight.x + 0.5, y: 0.1 } : what === 'ceiling' ? { x: flight.x + 0.5, y: CEILING - 0.1 } : { x, y };
    effects.sparks(at.x, at.y, 26, COLORS.paper);
    effects.ring(at.x, at.y, 2.4, COLORS.lamp);
    effects.flare(COLORS.lamp, 1.6);
    post.flash(1.2);
    glow = 1;
  };

  /** The jet crumples and drops onto whatever is under it. */
  const fall = (dt: number): void => {
    crashAge += dt;
    if (crashAge < HIT_STOP) return;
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

  const win = (amount: number, close: boolean): void => {
    const worth = amount * streak.times;
    points += worth;
    overlay.gain(worth, close);
  };

  const collect = (): void => {
    for (let clip = course.takeClip(flight); clip; clip = course.takeClip(flight)) {
      clips += 1;
      inRow = clip.x - lastClipX < 4 ? inRow + 1 : 0;
      lastClipX = clip.x;
      streak.feed();
      win(CLIP_POINTS, false);
      sound.clip(inRow);
      effects.sparks(clip.x, clip.y, 5, COLORS.clip);
      effects.ring(clip.x, clip.y, 0.75, COLORS.clip);
      effects.flare(COLORS.clip, 0.35);
      post.flash(0.25);
      glow = Math.max(glow, 0.45);
    }
    for (let near = course.takeCloseCall(flight); near; near = course.takeCloseCall(flight)) {
      streak.raise();
      win(CLOSE_POINTS, true);
      sound.close(streak.times);
      effects.sparks(flight.x - 0.3, flight.y, 14, COLORS.streak);
      effects.ring(flight.x, flight.y, 1.7, COLORS.streak);
      effects.flare(COLORS.streak, 1);
      post.flash(0.5);
      glow = 1;
      kick = 1;
    }
  };

  /** What goes on around the jet each frame: skimming, balls landing, new speeds, new things and a new best. */
  const notice = (dt: number, fromX: number): void => {
    // Paper dust while something is close enough to count.
    sparkIn -= dt;
    if (mode === 'flying' && course.near.gap < CLOSE && sparkIn <= 0) {
      sparkIn = 0.035;
      effects.sparks(course.near.x, course.near.y, 1, COLORS.streak);
      glow = Math.max(glow, 0.35);
    }
    for (const piece of course.pieces) {
      const ahead = piece.x - flight.x;
      if (ahead > 16) break;
      if (piece.bounce && landed(piece, piece.bounce, fromX, flight.x) && ahead > -4) {
        sound.thud(1 - Math.abs(ahead) / 18);
        effects.sparks(piece.x, 0.1, 5, COLORS.ballBand);
      }
      const tip = MEET.get(piece.kind);
      if (tip && ahead > 0 && ahead < view.wide * 0.6) say(tip, 3.5);
    }
    const now = pace.stepAt(distance);
    if (now > step) {
      step = now;
      pulse = 1;
      sound.step();
      effects.ring(flight.x, flight.y, 3.2, COLORS.paper);
      effects.flare(COLORS.paper, 0.7);
      post.flash(0.6);
    }
    if (seconds > 6) say(SKIM, 4);
    if (!passedBest && bestScore > 0 && score() > bestScore) {
      passedBest = true;
      sound.best();
      kit.hud.say('New best score', 2);
      effects.ring(flight.x, flight.y, 2.6, COLORS.clip);
      effects.flare(COLORS.clip, 1);
      post.flash(0.8);
      pulse = Math.max(pulse, 0.7);
      glow = 1;
    }
  };

  const finish = (): void => {
    mode = 'down';
    overlay.clear();
    const ending = ENDINGS[hit];
    const short = bestScore - score();
    const ran = bestScore === 0 ? '' : short > 0 ? `, ${count(short)} short of your best` : short < 0 ? ', but not before setting a new best' : ', level with your best';
    kit.end({
      won: false,
      title: ending.title,
      reason: `${ending.what}${ran}.`,
      results: [
        { label: 'Distance', value: `${count(Math.floor(distance))} m` },
        { label: 'Speed reached', value: String(step) },
        { label: 'Close calls', value: count(streak.calls) },
        { label: 'Top multiplier', value: `x${streak.peak}` },
        { label: 'Paper clips', value: count(clips) },
        { label: 'Time', value: `${seconds.toFixed(1)} s` },
      ],
    });
  };

  restart('passing', undefined);

  return {
    scene,
    camera: view.camera,
    start(options) {
      keep();
      bestScore = saved(kit, 'best');
      farthest = saved(kit, 'farthest');
      overlay.clear();
      restart('flying', options.difficulty);
      sound.launch();
    },
    update(dt, input) {
      const fromX = flight.x;
      if (mode === 'flying') {
        say(HOW[input.device], 5);
        seconds += dt;
        const wanted = wantsClimb(input);
        if (wanted && !climbing) {
          sound.lift();
          effects.sparks(flight.x - 0.7, flight.y - 0.1, 3, COLORS.paper);
          glow = Math.max(glow, 0.3);
        }
        climbing = wanted;
        if (climbing || seconds > GLIDE_SECONDS) flight.gliding = false;
        // Small fixed steps, so nothing is flown through at any speed or frame rate.
        spare += dt;
        while (spare >= STEP && mode === 'flying') {
          spare -= STEP;
          stepFlight(flight, climbing, course.liftAt(flight.x, flight.y), pace.speedAt(distance), STEP);
          points += Math.max(0, flight.x - distance) * streak.times;
          distance = Math.max(distance, flight.x);
          if (streak.step(STEP)) sound.drop();
          const touched = course.touching(flight);
          if (touched) crash(touched);
          else collect();
        }
        notice(dt, fromX);
        lay();
      } else fall(dt);
      draw(dt, false);
      readouts(dt);
      if (mode === 'crashing' && crashAge >= CRASH_SECONDS) finish();
    },
    idle(dt) {
      // Back at the title from the pause menu: that run is over.
      if (mode === 'flying' || mode === 'crashing') {
        keep();
        overlay.clear();
        restart('passing', undefined);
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
    render(renderer) {
      post.render(renderer, scene, view.camera);
    },
    snapshot() {
      const alive = mode !== 'crashing' && mode !== 'down';
      const ball = course.pieces.find((p) => p.bounce && p.x > flight.x);
      return {
        score: mode === 'passing' ? 0 : score(),
        progress: mode === 'passing' ? 0 : pace.progressAt(distance),
        health: alive ? 1 : 0,
        stats: {
          lives: alive ? 1 : 0,
          speed: Number(pace.speedAt(distance).toFixed(2)),
          speedStep: step,
          distance: Math.floor(distance),
          height: Number(flight.y.toFixed(2)),
          clips,
          clipPoints: CLIP_POINTS,
          climbing: climbing ? 1 : 0,
          multiplier: streak.times,
          maxMultiplier: rules.most,
          closeCalls: streak.calls,
          best: Math.max(bestScore, mode === 'passing' ? 0 : score()),
          ballHeight: ball?.bounce ? Number(ballHeight(ball, ball.bounce, flight.x).toFixed(2)) : 0,
        },
      };
    },
  };
}
