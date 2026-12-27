# How it has to look

Quality bar: **the realism and density of a current big-budget game**, frame by frame, at 60 fps in a browser.

1. **Five lights, five moods**, never one yellow filter: *dawn* rose and pale gold in thin haze, cool shade; *day* deep blue sky, hard white sun, saturated festival colours, crisp shade; *sunset* red-gold low sun from ahead, violet shade, glowing leaves; *dusk* deep blue snow light against hundreds of small warm lights; *night* black-blue with neon and lanterns in wet reflections. Shade is always cooler than light. The places beyond the year bring eight more (`src/gfx/sky.js`): *firstsun*, *deep*, *cave*, *moonlit*, *pearl*, *ember*, *high*, *galaxy*; from the second round on the old places borrow them.
2. **Water is the second star.** It fills the gaps between the boats and both sides: a real mirror broken by ripples, darker and clearer when one looks down, bright towards the horizon, wakes and foam at the hulls, petals, leaves or snow on it, lanterns drawn out into long trembling streaks.
3. **Real carpentry.** Roofs have thickness, curved eaves, round end tiles, ridge ornaments, rafters below. Walls have posts, sills, plinths, gutters, shadow gaps. Wood is weathered, sun-bleached at the edges, darker where water runs. Nothing is a box with a texture.
4. **Density with order.** Wherever the eye lands there is something of middle size: buckets, umbrellas, laundry, signs, steps, ropes, pots, cats on a wall, smoke. But big calm shapes hold it together: roof planes, plaster walls, the sky, the water.
5. **Frames and depth**: something close passes overhead or beside him every one to two seconds; behind it a second layer; behind that a landmark on the axis, seen long before one arrives, softened by air.
6. **Readable**: the hero (hat, box with golden seams, vermilion scarf) is the clearest shape in the lower middle; coins are small sparks of gold; obstacles carry their own light. No vermilion or gold surface directly behind them for long.
7. **Motion**: near things blur at the edges of the frame, the hero and the axis stay sharp, thin lines do not crawl, nothing pops up closer than 250 m, no z-fighting, no floating parts, no light leaks.
8. **Not a postcard shop.** Restraint, wear, asymmetry, real proportions (bay about 1.8 m, door 1.75 m, storey 2.6–3 m, eaves 0.9 m out). Correct Japanese everywhere.

Numbers: `python3 tools/look.py a.png b.png` prints exposure percentiles and the colour of shadows / mids / highlights.
