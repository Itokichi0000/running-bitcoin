# Look target (phase 2)

The goal the owner set: **at least the quality of the reference clip**. Reference stills: `.shots/ref/t*.jpg` (1920x1080), contact sheets `.shots/refA.png` … `refD.png`.
Numbers: `python3 tools/look.py <ref stills> <our stills>` prints exposure percentiles, saturation and the colour of shadows / mids / highlights / sky / roof.

## What the reference does (and we must match)
1. **Cool shade, warm light.** Shaded surfaces are neutral to blue (shadows ≈ 30 26 29, mids ≈ 82 76 74), only sunlit surfaces and highlights are warm (≈ 170 152 137). Olive, mustard or brown shade is wrong.
2. **Clear air near, golden haze far.** Everything within ~150 m has full contrast. Haze only builds up beyond that, and mostly towards the sun. No veil over near buildings, no milky wall on the sun side.
3. **Deep blue sky** between bright, sunlit cumulus and gold cirrus. On the bridge the **sun disk itself is in frame**, right of the vanishing point, with a glitter path on the river.
4. **Roofs are polished metal**: sky and buildings are reflected sharply in the sheet between pale ribs, the runner has a visible mirror image, sun streaks run along the ribs. In shade they read blue-steel (≈ 58 72 96), never brown, never flat white.
5. **Density.** Wherever the eye lands there is mid-scale detail: fire escapes with stuff on them, awnings, shop interiors, rooftop tanks, people, cars with lights, wires, flags, steam. No large empty wall, no repeated window without variation in blinds, light and depth.
6. **Readable silhouettes**: the runner is the only strongly saturated large shape in the lower centre; coins are small gold accents.
7. **Motion blur** on near geometry at the frame edges, the runner and the far city are sharp.

## State after the light pass (what changed under you)
- The sun is now LOW and ahead-right: azimuth 26 deg, elevation 13 deg (`src/config.js`). Long shadows, left facades catch raking light, right facades are in cool shade and must live from lit windows, shops, signs, sky fill and rim light. The sun reaches a point only if nothing within 26 deg right of the axis rises above ~13 deg: a block at x = +100 m that is taller than ~50 m throws shade over the deck 230 m before it. Use that on purpose (sun pools and shade alternate in the clip), do not shade a whole zone by accident.
- Air is clear (`look.fog` .0016 with a steep curve: 2 % at 100 m, 8 % at 200 m, 60 % at 700 m; over the river `look.river` takes it down to 40 % of that, so that haze starts at the far bank), sky is deeper blue, roofs are glossier (rough about .2).
- Camera is flatter and closer, like the clip: vanishing point at about 35 % of the frame height, runner about 35 to 40 % of the frame height, camera follows the runner's lane (x * .94). It lowers further in slides. So more sky, upper facades (up to about 35 m at 60 m distance) and roof reflections are in view than before.

## Tools
- `node tools/build.mjs --dev --out .shots/<you>.html` then
- `node tools/ab.mjs --html .shots/<you>.html --out .shots/<you>-v --steps 3 --versus t3.2,t9.0` = sheet with the reference still LEFT and our matching frame RIGHT (same place on the route, same pose). All pairs: t0.5 t3.2 t6.0 | t9.0 t12.0 | t14.5 t16.5 t19.0 t21.0 | t24.0 t26.0 t28.7 t31.5 | t35.0 t38.5 | t41.5 t43.5. Max 4 pairs per call.
- `node tools/ab.mjs --html … --S 150,1290 --set "a=" --set "b=look.fog=.0007"` = same frame under several live settings in one boot (ctx, look, G, RB are in scope).
- `node tools/film.mjs --html … --out x.mp4 --S 100 --sec 2 --fps 30 --w 640 --h 360 --sheet 12` = motion check (popping, shimmer, animation).
- `python3 tools/look.py a.png b.png` = colour and exposure numbers.
- Add `--query "only=ui,game,trains,props,runner,track,<your modules>"` for faster boots while iterating; judge the final state in the full build.

## Rules
- The camera is `RB.seek(S)` gameplay framing. Judge there first, then in motion (`tools/film.mjs`).
- Budget per frame at medium: ≤ 330 draw calls, ≤ 2.6 M triangles (all passes). Spend detail where the gameplay camera sees it: the first 120 m, both sides, from street level to about 25 m up.
- Nothing may pop in closer than ~250 m; no z-fighting, no floating parts, no light leaks.
- Original, fictional signs only. No real brands, logos, people or national flags. No price promises.
