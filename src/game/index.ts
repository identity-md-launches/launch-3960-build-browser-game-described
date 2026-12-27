// Paper Jet: one button, one paper plane, one office. Hold to climb, let go
// to dive, and fly as far as you can. This file is what the kit's screens say;
// the run itself is in run.ts.
import type { GameDefinition } from '../platform/kit/types';
import { setupRun } from './run';

export const gameDefinition: GameDefinition = {
  title: 'Paper Jet',
  tagline: 'Fly a paper plane through the office',
  briefing: 'Hold to climb, let go to dive, and touch nothing. Skim close to things to multiply your score, and catch paper clips to keep the multiplier up.',
  theme: { accent: '#ff8a4c', ink: '#fffaf0', surface: '#141a2c' },
  actions: { primary: 'Climb' },
  options: [{
    id: 'difficulty',
    label: 'Difficulty',
    choices: [{ id: 'calm', label: 'Calm' }, { id: 'fast', label: 'Fast' }, { id: 'wild', label: 'Wild' }],
  }],
  setup: setupRun,
};
