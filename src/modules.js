// Registry of content modules, built in this order. Each module: { id, build(ctx) -> api }.
// The returned api may expose: postUpdate(dt, t) | shift(dz) (floating-origin jump) | seek(S)
import ui from './ui/ui.js';
import life from './world/life.js';
import boats from './game/boats.js';
import props from './game/props.js';
import canal from './world/canal.js';
import spring from './world/spring.js';
import matsuri from './world/matsuri.js';
import torii from './world/torii.js';
import mill from './world/mill.js';
import vault from './world/vault.js';
import gorge from './world/gorge.js';
import castle from './world/castle.js';
import neon from './world/neon.js';
import far from './world/far.js';
import horizon from './world/horizon.js';
import weather from './world/weather.js';
import runner from './game/runner.js';
import audio from './audio/audio.js';
import game from './game/game.js';

export const MODULES = [
  { id: 'ui', phase: 'ui', build: ui },
  { id: 'audio', phase: 'ui', build: audio },             // starts rendering sound in a worker while the world is built
  { id: 'life', build: life, always: true },              // trees, people, other boats, birds, banners — ctx.life
  { id: 'boats', build: boats },                          // boat chains of the three lanes + outer lanes
  { id: 'props', build: props },                          // obstacles, coins, bursts
  { id: 'canal', build: canal },                          // the water
  { id: 'spring', build: spring },
  { id: 'matsuri', build: matsuri },
  { id: 'torii', build: torii },
  { id: 'mill', build: mill },
  { id: 'vault', build: vault },
  { id: 'gorge', build: gorge },
  { id: 'castle', build: castle },
  { id: 'neon', build: neon },
  { id: 'far', build: far },                              // the canal that is on no map: eight places that are built while he runs towards them
  { id: 'horizon', build: horizon },                      // mountains, far towns
  { id: 'weather', build: weather },                      // petals, leaves, snow, fireflies, mist, fireworks
  { id: 'runner', build: runner },
  { id: 'game', build: game },
];
