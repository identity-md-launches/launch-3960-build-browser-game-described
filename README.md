# Paper Jet

A one-button side-on arcade game: a paper plane glides through an open-plan office after hours.
Hold to climb, let go to dive, ride warm air over radiators and laptops, catch paper clips, and
touch nothing. It speeds up the further you fly; the score is distance, times a multiplier that close
calls raise. Everything (geometry, textures, sound) is generated in code in `src/game`. There are no items.

## Install, preview, rebuild

```bash
npm ci                 # install the locked dependencies
npm run build          # read src/game as the publisher does, then build dist/
npx vite preview       # serve the built dist/ locally
npm run dev            # or develop with hot reload
npx tsc --noEmit -p tsconfig.json   # typecheck
```

`dist/` is committed with relative asset URLs (Vite `base: './'`) and can be served from any static host
or gateway subpath. The publisher rebuilds the game from `src/game` with its own platform files.

## Validation (stage 3)

Run on this machine, a headless Linux box with no graphics card (Chromium uses software WebGL, about
1 to 2 frames a second):

| Check | Result |
| --- | --- |
| `npx tsc --noEmit -p tsconfig.json` | No errors |
| `npm run build` | Source check clean over 17 files; Vite build succeeded |
| Title, play, crash, end, Play again (Playwright on `dist/`, 640x360, Space held) | Run ended on the ceiling with the "Hit the ceiling" end screen and six result lines; Play again started a new run; no page errors |
| Play at 1280x720 (Space), 390x844 and 844x390 (touch Climb button), screenshots | Title card, Play, read-outs, Climb button and the game's overlay all inside the view; nothing over the kit's buttons |
| Settings: High, Medium, Low | Each applies; Low draws without post-processing and still reads (screenshot) |
| Network requests other than the page's own files | None |
| Console | One three.js warning from the kit's shadow type (`PCFSoftShadowMap` replaced); nothing else |
| Design probe `taste.mjs` on this export | Render check timed out in 2 of 3 runs (a 30 s screenshot wait on software WebGL with the bloom target); 1 run rendered. On the previous export, whose page markup is the same, 14 of 16 checks passed; the two failures are in protected files (see `DESIGN.md`) |

Not verified here: the 30 frames a second target on a real graphics card (the frame rate this machine gives
says nothing about a GPU), sound by ear, a physical phone or controller, browsers other than Chromium.
`index.html` is protected platform code: it has no favicon, description or og tags, and its static title
is "Game" until the kit sets "Paper Jet" as it loads.

## About the template

A Vite + Three.js starting point for the browser games that launch on Tokies.
A game built on it runs in a sandboxed frame with no network, generates everything
it shows and plays in the browser, and works on keyboard and mouse, touch and controller.

One kit serves every kind of game. The brief of each job says which kind it is building
(an adventure, an arcade game, a joke game, a puzzle, a calm place, or whatever its
creator described) and with that how long a run is, how it ends and what it is scored on.

The sample game is Lamplight: a lamplighter crossing a fogbound ruin at night.

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run build` first reads `src/game` the way the publisher will (`scan/check.mjs`) and
stops, naming the file, the line and the reason, if the publisher would refuse the source.
`npm run check` runs that reading alone. It takes a few seconds and uses no network.

## How it is split

- `src/platform/kit` is the platform kit. It owns the renderer, the frame loop, all
  input, the title, pause, settings, controls and end screens, the audio output and
  saved settings. It is read-only.
- `src/game` is the game: the world, the play, the look and the sound, plus
  `items.json`, the list of its items (empty for a new game). It is the only folder
  a build may change.
- `src/platform/kit/types.ts` is the contract between the two.
- `scan` is the publisher's reading of the source, for the build to run first. It is
  read-only, and the publisher runs its own copy whatever is here.
- `examples/items/src/game` is not part of any build. It holds the three files of the
  sample game that differ once it has items (`index.ts`, `robot.ts`, `items.json`),
  with every place items touch marked `ITEMS`, for a later items job to read. To run
  it, copy the three over `src/game`.

## Rules for anyone building on this

Read [TEMPLATE_RULES.md](TEMPLATE_RULES.md) first. In short:

- Change only `src/game/**`. Everything else is replaced with the original before
  the game is built and published, so edits elsewhere are thrown away.
- No asset files. Geometry, textures and sound are generated in code.
- No wallet access, no network requests, no links out, no storage, no new
  dependencies, no engine plumbing of its own. Games that try are rejected.
- The job's brief sets the shape of a run: how long it lasts, how it ends, and what
  happens to a player who does nothing. Where a brief says nothing, the shape is the
  sample's: 3D, a goal that can be won and lost, 3 to 8 minutes, and a player who does
  nothing loses within two minutes.
- A new game has no items: `src/game/items.json` is an empty list and nothing in
  the game is sold, locked or held back. Items (skins, perks, one paid continue)
  come only from a later items job, which is given the list. The host page sells
  them; the game only asks `kit.owns(id)` and handles `resume()`. The game is always
  fully playable with no item owned, and items never pay anything back.
- The source is read by machine before a game is shown: no page globals, no member
  looked up by a computed name, no `any`, no shader uniform set through
  `pass.uniforms` or `material.uniforms`, plain ASCII outside comments.
  TEMPLATE_RULES.md has the list, and `npm run build` runs the same reading.
- The game is scored for quality on the lines its brief names (for an adventure:
  world, play, feel, sound, presentation, fit) and must reach the bar on every one.
