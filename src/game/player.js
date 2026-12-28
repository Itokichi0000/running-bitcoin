// Runner physics — pure logic (no rendering), fixed small steps. Emits events: jump, land, slide, lane, bump, edge, hit (price, front), shield, dead (front, price), coin, pickup, near (type, coins), pass, smash (obstacle), touch (lantern, step in the row), rewind (price, front: he could not pay and has wound himself up again), spent (the charm he set out with is used up)
//   the arts of the couriers (goods.js ARTS): ram (koban that fell out), thread (the second jump), clock (time slows: `tick` seconds are left), mend (price that he did not pay, front), ready (art: he can do it again; the lantern: he has come into the dark)
// obstacles: 'lintel' slide under it, 'cargo' jump over it, 'wall' (the grille, a stack of barrels, a spinning top, an umbrella) closes the lane: only another lane helps. What kind of thing it is (o.kind, tuning.js STEPS) makes no difference here
import { T, runSpeed, rollSpeed, hitCost, laneTime } from './tuning.js';
import { LANES, dark } from '../config.js';
import { course } from '../course.js';
import { PLAIN, ARTS } from './goods.js';

// how much faster lightning makes him: less and less, because the further he gets, the closer the pauses between two obstacles are cut to his own speed
const boost = s => 1.02 + .20 * Math.exp(-Math.max(0, s - 300) / 900);

export class Player {
  // kit: what he has learnt (goods.js kitOf). PLAIN: the player whose difficulty was approved. Set it before reset()
  constructor(level, emit = () => {}) { this.level = level; this.emit = emit; this.kit = PLAIN; this.reset(); }
  reset() { Object.assign(this, { s: 0, x: LANES[1], y: T.ROOF, vy: 0, lane: 1, from: 1, laneT: 1, x0: 0, side: 0, state: 'run', stT: 0, slideT: 0, grounded: true, coyote: 0, buf: 0, bufA: null, coins: this.kit.purse, taken: 0, inv: 0, slow: 0, dead: false, art: this.kit.art && this.kit.art !== 'lantern' ? 1 : 0, tick: 0, bolt: 0, shield: this.kit.charm > 0, gift: this.kit.charm, spare: this.kit.spare, combo: 0, comboT: 0, hits: 0, onBed: false, speed: T.RUN0, roll: T.ROLL0, launch: 1, landV: 0, S: this.level.V0 ?? 0, rolled: 0, laneAge: 9, touched: 0, touchT: 0, wasLane: 1, wall: null, rise: 0 }); const at = this.level.at; if (at) { this.s = at; this.S = this.level.city(at); this.speed = runSpeed(at); this.roll = rollSpeed(at); } }
  set(state) { if (this.state !== state) { this.state = state; this.stT = 0; } }
  // --- input: 'left' | 'right' | 'jump' | 'slide'
  input(a) { if (this.dead) return; if (a === 'left' || a === 'right') { const n = this.lane + (a === 'left' ? -1 : 1); if (n < 0 || n > 2) { this.emit('edge'); return; } this.from = this.wasLane = this.lane; this.laneAge = 0; this.lane = n; this.x0 = this.x; this.laneT = 0; this.side = a === 'left' ? -1 : 1; this.emit('lane', this.side); }
    else { this.bufA = a; this.buf = T.BUFFER; this._act(); } }
  _act() {
    if (this.buf <= 0 || this.wall) return; if (this.bufA === 'jump') { if (this.grounded || this.coyote > 0) { this.buf = 0; this.vy = this.onBed ? T.VAULT_V : T.JUMP_V; this.grounded = false; this.coyote = 0; this.slideT = 0; this.state = ''; this.set('jump'); this.emit('jump', this.onBed); this.onBed = false; } else if (this.kit.art === 'thread') this._again(); }
    else if (this.grounded) { this.buf = 0; this.slideT = T.SLIDE_T; this.state = ''; this.set('slide'); this.emit('slide'); } else { this.vy = Math.min(this.vy, -T.FASTFALL); this.buf = Math.max(this.buf, .05); }
  }
  // 糸の名残: once in the air the threads that are cut pull him up again. Whoever is about to come down anyway means the next jump from the ground
  _again() {
    const A = ARTS.thread, h = this.y - T.ROOF; if (this.art < 1 || (this.vy < 0 && h > -.3 && h + this.vy * .11 < 0)) return; this.art = 0; this.buf = 0; this.vy = Math.min(T.JUMP_V, Math.sqrt(2 * T.GRAV * Math.max(.2, A.top - h))); this.state = ''; this.set('jump'); this.emit('thread');
  }
  // 刻をのばす: does he run into something in the next moment, the way he moves now?
  _soon(ln) {
    const v = this.speed, to = LANES[this.lane]; for (const o of this.level.obstacles) {
      if (o.hit || o.passed) continue; const t = (o.s - T.OBST_HALF_S - this.s) / v; if (t < 0 || t > (o.type === 'wall' ? .25 : o.type === 'cargo' ? .17 : .16) || Math.abs(to - o.x) > T.OBST_HALF_X) continue;
      const roof = this.level.roofAt(ln, this.s), y = (this.grounded ? 0 : Math.max(roof ? 0 : -9, this.y + this.vy * t - T.GRAV * t * t / 2 - T.ROOF)); if (y < -1.5) continue; if (o.type === 'wall' ? y < T.LINTEL_HI : o.type === 'cargo' ? y < T.CARGO_H : this.slideT < t && y < T.LINTEL_HI) return true;
    } return false;
  }
  laneAt(x) { return x < -1.85 ? 0 : x > 1.85 ? 2 : 1; }
  // what the next hit costs him. gift: as far as this the charm of the start lasts (0: he has none, or a found one). spare: koban he goes on with when he winds himself up, -1: he cannot, or he has done it
  cost(front) { return Math.max(1, Math.round(hitCost(this.s, front) * this.kit.oil)); }
  _lose(front) {
    if (this.inv > 0) return; this.hits++; this.combo = 0;
    if (this.kit.art === 'mend' && this.art >= 1) { this.art = 0; this.inv = T.INVULN; this.emit('mend', this.cost(front), front); return; }
    if (this.shield) { this.shield = false; this.gift = 0; this.inv = T.INVULN; this.emit('shield'); return; }
    const n = this.cost(front); if (this.coins < n && this.spare >= 0) { this.coins = this.spare; this.spare = -1; this.inv = T.INVULN + .7; this.slow = .5; this.slideT = 0; this.set('hit'); this.emit('rewind', n, front); return; }
    if (this.coins < n) { this.dead = true; this.speed *= .2; this.set('dead'); this.emit('dead', front, n); return; }      // knocked back: he sits down in front of what stopped him
    this.coins -= n; this.inv = T.INVULN; this.slow = .5; this.slideT = 0; this.set('hit'); this.emit('hit', n, front);
  }
  // the front of a boat at s: whoever survives it goes up along it (never through it) and over the edge
  _climb(s, lane) { this.wall = { s, lane }; this.vy = 15.2; this.grounded = false; this.onBed = false; this.slideT = 0; this.coyote = 0; if (this.state !== 'hit' || this.stT > .3) { this.state = ''; this.set('jump'); this.emit('jump', true); } }
  // how far he is with his art: 1 = ready. The lantern: 1 = it is dark enough
  _art(dt) {
    const k = this.kit.art, was = this.art, A = ARTS[k]; if (this.dead) { this.tick = 0; return; }
    if (k === 'lantern') this.art = dark(course.S(this.S)) ? 1 : 0; else if (A.s) this.art = Math.min(1, was + dt / A.s); else if (k === 'thread' && this.grounded) { this.art = 1; return; }
    if (k === 'clock') { const ln = this.laneAt(this.x); if (this.tick > 0) { this.tick -= dt; if (this.tick <= 0 || !this._soon(ln)) this.tick = 0; } else if (was >= 1 && this.inv <= 0 && this._soon(ln)) { this.art = 0; this.tick = A.for; this.emit('clock'); return; } }
    if (was < 1 && this.art >= 1) this.emit('ready', k);
  }
  // a hair's breadth is worth something
  _near(type) { this.coins += T.NEAR; this.taken += T.NEAR; this.emit('near', type, T.NEAR); }
  step(dt) {
    const L = this.level; this.stT += dt; const target = runSpeed(this.s) * (this.bolt > 0 ? boost(this.s) : 1); const way = this.launch = Math.min(1, this.launch + dt / T.LAUNCH); this.roll = rollSpeed(this.s) * way * way * (3 - 2 * way); if (!this.dead && L.city) this.roll += Math.max(-3, Math.min(3, (L.city(this.s) - this.S) * .6));      // the boats hurry or dawdle a little, so that the set pieces meet their place on the canal
    if (this.dead) { this.speed = Math.max(0, this.speed - 34 * dt); } else { this.slow = Math.max(0, this.slow - dt); this.speed += (target * (this.slow > 0 ? .55 : 1) - this.speed) * Math.min(1, dt * (this.slow > 0 ? 16 : 5)); }
    const ps = this.s, py = this.y; this.s += this.speed * dt; this.rolled += this.roll * dt; this.S += (this.speed + this.roll) * dt; this.inv = Math.max(0, this.inv - dt); this.bolt = Math.max(0, this.bolt - dt); this.coyote -= dt; this.laneAge += dt; this.buf -= dt; if (this.slideT > 0) { this.slideT -= dt; if (this.slideT <= 0 && this.state === 'slide') this.set('run'); }
    if (this.gift && this.s > this.gift) { this.gift = 0; if (this.shield) { this.shield = false; this.emit('spent'); } }
    if (this.kit.art) this._art(dt);
    this.rise *= Math.exp(-dt * 15);      // the drawn figure follows a scramble over the edge a little later
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    // held at the front of a boat until his feet are (nearly) level with the roof, or he moves out of its way
    if (this.wall) { if (this.vy > 0 && this.y < T.ROOF - T.CLIMB && this.laneAt(this.x) === this.wall.lane) { const over = this.s - (this.wall.s - .45); if (over > 0) { this.s -= over; this.S -= over; } } else this.wall = null; }
    // lateral
    if (this.laneT < 1) { this.laneT = Math.min(1, this.laneT + dt / laneTime(this.speed)); const k = this.laneT, e = k * k * (3 - 2 * k) * .4 + (1 - (1 - k) ** 2.4) * .6; const px = this.x; this.x = this.x0 + (LANES[this.lane] - this.x0) * e; if (this.laneT >= 1) this.side = 0;
      const a = this.laneAt(px), b = this.laneAt(this.x); if (a !== b && this.y < T.ROOF - T.SNAP) { const t = L.roofAt(b, this.s, .1); if (t) { this.lane = a; this.x0 = this.x = px; this.laneT = 0; this.side = -this.side; this.emit('bump', b - a); if (!this.dead) this.slow = .2; } } }
    // vertical
    const ln = this.laneAt(this.x), roof = L.roofAt(ln, this.s); let ground = T.BED;
    if (roof) { const snap = this.state === 'jump' || this.inv > 0 || this.laneAge < .45 ? T.SNAP : T.TRIP; if (this.y >= T.ROOF - snap) ground = T.ROOF; else { if (!this.dead) this._lose(true); this.s = Math.min(this.s, roof.s0 - .45); if (this.dead) this.speed = 0; else this._climb(roof.s0, ln); } }
    if (this.grounded) { if (this.y > ground + .06) { this.grounded = false; this.coyote = T.COYOTE; this.vy = 0; this.slideT = 0; if (!this.dead) this.set('fall'); } else this.y = ground; }
    if (!this.grounded) { this.vy -= T.GRAV * dt * (this.dead ? 1.2 : 1); this.y += this.vy * dt; if (this.vy < 0 && this.state === 'jump' && this.y < py && this.vy < -2) { /* keep jump pose through the apex */ }
      if (this.y <= ground && this.vy <= 0) { const v = -this.vy; this.rise = Math.max(0, ground - py); this.y = ground; this.vy = 0; this.grounded = true; this.onBed = ground < 1; this.landV = v; if (!this.dead) { this.set('land'); this.emit('land', v, this.onBed); } } }
    if (this.grounded && !this.dead) { if (this.state === 'land' && this.stT > .16) this.set('run'); if (this.state === 'hit' && this.stT > .55) this.set('run'); if (this.state === 'fall' || this.state === 'jump') this.set('run'); }
    if (this.dead) return; if (this.buf > 0) this._act();
    // obstacles
    const base = this.y - T.ROOF, top = base + (this.slideT > 0 ? T.H_SLIDE : T.H_STAND);
    for (const o of L.obstacles) { if (o.hit || o.passed) continue; if (o.s + T.OBST_HALF_S < ps) { o.passed = true; if (o.lane === ln) { if (o.type === 'cargo' && base < T.CARGO_H + .45 && this.inv <= 0) this._near(o.type); else this.emit('pass', o.type); } else if (o.lane === this.wasLane && this.laneAge < .34) this._near(o.type); continue; } if (o.s - T.OBST_HALF_S > this.s) continue; if (Math.abs(this.x - o.x) > T.OBST_HALF_X) continue;
      const clash = o.type === 'wall' ? base < T.LINTEL_HI : o.type === 'cargo' ? base < T.CARGO_H && base > -2 : top > T.LINTEL_LO + .02 && base < T.LINTEL_HI; if (!clash || base < -1.5) continue; if (this.inv > 0) continue; o.hit = true; this.emit('smash', o);
      if (o.type === 'cargo' && this.kit.art === 'ram' && this.art >= 1) { const n = ARTS.ram.coins; this.art = 0; this.coins += n; this.taken += n; this.emit('ram', n); continue; } this._lose(false); if (this.dead) return; }
    // paper lanterns over the roof: his hat touches them in the jump. One after the other they ring up a scale
    if (this.touchT > 0) { this.touchT -= dt; if (this.touchT <= 0) this.touched = 0; }
    if (L.soft) for (const o of L.soft) { if (o.done || o.s > this.s) continue; o.done = true; if (o.kind === 'lamp' && Math.abs(this.x - o.x) < 1.3 && base > T.TOUCH_LO) { o.touched = true; this.touchT = 4; this.coins += T.TOUCH; this.taken += T.TOUCH; this.emit('touch', o, this.touched++); } }
    // coins (magnet while lightning is active)
    const cy = this.y + (this.slideT > 0 ? .55 : .95), mag = this.bolt > 0, A = ARTS[this.kit.art], tray = !mag && A?.reach, worth = this.kit.art === 'lantern' && this.art ? A.n : 1;
    for (const c of L.coins) { if (c.taken) continue; const ds = c.s - this.s; if (ds > (mag ? 16 : tray || 1.4) || ds < -2.5) continue; if (mag ? ds < 15 : tray && Math.abs(c.x - this.x) < A.wide) { const k = Math.min(1, dt * (9 + 90 / (2 + Math.abs(ds)))); c.x += (this.x - c.x) * k; c.y += (cy - c.y) * k; if (ds < 4) c.s += (this.s + .3 - c.s) * k; }
      if (Math.abs(ds) < 1.15 && Math.abs(c.x - this.x) < 1.25 && Math.abs(c.y - cy) < 1.35) { c.taken = true; this.coins += worth; this.taken += worth; this.combo++; this.comboT = 1.1; this.emit('coin', this.combo, c, worth); if (A?.coins && this.kit.art === 'mend' && this.art < 1) { this.art = Math.min(1, this.art + 1 / A.coins); if (this.art > .9999) { this.art = 1; this.emit('ready', 'mend'); } } } }
    for (const p of L.pickups) { if (!p.taken && Math.abs(p.s - this.s) < 1.3 && Math.abs(p.x - this.x) < 1.4 && Math.abs(p.y - cy) < 1.7) { p.taken = true; if (p.type === 'bolt') this.bolt = this.kit.drum; else { this.shield = true; this.gift = 0; } this.emit('pickup', p); } }
  }
}
