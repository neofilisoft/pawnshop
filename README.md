# Pawnshop No.5
Web Game

# NoTi

NoTi is a web game engine (this repo ships the runtime only; the editor lives in a separate repository). Pixel sprites live in a lit 3D diorama with bokeh depth of field,
bloom and a day and night cycle. The engine is TypeScript on WebGL2 with GLSL shaders, and gameplay is scripted in Lua.

## Run

    npm install
    npm run build      # typecheck, bundle to dist/noti.js, inline into dist/noti.html
    npm test           # Lua interpreter tests
    open dist/noti.html

## Editor

Dockable panels (drag a tab to another group or to a group edge to split, drag splitters to resize, close with the x, reopen from View):
Viewport, Hierarchy, Inspector, Assets, Script Editor, Animation, Console, Environment, Profiler.
The layout and the project autosave in the browser. File menu: open and download project files, export a standalone game.html.
The corner FPS counter is hidden until you enable it (FPS button or View menu) or open the Profiler. Values are measured from real frame intervals.

## Source map

- src/engine.ts      fixed 60 Hz loop with interpolated rendering, camera, lighting, particles pass, bloom and bokeh composite, profiler counters
- src/scene.ts       serializable scene: GameObject, Scene, environment, animation stepping
- src/framework.ts   game framework: component registry that drives the Inspector, plus the Lua runtime and script API
- src/lua.ts         Lua 5.4 dialect interpreter (see docs/LUA.md)
- src/particles.ts   CPU particle simulation and presets (fire, smoke, water spray, mist, fog, sparks, dust)
- src/assets.ts      asset database for sprites, scripts and animation clips
- src/world.ts       terrain grid, walk rules, merged mesh builder
- src/project.ts     sample project, project file format, IndexedDB persistence
- src/player.ts      standalone runtime used by exported games

## Extending

Register a component so it shows up in the Inspector and Add Component menu:

    import { registerComponent } from './framework';
    registerComponent({ id: 'health', label: 'Health', removable: true, has: (g) => 'hp' in g.props, add: (g) => { g.props.hp = 10; }, remove: (g) => { delete g.props.hp; },
      fields: (g) => [{ label: 'HP', type: 'num', get: () => g.props.hp, set: (v) => { g.props.hp = v; } }] });

## Pawnshop No. 5: Enhanced Edition (this fork)

The pawnshop game from `pawnshop5` running on NoTi. The rules, RNG, save and all 139 original tests are unchanged (`src/pawnshop/game`).
The room scenes are now a NoTi diorama: four rooms on one tile map, Thana walks between them, customers, the courier, the two owners,
parcels, the red envelope and the shade in the dark are sprites, and the lamps dim and flicker with the anomaly level.

    npm install
    npm run build:game   # -> dist-game/pawnshop5-enhanced.html (one file, open it in a browser)
    npm test             # game rules + floor plan reachability + Lua script checks
    npm run test:lua     # Lua interpreter tests

- `src/pawnshop/noti/layout.ts`  floor plan, doorways, spots, path finding
- `src/pawnshop/noti/shop.ts`    builds the scene (terrain, props, lamps, rain, sprites)
- `src/pawnshop/noti/scripts.ts` the two Lua scripts: `thana` (walks and follows) and `director` (spawns and moves the puppets)
- `src/pawnshop/noti/stage.ts`   host: creates the engine, exposes `Pawn` and `Env` to Lua, applies lamps, lightning and anomaly
- `src/audiosys.ts`              NoTi audio (procedural sounds, buses, distance and pan), with `Audio.*` in Lua and an Audio Source component
- `Runtime.expose(name, fns)`    call TypeScript from Lua as `Name.fn()`

## New engine APIs (v0.2)
- `Env.flash(k, r, g, b, decay)` / `Engine.flash(k, color, decay)`: dedicated screen flash (post-pass `uFlash`, additive after tint), independent of bloom/tod.
- `UI.label / button / world / toast / caption / remove / clear`: DOM overlay on the canvas; `world` anchors text to a 3D point.
- `Save.write / read / has / remove / list`: slot saves with FNV checksum, localStorage with in-memory fallback.
- `Pick.at(x, y)`, object `click(self)` / `hover(self, on)` script functions, `props.pick` and `Scene.spawn{pick=, tip=}`; hover adds a glow. Pointer picking is screen-space on sprite boxes.

## Cutscenes on the engine (HD-2D)
Vignettes, endings and the intro now render live on the NoTi stage instead of 2D Pixi canvases: `src/pawnshop/noti/cine.ts` (runner: camera shots, actors, mood), `cinescenes.ts` (one scene per cutscene id), `cineDialog.tsx` (subtitle box that reports line and speaker to the stage via the `pawn-cine` event). New engine knob: `Engine.grade` (persistent colour multiplier on the post tint). Story text is unchanged (`i18n.ts`).

## Animation (v2.0)
- `src/anim.ts`: clips (`{fps, frames, loop}`) and an animator state machine (`Controller`: states, transitions with parameter conditions, wildcard `*` source, exit-time). Transitions are indexed once and only evaluated when a parameter actually changes (or a one-shot clip ends).
- Asset type `controller`; Lua: `obj:controller("name")`, `obj:param("talking", true)`.
- Cutscene characters use dedicated 20x28 sprite sheets (`cinechars.ts`: idle, blink, talk x2, walk x2, scared, sad) driven by the `cs-person` controller.

## Developer mode
Click the telephone on the counter, dial `444`, press Call. It toggles developer mode (persisted in `localStorage` key `pawn5.dev`). The DEV panel offers: jump to any night (optionally with a "played well" preset), open shop / end shift, clock speed (pause, x1, x4, x10), cash / sanity / anomaly / flags, force events, odd events and jump scares, cutscenes, endings, spawn recurring customers, a customer answer key, copy state JSON, unlock all endings. Logic lives in `src/pawnshop/game/engine.ts` (`dev*` functions), UI in `src/pawnshop/devpanel.tsx`.

## Hell Lord mode (v2.3, phone code 666)
Dial `666`: a devil (after Milton's Satan) offers a blood contract. Signing replaces the pawnshop with a real-time action roguelite on the NoTi 3D engine: WASD move, mouse aim, LMB/J fire, Space/Shift dash, RMB/Q nova, 1-3 pick boons. The arena is 85 x 53 tiles, regenerated every room from a seed (lava lakes that burn, basalt plateaus, ash ridges, pillars). 15 rooms, boss every 5th, 12 boons, meta upgrades paid in banked souls (localStorage). Clearing all 15 unlocks the secret ending "Lord of Hell" and Endless mode. Core logic is pure/seeded (`hellrun/logic.ts`, tested); rendering is `hellrun/stage3d.ts` (engine terrain, box pillars, shadows, point lights, bloom, Fire/Sparks emitters) plus a 2D overlay for particles, bars and the minimap.

## Engine: terrain streaming (v2.3)
The terrain is meshed per 16x16 chunk. `Engine.viewDist` frees far chunks, `lodDist` switches to a merged 2x2 mesh with skirts, `chunkBudget` limits meshes built per frame, and chunks outside the camera frustum are culled (`Engine.chunkStats` reports drawn/lod1/culled/built/resident). `src/worldgen.ts` has seeded value-noise generation (`fbm`, `genHell`). New terrain kinds: Lava (emissive, pulsing), Basalt, Ash.

## Deploy (Vercel)
`vercel.json` is included: build with `npm run build`, serve `dist-game`, `/` maps to `pawnshop5-enhanced.html`. Deploy: `npm i -g vercel`, `vercel login`, `vercel link` (project name e.g. pawnshop-no5), then `vercel --prod`. `npm run build vercel --prod` is not a deploy command. Touch pad: shown only when the main pointer is coarse (phones/tablets), in the 000 and 666 modes.

## Secrets (v2.1)
- Counter phone: `444` dev mode, `555` prank jingle (original tune), `999` call Tiwa, `000` hell mode (WASD, leave through the shop door for a secret scene), `*777*888#` unlocks the Pawnshop Man ending (listed on the title page only after it is seen).
- Save: Auto + 3 slots, reachable from the title screen and in game.
