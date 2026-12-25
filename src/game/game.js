// STUB game: auto-run down the middle lane so every module can be seen in context.
import * as THREE from 'three';
import { TRAIN, CAM, CAR_PITCH, LANES, LOOP } from '../config.js';
import { DEG, mod } from '../util.js';
export default function build(ctx) { const { camera, mods } = ctx; const v = new THREE.Vector3(); let s = 0, S = 0, placed = null; const RUN = 15, ROLL = 8; const objs = [];
  function lay(at) { for (const o of objs) o.removeFromParent(); objs.length = 0; const T = mods.trains, P = mods.props; if (!T) return; const put = (l, s0, cars) => { const o = T.acquire({ cars, line: objs.length, seed: objs.length }); o.position.set(LANES[l], 0, -s0); o.updateMatrix(); ctx.trainFrame.add(o); o.updateMatrixWorld(true); objs.push(o); };
    put(1, at - 40, 12); put(0, at - 10, 2); put(0, at + 45, 5); put(2, at + 14, 4); put(2, at + 110, 4); if (P) { const g = P.gantry(); g.position.set(LANES[0], TRAIN.ROOF_Y, -(at + 62)); ctx.trainFrame.add(g); objs.push(g); const b = P.barrier(); b.position.set(LANES[2], TRAIN.ROOF_Y, -(at + 34)); ctx.trainFrame.add(b); objs.push(b); } placed = at; }
  const coins = []; const st = { state: 'run', vel: v, speed: RUN };
  return { seek(x) { S = x; s = 0; ctx.moveTrainFrame(-S); lay(0); coins.length = 0; for (let i = 0; i < 12; i++) coins.push({ x: 0, y: TRAIN.ROOF_Y + 1, s: 12 + i * 2.2 }); camera.position.z = -S; },
    update(dt, t) { if (placed === null) this.seek(0); s += RUN * dt; S += (RUN + ROLL) * dt; ctx.moveTrainFrame(ctx.trainFrame.position.z - ROLL * dt); const wz = ctx.trainFrame.position.z - s; v.set(0, 0, -(RUN + ROLL)); mods.runner?.group.position.set(0, TRAIN.ROOF_Y, wz); mods.runner?.update(dt, { ...st, time: t }); mods.props?.coins(coins, t); camera.position.set(0, TRAIN.ROOF_Y + CAM.UP, wz + CAM.BACK); camera.rotation.set(CAM.PITCH * DEG, 0, 0, 'YXZ'); } }; }
