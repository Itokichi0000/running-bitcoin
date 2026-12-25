# RUNNING BITCOIN — architecture & art contract

A photoreal, golden-hour, 3-lane runner on the roofs of elevated trains, delivered as ONE self-contained `index.html`
(double-click to play, zero network requests, everything procedural). Quality bar = the reference frames in `.shots/ref/`
(`t*.jpg` = full-res stills, `s0*.jpg` = contact sheets): it must read as a *photograph / UE5 capture*, not as "WebGL demo".
We match the reference's **format and quality**, with our own Bitcoin world: never copy its signage, slogans or characters, and never use real
company names, logos, trademarks, real people or national flags. Bitcoin culture is the vocabulary (see "Theme").

## Coordinates
Metres. `+x` right, `+y` up, `-z` = direction of travel. `y = 0` = top of rails of the elevated line, street = `DECK.STREET_Y` (-7).
City distance `S = -worldZ mod LOOP` (ring of 2040 m, zones in `src/config.js`). Lanes at x = -3.7, 0, 3.7; decorative outer tracks at x = ±9.4;
elevated structure spans |x| ≤ 13.2. **Zone builders place things only at |x| > 13.5** (overhead things above y = 12 may cross).
The camera (`CAM` in `src/config.js`: 3.4 m behind and 2.45 m above the runner's feet, 11.8° down, 60° field of view; slides, jumps, show places and portrait in `game/camera.js`)
sits about 6.3 m above the rails, 13 m above the street, moving 23+ m/s: what matters is floors 2–8 of the facades, roofs, the upper facades towards the vanishing point, and everything on
the axis. Sun: low, front-right (`SUN_AZIMUTH` 26°, `SUN_ELEVATION` 13°), so we look partly INTO the light: rim light, long shadows, sun glints on metal. The look itself: `docs/LOOK.md`.

## Rendering (own shaders on top of three.js; no three.js lights/materials)
* `src/gfx/materials.js` — one uber-material `ctx.mats.surface`. Geometry says which surface it is per vertex (`SURF.*` in `gfx/surf_ids.js`).
  Merge aggressively: a 60 m chunk should be 1–6 draw calls. `mats.surface2` = double-sided. `mats.train` = anything inside `ctx.trainFrame`.
  `mats.surfaceInstVel` = InstancedMesh with per-instance velocity. `mats.surfaceMoving()` = own `uVel` (set to world displacement this frame; needed for correct TAA/motion blur of moving things).
  `mats.make({...})` = custom surface shader (fills `Surf s`), automatically gets sun, cascaded shadows, probes, MRT outputs.
* `src/gfx/geo.js` — `GeoBuilder` (sticky state: `.surf().tint().ao().emit().rough().seed()`, or `.set(id, tint, {ao,emit,rough,seed})`; primitives: `box quad bevelBox extrudeZ shape cyl tube sphere lathe append addGeometry`; matrix stack), `instanced()`, `finishMesh()`, `M4()`.
  Default UVs are metres so library surfaces tile at real-world scale. `ao` per vertex: USE IT (dark at bases, under ledges, in recesses) — it is most of the realism.
* Emissive: `.emit(e)` = radiance multiplier 0..60 on the tint. Typical: lit sign 3–6, LED screen 3–5, lamp globe 12–25, train destination LED 8, headlight 40.
* Probes: every zone is captured into a reflection/irradiance probe at boot (from its middle, exceptions in `AT`, `gfx/probes.js`), so emissive geometry really lights its zone (diffuse + reflections). What a probe shows sharply stands still on the screen while the world rushes past: on the train roofs it is therefore read at roughness .32 or more (`probeRough`), and the moving picture in the roof comes from the planar mirror alone. A new surface at roof height must not read a sharp probe either. Interiors (S 706–1034, |x|<17, y<17) receive no sun except what the shadow map lets through near the portals.
* Shadows: objects on layer 1 cast (default in `finishMesh`; pass `{cast:false}` for tiny/flat things).
* Chunks: `world.add({ s0, s1, object, lod?, lodDist?, update?, behind?, far?, name })`; model with local z = -(S - s0). 40–80 m chunks. `far` extends view distance for tall landmarks.
* Transparent/additive things go in `ctx.fxScene` (plain ShaderMaterial, HDR colour, `depthWrite:false`).
* `src/world/signs.js`: `registerSign(name,w,h,draw)` at import time, `signUV(name)` inside builders, `bitcoinB(ctx,x,y,capHeight)` draws the ₿ glyph as a path. Atlas 4096² shared by everybody: budget per module in your brief. Fonts available in canvas (bundled, OFL): `Anton, Abril, Alfa, Lobster, Oswald (600), Inter (500/800), Playfair (700), ShareMono` — see `src/world/fonts.js`; do not rely on system fonts.

## Start, tiers and real devices
* **Boot order** (`main.js`, every step is a `stage()` with its share of the bar): loading screen of the page itself → ui → shaders everybody needs go to the driver → fonts → signs → surfaces → sky →
  modules in the order of `modules.js` (their shaders are submitted right after each one) → textures → wait for the shaders → probes → `upload` and `tour` → warm-up frames.
* **`gfx/warm.js`** moves everything a driver does lazily behind the bar. `submit()` compiles in the background (KHR_parallel_shader_compile), `draw()` draws every program once into the real targets
  (Direct3D builds a second shader variant at the first draw into several targets, Metal and Vulkan a pipeline per target format), `tour` in `main.js` renders one frame in every kind of place.
  If you make a material during play, or swap materials, create both at build time and let them be found: put them on an object in the scene, or call `ctx.warm.submit([material])`. Swapped-in variants must also be drawn by the tour.
  On a software renderer and in `?manual` mode both steps are skipped; `?warm` forces them.
* After the start the big canvases behind the static textures and the main-memory copy of all `GeoBuilder` geometry are given back (`warm.release`, not in `?manual` mode). Never set `needsUpdate` on a canvas texture
  and never read or clone the vertices of a finished geometry during play; animate in the shader or use a small DataTexture.
* **Tiers** (`gfx/quality.js`): `guessTier()` decides from renderer name, device class, memory and a short speed test. `AutoScale` then keeps the frame time at the period of the display (or the longest multiple that is
  still 58 fps): resolution first, then `pipeline.lite` 1 and 2, and it recognises a processor limit, a 30 Hz display, and a display beat that was measured while the browser held the page back. Simulated by `node tests/scale.test.mjs`.
  `renderSize()` turns window, tier, scale and lite into the internal and the canvas size. The pixel limit of the tier comes BEFORE the dynamic scale, otherwise the scale does nothing on HiDPI screens.
  lite 1: no planar mirror, far shadow maps half as often, 85 % view distance, 75 % canvas pixels. lite 2: no shafts, motion blur, AO, SSR either, far shadow maps rarer still, 68 % view distance, half the canvas pixels. Every step has to save something in every tier (checked by `limits.mjs`).
  `ctx.setQuality('low' | 'medium' | 'high' | 'ultra' | 'auto')` keeps the player's own choice and reloads: that is all a switch in the menu has to call.
* **Idle**: 40 frames after a pause nothing is drawn any more, until the game goes on or the window changes its size.
* **Limits**: 16 samplers, 224 / 256 uniform vectors, 15 varyings, 16 attributes, 4 colour outputs. `node tests/limits.mjs` checks every linked program, feedback loops, late compiles and the memory per tier (low 250 MB, medium 700 MB).
* **Shader rules that software GL does not enforce**: no implicit-gradient reads (`texture`, `dFdx`, `fwidth`) inside loops or after a non-uniform `return`/`discard`, use `textureLod` or `textureGrad`; `pow(x, y)` only with x ≥ 0
  (write `saturate(1.-dot(a,b))`, `sq(x)`), never `normalize` a vector that can be zero, never `sqrt` of a negative. A NaN that reaches a half-float target spreads through
  bloom and history. Only the probe filter replaces it by black so far, so every shader has to stay clean by itself.
* **Change of the day** (`ctx.setTimeOfDay`): the sky in 40 to 200 strips (by pixels and measured speed), then one shadow cascade, one cube face or two filter levels per frame (`probes.tick`), all targets are allocated at boot (`probes.prepare`).
* The page runs from `file://` and in a sandboxed frame with a strict content policy: no fetch, workers only from blobs and always with a fallback on the main thread, every storage access in `try`.

## Budgets (tier "high", desktop GPU, 60 fps)
Zone total (all its chunks): ≤ 90 draw calls, ≤ 1.0 M triangles counting instances; any 1 frame ≤ 330 calls / 2.6 M tris overall at medium (all passes). Boot ≤ 6 s overall on a laptop (each module ≤ 400 ms here).
Use `ctx.quality.density` (0.45…1) to thin out people/cars/leaves/details. No per-frame allocations. Nothing may hitch during play: build everything at boot.

## Theme
Runner: orange hoodie with a white ₿ on the back. Coins: gold ₿. Zones: GENESIS QUARTER (2009, brick tenements) → HODL AVENUE → GENESIS TUNNEL → MEMPOOL CENTRAL station (transactions waiting…, mining racks behind the platforms) → COLD STORAGE (steel vault tunnel with a giant vault-door ring) → LIGHTNING BRIDGE → HASHRATE CANYON → SATOSHI SQUARE (LED billboards).
Vocabulary for signs: RUN A NODE · HODL · 21,000,000 · VIRES IN NUMERIS · STACK SATS · NOT YOUR KEYS, NOT YOUR COINS · DON'T TRUST, VERIFY · TICK TOCK NEXT BLOCK · PROOF OF WORK · 10,000 ₿ PIZZA · WHITEPAPER BOOKS · SEED PHRASE FLORIST · LEDGER & SONS · MERKLE TREE NURSERY · NONCE NOODLES · HALVING DINER · GENESIS BLOCK 03/JAN/2009 · LIGHTNING LAUNDRY · DIFFICULTY GYM · MEMPOOL BAR · SATS SALOON · COLD STORAGE CO. · BLOCK 981,000 …
Train destinations: GENESIS LOCAL, MERKLE EXP, HALVING LOOP, HODL LINE, LIGHTNING EXP, MEMPOOL SHUTTLE, with coloured round bullets (₿ ⚡ N S H M).

## Module contracts
| module | file(s) | API |
|---|---|---|
| street kit | `world/streetkit.js` | `ctx.kit` : `road(g,{x0,x1,z0,z1,y,dir,lanes,marks,crosswalks:[z..],busLane,wet})`, `sidewalk(g,{x0,x1,z0,z1,y})` (z0 > z1; pushes into a GeoBuilder); `traffic(group,{x,y,z0,z1,dir:+1 away/-1 towards,speed,gap,mix,seed})`, `parked(group,{x,y,z0,z1,dir,seed})`, `people(group,{x0,x1,y,z0,z1,count,walk,seed})`, `trees(group,{list:[[x,y,z,scale]],seed})`, `furniture(g,{x,y,z0,z1,side,seed})` (lamps, hydrants, bins, stalls, awnings…). group = chunk object; each returns `null` or `update(dt,t)`; call it from your chunk's `update`. |
| trains | `game/trains.js` | `acquire({cars, line, kind:'parked'|'tail'|'head', seed}) -> Object3D` spanning local z 0 (end facing the runner, a cab) … `-(cars*18-0.8)`, x-centred on a track, y=0 rail; `release(o)`; `length(cars)`; outer decorative trains run by itself via `postUpdate`. Roof running surface is exactly `TRAIN.ROOF_Y`, nothing on the roof centre (|x|<1.1) sticks out more than 6 cm. |
| props | `game/props.js` | `gantry()` overhead hazard board (slide under: free height 1.2 m above roof, board 1.2–1.95, frame to 3.2), `barrier()` (jump over: 0.95 m high) — origin on the roof at lane centre, facing +z; `release(o)`; `coins(list,t)` with list items `{x,y,s,taken}` in train frame; `burst(pos:Vector3 world, vel, n)` coin scatter; `sparkle(pos)`; `dust(pos, k)`; |
| runner | `game/runner.js` | `{group, update(dt, st)}`; group origin = feet, faces -z. `st = {state:'idle'|'run'|'jump'|'fall'|'land'|'slide'|'hit'|'dead', phaseT (s in state), speed, vy, vel:Vector3 world m/s, lean (-1..1 lateral), side (-1/0/1 lane change dir), time}` |
| track | `world/track.js` | deck, rails, ties, third rail, catwalks for |x| ≤ 13.2 in every zone |

## Working here
* Dev build + screenshots (software GL, ~0.3–1.5 s per frame at 960×540):
  `node tools/build.mjs --dev --out .shots/<you>.html && node tools/shot.mjs --html .shots/<you>.html --out .shots/<you>.png --S 60,140 --steps 8`
  Options: `--cam '{"x":0,"y":6.25,"yaw":0,"pitch":-11.8,"speed":0,"fov":60}'` free camera, `--query "only=track,genesis,trains,game&probes=0"` to load only some modules / probes (`noprobe` = no capture), `--w 1280 --h 720`, `--eval "<js>"` (access `RB.ctx`), `--full` (DOM UI too). `tools/sheet.sh out.png a.png b.png` makes a contact sheet. Then LOOK at the PNG with the Read tool. Compare side by side with `.shots/ref/`.
* Several people work in this tree at the same time: edit ONLY the files you own, name temp files `.shots/<you>*`, never run git commands, never touch `index.html`, do not install packages. If another module is broken use `only=` to exclude it. Machine has 4 cores: keep renders small, one at a time.
* Iterate on what you SEE. Budget at least 6–10 look→critique→fix rounds; be ruthless: name the three things that look most fake, fix them, repeat.
