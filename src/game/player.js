// Runner physics — pure logic (no rendering), fixed small steps. Emits events: jump, land, slide, lane, bump, hit, coin, pickup, dead, pass
import { T, runSpeed, rollSpeed, hitCost } from './tuning.js';
import { LANES } from '../config.js';

export class Player {
  constructor(level, emit = () => {}) { this.level = level; this.emit = emit; this.reset(); }
  reset() { Object.assign(this, { s: 0, x: LANES[1], y: T.ROOF, vy: 0, lane: 1, from: 1, laneT: 1, x0: 0, side: 0, state: 'run', stT: 0, slideT: 0, grounded: true, coyote: 0, buf: 0, bufA: null, coins: 0, taken: 0, inv: 0, slow: 0, dead: false, bolt: 0, shield: false, combo: 0, comboT: 0, hits: 0, onBed: false, speed: T.RUN0, roll: T.ROLL0, landV: 0, S: this.level.S0 ?? 0, rolled: 0, laneAge: 9, wasLane: 1 }); }
  set(state) { if (this.state !== state) { this.state = state; this.stT = 0; } }
  // --- input: 'left' | 'right' | 'jump' | 'slide'
  input(a) { if (this.dead) return; if (a === 'left' || a === 'right') { const n = this.lane + (a === 'left' ? -1 : 1); if (n < 0 || n > 2) { this.emit('edge'); return; } this.from = this.wasLane = this.lane; this.laneAge = 0; this.lane = n; this.x0 = this.x; this.laneT = 0; this.side = a === 'left' ? -1 : 1; this.emit('lane', this.side); }
    else { this.bufA = a; this.buf = T.BUFFER; this._act(); } }
  _act() {
    if (this.buf <= 0) return; if (this.bufA === 'jump') { if (this.grounded || this.coyote > 0) { this.buf = 0; this.vy = this.onBed ? T.VAULT_V : T.JUMP_V; this.grounded = false; this.coyote = 0; this.slideT = 0; this.state = ''; this.set('jump'); this.emit('jump', this.onBed); this.onBed = false; } }
    else if (this.grounded) { this.buf = 0; this.slideT = T.SLIDE_T; this.state = ''; this.set('slide'); this.emit('slide'); } else { this.vy = Math.min(this.vy, -T.FASTFALL); this.buf = Math.max(this.buf, .05); }
  }
  laneAt(x) { return x < -1.85 ? 0 : x > 1.85 ? 2 : 1; }
  _lose(front) {
    if (this.inv > 0) return; this.hits++; this.combo = 0;
    if (this.shield) { this.shield = false; this.inv = T.INVULN; this.emit('shield'); if (front) { this.vy = 15; this.grounded = false; this.set('jump'); } return; }
    const n = hitCost(this.s, front); if (this.coins < n) { this.dead = true; this.set('dead'); this.emit('dead', front); return; }
    this.coins -= n; this.inv = T.INVULN; this.slow = .5; this.slideT = 0; this.set('hit'); this.emit('hit', n, front);
    if (front) { this.vy = 15.2; this.grounded = false; this.onBed = false; }
  }
  step(dt) {
    const L = this.level; this.stT += dt; const target = runSpeed(this.s) * (this.bolt > 0 ? 1.22 : 1); this.roll = rollSpeed(this.s); if (!this.dead && L.city) this.roll += Math.max(-3, Math.min(3, (L.city(this.s) - this.S) * .6));      // the trains hurry or dawdle a little, so that the set pieces meet their place in the city
    if (this.dead) { this.speed = Math.max(0, this.speed - 34 * dt); } else { this.slow = Math.max(0, this.slow - dt); this.speed += (target * (this.slow > 0 ? .55 : 1) - this.speed) * Math.min(1, dt * (this.slow > 0 ? 16 : 5)); }
    const ps = this.s, py = this.y; this.s += this.speed * dt; this.rolled += this.roll * dt; this.S += (this.speed + this.roll) * dt; this.inv = Math.max(0, this.inv - dt); this.bolt = Math.max(0, this.bolt - dt); this.coyote -= dt; this.laneAge += dt; this.buf -= dt; if (this.slideT > 0) { this.slideT -= dt; if (this.slideT <= 0 && this.state === 'slide') this.set('run'); }
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    // lateral
    if (this.laneT < 1) { this.laneT = Math.min(1, this.laneT + dt / T.LANE_T); const k = this.laneT, e = k * k * (3 - 2 * k) * .4 + (1 - (1 - k) ** 2.4) * .6; const px = this.x; this.x = this.x0 + (LANES[this.lane] - this.x0) * e; if (this.laneT >= 1) this.side = 0;
      const a = this.laneAt(px), b = this.laneAt(this.x); if (a !== b && this.y < T.ROOF - T.SNAP) { const t = L.roofAt(b, this.s, .1); if (t) { this.lane = a; this.x0 = this.x = px; this.laneT = 0; this.side = -this.side; this.emit('bump', b - a); if (!this.dead) this.slow = .2; } } }
    // vertical
    const ln = this.laneAt(this.x), roof = L.roofAt(ln, this.s); let ground = T.BED;
    if (roof) { if (this.y >= T.ROOF - T.SNAP || (this.inv > 0 && this.vy > 0)) ground = this.y >= T.ROOF - T.SNAP ? T.ROOF : T.BED; else if (ps < roof.s0 - .1 || this.inv <= 0) { this._lose(true); if (this.dead) { this.s = Math.min(this.s, roof.s0 - .45); this.speed = 0; } } }
    if (this.grounded) { if (this.y > ground + .06) { this.grounded = false; this.coyote = T.COYOTE; this.vy = 0; this.slideT = 0; if (!this.dead) this.set('fall'); } else this.y = ground; }
    if (!this.grounded) { this.vy -= T.GRAV * dt * (this.dead ? 1.2 : 1); this.y += this.vy * dt; if (this.vy < 0 && this.state === 'jump' && this.y < py && this.vy < -2) { /* keep jump pose through the apex */ }
      if (this.y <= ground && this.vy <= 0) { const v = -this.vy; this.y = ground; this.vy = 0; this.grounded = true; this.onBed = ground < 1; this.landV = v; if (!this.dead) { this.set('land'); this.emit('land', v, this.onBed); } } }
    if (this.grounded && !this.dead) { if (this.state === 'land' && this.stT > .16) this.set('run'); if (this.state === 'hit' && this.stT > .55) this.set('run'); if (this.state === 'fall' || this.state === 'jump') this.set('run'); }
    if (this.dead) return; if (this.buf > 0) this._act();
    // obstacles
    const base = this.y - T.ROOF, top = base + (this.slideT > 0 ? T.H_SLIDE : T.H_STAND);
    for (const o of L.obstacles) { if (o.hit || o.passed) continue; if (o.s + T.OBST_HALF_S < ps) { o.passed = true; if (o.lane === ln) this.emit(o.type === 'barrier' && base < T.BARRIER_H + .45 && this.inv <= 0 ? 'near' : 'pass', o.type); else if (o.lane === this.wasLane && this.laneAge < .34) this.emit('near', o.type); continue; } if (o.s - T.OBST_HALF_S > this.s) continue; if (Math.abs(this.x - o.x) > T.OBST_HALF_X) continue;
      const clash = o.type === 'barrier' ? base < T.BARRIER_H && base > -2 : top > T.GANTRY_LO + .02 && base < T.GANTRY_HI; if (!clash || base < -1.5) continue; if (this.inv > 0) continue; o.hit = true; this.emit('smash', o); this._lose(false); if (this.dead) return; }
    // coins (magnet while lightning is active)
    const cy = this.y + (this.slideT > 0 ? .55 : .95), mag = this.bolt > 0;
    for (const c of L.coins) { if (c.taken) continue; const ds = c.s - this.s; if (ds > (mag ? 16 : 1.4) || ds < -2.5) continue; if (mag && ds < 15) { const k = Math.min(1, dt * (9 + 90 / (2 + Math.abs(ds)))); c.x += (this.x - c.x) * k; c.y += (cy - c.y) * k; if (ds < 4) c.s += (this.s + .3 - c.s) * k; }
      if (Math.abs(ds) < 1.15 && Math.abs(c.x - this.x) < 1.25 && Math.abs(c.y - cy) < 1.35) { c.taken = true; this.coins++; this.taken++; this.combo++; this.comboT = 1.1; this.emit('coin', this.combo, c); } }
    for (const p of L.pickups) { if (!p.taken && Math.abs(p.s - this.s) < 1.3 && Math.abs(p.x - this.x) < 1.4 && Math.abs(p.y - cy) < 1.7) { p.taken = true; if (p.type === 'bolt') this.bolt = 6.5; else this.shield = true; this.emit('pickup', p); } }
  }
}
