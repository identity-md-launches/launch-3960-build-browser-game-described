# Paper Jet: design

## Overview

Paper Jet is a one-button arcade game for short, repeated runs. The screen is a building cut open
from the side: an open-plan office after hours, blue and still, with a dusk city in its windows.

One rule holds the look together: **what the jet can touch is bright and warm or saturated; what it
cannot touch is close to the wall in tone.** The jet is the lightest thing in the room.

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
| `warm` | `#ff8a34` | Warm air, added over the scene |
| `clip` | `#ffd65a` | Paper clips |
| `metal`, `dark` | `#d9dfe8`, `#20283f` | Handles, stems and rods; fan motor |
| `backWood`, `backCloth`, `backDark`, `backLeaf`, `backScreen` | `#5f628c`, `#4d6296`, `#39426b`, `#3f7780`, `#7fa6d8` | Furniture behind the play, never touchable |
| `haze`, `slab` | `#56648f`, `#141a2c` | Distance fog; the cut floors and the veil over other storeys |

The kit's screens take `theme` in `src/game/index.ts`: `accent` `#ff8a4c` (tagline dot, edge of the
touch button), `ink` `#fffaf0` (read-outs), `surface` `#141a2c`. The card's own colours are the
`--t-*` properties in `shell.css`.

## Typography

- **Kit screens:** Rubik, embedded in `shell.css`, weights 400 to 800. The title is
  `clamp(34px, 5.4vw, 58px)` at 800 (39px at 390 wide); body, tagline and buttons are 15px.
- **Read-outs in play:** the kit's system sans, with tabular figures.
- **Overlay** (`src/game/overlay.ts`): Rubik 700 with a dark outline. Points are 20px and the
  farthest line's label is 15px.

Copy is sentence case. The action is always "climb": on the button, in the hint and on the controls
screen. The opening hint names the control for the device in use (`HOW` in `src/game/run.ts`).

## Layout

The room is always 10 m from carpet to ceiling and its whole height is always in view.
`SideCamera` in `src/game/framing.ts` fits it into the space `kit.hud.layout()` reports, every frame.

| Shape | Room | Jet |
| --- | --- | --- |
| `wide` | Fills the view above the counters | 24% across |
| `short` (phone on its side) | Fills the view under the top row | 24% across |
| `upright` (phone) | At least 12.4 m of width, as a band in the upper part of the view; the storeys above and below fill the rest | 20% across |
| Title and end, wide | As in play | 74% across, clear of the card |
| Title and end, upright | Moved to the top of the view, above the card | 42% across |

The overlay is clipped to `layout().free`, so it never lies on a kit control.

## Elevation & Depth

Depth is real distance: play at z 0, furniture at about -4, the wall at -6.5, the cut slabs at 2.4.
Linear fog starts just behind the play. One shadow-casting light follows the camera; shadows on the
carpet help the player judge height. Other storeys sit behind a 50% `slab` veil.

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
| Overlay | `overlay.ts` | Points over the jet; the farthest-flown line |
| Sound | `audio.ts` | All synthesised, into `kit.audio.out` |

States: *passing* (title, the jet flies itself), *flying*, *crashing* (0.8 s), *down* (end screen).
With reduced motion on, the camera does not shake and the points do not hop.

## Do's and Don'ts

- Do give anything touchable a colour that stands off the wall, and anything behind it a `back*` colour.
- Do make contact blocks match the model, or sit slightly inside it.
- Do place anything drawn on the HUD canvas from `kit.hud.layout()`.
- Don't add a bright object the jet can pass through, other than clips and warm air.
- Don't put a second action on the screen. The game has one button.

To add an obstacle: add its name to `PieceKind` and its blocks in `course.ts`, a maker in `props.ts`,
and an entry in `ENDINGS` in `run.ts`. The compiler reports the last two if they are missing.

## Validation (stage 1)

**Scope.** Title, controls, settings, play, pause and end screen of the production export in `dist/`,
in headless Chromium with software rendering. The frame loop was stepped by hand at 60 frames a second.

**Build.** `npm run build`: source check clean over 13 files, build succeeded. `npx tsc --noEmit`: no errors.

**Interaction, on the export.** All passed: a player who does nothing fails in 4.2 s; Space, F, up
arrow, mouse button, controller A (simulated) and the touch Climb button each climb; P pauses and
nothing moves; quit to title; play again; controls; settings; play on low quality. No page error or
failed request. The one console warning is the kit's own (`PCFSoftShadowMap`).

**Fairness, on the course and flight code alone.** A route to 1,500 m was found on 40 of 40 random
courses. Simulated players of rising skill had median runs of 14, 33, 83 and 254 s, 200 runs each.

**Long run, on a development build of the same source.** An autopilot flew 463 m: progress never
fell, models were reused, and a frame took at most 72 draw calls and about 42,000 triangles.

**Design probe (`taste.mjs`), 320, 390 and 1440 wide: 14 of 16 passed.**

| Finding | Severity | Where | Result |
| --- | --- | --- | --- |
| Share: no favicon, description, og:title or og:image; static title is "Game" | Medium | `index.html` | Open. Protected file |
| Chrome: title card has both a border and a shadow | Low | `src/platform/shell.css:158` | Open. Protected file |
| Clips earned more than twice what distance did | Medium | `src/game/tuning.ts` | Fixed: 3 points each, and fewer of them |
| Other storeys competed with the play and the read-outs on a phone | Medium | `src/game/office.ts` | Fixed with the veil |
| Blank area under the lower storey on an upright title | Medium | `src/game/office.ts` | Fixed with a further storey |
| Points slid off the left edge on a phone | Low | `src/game/overlay.ts` | Fixed: they stay over the jet |

**Better Interface coverage.**

| Domain | Coverage |
| --- | --- |
| Accessibility | Checked: keyboard play and menus, visible focus on Play, target sizes, reduced-motion code. Not run: screen reader, 200% zoom. The protected `index.html` disables page zoom |
| Layout | Checked by screenshot: title and play at 1280x720, 390x844 and 320x568; play at 960x540 and 844x390; end screen at 1280x720 |
| Writing | Checked: every string in `index.ts`, `run.ts` and `overlay.ts` |
| Typography | Checked: sizes, faces and weights by the probe |
| Colors | Card text contrast passed. Read-outs over the moving scene were not measured |
| UI | Checked: title, pause, settings, controls and end screens |

**Not verified.** Frame rate on a real graphics card, a physical phone or controller, how the sound
is heard by ear, and browsers other than Chromium.

**Status.** Complete for stage 1, apart from the two open findings in protected files.
