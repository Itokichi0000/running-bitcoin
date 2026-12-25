// STUB — see docs/ARCHITECTURE.md for the contract. All functions add to `group` (a chunk Object3D, local z = -(S - s0)) and return an optional update(dt,t).
export default function build(ctx) {
  const kit = ctx.kit = {
    road(g, opt) { const { SURF } = ctx; g.set(SURF.ASPHALT).box(opt.x0, opt.y - .3, opt.z1, opt.x1, opt.y, opt.z0, { skip: '-y' }); },
    sidewalk(g, opt) { const { SURF } = ctx; g.set(SURF.SIDEWALK).box(opt.x0, opt.y - .3, opt.z1, opt.x1, opt.y + .15, opt.z0, { skip: '-y' }); },
    traffic(group, opt) { return null; },
    parked(group, opt) { return null; },
    people(group, opt) { return null; },
    trees(group, opt) { return null; },
    furniture(g, opt) { return null; },
  };
  return kit;
}
