# Paper Jet: design

## Overview

Paper Jet is a one-button arcade game for short, repeated runs. The screen is a building cut open
from the side: an open-plan office after hours, blue and still, with a dusk city in its windows.

One rule holds the look together: **what the jet can touch is bright and warm or saturated; what it
cannot touch is close to the wall in tone.** The jet is the lightest thing in the room.

The loop is one skill, flying the gap, with one temptation: **skimming close pays.** A close call raises
a multiplier, the multiplier drains, paper clips hold it up, and every metre is worth what it says.

Two layers make up a screen:

- **The kit's screens and read-outs** (title, pause, settings, end, counters) are HTML styled by
  `src/platform/shell.css`. That file is protected. The game only gives it words and three colours.
- **The game's world** is drawn in 3D by files in `src/game`, plus a small 2D overlay.

## Colors

World colours are `COLORS` in `src/game/look.ts`.

| Token | Value | Job |
| --- | --- | --- |
| `paper` | `#fffaf0` | The jet, its dotted line, labels on props |
| `cabinet`, `drawer` | `#2f9a8d`, `#45b8a6` | Filing cabinets (touchable) |
| `lamp`, `bulb` | `#f4633a`, `#ffe2a0` | Desk lamps (touchable) |
| `desk`, `deskLeg` | `#c98a55`, `#8d5b3a` | Desks in the jet's path (touchable) |
| `fan` | `#ffcf5c` | Ceiling fans (touchable) |
| `radiator`, `laptop`, `screen` | `#f2ede2`, `#b9c3d6`, `#9fe3ff` | Sources of warm air (touchable) |
| `ball`, `ballBand`, `ballDeep` | `#e8488f`, `#ffa3cb`, `#a92f78` | Rubber band balls (touchable, and the only pink thing) |
| `vent` | `#cfeefc` | Cold vents in the ceiling (touchable) |
| `warm`, `cold` | `#ff8a34`, `#62c8ff` | Air that lifts, air that pushes down; added over the scene |
| `streak` | `#ff8a4c` | The multiplier, and nothing else in the world: trail, sparks, ring |
| `clip` | `#ffd65a` | Paper clips |
| `metal`, `dark` | `#d9dfe8`, `#20283f` | Handles, stems and rods; fan motor |
| `backWood`, `backCloth`, `backDark`, `backLeaf`, `backScreen` | `#5f628c`, `#4d6296`, `#39426b`, `#3f7780`, `#7fa6d8` | Furniture behind the play, never touchable |
| `haze`, `slab` | `#56648f`, `#141a2c` | Distance fog; the cut floors and the veil over other storeys |

The kit's screens take `theme` in `src/game/index.ts`: `accent` `#ff8a4c` (tagline dot, edge of the
touch button, fill of the multiplier meter), `ink` `#fffaf0` (read-outs), `surface` `#141a2c`. The card's own colours are the
`--t-*` properties in `shell.css`.

## Typography

- **Kit screens:** Rubik, embedded in `shell.css`, weights 400 to 800. The title is
  `clamp(34px, 5.4vw, 58px)` at 800 (39px at 390 wide); body, tagline and buttons are 15px.
- **Read-outs in play:** the kit's system sans, with tabular figures.
- **Overlay** (`src/game/overlay.ts`): Rubik 700 with a 5px outline in `rgba(20, 26, 44, 0.9)`. Points
  and the multiplier are 22px (`SIZE.large`), the farthest line's label is 15px (`SIZE.small`). Points
  are `#fffaf0`; anything about the multiplier is `#ffb27f`, a lighter `streak` for small text.
- **Speed boards** (`src/game/signs.ts`): Rubik 800, `#fffaf0` on `#26315a`, drawn on a canvas texture.

Copy is sentence case. The action is always "climb": on the button, in the hint and on the controls
screen. The opening hint names the control for the device in use (`HOW` in `src/game/run.ts`). Each hint
is said once per visit: a restart is not a lesson. The words are fixed: *close call*, *multiplier*,
*paper clips*, *speed*.

## Layout

The room is always 10 m from carpet to ceiling and its whole height is always in view.
`SideCamera` in `src/game/framing.ts` fits it into the space `kit.hud.layout()` reports, every frame.

| Shape | Room | Jet |
| --- | --- | --- |
| `wide` | Fills the view above the counters | 24% across |
| `short` (phone on its side) | Fills the view under the top row | 24% across |
| `upright` (phone) | 12.4 m of width, growing to 17.4 m with the speed so there is still time to see; a band in the upper part of the view, with the storeys above and below filling the rest | 20% across |
| Title and end, wide | As in play | 74% across, clear of the card |
| Title and end, upright | Moved to the top of the view, above the card | 42% across |

The room starts below the objective in every shape. The overlay is clipped to `layout().free`, so it
never lies on a kit control. The multiplier hangs under the jet and moves above it near the floor; points
sit over the jet and step down when the farthest line's label is there.

Read-outs: objective top left (`Fly as far as you can`, `Beat 1,240`, `New best. Keep flying`), the
multiplier meter bottom left, and Clips, Speed, Best and Score in the counters.

## Elevation & Depth

Depth is real distance: play at z 0, furniture at about -4, the wall at -6.5, the cut slabs at 2.4.
Linear fog starts just behind the play. One shadow-casting light follows the camera; shadows on the
carpet help the player judge height. The props in play and the furniture of the jet's own storey cast
shadows onto the carpet and the back wall. Other storeys sit behind a 50% `slab` veil. A code-made dusk
room (`reflections` in `look.ts`) is `scene.environment` at 0.4, so clips and painted metal reflect it.

### Light and glow (`post.ts`)

At medium and high quality the scene is drawn into a half-float target of the drawing buffer's own size,
then through `UnrealBloomPass` (strength 0.5, radius 0.42, threshold 0.9) and `OutputPass` (the kit's
ACES tone mapping and sRGB). Only HDR-bright things pass the threshold: ceiling panels, lamp bulbs,
laptop screens, the window glow, the jet's paper, clips and sparks. Events add to the bloom for a moment:
crash +1.2, new best +0.8, speed step +0.6, close call +0.5, clip +0.25, decaying by 10% a frame (a third
as much with reduced motion). The target is not multisampled: on a weak chip that cost more than the bloom.
At low quality `render` draws the scene straight to the view, with no post-processing and (by the kit) no
shadows; the scene still reads because nothing depends on the glow.

## Shapes

Things are plain boxes and cylinders joined into one mesh with a colour per part (`box`, `part`,
`join` in `look.ts`). Card, buttons and touch button radii belong to the kit.

## Components

| Component | Source | Notes |
| --- | --- | --- |
| Office | `office.ts` | Repeats every `BAY` (24 m). Draws only the storeys in view |
| Props | `props.ts` | One maker per `PieceKind`; models are pooled and reused |
| Jet | `jet.ts` | Body, dotted line, scraps. `crumple` runs 0 to 1 after a crash |
| Course | `course.ts` | What stands where, contact, warm air, clips. Numbers only |
| Flight, tuning | `flight.ts`, `tuning.ts` | How the jet moves; every balance number |
| Streak | `streak.ts` | The multiplier: raised by a close call, fed by clips, dropping one at a time |
| Effects | `effects.ts` | Sparks, rings, the jet's flare (one point light), speed lines |
| Speed boards | `signs.ts` | One hung at each speed step, dim until reached |
| Overlay | `overlay.ts` | Points over the jet; the multiplier and its hold; the farthest-flown line |
| Sound | `audio.ts` | All synthesised, into `kit.audio.out` |

States: *passing* (title, the jet flies itself), *flying*, *crashing* (0.8 s), *down* (end screen).
With reduced motion on, the camera neither shakes nor kicks, points do not hop, rings do not open, speed
lines are off, and flares are a quarter as bright and fade slowly.

### What answers what

| Event | Motion | Light | Sound |
| --- | --- | --- | --- |
| Climb pressed | Nose up, three flecks | Paper brightens | Puff |
| Within 0.7 m of something | A stream of sparks from the edge | Paper brightens | |
| Close call (passed it) | Ring, sparks, view draws in 3%, `Close +n`, multiplier pops | Orange flare | Rip and a note that rises with the multiplier |
| Paper clip | Small ring, flecks, `+n` | Gold flare | Note, rising along a row |
| Multiplier drops | Number and trail step back | Trail cools toward paper | Falling note |
| Speed step | Board passes, wide ring, longer air lines | Ceiling lights and cut edges pulse | Whoosh and chord |
| New best | Ring, notice, objective changes | Gold flare, lights pulse | Arpeggio |
| Crash | 0.07 s hold, crumple, scraps, shake | Red flare | Tear and thud |

### Rules and tuning (`tuning.ts`)

- **Speed** starts at 7 m/s and gains 0.55 m/s at each step, one step for every 10 s flown, with no limit.
- **Multiplier** rises by one per close call and holds 7 s; a clip adds 1 s; at zero it drops by one.
  A metre is 1 point, a clip 3, a close call 5, all times the multiplier.
- **Things that stay put** (cabinets, lamps, fans, desks) are there from the start. **Balls** join at
  speed 2 and bounce, so the way through moves. **Vents** join at speed 4 and push the jet down, the
  opposite of warm air. The first of each arrives as soon as its speed does, with one line of help.
- **Difficulty** is where on the same ladder a run begins and how far the multiplier can go: Calm (speed 1,
  x5), Fast (speed 4, x7), Wild (speed 8, x10). One best score covers all three.

## Do's and Don'ts

- Do give anything touchable a colour that stands off the wall, and anything behind it a `back*` colour.
- Do make contact blocks match the model, or sit slightly inside it.
- Do put a ring or a flare behind or around the jet, never over what is coming.
- Do keep `streak` orange for the multiplier alone.
- Do place anything drawn on the HUD canvas from `kit.hud.layout()`.
- Don't add a bright object the jet can pass through, other than clips and warm air.
- Don't time a ball by the clock. Its bounce follows the jet's position, which is what keeps it fair.
- Don't put a second action on the screen. The game has one button.

To add an obstacle: add its name to `PieceKind` and its blocks in `course.ts`, a maker in `props.ts`,
and an entry in `ENDINGS` in `run.ts`. The compiler reports the last two if they are missing.

## Validation (stage 2)

**Scope.** The production export in `dist/`: title, difficulty, controls, settings, play, pause, end and
restart, in headless Chromium (Playwright) with software rendering. Most checks step the frame loop by
hand at 60 frames a second; restart time, saving and sound were run in real time. States deep in a run were
reached by an autopilot on a scratch build of the same source.

**Build.** `npm run build`: source check clean over 16 files, build succeeded. `npx tsc --noEmit`: no errors.
To see the export: `npx vite preview`.

**Interaction, on the export.**

| Check | Result |
| --- | --- |
| A player who does nothing | Fails in 3.4 to 4.2 s |
| Space, F, up arrow, mouse button, touch Climb | Each climbs; letting go dives. Climb is the only touch button |
| P, Restart, Quit to title, Controls, low quality with reduced motion | Work |
| Calm, Fast, Wild | Open at 7, 8.65 and 10.85 m/s with a limit of x5, x7 and x10 |
| Play again | 163 to 203 ms from the press to a metre flown, three trials |
| Best score | Beside the score, right after a restart, and still there after a reload with a host page that keeps saves |
| 200 s run by the autopilot | Speed and progress never fell; speed 20, 17.45 m/s and still rising |
| Cost of a frame, 200 s in | 56 draw calls, about 41,000 triangles, models reused |
| Sound | Running; each cue rendered offline, loudest peak 0.63 of full scale (crash) |
| Page errors, failed requests | None. Two console warnings: one three.js gives for the kit's shadow setting, and the browser's note that sound waits for a first press |

A shared run of these checks once reported 4.25 s for Play again. The test had pressed the button twice under
load: repeated alone it recorded exactly two starts and the times above.

**Balance, on the course and flight code alone.** Simulated players with a reaction delay, misjudged heights
and limited foresight, 120 runs each on Calm. They are a model, not people.

| Player | Median run | Upper quarter from |
| --- | --- | --- |
| First time | 24 to 26 s | 34 to 44 s |
| Casual | 57 to 77 s | 93 to 110 s |
| Good | 125 to 145 s | 171 to 185 s |
| Expert | 355 to 410 s | 426 to 459 s |

Over the same first 30 s, a player who goes for close calls scored about 650 against 410 for the same player
who does not, and crashed in that time in about half of the runs against 7%. A route to 2,000 m was found on
20 of 20 random courses at each difficulty.

**Design probe (`taste.mjs`), 320, 390 and 1440 wide: 14 of 16 passed.**

| Finding | Severity | Where | Result |
| --- | --- | --- | --- |
| Share: no favicon, description, og:title or og:image; static title is "Game" (the kit sets "Paper Jet" as it loads) | Medium | `index.html:6` | Open. Protected file |
| Chrome: title card has both a border and a shadow | Low | `src/platform/shell.css` | Open. Protected file |
| Third difficulty choice cut off at 320 | Medium | `src/game/index.ts:16` | Fixed: shorter names |
| Speed-step ring drawn over oncoming things | Medium | `src/game/effects.ts` | Fixed: thinner, fainter, behind the play |
| Multiplier label wrapped at 320 and moved the notice | Low | `src/game/run.ts` | Fixed: `Max x5` |
| Speed-step and multiplier-drop cues lost under the background | Low | `src/game/audio.ts` | Fixed: louder |
| A new best was lost if the run was left from the pause menu | Medium | `src/game/run.ts` | Fixed: a run that is left counts as far as it got |

**Better Interface coverage.**

| Domain | Coverage |
| --- | --- |
| Accessibility | Checked: keyboard play and menus, visible focus on Play, target sizes, reduced-motion code; the multiplier is a number as well as a colour. Not run: screen reader, 200% zoom. The protected `index.html` disables page zoom |
| Layout | Checked by screenshot: title, play and end at 1280x720; title and play at 390x844 and 320x568; play at 844x390 |
| Writing | Checked: every string in `index.ts`, `run.ts`, `overlay.ts` and `signs.ts` |
| Typography | Checked: sizes, faces and weights by the probe; overlay sizes from source |
| Colors | Card text passed. Overlay text against its own outline, computed: 16.6:1 and 9.8:1. Speed boards, computed before lighting: 12.1:1. Kit read-outs over the moving scene were not measured |
| UI | Checked: title, pause, controls, settings and end screens, and each event in the table above by code or screenshot |

**Not verified.** Run lengths with real players, frame rate on a real graphics card, a physical phone or
controller, how the sound is heard by ear, and browsers other than Chromium.

**Status.** Complete for stage 2, apart from the two open findings in protected files.
