// The time snap storm of battle royale: where it is, where it goes next, and which ghosts fire inside it. Rules only, no drawing.
// It swells at the clock, then fills one area at a time and keeps every bit of ground it takes.
(function (root) {
  const CELL = 2, BIN = 8, GAP = 1.2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), r3 = v => Math.round(v * 1000) / 1000, TAU = Math.PI * 2;
  const shuffle = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  class Storm {
    // T: the numbers at the top of sim.js. past: what earlier matches left behind, newest first (see memoir)
    // plan: in a match with friends, the host's order and ragged edges, so everybody has the same storm
    constructor(zone, T, past = [], plan) {
      const L = this.L = zone.limit; this.zone = zone; this.T = T; this.time = 0; this.areas = zone.areas; this.order = plan?.order || shuffle(zone.areas.map((_, i) => i)); this.wave = plan?.wave || Array.from({ length: 4 }, (_, i) => [Math.random() * TAU, Math.random() * TAU, .09 + i * .06, 3.4 / (i + 1)]);
      // the timetable: each leg first warns, then fills its area
      let t = T.stormWait; this.swell = [t, t + T.stormSwell]; t += T.stormSwell; this.legs = this.order.map((a, i) => { const warn = i ? t : Math.max(0, t - T.stormWarn - 4), from = i ? t + T.stormWarn : t; t = from + T.stormFill; return { area: this.areas[a], a, warn, from, to: t }; }); this.full = t;
      this.leg = -1; this.aim = this.was = 0; this.spin = 0; this.map(); // aim: where the clock hand points, 0 to 1 and up
      this.nx = Math.ceil((L.x1 - L.x0) / BIN); this.nz = Math.ceil((L.z1 - L.z0) / BIN); this.bins = Array.from({ length: this.nx * this.nz }, () => []); this.open = []; this.read = 0; this.runs = []; this.haunts = []; this.echo = []; this.wait = 0; this.seat = 0; this.olds = []; this.tell = null; // olds: everybody who fired in an earlier match. tell: in a match with friends, who wants to hear which ghosts wake up
      past.forEach((m, i) => this.recall(m, i + 1)); this.kept = this.runs.length;
    }
    // When the storm gets to every spot. The whole match is worked out here, so anybody can ask about the future
    map() {
      const L = this.L, w = this.w = Math.ceil((L.x1 - L.x0) / CELL) + 1, h = this.h = Math.ceil((L.z1 - L.z0) / CELL) + 1, n = w * h, raw = new Float32Array(n), own = this.own = new Int8Array(n), R = this.T.stormEye, wave = this.wave, lo = [], hi = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        let x = L.x0 + i * CELL, z = L.z0 + j * CELL, a = 0, b = 0; for (const [p, q, f, k] of wave) { a += Math.sin(z * f + p) * k; b += Math.sin(x * f + q) * k; } x += a; z += b; // ragged edges, different every match
        const r = Math.hypot(x, z), k = j * w + i; if (r < R) { own[k] = -1; raw[k] = r / R; continue; }
        const g = own[k] = this.zone.areaAt(x, z), A = this.areas[g], l = Math.hypot(A.x, A.z), u = (x * A.x + z * A.z) / l, v = Math.abs(x * A.z - z * A.x) / l; raw[k] = Math.max(0, u) + v * .7; lo[g] = Math.min(lo[g] ?? 1e9, raw[k]); hi[g] = Math.max(hi[g] ?? 0, raw[k]); // a tongue that reaches out, then spreads sideways
      }
      const at = raw.map((q, k) => own[k] < 0 ? this.swell[0] + (this.swell[1] - this.swell[0]) * q : (l => l.from + (l.to - l.from) * (q - lo[own[k]]) / (hi[own[k]] - lo[own[k]] || 1))(this.legs.find(l => l.a === own[k])));
      this.at = new Float32Array(n); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= w || q >= h) continue; const k = a || b ? 1 : 4; s += at[q * w + p] * k; c += k; } this.at[j * w + i] = s / c; }
    }
    when(x, z) { // at what second the storm gets here
      const a = clamp((x - this.L.x0) / CELL, 0, this.w - 1.001), b = clamp((z - this.L.z0) / CELL, 0, this.h - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * this.w + i, A = this.at; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + this.w] * (1 - u) + A[k + this.w + 1] * u) * v;
    }
    at2(n) { return n.storm === this ? n.stormAt : (n.storm = this, n.stormAt = this.when(n.x, n.z)); } // the same for a square of the bots' path map, remembered
    has(x, z) { return this.when(x, z) < this.time; }
    // what the clock on screen says: where it is heading, and the seconds until that starts or is done
    get news() { const l = this.legs[Math.max(0, this.leg)], t = this.time; return this.leg < 0 ? { kind: 'calm', left: this.legs[0].warn - t } : t >= this.full ? { kind: 'full', left: 0 } : t < l.from ? { kind: 'warn', area: l.area, left: l.from - t } : { kind: 'fill', area: l.area, left: l.to - t }; }
    tick(dt, time, say) {
      this.time = time; const n = this.legs.findIndex((l, i) => time >= l.warn && (i === this.legs.length - 1 || time < this.legs[i + 1].warn));
      if (n > this.leg) { this.leg = n; const l = this.legs[n]; this.was = this.aim; const to = Math.atan2(l.area.x, -l.area.z) / TAU; this.goal = this.was + wrap((to - this.was) * TAU) / TAU; this.turned = 0; say({ type: 'stormNext', area: l.area, left: l.from - time }); }
      if (!this.began && time >= this.swell[0]) { this.began = true; say({ type: 'stormStart' }); } if (!this.done && time >= this.full) { this.done = true; say({ type: 'stormFull' }); }
      const a = this.aim; if (this.leg >= 0 && this.turned < 1) { this.turned = Math.min(1, this.turned + dt / 5); const k = this.turned; this.aim = this.was + (this.goal - this.was) * k * k * (3 - 2 * k); } this.spin = this.aim - a;
    }

    // ---- ghosts: a run is one robot standing in one spot and firing, now or in an earlier match ----
    file(run) { const i = clamp(Math.floor((run.x - this.L.x0) / BIN), 0, this.nx - 1), j = clamp(Math.floor((run.z - this.L.z0) / BIN), 0, this.nz - 1); run.last = -99; run.n = this.runs.length; this.bins[j * this.nx + i].push(run); this.runs.push(run); return run; }
    listen(shots, robots) { // remember what was fired since the last time
      for (; this.read < shots.length; this.read++) { const s = shots[this.read], g = this.open[s.by], t = r3(s.t), x = r3(s.bx), z = r3(s.bz); if (g && t - g.end < GAP && Math.hypot(x - g.x, z - g.z) < 1.5 && g.shots.length < 24) { g.end = t; g.shots.push(s); continue; } if (s.seg) continue; this.open[s.by] = this.file({ of: robots[s.by], ago: 0, x, y: s.fy, z, cr: s.cr, yaw: Math.atan2(-s.dx, -s.dz), start: t, end: t, shots: [s] }); } // rounded the way shots travel, so every computer in a match with friends cuts them into the same runs
    }
    // The closest any shot of this run comes to a spot
    near(run, x, y, z) { let best = 99; for (const s of run.shots) { const t = clamp((x - s.x) * s.dx + (y - s.y) * s.dy + (z - s.z) * s.dz, 0, s.arc ? 9 : s.len || s.far); best = Math.min(best, Math.hypot(s.x + s.dx * t - x, s.y + s.dy * t - y, s.z + s.dz * t - z)); } return best; }
    reach(s, far) { const inn = d => this.has(s.x + s.dx * d, s.z + s.dz * d); let d = 0; if (!inn(0)) return 0; while (d < far && inn(Math.min(far, d + .5))) d += .5; if (d >= far) return far; let a = d, b = Math.min(far, d + .5); for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (inn(m)) a = m; else b = m; } return a; } // the storm's edge is a wall for the past
    // Wake one ghost around a robot. hunt: pick one whose old shots pass right by, or else the closest there is. Nothing is ever aimed: the shots fly exactly as they did
    wake(r, hunt, speed) {
      let best = null, bs = 1e9, n = 0; const i0 = (r.x - this.L.x0) / BIN, j0 = (r.z - this.L.z0) / BIN, W = 5; // 40 metres around
      for (let j = Math.max(0, Math.floor(j0 - W)); j <= Math.min(this.nz - 1, j0 + W); j++) for (let i = Math.max(0, Math.floor(i0 - W)); i <= Math.min(this.nx - 1, i0 + W); i++) for (const g of this.bins[j * this.nx + i]) {
        if (this.time - g.end < 5 || this.time - g.last < 9 || !this.has(g.x, g.z) || Math.hypot(g.x - r.x, g.z - r.z) < 4) continue;
        const q = hunt ? this.near(g, r.x, r.y + .9, r.z) : 9; if (q < .7 ? (bs >= .7 && (n = 0), Math.random() * ++n < 1) : hunt ? q < bs : Math.random() * ++n < 1) { bs = Math.min(bs, q); best = g; } }
      if (hunt && bs >= .7 && r.stormT > this.T.stormFind) best = this.find(r, best) || best;
      if (!best) return false; best.last = this.time; this.raise(best, speed); this.tell?.(best.turn ? [best.n - this.kept, ...best.turn] : [best.n - this.kept]); return true;
    }
    raise(best, speed) { // this run fires again, now
      const h = { run: best, t: 0, lead: .8, end: .8 + Math.min(4, best.end - best.start) + .3 }; this.haunts.push(h);
      for (const s of best.shots) { const wait = h.lead + s.t - best.start; if (wait > 5) break; const out = this.reach(s, s.far); if (out > 0) this.echo.push({ s, d: -wait * speed, len: 1, out }); }
    }
    // The host says a ghost woke up. Numbers count from the first run of this match, and ones below zero are from earlier matches
    follow(a, speed) { const q = Array.isArray(a) && a.every(Number.isFinite) && this.runs[a[0] + this.kept]; if (q) this.raise(a.length > 6 ? this.face(q, a.slice(1, 7)) : q, speed); }
    // Nowhere in the storm stays safe: linger where no old shot ever passed, and a ghost turns up close by and fires its old burst at you
    find(r, any) {
      const g = this.runs[Math.floor(Math.random() * this.runs.length)], q = g && !g.shots[0].arc ? g : any; if (!q || q.shots[0].arc) return null; const y = r.y + 1;
      for (let k = 0; k < 14; k++) { const a = Math.random() * TAU, dx = Math.sin(a), dz = Math.cos(a), free = Math.min(17, this.T.ray(r.x, y, r.z, dx, 0, dz, 17)) - .8; if (free < 5) continue; const d = 5 + Math.random() * (free - 5), x = r.x + dx * d, z = r.z + dz * d; if (Math.abs(this.T.floorAt(x, z, r.y) - r.y) > .1 || !this.has(x, z)) continue;
        return this.face(q, [x, r.y, z, dx, dz, d].map(r3)); } return null;
    }
    face(q, at) { // an old burst, moved to a new spot and turned around
        const [x, Y0, z, dx, dz, d] = at, f = q.shots[0], turn = Math.atan2(-dx, -dz) - Math.atan2(f.dx, f.dz), c = Math.cos(turn), s = Math.sin(turn), slope = -.25 / d - f.dy; // turned to face you, with the same wobble it had back then
        const shots = q.shots.slice(0, 4).map(o => { const X = o.dx * c + o.dz * s, Z = o.dz * c - o.dx * s, Y = o.dy + slope, l = Math.hypot(X, Y, Z), h = { ...o, of: o.of || q.of, off: null, x: x - dx * .7, y: Y0 + 1.3, z: z - dz * .7, bx: x, bz: z, fy: Y0, cr: 0, dx: X / l, dy: Y / l, dz: Z / l, seg: false }; h.len = this.T.ray(h.x, h.y, h.z, h.dx, h.dy, h.dz, h.far); return h; });
        return { of: q.of, ago: q.ago, n: q.n, turn: at, x, y: Y0, z, cr: 0, yaw: Math.atan2(dx, dz), start: q.start, end: shots[shots.length - 1].t, shots, last: 0 };
    }
    feel(dt, robots) { // ghosts fade, and who is in the storm
      for (const h of this.haunts) h.t += dt; this.haunts = this.haunts.filter(h => h.t < h.end); for (const r of robots) if (r.alive) r.inStorm = this.has(r.x, r.z);
    }
    haunt(dt, robots, eyes, speed) { // eyes: the robot at every screen, or the one being watched there
      for (const r of robots) { if (!r.alive) continue; const inn = r.inStorm; r.stormT = inn ? (r.stormT || 0) + dt : Math.max(0, (r.stormT || 0) - dt * 2); if (!inn) { r.hauntT = .6; continue; } if ((r.hauntT -= dt) > 0 || this.echo.length > 420) continue; r.hauntT = Math.max(this.T.stormFast, this.T.stormSlow - r.stormT * .05); this.wake(r, true, speed); }
      if (eyes.length && (this.wait -= dt) <= 0) { this.wait = .3 / eyes.length; if (this.echo.length < 320 && this.time > this.swell[0]) this.wake(eyes[this.seat++ % eyes.length], false, speed); } // and some just to be seen, for everybody who is watching
    }

    // ---- what a match leaves behind for the next ones, small enough to keep in the browser ----
    memoir(GUNS) {
      const guns = Object.keys(GUNS), names = [], id = n => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; }, out = [], c = v => Math.round(v * 100), k = v => Math.round(v * 1000), pools = this.bins.map(l => shuffle(l.filter(g => !g.ago)));
      for (let n = 0, more = true; more && out.length < 420; n++) { more = false; for (const l of pools) { const g = l[n]; if (!g || out.length >= 420) continue; more = true; out.push([id((g.of.human && !g.of.away ? '*' : '') + g.of.name), c(g.x), c(g.y), c(g.z), Math.round(g.cr * 10), g.shots.slice(0, 6).flatMap(s => [guns.indexOf(s.gun) + 100 * (s.fit || 0), c(s.t - g.start), c(s.x), c(s.y), c(s.z), k(s.dx), k(s.dy), k(s.dz)])]); } } // a few from everywhere rather than all from one fight
      return { v: this.mark(), names, runs: out };
    }
    mark() { return `${this.zone.key}:${this.zone.solids.length}`; } // a changed map makes old matches worthless
    recall(m, ago) {
      if (!m || m.v !== this.mark() || !Array.isArray(m.runs)) return; const guns = Object.keys(this.T.guns), of = (m.names || []).map(n => { n = String(n).slice(0, 20); const mine = n[0] === '*', o = { id: -1, old: this.olds.length, name: mine ? n.slice(1) : n, human: mine, ago, team: -1, alive: false, kills: 0, echoKills: 0, afterKills: 0 }; this.olds.push(o); return o; });
      for (const g of m.runs) { const [n, x, y, z, cr, f] = g, who = of[n], shots = []; if (!who || !Array.isArray(f)) continue; for (let i = 0; i + 7 < f.length; i += 8) { const q = f.slice(i, i + 8); if (!q.every(Number.isFinite) || !guns[q[0] % 100]) continue; const gun = guns[q[0] % 100], fit = this.T.clean(gun, Math.floor(q[0] / 100)), G = this.T.tuned(gun, fit), l = Math.hypot(q[5], q[6], q[7]) || 1; if (!(G.far > 0)) continue; shots.push({ t: q[1] / 100, by: -1, of: who, gun, fit, x: q[2] / 100, y: q[3] / 100, z: q[4] / 100, bx: x / 100, bz: z / 100, fy: y / 100, cr: cr / 10, dx: q[5] / l, dy: q[6] / l, dz: q[7] / l, len: 0, far: G.far, bounce: 0, arc: G.arc }); }
        for (const s of shots) s.len = s.arc ? 5 : this.T.ray(s.x, s.y, s.z, s.dx, s.dy, s.dz, s.far);
        if (shots.length && [x, y, z, cr].every(Number.isFinite)) this.file({ of: who, ago, x: x / 100, y: y / 100, z: z / 100, cr: cr / 10, yaw: Math.atan2(-shots[0].dx, -shots[0].dz), start: 0, end: shots[shots.length - 1].t, shots }); }
    }
  }
  if (typeof module !== 'undefined') module.exports = Storm; else root.STORM = Storm;
})(this);
