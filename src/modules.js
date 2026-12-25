// Registry of content modules, built in this order. Each module: { id, build(ctx) -> api }.
// The returned api may expose: postUpdate(dt, t) | shift(dz) (floating-origin jump) | seek(S)
import ui from './ui/ui.js';
import streetkit from './world/streetkit.js';
import trains from './game/trains.js';
import props from './game/props.js';
import track from './world/track.js';
import genesis from './world/genesis.js';
import avenue from './world/avenue.js';
import tunnel from './world/tunnel.js';
import bridge from './world/bridge.js';
import midtown from './world/midtown.js';
import square from './world/square.js';
import skyline from './world/skyline.js';
import runner from './game/runner.js';
import audio from './audio/audio.js';
import game from './game/game.js';

export const MODULES = [
  { id: 'ui', phase: 'ui', build: ui },
  { id: 'audio', phase: 'ui', build: audio },             // starts rendering sound in a worker while the city is built
  { id: 'streetkit', build: streetkit, always: true },   // roads, traffic, people, trees — ctx.kit
  { id: 'trains', build: trains },                        // train kit + outer decorative trains
  { id: 'props', build: props },                          // gantries, barriers, coins, bursts
  { id: 'track', build: track },                          // elevated deck, rails, ties, catwalks (all zones)
  { id: 'genesis', build: genesis },
  { id: 'avenue', build: avenue },
  { id: 'tunnel', build: tunnel },
  { id: 'bridge', build: bridge },
  { id: 'midtown', build: midtown },
  { id: 'square', build: square },
  { id: 'skyline', build: skyline },
  { id: 'runner', build: runner },
  { id: 'game', build: game },
];
