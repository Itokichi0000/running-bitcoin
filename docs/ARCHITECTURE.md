# からくり飛脚 — architecture contract

A photoreal endless runner through an original Japanese world, ONE self-contained `index.html` (double-click to play, zero network requests, everything procedural).
**Read `docs/WORLD.md` first** (what the world is), then `docs/LOOK.md` (how it has to look). The picture must read as a photograph of a lavish film set, not as a "WebGL demo".
The code base comes from an earlier city runner; its last state is kept outside the tree in `/tmp/claude-0/s/007051628167/scratchpad/old/` as a source of techniques (instancing pools, window shaders, people, trees). Take methods from there, never its content.

## Coordinates
Metres. `+x` right, `+y` up, `-z` = direction of travel. `y = 0` = **water of the canal**. Distance `S = -worldZ mod LOOP` (ring of 2040 m, zones in `src/config.js`). Lanes at x = -3.7, 0, 3.7: chains of boats, roofs at y = 3.8.
Outer lanes with other people's boats at x = ±9.4 where the channel is wide. The channel is open water for |x| < `waterHalf(S)` (13.4 m, on the aqueduct 7.3 m). **Zone builders place things only at |x| > 13.5** (aqueduct: |x| > 7.4), quays normally at `CANAL.QUAY_Y` = 1.6; steps, piles, jetties and moored small boats may reach in to |x| = 11.6 where no outer boats run (canal.js / boats.js know where they run).
Things may cross overhead when their underside is **above y = 10.6** over |x| < 6 (the camera jumps to about 8.6). Frames that he passes *under* are the best thing one can give this camera: bridges, gates, ropes with lanterns, branches.
The camera (`CAM`: 3.4 m behind and 2.45 m above the runner's feet = 6.25 m above the water, 11.8° down, 60° field of view, vanishing point at about 35 % of the height) moves at 23+ m/s: what matters are the quay from above, floors 1–4, eaves and roof planes seen from just above, everything on the axis, and the mirror image of all that in the water.

## Rendering (own shaders on top of three.js; no three.js lights / materials)
* `src/gfx/materials.js` — one uber-material `ctx.mats.surface`. Geometry says which surface it is per vertex (`SURF.*` in `gfx/surf_ids.js`, with uv conventions). Merge aggressively: a 60 m chunk should be 1–6 draw calls. `mats.surface2` = double-sided. `mats.boat` = anything inside `ctx.boatFrame` (moves with the boats).
  `mats.surfaceInstVel` = InstancedMesh with per-instance velocity. `mats.surfaceMoving()` = own `uVel` (set to the world displacement of this frame; needed for correct anti-aliasing and motion blur of moving things).
  `mats.make({...})` = custom surface shader (fills `Surf s`), gets sun, cascaded shadows, probes, MRT outputs.
* `src/gfx/geo.js` — `GeoBuilder` (sticky state: `.surf().tint().ao().emit().rough().seed()`, or `.set(id, tint, {ao,emit,rough,seed})`; primitives: `box quad bevelBox extrudeZ shape cyl tube sphere lathe append addGeometry`; matrix stack), `instanced()`, `finishMesh()`, `M4()`. Default UVs are metres. `ao` per vertex: USE IT (dark at bases, under eaves, in recesses).
* Emissive: `.emit(e)` = radiance multiplier 0..60 on the tint. Typical: paper lantern 4–8 (use `SURF.LANTERN`), lit paper window 2–4, LED screen 3–5, naked flame 20.
* **Lamps follow the light of the day**: `uLamp` (0..1, `G.uLamp`) scales `LANTERN`, `SHOJI`, `LATTICE`, `SHOP`, `CABIN`: about .55 at dawn, .12 at day, .6 at sunset, 1 at dusk and night. `uNight` (0..1) says how dark it is.
* **Light = place.** Every zone has its own sky (`ZONES[i].sky`: dawn, day, sunset, dusk, night). All five are baked at boot; around a zone border the sun, sky, fog and exposure glide from one to the next while he runs (gfx/sky.js, gfx/daylight.js). Between day and sunset this happens unseen, inside the mill. Model for the light of your zone; nothing has to work in another one.
* Probes: every zone is captured into a reflection / irradiance probe at boot under its own light, so emissive geometry really lights its zone. Inside `INDOOR` (S 800–1060) no sun except what the shadow map lets in, plus `world/indoor_light.js`.
* **Water mirror**: at medium and above the scene above y = 0 is drawn a second time, mirrored, at reduced size. Set `mesh.userData.noMirror = true` on anything whose mirror image nobody will miss (paving, things lower than .5 m, small stuff far from the water, back sides), it halves its price.
* Shadows: objects on layer 1 cast (default in `finishMesh`; pass `{cast:false}` for tiny / flat things).
* Chunks: `world.add({ s0, s1, object, lod?, lodDist?, update?, behind?, far?, name })`; model with local z = -(S - s0). 40–80 m chunks. `far` extends the view distance for landmarks.
* Transparent / additive things go in `ctx.fxScene` (plain ShaderMaterial, HDR colour, `depthWrite:false`); to sit in the air like everything else use `pipeline.airUniforms` (see pipeline.js).
* `src/world/signs.js`: `registerSign(name,w,h,draw)` at import time, `signUV(name)` inside builders, `bitcoinB(ctx,x,y,capHeight)` draws the ₿ glyph as a path. One atlas of 4096² for everybody: budget in your brief. Fonts: `src/world/fonts.js`.
* Weather by place in `world/weather.js` (petals, leaves, snow, fireflies, mist, fireworks).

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
* The page runs from `file://` and in a sandboxed frame with a strict content policy: no fetch, workers only from blobs and always with a fallback on the main thread, every storage access in `try`.

## Budgets (tier "medium", 60 fps on a laptop)
Any one frame ≤ 330 draw calls and ≤ 2.6 M triangles in ALL passes together (camera + mirror + shadows). For a zone that means: ≤ 70 draw calls and ≤ 0.55 M triangles in view from any place, counting instances, before the mirror. Boot: each module ≤ 300 ms here.
Use `ctx.quality.density` (0.45…1) to thin out people / leaves / details. No per-frame allocations. Nothing may hitch during play: build everything at boot. Give chunks a `lod` beyond about 170 m.

## Module contracts
| module | file(s) | API |
|---|---|---|
| **wa** (architecture kit) | `world/wa*.js` | pure functions that push into a GeoBuilder: tiled / thatched / shingled roofs with real eaves, town houses, inns, storehouses, watch towers, gates, walls, quays and steps, bridges, fences, stalls, lanterns, shop curtains, signs … documented at the top of `wa.js`; `lod` flag everywhere |
| **life** | `world/life*.js` → `ctx.life` | instance pools: `trees(group,{kind:'sakura'|'pine'|'maple'|'willow'|'bamboo'|'cedar'|'bush', list:[[x,y,z,scale,yaw?]], seed})`, `people(group,{x0,x1,y,z0,z1,count,walk,dress:'spring'|'summer'|'autumn'|'winter'|'neon'|'worker',seed})`, `boats(group,{...})` small boats, `banners(group,{list})` tall cloth banners, `streamers(group,{a,b,...})` carp streamers and cloth on ropes, `birds(...)`; documented at the top of `life.js`. The pools update themselves |
| **canal** | `world/canal.js` | the water of the whole ring, wakes, foam at the walls, water spilling from the aqueduct |
| **weather** | `world/weather.js` | particles by S |
| **boats** | `game/boats.js` | `acquire({cars, line, kind, seed}) -> Object3D` spanning local z 0 (end facing the runner) … `-(cars*18-0.8)`, x-centred on a lane, y=0 water; `release(o)`; `length(cars)`; outer boats run by themselves via `postUpdate`; `lamps`. Roof running surface is exactly `BOAT.ROOF_Y`, nothing on the roof centre (|x|<1.1) sticks out more than 6 cm. `kind`: 'tail' stern towards the runner, 'head' bow towards him, 'parked' |
| **props** | `game/props.js` | `lintel()` (slide under: free height 1.2 m above the roof, solid 1.2–1.95, posts to 3.2), `cargo()` (jump over: 0.72 m high) — origin on the roof at lane centre, facing +z; `release(o)`; `coins(list,t)`; `burst(pos, vel, n)`; `sparkle(pos)`; `dust(pos,k)`; `sparks(p,k,side)` |
| **runner** | `game/runner.js` | `{group, update(dt, st)}`; group origin = feet, faces -z. `st = {state:'idle'|'run'|'jump'|'fall'|'land'|'slide'|'hit'|'dead', phaseT, speed, vy, vel, lean, side, time}` |

## Working here
* Dev build + screenshots (software GL, about 0.3–1 s per frame at 960×540):
  `node tools/build.mjs --dev --out .shots/<you>.html && node tools/shot.mjs --html .shots/<you>.html --out .shots/<you>.png --S 60,140 --steps 8`
  Options: `--cam '{"x":0,"y":6.25,"yaw":0,"pitch":-11.8,"speed":0,"fov":60}'` free camera, `--query "only=canal,spring,boats,game&probes=1"` to load only some modules / probes (`noprobe` = no capture), `--w 1280 --h 720`, `--q low|medium|high`, `--eval "<js>"` (access `RB.ctx`), `--full` (DOM UI too).
  `tools/film.mjs --html … --out x.mp4 --S 100 --sec 2 --fps 30 --w 640 --h 360 --sheet 12` motion check. `tools/sheet.sh out.png a.png b.png` contact sheet. Then LOOK at the PNG with the Read tool.
* Several people work in this tree at the same time: edit ONLY the files you own, name temp files `.shots/<you>*`, never run git commands, never touch `index.html`, do not install packages. A file with a syntax error is replaced by its last good version in dev builds. The machine has 4 cores and 3 render slots: keep renders small, one at a time, never wait for one longer than two minutes, stop only processes you started.
* Iterate on what you SEE. At least 6–10 look→critique→fix rounds; be ruthless: name the three things that look most fake, fix them, repeat.
