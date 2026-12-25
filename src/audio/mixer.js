// Arrangement: gain of every stem per part of the city. The hook (bars 8-15) starts when the boat leaves the tunnel.
export const MIX = {
  title:   { kick: 0,   top: .22, bass: 0,   keys: .6,  guitar: .4, lead: 0,  strings: .12, pad: .42, arp: 0 },
  spring: { kick: .54, top: 1.05, bass: .33, keys: .8, guitar: 1.1, lead: .4, strings: .2, pad: 0,  arp: 0 },
  matsuri:  { kick: .54, top: 1.05, bass: .33, keys: .8, guitar: 1.1, lead: .55, strings: .4, pad: 0,  arp: 0 },
  torii: { kick: 0,   top: .16, bass: 0,   keys: .4,  guitar: 0,  lead: 0,  strings: 0,  pad: .6,  arp: 0 },
  mill:    { kick: 0,   top: 0,   bass: 0,   keys: .1,  guitar: 0,  lead: 0,  strings: .25, pad: .8, arp: .3 },
  vault: { kick: 0,   top: .16, bass: 0,   keys: .2,  guitar: 0,  lead: 0,  strings: .1, pad: .56, arp: .5 },
  gorge:  { kick: .58, top: 1.15, bass: .36, keys: .72, guitar: 1.0, lead: .66, strings: .55, pad: 0,  arp: .3 },
  castle: { kick: .56, top: 1.1, bass: .35, keys: .74, guitar: 1.0, lead: .5, strings: .4, pad: 0,  arp: .95 },
  neon:  { kick: .58, top: 1.15, bass: .36, keys: .72, guitar: 1.0, lead: .62, strings: .5, pad: 0,  arp: .95 },
  over:    { kick: 0,   top: 0,   bass: 0,   keys: .3,  guitar: 0,  lead: 0,  strings: 0,  pad: .5,  arp: 0 },
};
// low-pass on the music bus, reverb send, side-chain depth, ambience levels
export const SPACE = {
  title:   { lp: 1500,  send: .1,  duck: 0,   city: .55, wind: .25, rumble: .3, crowd: 0 },
  spring: { lp: 20000, send: 0,   duck: .5,  city: .5,  wind: .5,  rumble: .5, crowd: 0 },
  matsuri:  { lp: 20000, send: 0,   duck: .5,  city: .55, wind: .5,  rumble: .5, crowd: .08 },
  torii: { lp: 2400,  send: .3, duck: 0,   city: 0,   wind: .3, rumble: .85, crowd: 0 },
  mill:    { lp: 6000,  send: .5,  duck: 0,   city: 0,   wind: .15, rumble: .5, crowd: .3 },
  vault: { lp: 3200,  send: .35, duck: 0,   city: 0,   wind: .4,  rumble: .9, crowd: 0 },
  gorge:  { lp: 20000, send: 0,   duck: .55, city: .15, wind: .9,  rumble: .6, crowd: 0 },
  castle: { lp: 20000, send: .02, duck: .55, city: .6,  wind: .45, rumble: .5, crowd: .08 },
  neon:  { lp: 20000, send: .03, duck: .55, city: .6,  wind: .4,  rumble: .5, crowd: .45 },
  over:    { lp: 1100,  send: .3,  duck: 0,   city: .4,  wind: .3,  rumble: .2, crowd: 0 },
};
export const SECTION = { gorge: 8, neon: 8, torii: 0, mill: 0 };   // used by tests/audio.mjs only
