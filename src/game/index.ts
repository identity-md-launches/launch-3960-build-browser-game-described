// Paper Jet: one button, one paper plane, one office. Hold to climb, let go
// to dive, and fly as far as you can. This file is what the kit's screens say;
// the run itself is in run.ts.
import type { GameDefinition } from '../platform/kit/types';
import { setupRun } from './run';

export const gameDefinition: GameDefinition = {
  title: 'Paper Jet',
  tagline: 'Fly a paper plane through the office',
  briefing: 'Hold to climb, let go to dive, and touch nothing: one bump ends the flight. Ride the warm air over radiators and laptops, catch paper clips, and skim close to things to multiply every metre. It gets faster the further you fly.',
  theme: { accent: '#ff8a4c', ink: '#fffaf0', surface: '#141a2c' },
  actions: { primary: 'Climb' },
  options: [{
    id: 'difficulty',
    label: 'Difficulty',
    choices: [{ id: 'calm', label: 'Calm' }, { id: 'fast', label: 'Fast' }, { id: 'wild', label: 'Wild' }],
  }],
  setup: setupRun,
};
