// The five zones, and the city that joins them. Each one is its own arena: every solid thing in it, plus what to paint on the ground.
// West is -x (the sea and the sunset), north is -z. Metres.
(function (root) {
  const K = { stone: 0xb3a99b, mauve: 0x94887f, plum: 0x5f5b62, pink: 0xb98a74, hot: 0xa0604c, teal: 0x5f807b, cream: 0xd8cab2, rust: 0x95553f, orange: 0xbf7d4a, metal: 0x474a50, dark: 0x2e2d32, crate: 0x8a6c4f, olive: 0x747350, grey: 0x8f9091, sand: 0xc8b08c, white: 0xe3dccf, wine: 0x70443f };
  const RUBBLE = .45, WHOLE = 2.9;
  // how much each kind of thing can take before a piece of it breaks away
  const TOUGH = { wall: 120, front: 90, diner: 90, tin: 105, sill: 60, rail: 65, parapet: 150, barrier: 150, crate: 55, stall: 45, counter: 55, shelf: 40, planter: 140, hutwall: 130, ac: 60, hut: 120 };

  class Zone {
    constructor(key, name, limit) { Object.assign(this, { key, name, limit, solids: [], era: [], palms: [], lamps: [], cables: [], sails: [], rects: [], lines: [], cross: [], arrows: [], smears: [], sea: limit.x0 - .7, hand: null, ladders: [] }); }
    // a solid box: x0,x1, z0,z1, y0,y1, colour, kind (kind only changes how it is drawn)
    box(x0, x1, z0, z1, y0, y1, c, kind = '', more) { const b = { x0, x1, z0, z1, y0, y1, c: K[c], kind, ...more }; this.solids.push(b); return b; }
    at(x, z, w, d, h, c, kind, y = 0) { return this.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, y + h, c, kind); }
    stairs(dir, x0, x1, z0, z1, n, c, y = 0) { // climbs towards dir, 0.3 m a step, half a metre deep
      for (let i = 0; i < n; i++) { const t = .5 * i, h = y + .3 * (i + 1); this.box(dir === 'e' ? x0 + t : x0, dir === 'w' ? x1 - t : x1, dir === 's' ? z0 + t : z0, dir === 'n' ? z1 - t : z1, y ? Math.max(y, h - .6) : 0, h, c, 'step'); } }
    ramp(dir, x0, x1, z0, z1, y, rise, c) { // a slope, made of thin slices to walk on
      const len = dir === 'e' || dir === 'w' ? x1 - x0 : z1 - z0, n = Math.round(rise / .15);
      for (let i = 0; i < n; i++) { const a = len * i / n, b = len * (i + 1) / n, h = y + rise * (i + 1) / n, X = dir === 'e' ? [x0 + a, x0 + b] : dir === 'w' ? [x1 - b, x1 - a] : [x0, x1], Z = dir === 's' ? [z0 + a, z0 + b] : dir === 'n' ? [z1 - b, z1 - a] : [z0, z1]; this.box(...X, ...Z, Math.max(0, h - .5), h, c, 'slice'); }
      (this.ramps ||= []).push({ dir, x0, x1, z0, z1, y, rise, c: K[c] }); }
    slab(x0, x1, z0, z1, y0, y1, c, kind, holes = []) { // a floor with rectangles cut out of it
      const cut = (a, b, i) => [...new Set([a, b, ...holes.flatMap(h => [h[i], h[i + 1]]).filter(v => v > a && v < b)])].sort((p, q) => p - q), X = cut(x0, x1, 0), Z = cut(z0, z1, 2);
      for (let j = 0; j + 1 < Z.length; j++) { let from = null; for (let i = 0; i < X.length; i++) { const cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2, solid = i + 1 < X.length && !holes.some(h => cx > h[0] && cx < h[1] && cz > h[2] && cz < h[3]);
        if (solid && from === null) from = X[i]; if (!solid && from !== null) { this.box(from, X[i], Z[j], Z[j + 1], y0, y1, c, kind); from = null; } } } }
    wall(axis, at, a, b, y0, y1, c, gaps = [], kind = 'wall', t = .4) { // a wall with door gaps. axis 'x' runs along x
      let s = a; for (const [g0, g1, sill] of [...gaps, [b, b]]) { if (g0 > s) axis === 'x' ? this.box(s, g0, at, at + t, y0, y1, c, kind) : this.box(at, at + t, s, g0, y0, y1, c, kind); if (sill) axis === 'x' ? this.box(g0, g1, at, at + t, y0, y0 + sill, c, 'sill') : this.box(at, at + t, g0, g1, y0, y0 + sill, c, 'sill'); s = g1; } }
    rail(x0, x1, z0, z1, y, h = .9) { this.box(x0, x1, z0, z1, y, y + h, 'cream', 'rail'); }
    car(x, z, turn, c, y = 0) { const [w, d] = turn ? [1.9, 4.3] : [4.3, 1.9], g = { car: this.solids.length }; this.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, y + .95, c, 'car', { turn }); const [a, b] = turn ? [1.6, 2.3] : [2.3, 1.6]; this.box(x - a / 2, x + a / 2, z - b / 2, z + b / 2, y + .95, y + 1.5, c, 'cab', { turn }); }
    ruin(x0, x1, z0, z1, y = 0) { const b = this.box(x0, x1, z0, z1, y, y + RUBBLE, 'sand', 'era', { ruin: y + RUBBLE, whole: y + WHOLE }); this.era.push(b); }
    edge(side, list, depth = 7) { // a run of buildings along one side: [from, to, height, colour, kind]
      const L = this.limit; for (const [a, b, h, c, kind = 'shop'] of list) { if (side === 'n') this.box(a, b, L.z0 - .6 - depth, L.z0 - .6, 0, h, c, kind); if (side === 's') this.box(a, b, L.z1 + .6, L.z1 + .6 + depth, 0, h, c, kind); if (side === 'e') this.box(L.x1 + .6, L.x1 + .6 + depth, a, b, 0, h, c, kind); } }
    ladder(x, z, dir, y0, y1) { this.ladders.push({ x, z, dir, y0, y1, nx: dir === 'e' ? 1 : dir === 'w' ? -1 : 0, nz: dir === 's' ? 1 : dir === 'n' ? -1 : 0 }); } // on a wall that faces dir
    split() { // cut everything breakable into pieces about 1.2 m across
      this.blocks = this.solids; this.solids = [];
      for (const s of this.blocks) {
        const hp = TOUGH[s.kind]; if (s.kind === 'car' || s.kind === 'pump') { s.hp = s.max = s.kind === 'car' ? 230 : 120; s.bomb = true; } if (s.kind === 'cab') this.solids[this.solids.length - 1].cab = s; if (s.kind === 'era') s.hp = s.max = 170;
        if (!hp) { this.solids.push(s); continue; }
        const cuts = (a, b, size) => { const n = Math.max(1, Math.round((b - a) / size)); return Array.from({ length: n + 1 }, (_, i) => i === n ? b : a + (b - a) * i / n); }, X = cuts(s.x0, s.x1, 1.2), Z = cuts(s.z0, s.z1, 1.2), Y = s.y1 - s.y0 > 1.7 ? cuts(s.y0, s.y1, 1.25) : [s.y0, s.y1]; s.chunks = [];
        for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) for (let k = 0; k + 1 < Z.length; k++) { const c = { x0: X[i], x1: X[i + 1], y0: Y[j], y1: Y[j + 1], z0: Z[k], z1: Z[k + 1], c: s.c, kind: s.kind, piece: true, hp, max: hp, edge: [i === 0, i + 2 === X.length, j === 0, j + 2 === Y.length, k === 0, k + 2 === Z.length] }; s.chunks.push(c); this.solids.push(c); }
      }
      this.breaks = this.solids.filter(b => b.max); this.breaks.forEach((b, i) => { b.id = i; b.home = [b.y0, b.y1]; });
    }
    hide(x0, x1, z0, z1, y0, y1, kind) { const b = { x0, x1, z0, z1, y0, y1, c: K.cream, kind, hidden: true }; this.solids.push(b); return b; } // solid, but art.js already draws it some other way
    // What goes on each front of a building: a red awning (r < .5), a shop window with a teal one (r < .8) or a door. null is a bare wall.
    plan() {
      let seed = 5; const Q = this.limit, rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, all = this.solids; this.awnings = [];
      const inside = s => s.x0 < Q.x1 && s.x1 > Q.x0 && s.z0 < Q.z1 && s.z1 > Q.z0, blocked = (s, n) => all.some(o => o !== s && o.y1 > s.y0 + 4 && o.y1 - o.y0 > 3 && (n === 'e' ? Math.abs(o.x0 - s.x1) < .1 : n === 'w' ? Math.abs(o.x1 - s.x0) < .1 : n === 's' ? Math.abs(o.z0 - s.z1) < .1 : Math.abs(o.z1 - s.z0) < .1) && ('ew'.includes(n) ? o.z0 < s.z1 - .5 && o.z1 > s.z0 + .5 : o.x0 < s.x1 - .5 && o.x1 > s.x0 + .5));
      const foot = a => { const [p, q] = [a.at, a.at + ('se'.includes(a.n) ? 1.25 : -1.25)].sort((u, v) => u - v), l = [a.m - a.w / 2, a.m + a.w / 2]; return 'ns'.includes(a.n) ? [...l, p, q] : [p, q, ...l]; };
      const clear = (a, s) => { const [x0, x1, z0, z1] = foot(a); return !all.some(o => o !== s && o.x0 < x1 && o.x1 > x0 && o.z0 < z1 && o.z1 > z0 && o.y1 > .5 && o.y0 < a.y + .5); }; // never over stairs, crates or doorways you could stand in
      for (const s of all) {
        if (s.kind === 'mall') for (let x = s.x0 + 2.4; x < s.x1 - 1; x += 4.4) { const a = { n: 'n', m: x, at: s.z0, w: 3.8, y: 3.3 }; if (clear(a, s)) this.awnings.push(a); } if (s.kind !== 'shop' && s.kind !== 'over') continue; const within = inside(s); s.fronts = []; s.tidy = within;
        for (const n of within ? ['n', 's', 'e', 'w'] : s.z1 <= Q.z0 ? ['s'] : s.z0 >= Q.z1 ? ['n'] : s.x0 >= Q.x1 ? ['w'] : ['e']) { if (within && blocked(s, n)) continue;
          const ns = 'ns'.includes(n), a0 = ns ? s.x0 : s.z0, a1 = ns ? s.x1 : s.z1, at = n === 'n' ? s.z0 : n === 's' ? s.z1 : n === 'e' ? s.x1 : s.x0, y0 = s.kind === 'over' ? s.y0 : 0, k = Math.max(1, Math.round((a1 - a0) / 3.6)), w = (a1 - a0) / k, bays = [];
          for (let i = 0; i < k; i++) { const m = a0 + (i + .5) * w; let r = rand(); if (this.ladders.some(l => l.dir === n && Math.abs((ns ? l.x : l.z) - m) < 2.3)) r = null; else if (y0 < .1 && r < .8) { const a = { n, m, at, w: Math.min(2.5, w * .72) + (r < .5 ? .4 : .3), y: r < .5 ? 2.85 : 2.9 }; if (clear(a, s)) this.awnings.push(a); else r = .9; } bays.push(r); } s.fronts.push({ n, a0, a1, at, y0, bays }); } }
    }
    fill() { // everything you can see that should hold you up or stop you, but isn't one of the plain boxes
      for (const a of this.awnings) { const o = 'se'.includes(a.n) ? 1 : -1; [[0, .42, .27], [.42, .84, .05], [.84, 1.24, -.16]].forEach(([p, q, t]) => { const [u, v] = [a.at + o * p, a.at + o * q].sort((i, j) => i - j), l = [a.m - a.w / 2, a.m + a.w / 2]; 'ns'.includes(a.n) ? this.hide(...l, u, v, a.y + t - .14, a.y + t, 'awning') : this.hide(u, v, ...l, a.y + t - .14, a.y + t, 'awning'); }); }
      for (const s of this.blocks) {
        const { x0, x1, z0, z1, y1 } = s, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (s.kind === 'stall') { const lx = x1 - x0 > z1 - z0, ex = lx ? .2 : .35, ez = lx ? .35 : .2; for (const c of s.chunks) c.lid = this.hide(c.edge[0] ? c.x0 - ex : c.x0, c.edge[1] ? c.x1 + ex : c.x1, c.edge[4] ? c.z0 - ez : c.z0, c.edge[5] ? c.z1 + ez : c.z1, 2.48, 2.62, 'awning'); } // goes when that piece of the stall goes
        if (s.kind === 'shedroof') { // the peaked roof: thin steps that follow the slope, and the loft under it filled in
          const h = 2.6, half = (z1 - z0) / 2 + .8, n = 20; for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const a = half * i / n, b = half * (i + 1) / n, top = y1 + h * (1 - (i + .5) / n) + .12, Z = e > 0 ? [cz + a, cz + b] : [cz - b, cz - a]; this.hide(x0 - .7, x1 + .7, ...Z, top - .3, top, 'peak'); if (top - .3 > y1) this.hide(x0, x1, ...Z, y1, top - .3, 'peak'); } }
        if (s.tidy && y1 > 7.5 && !s.walk) this.hide(x0 + .4, x1 - .4, z0 + .4, z1 - .4, y1, y1 + .5, 'peak');
        if (s.kind === 'sign') for (const o of [-1.4, 0, 1.4]) this.hide(cx + o - .45, cx + o + .45, z1 - .45, z1 + .45, s.y0, s.y0 + 5 - Math.abs(o), 'peak');
        if (s.kind === 'skull') { this.hide(x0 + .9, x1 - 1, z0 + .9, z1 - 1.6, y1, y1 + .4, 'peak'); } }
      for (const [x, y, zz, w, d] of this.sails) { const nx = Math.ceil(w / 1.1), nz = Math.ceil(d / 1.1); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u = w * ((i + .5) / nx - .5), v = d * ((j + .5) / nz - .5), h = y + u * .08 - v * .1; this.hide(x + u - w / nx / 2, x + u + w / nx / 2, zz + v - d / nz / 2, zz + v + d / nz / 2, h - .06, h + .05, 'awning'); } } // cloth shades, slightly tilted
      for (const [x, zz, y = 0] of this.lamps) { this.hide(x - .08 - this.limit.x0 < .9 ? this.limit.x0 - .5 : x - .08, this.limit.x1 - x < .9 ? this.limit.x1 + .5 : x + .08, zz - .08, zz + .08, y, y + 3.6, 'post'); this.hide(x - .2, x + .2, zz - .2, zz + .2, y + 3.6, y + 4.2, 'post'); }
      for (const [x, zz, y, h] of this.palms) this.hide(x - .18 - this.limit.x0 < .9 ? this.limit.x0 - .5 : x - .18, x + .18, zz - .18, zz + .18, y, y + h * .45, 'post'); // the straight part of the trunk, and no squeezing in behind the ones at the edge
    }
    done() { this.plan(); this.split(); this.fill(); // then a quick look-up of the boxes near a spot
      const X0 = this.limit.x0 - 10, Z0 = this.limit.z0 - 10, NX = Math.ceil((this.limit.x1 - X0 + 10) / 2), NZ = Math.ceil((this.limit.z1 - Z0 + 10) / 2), bin = Array.from({ length: NX * NZ }, () => []);
      const over = (b, f) => { for (let i = Math.max(0, Math.floor((b.x0 - 1 - X0) / 2)); i <= Math.min(NX - 1, (b.x1 + 1 - X0) / 2); i++) for (let j = Math.max(0, Math.floor((b.z0 - 1 - Z0) / 2)); j <= Math.min(NZ - 1, (b.z1 + 1 - Z0) / 2); j++) f(bin[j * NX + i]); };
      for (const b of this.solids) over(b, l => l.push(b)); this.put = b => over(b, l => l.push(b)); this.pull = b => over(b, l => { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); }); // put and pull: something solid that comes and goes during a match
      const NONE = []; this.near = (x, z) => bin[Math.floor((z - Z0) / 2) * NX + Math.floor((x - X0) / 2)] || NONE; return this; }
  }
  const barriers = (z, list) => list.forEach(([x, y, w, d, lift = 0]) => z.at(x, y, w, d, 1.1, 'stone', 'barrier', lift)), crates = (z, list) => list.forEach(([x, y, s, h, lift = 0]) => z.at(x, y, s, s, h, 'crate', 'crate', lift)), stalls = (z, list) => list.forEach(([x, y, w, d]) => z.at(x, y, w, d, 1.1, 'teal', 'stall'));

  // ------------------------------------------------------------------ Neon Row
  function neon() {
    const z = new Zone('neon', 'Neon Row', { x0: -57.3, x1: 1.4, z0: -23.4 + 4, z1: 18.4 });
    z.edge('n', [[-58, -50, 9, 'mauve'], [-50, -42, 13, 'plum'], [-42, -33, 8, 'hot'], [-33, -26, 12, 'mauve'], [-26, -17, 7, 'plum'], [-17, -8, 11, 'hot'], [-8, 2, 8, 'mauve']]);
    z.edge('s', [[-58, -49, 8, 'plum'], [-49, -40, 11, 'hot'], [-40, -31, 7, 'mauve'], [-31, -20, 10, 'plum'], [-20, -10, 8, 'hot'], [-10, 2, 12, 'mauve']]);
    z.edge('e', [[-27, -14, 10, 'plum'], [-14, -3, 7, 'hot'], [-3, 8, 12, 'mauve'], [8, 26, 9, 'plum']]);
    z.box(-58.4, -57.8, -20, 19, 0, 1, 'stone');
    // the raised terrace, its two staircases, and the bridge over the main street
    z.box(-37, -26, -15, -4, 0, 3, 'mauve', 'shop'); z.stairs('w', -26, -21.5, -12, -9, 9, 'cream'); z.stairs('e', -37, -32.5, -17, -15, 9, 'cream'); z.box(-32.5, -30, -17, -15, 0, 3, 'mauve');
    z.box(-33, -30, -4, 4, 2.7, 3, 'stone', 'bridge'); z.rail(-33, -32.75, -4, 4, 3); z.rail(-30.25, -30, -4, 4, 3); z.rail(-37, -33, -4.3, -4, 3); z.rail(-30, -26, -4.3, -4, 3); z.rail(-26.3, -26, -15, -12, 3); z.rail(-26.3, -26, -9, -4.3, 3);
    z.box(-36.8, -33.6, -14.6, -12, 3, 5.8, 'plum', 'hut'); z.box(-35, -31, -9.6, -8.4, 3, 4.1, 'stone', 'planter');
    // the noodle hall with a walk-on roof
    z.box(-37, -26, 4, 14, 2.7, 3, 'stone', 'roof'); z.wall('x', 4, -37, -26, 0, 2.7, 'pink', [[-34.5, -31.5], [-29, -27.2, 1.1]]); z.wall('z', -26.4, 4.4, 14, 0, 2.7, 'pink', [[6.5, 10]]); z.wall('x', 13.6, -37, -26.4, 0, 2.7, 'pink', [[-33, -30]]); z.wall('z', -37, 4.4, 13.6, 0, 2.7, 'pink', [[5, 7]]);
    z.box(-33.5, -29, 8.6, 9.5, 0, 1.1, 'crate', 'counter'); z.at(-34.8, 10.8, .8, .8, 2.7, 'stone'); z.stairs('n', -39, -37, 9.5, 14, 9, 'cream'); z.box(-39, -37, 7.5, 9.5, 0, 3, 'mauve');
    z.rail(-37, -33, 4, 4.3, 3); z.rail(-30, -26, 4, 4.3, 3); z.rail(-26.3, -26, 4.3, 14, 3); z.rail(-37, -26.3, 13.7, 14, 3); z.at(-33.9, 11.5, 1.4, 2, 1.2, 'grey', 'ac', 3); z.at(-28.6, 7.5, 1.6, 1.8, 1.3, 'grey', 'ac', 3);
    // the tower with a tunnel through it, and the arcade
    z.box(-52, -48, -15, -4, 0, 7.2, 'plum', 'shop', { walk: 1 }); z.box(-45, -41, -15, -4, 0, 7.2, 'plum', 'shop', { walk: 1 }); z.box(-48, -45, -15, -4, 3.2, 7.2, 'plum', 'over', { walk: 1 });
    z.ladder(-52, -9.5, 'w', 0, 7.2); z.rail(-52, -51.75, -15, -10.2, 7.2); z.rail(-52, -51.75, -8.8, -4, 7.2); z.rail(-51.75, -41, -4.25, -4, 7.2); z.rail(-51.75, -41, -15, -14.75, 7.2); z.rail(-41.25, -41, -14.75, -4.25, 7.2); z.at(-47, -11, 2, 1.7, 1.3, 'grey', 'ac', 7.2); z.at(-43.6, -7, 1.7, 2, 1.3, 'grey', 'ac', 7.2);
    z.ladder(-28, 14, 's', 0, 3.9); z.ladder(-6, -11.6, 'e', 0, 3.9);
    z.box(-52, -41, 4, 14, 3.2, 9, 'hot', 'over'); z.at(-49.4, 6.6, 1.8, 1.6, 1.2, 'grey', 'ac', 9.5); z.at(-44, 11.2, 1.6, 1.8, 1.3, 'grey', 'ac', 9.5); z.wall('x', 4, -52, -41, 0, 3.2, 'teal', [[-49.5, -46.5], [-44, -42, 1.1]]); z.wall('z', -52, 4.4, 14, 0, 3.2, 'teal', [[9.5, 11.5]]); z.wall('z', -41.4, 4.4, 14, 0, 3.2, 'teal', [[8.5, 10.7]]); z.wall('x', 13.6, -51.6, -41.4, 0, 3.2, 'teal', [[-47.2, -44.8]]);
    z.box(-50, -47.4, 8, 8.9, 0, 1.2, 'crate', 'counter'); z.box(-45, -44.1, 7, 10.6, 0, 1.2, 'crate', 'counter');
    // east side: the covered night market, two floors, open on all sides
    for (const x of [-19.6, -13, -6.4]) for (const y of [-14.6, -9.5, -4.4]) z.at(x, y, .8, .8, 2.7, 'stone');
    z.slab(-20, -6, -15, -4, 2.7, 3, 'stone', 'roof', [[-13, -8.5, -13, -11]]); z.stairs('e', -13, -8.5, -13, -11, 9, 'cream'); z.rail(-13, -8.5, -11, -10.75, 3); z.rail(-20, -6, -4.25, -4, 3); z.rail(-20, -19.75, -15, -4.25, 3); z.rail(-20, -6, -15, -14.75, 3); z.rail(-6.25, -6, -14.75, -8, 3);
    z.at(-16.5, -7.4, 1.6, 1.6, 1.3, 'grey', 'ac', 3); z.box(-19, -16.4, -12.6, -11.6, 3, 4.1, 'stone', 'planter'); stalls(z, [[-16.4, -6.6, 2.6, 1.2], [-10, -7, 2.6, 1.2], [-17, -12.4, 1.2, 2.4]]);
    // the bathhouse: three rooms and a courtyard
    z.box(-20, -13, 4, 14, 3.2, 8, 'mauve', 'over'); z.at(-16.6, 10.8, 1.8, 1.6, 1.3, 'grey', 'ac', 8.5); z.wall('x', 4, -20, -6, 0, 3.2, 'cream', [[-18, -16], [-11, -8]]); z.wall('z', -20, 4.4, 14, 0, 3.2, 'cream', [[7, 9, 1.1], [11, 12.8]]); z.wall('x', 13.6, -19.6, -6, 0, 3.2, 'cream', [[-15.6, -13.6], [-9.6, -7.6]]); z.wall('z', -13.2, 4.4, 13.6, 0, 3.2, 'cream', [[6, 8], [10.8, 12.4]]); z.wall('z', -6.4, 4.4, 13.6, 0, 3.2, 'cream', [[8, 10]]); z.wall('x', 9, -19.6, -13.2, 0, 3.2, 'cream', [[-17, -15.2]], 'wall', .3);
    z.at(-9.8, 9, 2.4, 2.4, 1.1, 'stone', 'planter');
    z.box(-40, -38.4, -1.6, 1, 0, 2.7, 'hot', 'totem'); z.box(-14, -12.6, -1.2, 1.6, 0, 2.7, 'hot', 'totem');
    barriers(z, [[-27, -2.8, 3, .8], [-34.6, 2.5, 3, .8], [-47.5, 2.4, 3, .8], [-45, -2.2, 3, .8], [-54.6, -5, .8, 3], [-54.6, 6, .8, 3], [-41, 17, .8, 2], [-19, -2.6, 3, .8], [-9, 2.6, 3, .8], [-2.6, -5, .8, 3], [-2.4, 6.4, .8, 3], [-10, 16.8, .8, 2.2], [-12, -17.4, .8, 2.4]]);
    stalls(z, [[-23.6, 2.6, 2, 1.2], [-49, -18.4, 2.6, 1.2], [-41.5, -18.4, 2.6, 1.2], [-27, -18.4, 2.4, 1.2], [-33, 17.3, 2.4, 1.2], [-48, 17.3, 2.4, 1.2], [-23, 12.6, 1.2, 2.2], [-18, 17.3, 2.4, 1.2], [-1, 0, 1.2, 2.4], [-2, -13, 1.2, 2.4]]);
    crates(z, [[-40.2, -5.2, 1.3, 1.2], [-44.8, -16, 1.3, 1.2], [-54, 12, 1.4, 1.2], [-24.4, 15.6, 1.4, 1.2], [-52.8, -14, 1.3, 2.3], [-38, 3.6, 1.1, 1.1], [-22.6, -4.4, 1.3, 1.2], [-1.6, 13, 1.4, 1.2], [-4.6, 15.6, 1.3, 2.2]]);
    z.ruin(-55.6, -53, -10.6, -10); z.ruin(-29.5, -26.4, 1.4, 2); z.ruin(-24, -23.4, -2, 1); z.ruin(-43.6, -43, -1.4, 1.4); z.ruin(-20, -17, .8, 1.4); z.ruin(-7, -6.4, -2.2, .8); z.ruin(-40, -39.4, 12, 15); z.ruin(-4.6, -1.4, -9, -8.4);
    for (const r of [[-38, -25, -16, -3], [-53, -40, -16, -3], [-38, -25, 3, 15], [-53, -40, 3, 15], [-21, -5, -16, -3], [-21, -5, 3, 15]]) z.rects.push([...r, 'walk']); z.rects.push([-58, 2, -20, -18.6, 'walk'], [-58, 2, 17.4, 19, 'walk'], [-58, -55.8, -20, 19, 'walk']);
    for (let x = -55; x < 0; x += 3.4) if (Math.abs(x + 39) > 2 && Math.abs(x + 13) > 2) z.rects.push([x, x + 1.7, -.09, .09, 'paint']);
    z.cross.push([-22.6, -3.2, 0], [-52.6, -3.2, 0], [-25.4, -18, 1], [-4.8, -3.2, 0]); z.arrows.push([-29, 1.7, Math.PI], [-49.5, -1.7, 0], [-34, 16, 0], [-17, 1.6, Math.PI]);
    for (let i = 0; i < 26; i++) z.smears.push([-56 + i * 2.2, [0, -17, 16][i % 3] + (i * 7 % 5 - 2) * .6]);
    z.palms = [[-56.6, -14, 0, 6.5], [-56.6, 9.5, 0, 7], [-56.6, 14, 0, 6], [-56.8, -2.6, 0, 7.4], [-34, -8.9, 3.9, 4.6], [-9.8, 9, 1.1, 6]]; z.lamps = [[-55.6, -8], [-55.6, 2.6], [-25.4, -3.6], [-40.7, 3.4], [-21, -3.4], [-5, 3.4], [-4, -16]];
    z.cables = [[[-44, 8, -4], [-43, 7.4, 4], 1.4], [[-49, 9, -4], [-50, 8, 4], 1.7], [[-28, 9, -20], [-29, 5.6, -13.6], 1], [[-46, 8, -20], [-46, 9, -15], .8], [[-36, 6.6, 19], [-34, 4.2, 12], 1], [[-48, 8, 14], [-47, 9, 19], .8], [[-15, 7, 4], [-12, 3.6, -4], 1], [[-16, 7, 14], [-15, 7, 19], .7]]; z.sails = [[-39, 3.7, -9.5, 4.4, 3, 0], [-23.4, 3.5, 15.6, 3, 3.4, 1], [-46.5, 4.4, -17, 5, 3.4, 1], [-28.5, 5.3, 11.5, 3.6, 3, 0], [-9.6, 5.4, 9, 6, 6, 1]];
    z.menu = { cam: [-22.9, 1.35, -.3], look: [-30, 1.25, -.2], hero: [-26.6, 0, -1.9, -1.92], small: { cam: [-22.3, 1.35, -.1], look: [-30, -.6, -.5], hero: [-26.6, 0, -.3, -1.92] } };
    return z;
  }

  // ------------------------------------------------------------------ The Garage: three decks
  function garage() {
    const z = new Zone('garage', 'The Garage', { x0: -33.4, x1: 33.4, z0: -24.4, z1: 24.4 });
    z.edge('n', [[-34, -22, 12, 'plum'], [-22, -12, 9, 'mauve'], [-12, 0, 15, 'hot'], [0, 12, 10, 'grey'], [12, 24, 13, 'plum'], [24, 34, 8, 'mauve']]); z.edge('s', [[-34, -20, 8, 'mauve'], [-20, -8, 12, 'plum'], [-8, 6, 9, 'hot'], [6, 18, 14, 'mauve'], [18, 34, 10, 'plum']]); z.edge('e', [[-32, -14, 11, 'grey'], [-14, 2, 9, 'hot'], [2, 16, 13, 'plum'], [16, 32, 8, 'mauve']]);
    z.box(-34.5, -33.9, -25, 25, 0, 1, 'stone');
    const A = [-8, 3, -4, 0], hole = [10, 20, -8, 2], nw = [-29, -26, -19, -13], se = [26, 29, 13, 19];
    z.slab(-30, 30, -20, 20, 3, 3.3, 'stone', 'deck', [A, hole, nw, se]);
    z.ramp('e', A[0], A[1], A[2], A[3], 0, 3.3, 'grey'); z.ramp('w', -3, 8, 3, 7, 3.3, 3.3, 'grey');
    z.stairs('n', -29, -26, -18.5, -13, 11, 'cream'); z.stairs('s', 26, 29, 13, 18.5, 11, 'cream');
    const nw2 = [-24, -21, -19, -13], sw2 = [-18, -12, 16, 19]; z.slab(-30, -3, -20, 20, 6.3, 6.6, 'stone', 'deck', [nw2, sw2]); z.stairs('n', -24, -21, -18.5, -13, 11, 'cream', 3.3); z.stairs('w', -17.5, -12, 16, 19, 11, 'cream', 3.3);
    // low walls round every edge and every drop
    for (const [y, x0, x1] of [[3.3, -30, 30], [6.6, -30, -3]]) { z.box(x0, x1, -20.3, -20, y - .3, y + 1, 'stone', 'parapet'); z.box(x0, x1, 20, 20.3, y - .3, y + 1, 'stone', 'parapet'); z.box(x0 - .3, x0, -20.3, 20.3, y - .3, y + 1, 'stone', 'parapet'); }
    z.box(30, 30.3, -20.3, 20.3, 3, 4.3, 'stone', 'parapet'); z.box(-3, -2.7, -20, 3, 6.3, 7.6, 'stone', 'parapet'); z.box(-3, -2.7, 7, 20, 6.3, 7.6, 'stone', 'parapet');
    z.rail(-8, 3, -4.3, -4, 3.3, 1); z.rail(-8, 3, 0, .3, 3.3, 1); z.rail(-8.3, -8, -4.3, .3, 3.3, 1); z.rail(10, 20, -8.3, -8, 3.3, 1); z.rail(10, 14, 2, 2.3, 3.3, 1); z.rail(17, 20, 2, 2.3, 3.3, 1); z.rail(9.7, 10, -8.3, 2.3, 3.3, 1); z.rail(20, 20.3, -8.3, 2.3, 3.3, 1);
    z.rail(-26, -25.7, -19, -13, 3.3, 1); z.rail(-29, -26, -13, -12.7, 3.3, 1); z.rail(25.7, 26, 13, 19, 3.3, 1); z.rail(26, 29, 12.7, 13, 3.3, 1); z.rail(-21, -20.7, -19, -13, 6.6, 1); z.rail(-24, -21, -13, -12.7, 6.6, 1); z.rail(-18, -12, 15.7, 16, 6.6, 1); z.rail(-12, -11.7, 16, 19, 6.6, 1);
    const holes = [A, hole, nw, se, [-4, 9, 2, 8]]; for (const x of [-24.6, -15, -9.6, 5.4, 15, 24.6]) for (const y of [-16, -9.4, 9.4, 16]) { const free = !holes.some(h => x > h[0] - .8 && x < h[1] + .8 && y > h[2] - .8 && y < h[3] + .8); if (free) { z.at(x, y, 1, 1, 3, 'stone', 'pillar'); if (x < -4 && !(x < -20 && y < -12) && !(x < -11 && y > 15)) z.at(x, y, 1, 1, 3, 'stone', 'pillar', 3.3); } }
    [[-20, -12.8, 0, 'white'], [-13, -13, 1, 'wine'], [9.5, -13, 1, 'teal'], [20, -13, 0, 'rust'], [-20, 6, 0, 'olive'], [-20, 12.6, 0, 'white'], [9.6, 13, 1, 'pink'], [19.6, 12.6, 0, 'cream'], [15, -3, 1, 'rust']].forEach(c => z.car(...c));
    [[-19, -9, 0, 'cream', 3.3], [-20, 2, 0, 'rust', 3.3], [-20, 9.4, 0, 'teal', 3.3], [8, -14, 1, 'white', 3.3], [20.6, -14, 0, 'pink', 3.3], [19, 8, 0, 'olive', 3.3], [11, 14, 1, 'wine', 3.3], [-20, -4, 0, 'white', 6.6], [-10, -13, 1, 'orange', 6.6], [-13, 8, 0, 'teal', 6.6]].forEach(c => z.car(...c));
    barriers(z, [[-12, -8.6, 3, .8], [-12, 3, .8, 3], [23.4, 4, .8, 3], [6, -8, 3, .8], [2, 13, 3, .8], [2, -14, .8, 3], [-31.4, 0, .8, 3], [31.8, -6, .8, 3], [0, -22.4, 3, .8], [-8, 22.4, 3, .8], [16, 22.4, 3, .8], [24, -6, .8, 3, 3.3], [-12, -6.4, 3, .8, 3.3], [2, 11.4, 3, .8, 3.3], [3, -10, 3, .8, 3.3], [-25, 0, .8, 3, 6.6], [-9, 0, .8, 3, 6.6]]);
    crates(z, [[-28, 17.6, 1.4, 1.2], [28, -17.6, 1.4, 1.2], [27.6, -15.8, 1.2, 2.2], [31.6, 21.6, 1.4, 1.2], [-31.6, -21.8, 1.4, 1.2], [27.8, -17.6, 1.4, 1.2, 3.3], [-28, 17.8, 1.4, 1.2, 6.6]]); z.box(-28, -24, 9.4, 12.4, 0, 3, 'teal', 'hutwall'); z.box(-28, -24.6, 8.6, 11.6, 6.6, 9.2, 'mauve', 'hut');
    z.ruin(-3, 0, 6, 6.6); z.ruin(22, 22.6, -11, -8); z.ruin(-16, -15.4, -3, 0); z.ruin(5, 5.6, 11, 14); z.ruin(-27, -24, -7, -6.4, 3.3); z.ruin(24, 27, 6, 6.6, 3.3); z.ruin(-18, -15, 0, .6, 6.6);
    z.ladder(30.3, -4, 'e', 0, 4.3); z.ladder(-2.7, -14, 'e', 3.3, 7.6); z.ladder(8, 20.3, 's', 0, 4.3);
    z.base = 'deck'; z.rects.push([-34, 34, -25, -21, 'road'], [-34, 34, 21, 25, 'road'], [-34, -31, -25, 25, 'road'], [31, 34, -25, 25, 'road']); for (const s of [-20, 20]) for (const y of [-15, -11, 4, 8, 10.6, 14.6]) z.lines.push([[[s - 2.6, y], [s + 2.6, y]], .1, 'paint']);
    z.arrows.push([-12, -2, 0], [6, 10, Math.PI / 2], [-10, 22.8, Math.PI], [12, -22.8, 0]); for (let i = 0; i < 18; i++) z.smears.push([-32 + i * 3.8, i % 2 ? 22.6 : -22.6]); for (let i = 0; i < 8; i++) z.smears.push([-28 + i * 7, i % 2 ? 8 : -9]);
    z.palms = [[-32.4, -12, 0, 8], [-32.4, 13, 0, 7.4]]; z.lamps = [[-32, -5], [-32, 7], [32.4, 2], [-16, -21.6], [16, 21.6], [-29, 0, 6.6], [-4.4, -18, 6.6]]; z.cables = [[[-10, 9, -25], [-6, 8, -20], .7], [[20, 8, 25], [18, 4.3, 20], .8]];
    z.menu = { cam: [-12.2, 7.9, -.6], look: [-30, 7.9, -1], hero: [-15.8, 6.6, -2.4, -1.92], small: { cam: [-11.8, 7.9, -.4], look: [-19, 6, -.8], hero: [-16.2, 6.6, -.6, -1.92] } };
    return z;
  }

  // ------------------------------------------------------------------ Sunset Strip Mall
  function mall() {
    const z = new Zone('mall', 'Sunset Strip Mall', { x0: -33.4, x1: 33.4, z0: -26.4, z1: 26.4 });
    z.edge('n', [[-34, -20, 8, 'mauve'], [-20, -6, 11, 'pink'], [-6, 8, 7, 'plum'], [8, 20, 12, 'hot'], [20, 34, 9, 'mauve']]); z.edge('e', [[-34, -16, 9, 'plum'], [-16, 0, 12, 'pink'], [0, 14, 8, 'mauve'], [14, 34, 11, 'hot']]); z.edge('s', [[-34, -14, 6, 'pink', 'mall'], [-14, 6, 9, 'plum'], [6, 34, 6, 'pink', 'mall']]);
    z.box(-34.5, -33.9, -27, 27, 0, 1, 'stone');
    // the strip: four shops you can run through, an archway, and a roof you can fight on
    z.slab(-28, 28, -14, -2, 3.6, 3.9, 'cream', 'roof', []); for (const [x0, x1, c] of [[-28, -16, 'pink'], [-16, -4, 'cream'], [4, 16, 'cream'], [16, 28, 'pink']]) {
      z.wall('x', -2.4, x0, x1, 0, 3.6, c, [[x0 + 1.4, x0 + 5, 1], [x0 + 5.6, x0 + 7.4], [x0 + 8, x0 + 10.8, 1]], 'front'); z.wall('x', -14, x0, x1, 0, 3.6, c, [[x0 + 4.4, x0 + 6.4]]); }
    z.wall('z', -28, -13.6, -2.4, 0, 3.6, 'pink', [[-9, -7]]); z.wall('z', -16.2, -13.6, -2.4, 0, 3.6, 'cream', [[-11.4, -9.4]]); z.wall('z', -4.4, -13.6, -2.4, 0, 3.6, 'cream', [[-7.6, -5.4]]); z.wall('z', 4, -13.6, -2.4, 0, 3.6, 'cream', [[-10.6, -8.4]]); z.wall('z', 15.8, -13.6, -2.4, 0, 3.6, 'cream', [[-7, -5]]); z.wall('z', 27.6, -13.6, -2.4, 0, 3.6, 'pink', [[-9, -7]]);
    for (const [x, y, w, d, h] of [[-24.6, -10.6, 4, .8, 1.2], [-24, -6.4, .8, 3.6, 2.1], [-20, -8.6, .8, 3.6, 2.1], [-12.6, -6.6, .8, 3.4, 1.2], [-9, -10, 4, .8, 2.1], [-8, -5.6, 3, .8, 1.2], [8, -10.4, 4, .8, 1.2], [11.6, -6.4, .8, 3.6, 2.1], [20, -6.2, 4, .8, 1.2], [19.6, -10.4, .8, 3.4, 2.1], [24, -9.4, .8, 3.4, 2.1]]) z.at(x, y, w, d, h, 'crate', h > 2 ? 'shelf' : 'counter');
    z.stairs('e', -28, -21.5, -16, -14, 13, 'cream'); z.box(-21.5, -19.5, -16, -14, 0, 3.9, 'pink'); z.stairs('n', 28, 30, -8.5, -2, 13, 'cream'); z.box(28, 30, -11, -8.5, 0, 3.9, 'pink');
    z.rail(-28, -6, -2.3, -2, 3.9); z.rail(6, 28, -2.3, -2, 3.9); z.rail(-28, -21.5, -14, -13.7, 3.9); z.rail(-19.5, 20, -14, -13.7, 3.9); z.rail(-28, -27.7, -13.7, -2.3, 3.9); z.rail(27.7, 28, -8.5, -2.3, 3.9);
    for (const [x, y] of [[-23, -7], [-12, -10.6], [-9, -5], [9, -10], [14, -5.4], [22, -10.4]]) z.at(x, y, 2, 1.7, 1.2, 'grey', 'ac', 3.9); z.at(0, -4, 6, 1.2, 2.6, 'hot', 'sign', 3.9);
    z.ladder(15.4, -2, 's', 0, 4.8); z.ladder(-22, 15, 'w', 0, 4.5); z.ladder(21, 15, 'e', 0, 3.2);
    // fuel stop and diner in the car park
    z.box(-22, -8, 11, 19, 4, 4.5, 'pink', 'canopy'); for (const x of [-20.6, -9.4]) for (const y of [12, 18]) z.at(x, y, .7, .7, 4, 'cream'); for (const x of [-17, -13]) z.at(x, 15, 1.2, 2.6, 1.5, 'rust', 'pump');
    z.box(9, 21, 11, 19, 2.9, 3.2, 'teal', 'roof'); z.wall('x', 11, 9, 21, 0, 2.9, 'cream', [[10, 13.4, 1.1], [14, 16], [16.6, 20, 1.1]], 'diner'); z.wall('x', 18.6, 9, 21, 0, 2.9, 'cream', [[10, 14.4, 1.1], [17, 19]], 'diner'); z.wall('z', 9, 11.4, 18.6, 0, 2.9, 'cream', [[12.4, 14, 1.1], [15, 17]], 'diner'); z.wall('z', 20.6, 11.4, 18.6, 0, 2.9, 'cream', [[13, 17, 1.1]], 'diner'); z.at(14.6, 16.2, 5, .8, 1.1, 'rust', 'counter');
    [[-28, 5, 1, 'rust'], [-24.4, 5.2, 1, 'white'], [-13, 5, 1, 'teal'], [2, 5.4, 1, 'olive'], [9, 5, 1, 'pink'], [20, 5.4, 1, 'cream'], [27.6, 5, 1, 'wine'], [-27, 22, 0, 'orange'], [0, 22, 0, 'white'], [1, 14, 1, 'wine'], [26, 16, 1, 'teal'], [16, 23.4, 0, 'rust']].forEach(c => z.car(...c));
    for (const [x, y, w, d] of [[-19, 6, 3, 1.6], [-4, 9.6, 1.6, 4], [15, 6, 3, 1.6], [-4, 19, 1.6, 4], [25, 21.6, 4, 1.6], [-30.8, 14, 1.4, 4]]) z.at(x, y, w, d, 1.1, 'stone', 'planter');
    barriers(z, [[-8, 1.4, 3, .8], [6, 1.4, 3, .8], [-31, -5, .8, 3], [0, -8, .8, 3], [-12, -20, .8, 3], [8, -19, 3, .8], [31.6, 8, .8, 3], [-6, 24.6, 3, .8]]); crates(z, [[-31.4, -22, 1.4, 1.2], [-4, -17, 1.4, 1.2], [-2.6, -17.2, 1.2, 2.2], [15, -23, 1.4, 1.2], [20, -16, 1.4, 1.2], [26, -21, 1.4, 1.2], [-20, -23.6, 1.4, 1.2]]); z.at(-14, -23.8, 3, 1.4, 1.3, 'teal', 'crate'); z.at(3, -23.8, 3, 1.4, 1.3, 'olive', 'crate');
    z.ruin(-29.6, -26.6, 10, 10.6); z.ruin(-2.4, .6, 11, 11.6); z.ruin(4.6, 5.2, 16, 19); z.ruin(23, 23.6, 9, 12); z.ruin(-21, -18, 1.2, 1.8); z.ruin(20, 23, 1.2, 1.8); z.ruin(-25, -24.4, -21, -18); z.ruin(11, 14, -20.6, -20);
    z.rects.push([-31, 31, -3, 2.6, 'walk'], [-34, -31.6, -27, 27, 'walk'], [-34, 34, -26.4, -25, 'walk'], [-34, 34, 25, 27, 'walk'], [8, 22, 10, 20, 'walk']); for (let x = -30; x <= 30; x += 3.6) z.lines.push([[[x, 3], [x, 7.6]], .1, 'paint']); for (const s of [[-30, 24.4], [-3, 24.4]]) z.lines.push([[[s[0], s[1]], [s[0] + 8, s[1]]], .1, 'paint']);
    z.cross.push([-1, 3, 1], [-33, -18, 0]); z.arrows.push([-20, 9.4, 0], [16, 8.8, Math.PI], [0, -11, Math.PI / 2], [-6, -21, 0]); for (let i = 0; i < 24; i++) z.smears.push([-31 + i * 2.7, [9, 21, 4.6, -19][i % 4]]);
    z.palms = [[-32.6, -14, 0, 7.6], [-32.6, 2, 0, 8], [-32.6, 21, 0, 7], [-4, 10.6, 1.1, 6.6], [-4, 20, 1.1, 6], [15, 6, 1.1, 6], [-19, 6, 1.1, 6.4], [25, 21.6, 1.1, 6], [-30.8, 15, 1.1, 6]]; z.lamps = [[-10, 8.4], [6, 9], [22.6, 8.6], [-24, 20], [5, 23], [-32, -8], [-16, 1.8], [16, 1.8], [-8, -16], [18, -18]]; z.cables = [[[-14, 9, -27], [-13, 4.6, -13.6], 1.2], [[14, 10, -27], [12, 4.6, -13.6], 1.4]];
    z.mural = [17.6, 7.4, 26.9, Math.PI]; z.menu = { cam: [-3.6, 1.35, 4.4], look: [-20, 1.7, 1.6], hero: [-7.8, 0, 2.9, -1.95], small: { cam: [-3.2, 1.35, 4], look: [-11, -.5, 3], hero: [-7.7, 0, 3.2, -1.95] } };
    return z;
  }

  // ------------------------------------------------------------------ Rust Yard
  function rust() {
    const z = new Zone('rust', 'Rust Yard', { x0: -33.4, x1: 33.4, z0: -26.4, z1: 26.4 });
    const box = (x, y, turn, c, lift = 0, h = 2.6) => { const [w, d] = turn ? [2.5, 6.4] : [6.4, 2.5]; z.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, lift, lift + h, c, 'can'); };
    for (const [a, b, h, c] of [[-34, -26, 5.2, 'rust'], [-26, -18, 7.8, 'teal'], [-18, -10, 5.2, 'orange'], [-10, -2, 7.8, 'rust'], [-2, 6, 5.2, 'wine'], [6, 14, 7.8, 'orange'], [14, 22, 5.2, 'teal'], [22, 34, 7.8, 'rust']]) { z.edge('n', [[a, b, h, c, 'pile']], 4); z.edge('s', [[a, b, h === 5.2 ? 7.8 : 5.2, c, 'pile']], 4); }
    z.edge('e', [[-30, -20, 5.2, 'teal', 'pile'], [-20, -10, 7.8, 'rust', 'pile'], [-10, 0, 5.2, 'orange', 'pile'], [0, 10, 7.8, 'wine', 'pile'], [10, 20, 5.2, 'rust', 'pile'], [20, 30, 7.8, 'teal', 'pile']], 4); z.box(-34.5, -33.9, -27, 27, 0, 1, 'stone');
    // the repair shed: big doors, a mezzanine, workbenches
    z.box(-22, -4, -11, 8, 6, 6.4, 'rust', 'shedroof'); z.wall('x', -11, -22, -4, 0, 6, 'rust', [[-20, -16.6]], 'tin'); z.wall('x', 7.6, -22, -4, 0, 6, 'rust', [[-16, -9]], 'tin'); z.wall('z', -22, -10.6, 7.6, 0, 6, 'teal', [[-2, 3.4]], 'tin'); z.wall('z', -4.4, -10.6, 7.6, 0, 3, 'rust', [[1, 5.6]], 'tin'); z.wall('z', -4.4, -7.4, 7.6, 3, 6, 'rust', [], 'tin');
    z.slab(-21.6, -4, -10.6, -7.4, 2.7, 3, 'metal', 'deck', [[-10.6, -5.6, -7.6, -7.4]]); z.rail(-21.6, -10.4, -7.6, -7.4, 3); z.stairs('e', -10.4, -5.9, -7.4, -5.6, 9, 'metal'); z.box(-5.9, -4.4, -7.4, -5.6, 0, 3, 'metal');
    for (const [x, y, w, d] of [[-18, 0, 3.4, 1.1], [-13, -2.4, 1.1, 3.4], [-9, 2, 3.4, 1.1], [-18.6, 5, 3, 1]]) z.at(x, y, w, d, 1.1, 'crate', 'counter');
    // the catwalk from the mezzanine out to the container tower
    z.box(-4.4, 12, -10.6, -8.6, 2.7, 3, 'metal', 'deck'); z.rail(-4, 12, -10.6, -10.4, 3); z.rail(-4, 5, -8.8, -8.6, 3); z.rail(8, 12, -8.8, -8.6, 3); for (const x of [0, 6, 11]) z.at(x, -9.6, .3, .3, 2.7, 'dark'); z.stairs('n', 5, 7.6, -8.6, -4.1, 9, 'metal');
    box(15.2, -9.6, 0, 'orange', 0, 3); box(15.2, -12.2, 0, 'teal', 0, 3); box(15.2, -12.2, 0, 'rust', 3); z.box(18.4, 20.4, -11, -8.4, 0, 3, 'metal', 'deck'); z.stairs('n', 18.4, 20.4, -8.4, -3.9, 9, 'metal');
    // the maze
    box(2, 2, 1, 'teal'); box(2, 2, 1, 'orange', 2.6); box(8, 3.6, 0, 'rust'); box(13.6, 0, 1, 'wine'); box(20, 3, 0, 'teal'); box(24.6, -4, 1, 'orange'); box(24.6, -4, 1, 'rust', 2.6); box(27, 6, 1, 'rust'); box(12, 9.4, 0, 'orange'); box(20.4, 11, 1, 'wine'); box(4, 11, 1, 'rust'); box(12, 17, 1, 'teal'); box(12, 17, 1, 'orange', 2.6); box(20, 19.4, 0, 'rust'); box(2, 20, 0, 'wine'); box(-8, 14, 0, 'teal'); box(-10, 20.6, 0, 'orange'); box(-17, 16.4, 1, 'rust'); box(-26.6, 8, 1, 'orange'); box(-27, -8, 1, 'teal'); box(-27, -8, 1, 'rust', 2.6); box(-18, -18, 0, 'wine'); box(-8, -17, 1, 'orange'); box(3, -18, 0, 'teal'); box(12, -19.6, 0, 'rust'); box(23, -17, 1, 'teal'); box(29.6, -14, 1, 'wine');
    z.ladder(.75, 2, 'w', 0, 5.2); z.ladder(13, -10.95, 's', 3, 6); z.ladder(23.35, -4, 'w', 0, 5.2); z.ladder(12, 13.8, 'n', 0, 5.2); z.ladder(-25.75, -8, 'e', 0, 5.2);
    // parts of giant dead robots
    z.box(-29, -20.6, 13.4, 16.2, 0, 1.9, 'white', 'arm'); z.box(-31.6, -29, 12.4, 17.4, 0, 1.4, 'white', 'fist'); z.box(24, 30, 14.6, 20, 0, 2.6, 'white', 'skull'); z.box(-32, -28.6, -20, -14, 0, 1.6, 'white', 'arm'); z.box(28.4, 31.4, -3, 1.4, 0, 1.3, 'white', 'fist');
    crates(z, [[8, 1.6, 1.3, 1.3], [17, 4.8, 1.3, 1.3], [-12.2, 13.6, 1.3, 1.3], [-21.4, -17, 1.3, 1.3], [6.8, -16.4, 1.3, 1.3], [10, 13, 1.3, 1.3], [22.4, 21.4, 1.3, 1.3], [-24.6, 6, 1.3, 1.3], [26.8, -1.2, 1.3, 1.3], [-10.4, -13.6, 1.4, 1.2], [-30.8, 1, 1.4, 1.2]]); barriers(z, [[-25, 0, .8, 3], [-13, 10.4, 3, .8], [6, 7, .8, 3], [17, 14, 3, .8], [-3, -14, .8, 3], [17.6, -5.6, .8, 3], [-24, -13, 3, .8], [-22, 22, 3, .8], [-2.4, 9, .8, 2.6], [8, 23.6, .8, 3], [28.6, 23.6, 3, .8], [18, -23, 3, .8], [-6, -23.4, 3, .8]]);
    z.ruin(-31, -28, -2.6, -2); z.ruin(-2.6, .4, -3, -2.4); z.ruin(9.6, 10.2, -4, -1); z.ruin(17, 20, 7, 7.6); z.ruin(-15, -14.4, 22, 25); z.ruin(7, 7.6, 14, 17); z.ruin(27, 30, -8.4, -7.8); z.ruin(-15, -12, -15, -14.4);
    z.rects.push([-34, -31.8, -27, 27, 'walk'], [-22, -4, -11, 8, 'floor']); z.lines.push([[[-30, 11], [-14, 10.4], [-1, 14.4], [8, 6.4], [30, 11]], .14, 'paint'], [[[-30, -12.6], [-12, -12.6], [0, -14.6], [20, -14.4], [32, -20]], .14, 'paint']); z.arrows.push([-12.5, 9.6, -Math.PI / 2], [0, -6, 0]); for (let i = 0; i < 26; i++) z.smears.push([-31 + i * 2.5, [10.6, -14, 23, -3, 5][i % 5]]);
    z.palms = [[-32.8, 6, 0, 7], [-32.8, -11, 0, 8], [-32.8, 22, 0, 7]]; z.lamps = [[-23, -4], [-3, 7], [16.6, 6.6], [6, -13.6], [-20, 11.4], [24, 9.6], [-23, 19]]; z.crane = true; z.cables = [[[-22, 5.6, -4], [-27, 5.2, -8], .8], [[-4, 5.6, 4], [2, 5.2, 2], .7]];
    z.menu = { cam: [-3, 1.35, 10.6], look: [-20, 1.9, 9.6], hero: [-7, 0, 9.3, -1.95], small: { cam: [-2.6, 1.35, 10.4], look: [-10, -.4, 9.8], hero: [-6.9, 0, 10, -1.95] } };
    return z;
  }

  // ------------------------------------------------------------------ Clock Plaza, the final
  function plaza() {
    const z = new Zone('plaza', 'Clock Plaza', { x0: -30.4, x1: 30.4, z0: -27.4, z1: 27.4 });
    z.edge('n', [[-31, 31, 11, 'grey', 'garage']]); z.edge('s', [[-31, 31, 6, 'pink', 'mall']]); z.edge('e', [[-34, -20, 5.4, 'rust', 'pile'], [-20, -8, 8, 'orange', 'pile'], [-8, 6, 5.4, 'teal', 'pile'], [6, 20, 8, 'rust', 'pile'], [20, 34, 5.4, 'wine', 'pile']], 4);
    for (const [a, b, h, c] of [[-34, -20, 9, 'plum'], [-20, -6, 12, 'hot'], [6, 20, 10, 'mauve'], [20, 34, 13, 'plum']]) z.box(-38, -31, a, b, 0, h, c, 'shop'); z.box(-31.6, -31, -6, 6, 0, 1, 'stone'); z.sea = -38;
    z.hand = { from: .8, to: 13, half: .55, top: 1.1 }; z.box(-1.3, 1.3, -1.3, 1.3, 0, 1.5, 'metal', 'hub');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const X = (a, b) => sx > 0 ? [a, b] : [-b, -a], Z = (a, b) => sz > 0 ? [a, b] : [-b, -a];
      z.box(...X(9, 14), ...Z(14, 15.5), 0, 1.1, 'stone', 'planter'); z.box(...X(14, 15.5), ...Z(9, 14), 0, 1.1, 'stone', 'planter'); z.box(...X(14, 15.5), ...Z(14, 15.5), 0, 2.7, 'mauve', 'banner');
      // raised corner with two ways up, linked to the balcony
      z.box(...X(20, 30.4), ...Z(17, 27.4), 0, 1.5, 'stone'); sx > 0 ? z.stairs('e', 18, 20, ...Z(19, 23), 4, 'cream') : z.stairs('w', -20, -18, ...Z(19, 23), 4, 'cream'); sz > 0 ? z.stairs('s', ...X(24, 28), 15, 17, 4, 'cream') : z.stairs('n', ...X(24, 28), -17, -15, 4, 'cream');
      z.at(sx * 23, sz * 20, 1.6, 1.6, 1.2, 'crate', 'crate', 1.5); z.at(sx * 27.4, sz * 24.6, 3, .8, 1.1, 'stone', 'barrier', 1.5);
      sx > 0 ? z.stairs('w', 17.5, 20, ...Z(24.4, 27.4), 5, 'cream', 1.5) : z.stairs('e', -20, -17.5, ...Z(24.4, 27.4), 5, 'cream', 1.5); }
    for (const s of [-1, 1]) { const a = s < 0 ? [-27.4, -24.4] : [24.4, 27.4], r = s < 0 ? [-24.7, -24.4] : [24.4, 24.7]; z.box(-17.5, 17.5, ...a, 2.7, 3, 'stone', 'bridge'); z.rail(-17.5, -3, ...r, 3); z.rail(3, 17.5, ...r, 3); for (const x of [-17, -9, 9, 17]) z.at(x, s * 24.8, .8, .8, 2.7, 'stone'); z.at(0, s * 26, 3, .8, 1.1, 'stone', 'barrier', 3);
      const z0 = s < 0 ? -20 : 18; z.box(-4.2, -2.6, z0, z0 + 2, 0, 4, 'stone'); z.box(2.6, 4.2, z0, z0 + 2, 0, 4, 'stone'); z.box(-4.6, 4.6, z0 - .2, z0 + 2.2, 4, 5, 'cream', 'lintel');
      const x0 = s < 0 ? -21 : 19; z.box(x0, x0 + 2, -5.4, -3.8, 0, 4, 'stone'); z.box(x0, x0 + 2, 3.8, 5.4, 0, 4, 'stone'); z.box(x0 - .2, x0 + 2.2, -5.8, 5.8, 4, 5, 'cream', 'lintel'); }
    barriers(z, [[-9, -21.6, 3, .8], [9, 21.4, 3, .8], [25, -5, .8, 3], [25, 6, .8, 3], [-25, 5, .8, 3], [-25, -6, .8, 3], [-14, 21, .8, 3], [13, -21, .8, 3], [-6.4, 0, .8, 2.4], [6.4, 0, .8, 2.4]]); stalls(z, [[-27.6, 11, 1.2, 2.6], [-27.6, -11, 1.2, 2.6], [27.6, 11, 1.2, 2.6], [27.4, -10, 1.2, 2.6], [8.6, -23, 2.4, 1.2], [-8.6, 23, 2.4, 1.2]]);
    z.ladder(4.6, -19, 'e', 0, 5); z.ladder(-4.6, 19, 'w', 0, 5); z.ladder(13, -24.4, 's', 0, 3.9); z.ladder(-13, 24.4, 'n', 0, 3.9);
    z.ruin(-1.6, 1.6, -9.4, -8.8); z.ruin(-1.6, 1.6, 8.8, 9.4); z.ruin(-9.6, -9, -5, -2); z.ruin(9, 9.6, 2, 5); z.ruin(-23.4, -22.8, -13, -10); z.ruin(22.8, 23.4, 10, 13); z.ruin(-13, -10, 17.6, 18.2); z.ruin(10, 13, -18.2, -17.6);
    z.disc = true; z.rects.push([-31, 31, -28, 28, 'plaza']); for (let i = 0; i < 18; i++) z.smears.push([-29 + i * 3.4, i % 2 ? 21 : -21]);
    z.palms = [[14.7, -14.7, 2.5, 4], [-14.7, 14.7, 2.5, 4], [14.7, 14.7, 2.5, 4.4], [-14.7, -14.7, 2.5, 4.2], [29.6, 18, 1.5, 6], [-29.6, 18, 1.5, 6], [29.6, -18, 1.5, 6], [-29.6, -18, 1.5, 6]]; z.lamps = [[-18, -8], [-18, 8], [18, -8], [18, 8], [-8, -17.4], [8, 17.4], [-29, 0], [29, 2]]; z.crane = true;
    z.menu = { cam: [8.6, 1.7, 7.4], look: [-6, 2.4, -1], hero: [4.3, 0, 3.9, -2.2], small: { cam: [8.8, 1.6, 7.2], look: [1, -.4, 1.8], hero: [5, 0, 4.4, -2.2] } };
    return z;
  }

  // ------------------------------------------------------------------ The whole city: all five joined by streets, with the clock in the middle
  function city() {
    const z = new Zone('city', 'The Whole City', { x0: -105.2, x1: 105.2, z0: -53.8, z1: 57.8 }), L = z.limit; z.big = true; z.tiles = [7, 4]; z.parts = [];
    // Bring in a district and move it over. Its old outside walls stay behind. leave(box) says which of its things make way for the streets
    const bring = (make, dx, dz, leave = () => false) => {
      const d = make(), Q = d.limit;
      for (const b of d.solids) if (b.x1 > Q.x0 && b.x0 < Q.x1 && b.z1 > Q.z0 && b.z0 < Q.z1 && !leave(b)) { b.x0 += dx; b.x1 += dx; b.z0 += dz; b.z1 += dz; z.solids.push(b); if (b.kind === 'era') z.era.push(b); }
      for (const l of d.ladders) z.ladders.push({ ...l, x: l.x + dx, z: l.z + dz }); for (const r of d.ramps || []) (z.ramps ||= []).push({ ...r, x0: r.x0 + dx, x1: r.x1 + dx, z0: r.z0 + dz, z1: r.z1 + dz });
      if (d.base) z.rects.push([Q.x0 + dx, Q.x1 + dx, Q.z0 + dz, Q.z1 + dz, d.base]);
      for (const [a, b, c, e, k] of d.rects) z.rects.push([Math.max(a, Q.x0) + dx, Math.min(b, Q.x1) + dx, Math.max(c, Q.z0) + dz, Math.min(e, Q.z1) + dz, k]); for (const [p, w, c] of d.lines) z.lines.push([p.map(([x, y]) => [x + dx, y + dz]), w, c]);
      for (const k of ['cross', 'arrows', 'smears', 'palms', 'lamps']) for (const [x, y, ...o] of d[k]) z[k].push([x + dx, y + dz, ...o]); for (const [x, h, y, ...o] of d.sails) z.sails.push([x + dx, h, y + dz, ...o]); for (const [p, q, n] of d.cables) z.cables.push([[p[0] + dx, p[1], p[2] + dz], [q[0] + dx, q[1], q[2] + dz], n]);
      z.parts.push({ name: d.name, x0: Q.x0 + dx, x1: Q.x1 + dx, z0: Q.z0 + dz, z1: Q.z1 + dz }); if (d.hand) { z.hand = d.hand; z.disc = d.disc; z.menu = d.menu; }
    };
    const lane = (x0, x1, z0, z1) => b => b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0, gapAt = b => b.kind === 'parapet' && b.x1 === -30 && b.y1 === 4.3;
    bring(plaza, 0, 0); bring(neon, -39.8, -23.4); bring(garage, 71.8, -29.4, gapAt); bring(mall, -71.8, 31.4, lane(-40, 40, -27, -21.8)); bring(rust, 71.8, 31.4, lane(-40, 40, -27, -22.4));
    for (const [a, b] of [[-49.7, -31.2], [-28.6, -9.1]]) z.box(41.5, 41.8, a, b, 3, 4.3, 'stone', 'parapet'); // the garage's low wall again, with a way onto the walkway
    // the far edges
    const shops = (from, to, hs, cs) => { const n = hs.length, out = []; for (let i = 0; i < n; i++) out.push([from + (to - from) * i / n, from + (to - from) * (i + 1) / n, hs[i], cs[i % cs.length]]); return out; }, mix = ['mauve', 'plum', 'hot', 'grey', 'plum', 'hot'];
    z.edge('n', shops(-106, 106, [9, 13, 8, 12, 7, 11, 14, 9, 12, 8, 15, 10, 9, 13, 11, 8, 14, 9, 12, 10], mix));
    z.edge('s', [[-106, -85.6, 6, 'pink', 'mall'], [-85.6, -65, 9, 'plum'], [-65, -38, 6, 'pink', 'mall'], ...shops(-38, 38, [8, 12, 9, 14, 10, 8, 12], ['hot', 'plum', 'mauve'])]);
    for (const [a, b, h, c] of [[38, 46, 5.2, 'rust'], [46, 54, 7.8, 'teal'], [54, 62, 5.2, 'orange'], [62, 70, 7.8, 'rust'], [70, 78, 5.2, 'wine'], [78, 86, 7.8, 'orange'], [86, 94, 5.2, 'teal'], [94, 106, 7.8, 'rust']]) z.edge('s', [[a, b, h, c, 'pile']], 4);
    z.edge('e', shops(-54.4, 5, [11, 9, 13, 8, 12], ['grey', 'hot', 'plum', 'mauve'])); for (const [a, b, h, c] of [[5, 15, 5.2, 'teal'], [15, 25, 7.8, 'rust'], [25, 35, 5.2, 'orange'], [35, 45, 7.8, 'wine'], [45, 55, 5.2, 'rust'], [55, 58.4, 7.8, 'teal']]) z.edge('e', [[a, b, h, c, 'pile']], 4);
    z.box(-106.3, -105.7, -54.4, 58.4, 0, 1, 'stone');

    // the buildings round the plaza, with a gate over the main street on both sides
    for (const s of [-1, 1]) { const X = (a, b) => s > 0 ? [a, b] : [-b, -a], c = s > 0 ? ['grey', 'hot'] : ['plum', 'mauve'];
      z.box(...X(30.4, 35.4), -27.4, -16.6, 0, s > 0 ? 10 : 12, c[0], 'shop'); z.box(...X(30.4, 35.4), -9.6, -5.6, 0, 7.2, c[1], 'shop', { walk: 1 }); z.box(...X(30.4, 35.4), 5.6, 9.6, 0, 7.2, c[1], 'shop', { walk: 1 }); z.box(...X(30.6, 35.2), -5.6, 5.6, 5.4, 6.6, 'cream', 'lintel');
      // the terrace: steps from the plaza's corner, and on the other side a footbridge to the mall, or a ladder down to the yard
      z.box(...X(30.4, 35.4), 16.6, 27.4, 0, 3.9, c[0], 'shop', { walk: 1 }); s > 0 ? z.stairs('e', 26.4, 30.4, 20.4, 22.9, 8, 'cream', 1.5) : z.stairs('w', -30.4, -26.4, 20.4, 22.9, 8, 'cream', 1.5);
      const rx = X(30.4, 30.65); z.rail(...rx, 16.6, 20.4, 3.9); z.rail(...rx, 22.9, 27.4, 3.9); z.rail(...X(30.65, 35.4), 27.15, 27.4, 3.9); z.at(s * 33, 25.4, 1.6, 1.8, 1.2, 'grey', 'ac', 3.9); }
    z.box(-41.8, -35.4, 20.4, 22.9, 3.6, 3.9, 'stone', 'bridge'); z.rail(-41.8, -35.4, 20.4, 20.65, 3.9); z.rail(-41.8, -35.4, 22.65, 22.9, 3.9); z.rail(-35.4, -35.15, 16.85, 20.4, 3.9); z.rail(-35.4, -35.15, 22.9, 27.15, 3.9);
    z.ladder(35.4, 24, 'e', 0, 3.9); z.rail(35.15, 35.4, 16.6, 22.6, 3.9); z.at(32.6, 18.6, 1.6, 1.6, 1.2, 'crate', 'crate', 3.9);

    // north: a walkway above the street, from the roofs of Neon Row past the plaza to the second deck of the Garage
    for (const [a, b] of [[-45.8, -30], [-30, -15], [-15, 0], [0, 15], [15, 30], [30, 41.8]]) z.box(a, b, -31.2, -27.4, 2.7, 3, 'stone', 'bridge');
    for (const [a, b] of [[-45.8, -17.5], [17.5, 41.8]]) z.rail(a, b, -27.65, -27.4, 3); for (const [a, b] of [[-45.8, -19.4], [-16.8, -9], [-6, 6], [9, 16.8], [19.4, 41.8]]) z.rail(a, b, -31.2, -30.95, 3);
    z.stairs('e', -24.4, -19.4, -33.6, -31.2, 10, 'cream'); z.box(-19.4, -16.8, -33.6, -31.2, 0, 3, 'mauve'); z.stairs('w', 19.4, 24.4, -33.6, -31.2, 10, 'cream'); z.box(16.8, 19.4, -33.6, -31.2, 0, 3, 'mauve');
    for (const x of [-41, -35, -27, 27, 35, 39.6]) z.at(x, -29.3, .8, .8, 2.7, 'stone'); for (const x of [-12.4, 12.4]) { z.box(x - 3.4, x + 3.4, -30.8, -28, 0, 2.7, 'teal', 'hutwall'); } z.box(-4, 4, -30.4, -28.4, 0, 2.7, 'mauve', 'shop');
    barriers(z, [[-36, -29.3, .8, 2.4, 3], [-25, -28.6, 2.4, .8, 3], [26, -30, 2.4, .8, 3], [35.6, -29.3, .8, 2, 3]]);
    // the Arcade: a hall you can run through, with a roof the walkway reaches
    z.slab(-14, 14, -46.6, -35.6, 2.7, 3, 'stone', 'roof', [[9, 13.5, -45.8, -43.6]]); for (const s of [-1, 1]) { const [a, b] = s < 0 ? [-9, -6] : [6, 9]; z.box(a, b, -35.6, -31.2, 2.7, 3, 'stone', 'bridge'); z.rail(a, a + .25, -35.6, -31.2, 3); z.rail(b - .25, b, -35.6, -31.2, 3); }
    z.wall('x', -36, -14, 14, 0, 2.7, 'pink', [[-12, -9.5, 1.1], [-8, -5], [-1.5, 1.5], [5, 8], [9.5, 12, 1.1]]); z.wall('x', -46.6, -14, 14, 0, 2.7, 'pink', [[-11, -8], [-3, 0, 1.1], [3, 6]]); z.wall('z', -14, -46.2, -36, 0, 2.7, 'teal', [[-43, -40]]); z.wall('z', 13.6, -46.2, -36, 0, 2.7, 'teal', [[-41, -38]]);
    z.stairs('e', 9, 13.5, -45.8, -43.6, 9, 'cream'); z.rail(9, 13.5, -43.6, -43.35, 3); z.rail(8.75, 9, -45.8, -43.35, 3); z.rail(-14, -9, -35.85, -35.6, 3); z.rail(-6, 6, -35.85, -35.6, 3); z.rail(9, 14, -35.85, -35.6, 3); z.rail(-14, 14, -46.6, -46.35, 3); z.rail(-14, -13.75, -46.35, -35.85, 3); z.rail(13.75, 14, -43.35, -35.85, 3);
    for (const [x, y, w, d, h] of [[-10.4, -41.4, .8, 4, 1.2], [-5.6, -39.4, 4, .8, 2.1], [-5.6, -43, 4, .8, 1.2], [1.6, -41.2, .8, 4, 2.1], [6, -39.6, 3.6, .8, 1.2]]) z.at(x, y, w, d, h, 'crate', h > 2 ? 'shelf' : 'counter'); for (const x of [-8, -2, 4.2, 10.4]) z.at(x, -41.2, .7, .7, 2.7, 'stone');
    z.at(0, -43.6, 6, 1.2, 2.6, 'hot', 'sign', 3); z.at(-10, -43.4, 2, 1.7, 1.3, 'grey', 'ac', 3); z.at(4.6, -38.6, 1.8, 1.8, 1.3, 'grey', 'ac', 3); z.box(-9, -5.4, -41, -40, 3, 4.1, 'stone', 'planter'); z.ladder(-14, -44.6, 'w', 0, 3.9); z.ladder(2, -46.6, 'n', 0, 3.9);
    // the blocks either side of it: lanes, a taxi stand and a little square
    z.box(-33, -22.4, -50, -40.4, 0, 9, 'hot', 'shop'); z.box(-38.4, -34.6, -42.4, -34.4, 0, 7, 'mauve', 'shop'); z.box(-20, -17, -46, -41, 0, 3.6, 'teal', 'shop', { walk: 1 }); z.ladder(-20, -43.4, 'w', 0, 3.6);
    z.box(22.6, 29, -50, -44, 0, 11, 'plum', 'shop'); z.box(22.6, 29, -41, -37, 0, 6, 'mauve', 'shop'); z.box(33.4, 37.2, -48, -38, 0, 8, 'hot', 'shop'); z.box(17, 20.4, -48.6, -41.6, 4, 4.5, 'pink', 'canopy'); for (const y of [-47.8, -42.4]) for (const x of [17.5, 19.9]) z.at(x, y, .5, .5, 4, 'cream');
    [[-28, -36.6, 0, 'teal'], [-10, -50.6, 0, 'white'], [6, -50.4, 0, 'wine'], [18.7, -45, 1, 'orange'], [31.2, -36, 1, 'olive'], [-37, -51, 0, 'rust']].forEach(c => z.car(...c));
    barriers(z, [[-20.6, -51, .8, 3], [-15.6, -38, .8, 3], [16, -37.6, 3, .8], [31.2, -51, .8, 3], [0, -50, .8, 3], [-31, -33.6, 3, .8], [32, -33.4, 3, .8], [11.6, -33.2, 2.4, .8], [-11.6, -33.2, 2.4, .8]]); stalls(z, [[-16, -50.8, 2.6, 1.2], [14.6, -51.4, 2.6, 1.2], [0, -33.4, 2.6, 1.2]]); crates(z, [[-21, -38.4, 1.4, 1.2], [-36.6, -47, 1.4, 1.2], [-35, -47.2, 1.2, 2.2], [21, -35.6, 1.4, 1.2], [31, -43.4, 1.3, 1.2]]);
    z.ruin(-27, -24, -34.8, -34.2); z.ruin(24, 27, -35, -34.4); z.ruin(21, 21.6, -52.6, -49.6);

    // south: the grand steps, the covered market, a car park and a corner the Rust Yard has spilled into
    for (const [a, b] of [[-17.5, 0], [0, 17.5]]) z.box(a, b, 27.4, 30.6, 2.7, 3, 'stone', 'bridge'); z.stairs('n', -5, 5, 30.6, 35.6, 10, 'cream'); z.rail(-17.5, -5, 30.35, 30.6, 3); z.rail(5, 17.5, 30.35, 30.6, 3); z.rail(-17.5, -17.25, 27.4, 30.35, 3); z.rail(17.25, 17.5, 27.4, 30.35, 3); for (const x of [-16.6, -10, 10, 16.6]) z.at(x, 29.9, .8, .8, 2.7, 'stone'); z.box(-9, 9, 28, 30.4, 0, 2.7, 'mauve');
    for (const x of [-12.4, -4.2, 4.2, 12.4]) for (const y of [41.8, 46.5, 51.2]) z.at(x, y, .8, .8, 2.7, 'stone'); z.slab(-13, 13, 41, 52, 2.7, 3, 'stone', 'roof', [[-4.5, 0, 42.6, 44.8]]); z.stairs('e', -4.5, 0, 42.6, 44.8, 9, 'cream'); z.rail(-4.5, 0, 44.8, 45.05, 3); z.rail(-4.5, 0, 42.35, 42.6, 3); z.rail(-4.75, -4.5, 42.35, 45.05, 3);
    z.rail(-13, 13, 41, 41.25, 3); z.rail(-13, 13, 51.75, 52, 3); z.rail(-13, -12.75, 41.25, 51.75, 3); z.rail(12.75, 13, 41.25, 47, 3); z.at(-8.4, 48.6, 1.8, 1.6, 1.3, 'grey', 'ac', 3); z.at(8, 44, 1.6, 1.8, 1.3, 'grey', 'ac', 3); z.box(3, 6.6, 48.4, 49.4, 3, 4.1, 'stone', 'planter'); z.ladder(-13, 46, 'w', 0, 3.9); z.ladder(5, 52, 's', 0, 3.9);
    stalls(z, [[-8.4, 44, 2.6, 1.2], [-8.4, 49.4, 2.6, 1.2], [8.2, 43.6, 2.6, 1.2], [8.2, 48.6, 1.2, 2.6], [0, 49, 2.6, 1.2], [3.6, 44.4, 1.2, 2.4], [-20, 37.6, 2.6, 1.2], [20.4, 35.4, 1.2, 2.6]]);
    z.box(-38.4, -34.4, 32, 40.4, 0, 8, 'pink', 'shop'); z.box(-38.4, -34.4, 46, 54, 0, 6, 'cream', 'shop'); z.box(-26.4, -18.6, 46.4, 54, 0, 9, 'plum', 'shop'); z.box(-28, -24, 32.4, 36.4, 0, 3, 'teal', 'hutwall'); z.box(34.4, 38.4, 33, 41, 0, 8, 'hot', 'shop'); z.box(34.4, 38.4, 46.4, 54, 0, 10, 'plum', 'shop');
    const can = (x, y, turn, c, lift = 0) => { const [w, d] = turn ? [2.5, 6.4] : [6.4, 2.5]; z.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, lift, lift + 2.6, c, 'can'); }; can(27, 37.6, 0, 'rust'); can(20, 42.4, 1, 'teal'); can(20, 42.4, 1, 'orange', 2.6); can(28, 44, 1, 'wine'); can(24, 51.6, 0, 'orange'); can(30, 32, 1, 'teal'); z.ladder(21.25, 42.4, 'e', 0, 5.2); z.ladder(29.25, 44.8, 'e', 0, 2.6);
    [[-30, 42.4, 1, 'white'], [-25.4, 41.6, 1, 'rust'], [-20.8, 42, 1, 'olive'], [-9, 37.4, 0, 'wine'], [9.6, 38, 0, 'teal'], [-30, 55.4, 0, 'orange'], [3, 55.6, 0, 'cream']].forEach(c => z.car(...c));
    barriers(z, [[-15.8, 47, .8, 3], [15.8, 50.6, .8, 3], [-32, 29.6, 3, .8], [-22, 29.8, 3, .8], [23, 29.4, 3, .8], [0, 38.6, 3, .8], [-12, 55.2, .8, 3], [13.4, 55, .8, 3], [31.6, 55, .8, 3], [32.4, 43, .8, 2.6]]); crates(z, [[-31.6, 34, 1.4, 1.2], [-31.6, 49, 1.4, 1.2], [24, 46.4, 1.3, 1.2], [16.6, 33.4, 1.4, 1.2], [32, 50, 1.3, 1.2], [31, 38.6, 1.2, 2.2], [-15.6, 34, 1.4, 1.2]]);
    z.ruin(-18, -15, 40, 40.6); z.ruin(14, 17, 36.4, 37); z.ruin(-23, -20, 33.6, 34.2); z.ruin(23.6, 24.2, 32, 35);

    // the main street, straight through the gates: shops on the mall's side, stacked containers on the yard's
    for (const [a, b, h, c] of [[-103, -92.4, 8, 'hot'], [-87, -76.4, 6.4, 'plum'], [-71, -60, 10, 'mauve'], [-54.6, -43, 7, 'hot']]) z.box(a, b, 5.2, 9.2, 0, h, c, 'shop'); for (const [a, b, h, c, k] of [[42, 52.4, 9, 'plum', 'shop'], [57.4, 66, 5.2, 'rust', 'pile'], [71, 80, 7.8, 'teal', 'pile'], [85, 93.6, 7, 'hot', 'shop'], [98.4, 105, 5.2, 'orange', 'pile']]) z.box(a, b, 5.2, 8.6, 0, h, c, k);
    for (const [x, y, w, d] of [[-97, -2.2, 4, 1.6], [-79.4, -2.4, 4, 1.6], [-61, -2.2, 4, 1.6], [-45, -2, 1.6, 3], [45, -2, 1.6, 3], [62, -2.2, 4, 1.6], [81, -2.4, 4, 1.6], [98, -2.2, 4, 1.6]]) z.at(x, y, w, d, 1.1, 'stone', 'planter');
    [[-88, 2.6, 0, 'teal'], [-66.4, -6, 0, 'cream'], [-53, 2.4, 0, 'rust'], [53, -6.2, 0, 'white'], [71.6, 2.4, 0, 'olive'], [93.6, -6.4, 0, 'wine']].forEach(c => z.car(...c)); barriers(z, [[-101.6, 1, .8, 3], [-74, 2, .8, 3], [-65, 3.6, 3, .8], [-39.6, 2.6, 3, .8], [39.6, -3.6, 3, .8], [57, 1.8, .8, 3], [76, -6, .8, 3], [102, 2, .8, 3], [86, 1, .8, 2.6]]); crates(z, [[-83, 3.6, 1.4, 1.2], [-55.9, 3.8, 1.4, 1.2], [67.6, -7, 1.4, 1.2], [96.4, 3.6, 1.4, 1.2], [95, 3.4, 1.2, 2.2], [-91, -7, 1.3, 1.2]]);
    z.ruin(-94, -91, 1, 1.6); z.ruin(-49, -46, -4.6, -4); z.ruin(48, 51, 1.4, 2); z.ruin(79, 79.6, .4, 3.4);
    // behind Neon Row, and the walk along the sea
    for (const [a, b, h, c] of [[-97, -89.6, 9, 'mauve'], [-84.6, -73, 13, 'plum'], [-68, -57, 8, 'hot'], [-52, -41.6, 11, 'mauve']]) z.box(a, b, -47.6, -43.4, 0, h, c, 'shop');
    [[-79, -51.4, 0, 'pink'], [-55, -51.2, 0, 'olive']].forEach(c => z.car(...c)); barriers(z, [[-92, -50.8, .8, 3], [-70.6, -50, 3, .8], [-62, -51.4, .8, 3], [-45.4, -50.4, .8, 3], [-101, -38, 3, .8], [-101.4, -20, 3, .8], [-100.6, -9.4, 3, .8]]); crates(z, [[-87, -45.6, 1.4, 1.2], [-98.8, -45, 1.4, 1.2], [-99, -29, 1.4, 1.2]]);
    for (const [x, y, w, d] of [[-102.6, -47, 1.6, 4], [-102.6, -31, 1.6, 4], [-102.6, -14, 1.6, 4]]) z.at(x, y, w, d, 1.1, 'stone', 'planter'); z.box(-102.6, -99, -26.4, -22.8, 0, 2.6, 'teal', 'hutwall');

    // paint on the ground, lamps and palms
    z.rects.push([-105.2, -97.1, -53.8, -5, 'walk'], [-105.2, -97.1, -5, 5, 'walk'], [-38.4, 38.4, 53.6, 57.8, 'walk'], [-35.6, -30.4, -28, 28, 'walk'], [30.4, 35.6, -28, 28, 'walk'], [-16, 16, -48, -34.4, 'walk'], [-15, 15, 39.4, 53.6, 'walk'], [-104, -42, 3.9, 9.4, 'walk'], [41, 105.2, 3.9, 9, 'walk'], [-98, -40.6, -48.4, -42.8, 'walk'], [-18, 18, 27.4, 31.4, 'walk']);
    for (let x = -95; x < 104; x += 3.4) if (Math.abs(x) > 38.5) z.rects.push([x, x + 1.7, -.09, .09, 'paint']); for (let x = -36; x < 36; x += 3.4) z.rects.push([x, x + 1.7, -34.5, -34.32, 'paint'], [x, x + 1.7, 32.4, 32.58, 'paint']); for (let y = -50; y < 55; y += 3.4) if (Math.abs(y) > 7 && Math.abs(y + 29) > 4) z.rects.push([-38.1, -37.92, y, y + 1.7, 'paint'], [37.92, 38.1, y, y + 1.7, 'paint']);
    z.cross.push([-41, -3.2, 0], [39, -3.2, 0], [-2.6, 36.2, 1], [-31, -33.6, 0], [30, -33.6, 0]); z.arrows.push([-64, -4.4, 0], [60, 3, Math.PI], [-37, -14, Math.PI / 2], [37, 14, -Math.PI / 2], [-16, -51.6, 0], [12, 34, 0]); for (const x of [-32.4, -27.7, -23.1, -18.5]) z.lines.push([[[x, 39], [x, 45]], .1, 'paint']); for (let i = 0; i < 30; i++) z.smears.push([-100 + i * 6.9, [-3, 3, -6][i % 3]], [-36 + i * 2.5, i % 2 ? -34 : 33.4]);
    z.palms.push(...[-47, -31, -14].map((y, i) => [-102.6, y, 1.1, 5.6 + i * .5]), ...[-97, -79.4, -61, 62, 81, 98].map((x, i) => [x, -2.3, 1.1, 5 + i % 3 * .6]), [-102.8, 1, 0, 7.4], [11, -52.4, 0, 6.6], [-17, 55.8, 0, 7], [17.4, 55.8, 0, 6.4], [36.8, 44, 0, 6.4], [-36.6, 43.4, 0, 6.6]);
    z.lamps.push([-90, 3.8], [-74, -3.6], [-57.6, 3.2], [-41.4, 7], [41, 7], [55, 3.6], [69, -3.8], [83, 3.4], [96, -4], [-98.4, -33], [-98.4, -12], [-86.8, -48.6], [-54.6, -48.6], [-16.4, -36.6], [16.4, -39.4], [-36.4, -33], [36, -32.6], [-22, -52.6], [26, -52.6], [-15.6, 52.8], [15.6, 40], [-31, 38], [24, 40], [-6.5, 36.1], [6.5, 36.1], [33, 29.4], [-29.6, 29.4]);
    const held = ([x, y, v]) => z.solids.some(b => x > b.x0 - .8 && x < b.x1 + .8 && v > b.z0 - .8 && v < b.z1 + .8 && y > b.y0 - 1 && y < b.y1 + 2); z.cables = z.cables.filter(([p, q]) => held(p) && held(q)); // no wires tied to buildings that stayed behind
    z.sea = L.x0 - .7; z.sides = [[-78, -40], [40, 78]];
    // the storm's areas in battle royale, and the hour each one lies at from the clock
    z.areas = [['the Arcade', 12, 0, -41], ['the Garage', 2, 71.8, -27], ['the Rust Yard', 4, 71.8, 31], ['the night market', 6, 0, 45], ['the Sunset Mall', 8, -71.8, 31], ['Neon Row', 10, -71.8, -27]].map(([name, hour, x, z]) => ({ name, hour, x, z })); z.areaAt = (x, y) => Math.abs(x) < 37 ? (y < 2 ? 0 : 3) : x > 0 ? (y < 1 ? 1 : 2) : y < 1 ? 5 : 4;
    z.where = (x, y) => z.parts.find(p => x >= p.x0 && x <= p.x1 && y >= p.z0 && y <= p.z1)?.name || (x < -97 ? 'the sea walk' : Math.abs(x) > 35 && Math.abs(y) < 9.5 ? 'Main Street' : y < -27 ? (x < -38 ? 'Neon Row' : 'the Arcade') : y > 27 ? 'the night market' : 'Clock Plaza');
    return z;
  }

  const raw = { neon, garage, mall, rust, plaza, city }, make = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, () => f().done()]));
  const out = { K, TOUGH, make, RUBBLE, WHOLE, names: { neon: 'Neon Row', garage: 'The Garage', mall: 'Sunset Strip Mall', rust: 'Rust Yard', plaza: 'Clock Plaza', city: 'The Whole City' } };
  if (typeof module !== 'undefined') module.exports = out; else root.MAP = out;
})(this);
