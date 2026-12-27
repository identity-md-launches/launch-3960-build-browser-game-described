// Every sound is made here, from oscillators and noise: the hum of the empty
// office, the air over the wings, warm air, clips, fans going by and the crash.
import type { Kit } from '../platform/kit/types';

export interface SoundState {
  /** 0 at the opening speed, rising with it. */
  rush: number;
  climbing: boolean;
  /** 0 to 1: how far into warm air the jet is, and into cold. */
  warm: number;
  cold: number;
  /** 0 to 1: how close the nearest fan is. */
  fan: number;
  flying: boolean;
}

export interface Sound {
  update(dt: number, state: SoundState): void;
  /** `run` is how many clips were caught in a row, and lifts the note. */
  clip(run: number): void;
  launch(): void;
  crash(): void;
  best(): void;
  /** A close call: the higher the multiplier, the higher the note. */
  close(times: number): void;
  /** The multiplier dropped by one. */
  drop(): void;
  /** The speed stepped up. */
  step(): void;
  /** A ball met the floor, `near` 0 to 1. */
  thud(near: number): void;
  /** The climb began. */
  lift(): void;
}

const note = (steps: number): number => 220 * Math.pow(2, steps / 12);
const CLIP_STEPS = [12, 14, 16, 19, 21, 24, 26, 28];
const CHORDS = [[-12, -5, 4, 11], [-15, -3, 4, 7], [-10, -3, 2, 9], [-17, -5, 0, 9]];

export function createSound(kit: Kit): Sound {
  const { ctx, out } = kit.audio;
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const grains = noise.getChannelData(0);
  for (let i = 0; i < grains.length; i += 1) grains[i] = Math.random() * 2 - 1;

  /** Endless noise through a filter, silent until its gain is raised. */
  const air = (type: BiquadFilterType, frequency: number, q: number): { filter: BiquadFilterNode; gain: GainNode } => {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(out);
    source.start(0, Math.random());
    return { filter, gain };
  };
  const wind = air('bandpass', 500, 0.8);
  const heat = air('bandpass', 260, 2.2);
  const blades = air('lowpass', 420, 0.7);
  const chill = air('highpass', 1700, 0.6);
  const vents = air('lowpass', 170, 0.4);
  vents.gain.gain.value = 0.09;

  // The fan's air is chopped by its blades.
  const chop = ctx.createOscillator();
  chop.frequency.value = 7;
  const chopDepth = ctx.createGain();
  chopDepth.gain.value = 0;
  chop.connect(chopDepth).connect(blades.gain.gain);
  chop.start();

  // A slow chord under it all, one voice to a note.
  const bed = ctx.createGain();
  bed.gain.value = 0.05;
  const bedTone = ctx.createBiquadFilter();
  bedTone.type = 'lowpass';
  bedTone.frequency.value = 700;
  bed.connect(bedTone).connect(out);
  const voices = CHORDS[0].map((steps, i) => {
    const o = ctx.createOscillator();
    o.type = i === 0 ? 'triangle' : 'sawtooth';
    o.frequency.value = note(steps);
    o.detune.value = (i - 1.5) * 5;
    const g = ctx.createGain();
    g.gain.value = i === 0 ? 0.8 : 0.22;
    o.connect(g).connect(bed);
    o.start();
    return o;
  });
  let chord = 0;
  let chordIn = 6;

  const tone = (type: OscillatorType, frequency: number, volume: number, seconds: number, delay = 0, bendTo = 0): void => {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(frequency, t);
    if (bendTo > 0) o.frequency.exponentialRampToValueAtTime(bendTo, t + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + seconds + 0.02);
  };
  const puff = (frequency: number, bendTo: number, volume: number, seconds: number, delay = 0): void => {
    const t = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(frequency, t);
    filter.frequency.exponentialRampToValueAtTime(bendTo, t + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    source.connect(filter).connect(g).connect(out);
    source.start(t, Math.random());
    source.stop(t + seconds + 0.02);
  };

  return {
    update(dt, s) {
      const t = ctx.currentTime;
      const rush = Math.min(1.6, s.rush);
      wind.gain.gain.setTargetAtTime(s.flying ? 0.09 + rush * 0.13 + (s.climbing ? 0.05 : 0) : 0.02, t, 0.09);
      wind.filter.frequency.setTargetAtTime(480 + rush * 650 + (s.climbing ? 260 : 0), t, 0.09);
      heat.gain.gain.setTargetAtTime(s.warm * 0.5, t, 0.08);
      heat.filter.frequency.setTargetAtTime(240 + s.warm * 240, t, 0.12);
      chill.gain.gain.setTargetAtTime(s.cold * 0.16, t, 0.08);
      blades.gain.gain.setTargetAtTime(s.fan * 0.16, t, 0.05);
      chopDepth.gain.setTargetAtTime(s.fan * 0.12, t, 0.05);
      bedTone.frequency.setTargetAtTime(600 + rush * 900, t, 0.6);
      chordIn -= dt;
      if (chordIn > 0) return;
      chordIn = 6;
      chord = (chord + 1) % CHORDS.length;
      voices.forEach((o, i) => o.frequency.setTargetAtTime(note(CHORDS[chord][i]), t, 0.5));
    },
    clip(run) {
      const steps = CLIP_STEPS[Math.min(run, CLIP_STEPS.length - 1)];
      tone('triangle', note(steps + 12), 0.2, 0.22);
      tone('sine', note(steps + 24), 0.09, 0.32, 0.03);
    },
    launch() {
      puff(500, 1800, 0.35, 0.4);
    },
    crash() {
      puff(1900, 500, 0.8, 0.16);
      puff(2600, 900, 0.5, 0.12, 0.09);
      puff(1500, 300, 0.45, 0.3, 0.17);
      tone('sine', 150, 0.5, 0.28, 0, 52);
      tone('triangle', note(3), 0.14, 0.5, 0.12, note(-9));
    },
    close(times) {
      const steps = Math.min(24, 4 + times * 3);
      puff(3200, 700, 0.42, 0.16);
      tone('square', note(steps), 0.05, 0.12);
      tone('triangle', note(steps + 7), 0.17, 0.26, 0.05);
    },
    drop() {
      tone('triangle', note(7), 0.24, 0.26, 0, note(0));
    },
    step() {
      puff(300, 2600, 0.9, 0.6);
      [0, 7, 12].forEach((steps, i) => tone('sawtooth', note(steps), 0.11, 0.5, i * 0.07));
    },
    thud(near) {
      tone('sine', 190, 0.34 * near, 0.13, 0, 80);
      puff(700, 260, 0.2 * near, 0.07);
    },
    lift() {
      puff(700, 1500, 0.22, 0.12);
    },
    best() {
      [0, 4, 7, 12].forEach((steps, i) => tone('triangle', note(steps + 12), 0.14, 0.3, i * 0.08));
    },
  };
}
