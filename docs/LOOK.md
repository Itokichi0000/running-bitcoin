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

## Rules
- The camera is `RB.seek(S)` gameplay framing. Judge there first, then in motion (`tools/film.mjs`).
- Budget per frame at medium: ≤ 330 draw calls, ≤ 2.6 M triangles (all passes). Spend detail where the gameplay camera sees it: the first 120 m, both sides, from street level to about 25 m up.
- Nothing may pop in closer than ~250 m; no z-fighting, no floating parts, no light leaks.
- Original, fictional signs only. No real brands, logos, people or national flags. No price promises.
