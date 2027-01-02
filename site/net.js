// Time Snap: playing with friends. One player hosts, and the match runs on their computer. Everybody else runs a copy that follows it.
// Three parts: what travels (poses, shots, events), the two ends of a match (Host and Guest), and the room with its code (PeerJS).
// No drawing in here, and the first two parts also run in Node, so they can be tested without a browser.
//
// Who decides what: your own computer moves your own robot and says which robots your new bullets hit, so aiming feels the same as alone.
// The host decides everything else: bots, old bullets, blasts, walls, pickups, health, score and when time snaps.
(function (root) {
  const node = typeof module !== 'undefined', S = node ? require('./sim.js') : root.SNAP, { Sim, GUNS, GEAR, MODS, MAINS, SIDES, clean, tuned, suits, botName, wrap, trace, eye } = S, GUNK = Object.keys(GUNS);
  const VERSION = '7.3', SEATS = 8, CITY = 24, FAR = 45, HZ = 1 / 20, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;

  // ---------- what travels ----------
  // A pose is 16 small whole numbers a robot, 32 bytes, twenty times a second. Robots that are out are left away, and far ones go every other time
  const SIZE = 16, F = { alive: 1, ground: 2, ads: 4, run: 8, jet: 16, ladder: 32, slide: 64 };
  function pack(I, o, r) {
    const q = (v, k) => clamp(Math.round(v * k), -32767, 32767); let f = 0; if (r.alive) f |= F.alive; if (r.ground) f |= F.ground; if (r.ads) f |= F.ads; if (r.run) f |= F.run; if (r.jet) f |= F.jet; if (r.onLadder) f |= F.ladder; if (r.slideT > 0) f |= F.slide;
    I.set([q(r.x, 100), q(r.y, 100), q(r.z, 100), q(wrap(r.yaw), 1e4), q(r.pitch, 1e4), q(r.vx, 100), q(r.vy, 100), q(r.vz, 100), q(r.cr || 0, 100), f, GUNK.indexOf(r.gun) | r.id << 5, q(Math.max(0, r.reloadT), 1000), q(Math.max(0, r.hp), 100), q(r.armor, 100), q(r.spun || 0, 1000), q((r.rung || 0) % 100, 100)], o);
  }
  const unpack = (I, o) => ({ id: I[o + 10] >> 5, x: I[o] / 100, y: I[o + 1] / 100, z: I[o + 2] / 100, yaw: I[o + 3] / 1e4, pitch: I[o + 4] / 1e4, vx: I[o + 5] / 100, vy: I[o + 6] / 100, vz: I[o + 7] / 100, cr: I[o + 8] / 100, f: I[o + 9], gun: GUNK[I[o + 10] & 31] || 'pistol', reloadT: I[o + 11] / 1000, hp: I[o + 12] / 100, armor: I[o + 13] / 100, spun: I[o + 14] / 1000, rung: I[o + 15] / 100 });
  function poses(list, a, b, c, d) { const buf = new ArrayBuffer(16 + list.length * SIZE * 2); new Float32Array(buf, 0, 4).set([a, b, c, d]); const I = new Int16Array(buf, 16); list.forEach((r, i) => pack(I, i * SIZE, r)); return buf; }
  const open = buf => { const H = new Float32Array(buf, 0, 4), I = new Int16Array(buf, 16), l = []; for (let o = 0; o + SIZE <= I.length; o += SIZE) { const p = unpack(I, o); if (p.id >= 0 && p.id < CITY) l[p.id] = p; } return { head: [...H], list: l }; };

  const shotOut = s => [s.t, s.by, GUNK.indexOf(s.gun), s.x, s.y, s.z, s.dx, s.dy, s.dz, s.len, (s.poke ? 1 : 0) | (s.seg ? 2 : 0), s.bx, s.bz, s.fy, s.cr || 0, s.bounce || 0, s.fit || 0].map((v, i) => i > 5 && i < 9 ? Math.round(v * 1e5) / 1e5 : r3(v));
  function shotIn(a) {
    if (!Array.isArray(a) || a.length < 17 || !a.every(Number.isFinite)) return null; const gun = GUNK[a[2]], fit = clean(gun, a[16]), g = GUNS[gun] && tuned(gun, fit); if (!g || g.melee) return null; const m = Math.hypot(a[6], a[7], a[8]); if (!m) return null;
    return { t: a[0], by: a[1], gun, fit, x: a[3], y: a[4], z: a[5], dx: a[6] / m, dy: a[7] / m, dz: a[8] / m, len: clamp(a[9], 0, g.far), far: g.far, poke: !!(a[10] & 1), seg: !!(a[10] & 2), bx: a[11], bz: a[12], fy: a[13], cr: a[14], bounce: Math.min(a[15], g.bounce || 0), arc: g.arc };
  }
  // events that everybody hears about, and the parts of them that matter. Robots travel as their number, walls as their place in the list
  const ROBOT = ['who', 'by', 'first', 'winner', 'mate'], WIRE = { hit: 'who by echo head', die: 'who by first echo tool knife slam boom head gun age dead dir ago place', boom: 'x y z r echo', break: 'b p y0 y1', crack: 'b', mend: 'b', crumble: 'b', burst: 'x y z r who', bubble: 'x y z air', use: 'who gear n from to at h ep', nope: 'who', gear: 'who gear', mod: 'who mod', add: 'who gun add', hook: 'who x y z', unhook: 'who', dash: 'who x z', ghost: 'who', cover: 'who n x y z yaw l', uncover: 'n broke x y z yaw', beam: 'who mate', beamOff: 'who', dive: 'who', slam: 'who hard x y z', pull: 'who l', camo: 'who', camoOff: 'who', refund: 'who', armor: 'who', power: 'who power', powerOff: 'who power', gun: 'who gun', pack: 'who', kit: 'who n', crate: 'who c', armorBreak: 'who', back: 'who ep main side gear mod fit x y z', rewind: 'count reach since', end: 'side winner team', swing: 'who hit', reload: 'who gun', switch: 'who', jump: 'who boots', land: 'who hard', slide: 'who', climb: 'who', gone: 'who was', shot: 'who' };
  for (const k in WIRE) WIRE[k] = WIRE[k].split(' ');
  const MINE = ['swing', 'reload', 'switch', 'jump', 'land', 'slide', 'climb', 'hook', 'unhook', 'dash', 'ghost', 'dive', 'slam', 'camo', 'camoOff'], LOCAL = new Set([...MINE, 'nohook', 'nofit', 'nouse', 'shot', 'spark', 'echoShot', 'rim', 'ping', 'tink', 'burstGo', 'fade', 'snap', 'calm', 'rewind', 'burst', 'stormNext', 'stormStart', 'stormFull', 'stormIn']);
  const flat = v => Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, flat(q)])) : v === Infinity ? 1e9 : r3(v);
  // Whoever fired in an earlier match has no robot here, so they travel as a number below -1: their place in the storm's list
  const SOMEBODY = { id: -1, name: 'Somebody', human: false, ago: 1, team: -1, alive: false, kills: 0, echoKills: 0, afterKills: 0 }, robotOut = r => !r ? -1 : r.old !== undefined ? -2 - r.old : r.id, robotIn = (sim, n) => n < -1 ? sim.storm?.olds[-2 - n] || SOMEBODY : sim.robots[n] || null;
  function eventOut(sim, e) { const o = { type: e.type }; for (const k of WIRE[e.type]) { const v = k in e ? e[k] : e.type === 'back' ? (k === 'gear' ? e.who.gear?.id : e.who[k]) : undefined; if (v === undefined) continue; o[k] = ROBOT.includes(k) ? robotOut(v) : k === 'b' ? sim.zone.breaks.indexOf(v) : flat(v); } return o; }
  function eventIn(sim, o) { if (!o || !WIRE[o.type]) return null; const e = { type: o.type }; for (const k of WIRE[o.type]) if (k in o) { e[k] = ROBOT.includes(k) ? (k === 'who' ? sim.robots[o[k]] || null : robotIn(sim, o[k])) : k === 'b' ? sim.zone.breaks[o[k]] : o[k]; if (k === 'b' && !e.b) return null; } return 'who' in o && !e.who ? null : e; }

  // Poses arrive in bursts, so robots are shown a moment late, gliding between the two poses on either side
  class Track {
    constructor(late) { this.late = late; this.clear(); }
    clear() { this.buf = []; this.now = null; }
    push(t, list) { const l = this.buf[this.buf.length - 1]; if (l && t <= l.t) return false; this.buf.push({ t, list }); if (this.buf.length > 24) this.buf.shift(); const d = this.now === null ? 9 : t - this.now; this.now = Math.abs(d) > .5 ? t : this.now + d * .08; return true; }
    tick(dt) { if (this.now !== null) this.now += dt; }
    at(i) {
      const B = this.buf; if (!B.length) return null; const T = this.now - this.late; let k = B.length - 1, m; while (k > 0 && B[k].t > T) k--; m = k + 1; while (k >= 0 && !B[k].list[i]) k--; while (m < B.length && !B[m].list[i]) m++; const a = B[k]?.list[i], n = B[m]; if (!a) return n?.list[i] || null; // not every robot is in every pose
      if (!n) { const q = clamp(T - B[k].t, 0, .12); return { ...a, x: a.x + a.vx * q, z: a.z + a.vz * q }; } const b = n.list[i], f = clamp((T - B[k].t) / (n.t - B[k].t), 0, 1); if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 3) return f < .5 ? a : b;
      const o = { ...(f < .5 ? a : b) }; for (const c of ['x', 'y', 'z', 'pitch', 'vx', 'vy', 'vz', 'cr', 'reloadT', 'spun']) o[c] = a[c] + (b[c] - a[c]) * f; o.yaw = wrap(a.yaw + wrap(b.yaw - a.yaw) * f); o.rung = Math.abs(b.rung - a.rung) < 5 ? a.rung + (b.rung - a.rung) * f : b.rung; return o;
    }
  }
  const LADDER = { nx: 0, nz: 1 };
  function wearPose(r, p) { for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'vx', 'vy', 'vz', 'cr', 'reloadT', 'spun', 'rung']) r[k] = p[k]; const f = p.f; r.ground = !!(f & F.ground); r.ads = !!(f & F.ads); r.run = !!(f & F.run); r.jet = !!(f & F.jet); r.onLadder = f & F.ladder ? LADDER : null; r.slideT = f & F.slide ? .4 : 0; if (GUNS[p.gun]) { r.gun = p.gun; } }
  const act = (r, e) => { if (e.type === 'land') r.land = e.hard; else if (e.type === 'swing') { r.camoT = 0; r.swing = 1; r.hand = -(r.hand || 1); } else if (e.type === 'shot') { r.camoT = 0; r.kick = 1; r.cool = GUNS[r.gun].gap; } else if (e.type === 'hook') r.hook = { at: [e.x, e.y, e.z] }; else if (e.type === 'unhook') r.hook = null; else if (e.type === 'ghost') r.ghostT = MODS.ghost.time; else if (e.type === 'camo') r.camoT = MODS.camo.time; else if (e.type === 'camoOff') r.camoT = 0; else if (e.type === 'dive') r.slam = { y: r.y, t: 0 }; else if (e.type === 'slam') r.slam = null; }; // small things the body shows

  const KIND = ['gear', 'gun', 'power', 'armor', 'kit', 'mod', 'add'], itemsOut = l => l.map(p => { const k = KIND.find(q => p[q]), at = p.pull ? p.pull.to : [p.x, p.y, p.z]; return [p.id, ...at.map(r3), KIND.indexOf(k), p[k], p.n || 0, p.wait > 0 ? 1 : 0, p.fit || 0, p.ttl ? Math.ceil(p.ttl) : 0, p.loose || 0]; });
  const itemsIn = l => l.map(a => ({ id: a[0], x: a[1], y: a[2], z: a[3], [KIND[a[4]]]: a[5], n: a[6], wait: a[7] ? 1e9 : 0, fit: a[8], ttl: a[9] || undefined, loose: a[10] }));
  const rowOut = r => [r.kills, r.echoKills, r.afterKills, r.deaths, r.pow?.id || 0, r.gear?.id || 0, r.gear?.n || 0, r.main, r.side, r.human ? 1 : 0, r.human && !r.away ? '' : r.name, r.main2, r.kits, r.mod, ...[r.main, r.side, r.main2].map(g => r.fit[g] || 0)];

  // ---------- the host's end of a match ----------
  class Host {
    // mates: [{ robot, send(text), pose(buffer) }]. names: what to call the host on everybody else's screen
    constructor(sim, mates, name) { this.sim = sim; sim.net = this; this.mates = mates; this.name = name; this.wait = 0; this.seq = 0; this.out = []; this.shotN = 0; this.ids = 0; this.woke = []; if (sim.storm) sim.storm.tell = a => this.woke.push(a); this.was = {}; for (const m of mates) { m.track = new Track(.06); m.r = m.eye = sim.robots[m.robot]; } this.wallWas = sim.zone.breaks.map(b => this.wall(b)); }
    wall(b) { return [b.y0, b.y1, ...(b.cab ? [b.cab.y0, b.cab.y1] : []), ...(b.lid ? [b.lid.y0, b.lid.y1] : [])].map(r3).join(); }
    get eyes() { return this.mates.map(m => this.eye(m)); }
    eye(m) { return m.r.alive || !m.eye.alive ? m.r : m.eye; } // who a friend is looking at: their own robot, or the one they watch once they're out
    number() { for (const p of this.sim.items) p.id ||= ++this.ids; }
    row(r) { const a = rowOut(r); if (r.human && !r.away) a[10] = this.name; return a; }
    // things on the ground: only what is new or changed travels, and the numbers of what is gone
    ground() { this.number(); const now = new Map(itemsOut(this.sim.items).map(a => [a[0], [a, JSON.stringify(a.slice(0, 9))]])), was = this.lay || new Map(); this.lay = now; return [[...now.values()].filter(([a, j]) => was.get(a[0])?.[1] !== j).map(q => q[0]), [...was.keys()].filter(k => !now.has(k))]; }
    first() { this.ground(); const s = this.sim; return { robots: s.robots.map(r => [r3(r.x), r3(r.y), r3(r.z), r3(r.yaw), r.gun]), rows: s.robots.map(r => this.row(r)), items: itemsOut(s.items), packs: s.packs.map(p => [r3(p.x), r3(p.y), r3(p.z)]), crates: s.crates.map(c => [r3(c.x), r3(c.y), r3(c.z), r3(c.yaw)]), next: s.next, gale: s.storm && { order: s.storm.order, wave: s.storm.wave } }; }
    follow(r, dt) { const m = this.mates.find(q => q.r === r); if (!m) return; m.track.tick(dt); const p = m.track.at(r.id); if (p) wearPose(r, p); }
    heard(list) { for (const e of list) if (WIRE[e.type]) this.out.push(eventOut(this.sim, e)); } // every event the game just handled
    after(dt) {
      if ((this.wait -= dt) > 0) return; this.wait = Math.max(0, this.wait + HZ); const s = this.sim, o = { k: 't', t: r3(s.time) }, was = this.was, diff = (k, v, sig) => { const j = JSON.stringify(sig || v); if (was[k] !== j) { was[k] = j; o[k] = v; } };
      if (this.out.length) { o.e = this.out; this.out = []; } if (s.shots.length > this.shotN) { o.s = s.shots.slice(this.shotN).map(shotOut); this.shotN = s.shots.length; } if (this.woke.length) { o.g = this.woke; this.woke = []; } if (s.shoves.length) o.v = s.shoves.splice(0).map(flat);
      const w = []; s.zone.breaks.forEach((b, i) => { const q = this.wall(b); if (q !== this.wallWas[i]) { this.wallWas[i] = q; w.push([i, q]); } }); if (w.length) o.w = w;
      const [it, off] = this.ground(); if (it.length) o.i = it; if (off.length) o.j = off; diff('p', s.packs.map(p => p.wait > 0 ? 1 : 0)); diff('c', [s.score[0], s.score[1], s.wrecked]);
      const R = []; s.robots.forEach((r, i) => { const a = this.row(r), t = r.pow?.t || 0, j = JSON.stringify(a); if (was['r' + i] !== j || t > (was['t' + i] || 0) + .01) R.push([i, ...a, r3(t)]); was['r' + i] = j; was['t' + i] = t; }); if (R.length) o.r = R;
      if (Object.keys(o).length > 2) { const text = JSON.stringify(o); for (const m of this.mates) m.send(text); } this.seq++; for (const m of this.mates) { const e = this.eye(m); m.pose(poses(s.robots.filter((r, i) => r.alive && (!s.zone.big || (this.seq + i) % 2 || r === m.r || (r.team >= 0 && r.team === m.r.team) || Math.hypot(r.x - e.x, r.z - e.z) < FAR)), s.time, s.next, s.snaps, this.seq)); }
    }
    stop() { const s = this.sim; if (s.over) return; s.over = true; s.events.push({ type: 'end', winner: null, team: -1 }); } // every friend is out, and nobody wants to see how the bots get on
    pose(m, buf) { const r = m.r, { head, list } = open(buf); if (!r.alive || !list[r.id] || (r.ep || 0) !== head[1]) return; m.track.push(head[0], list); }
    hear(m, o) { // what a friend's computer says their robot did
      const s = this.sim, r = m.r, fresh = (r.ep || 0) === o.ep; if (s.over) return;
      if (o.kit) r.kit = kitIn(o.kit); if (s.robots[o.eye]) m.eye = s.robots[o.eye]; if (!r.alive || !fresh) return;
      for (const e of Array.isArray(o.e) ? o.e : []) if (MINE.includes(e?.type)) { const q = { type: e.type, who: r, hard: clamp(+e.hard || 0, 0, 1), boots: !!e.boots, hit: !!e.hit, gun: GUNS[e.gun] ? e.gun : r.gun, x: +e.x || 0, y: +e.y || 0, z: +e.z || 0 }; const was = r.slam; if (['dive', 'camo'].includes(q.type)) { if (r.mod !== (q.type === 'dive' ? 'slam' : 'camo') || r.modT > 1) continue; r.modT = MODS[r.mod].wait; } if (q.type === 'slam' && !was) continue; act(r, q); s.events.push(q); if (q.type === 'slam') { if (Math.hypot(q.x - r.x, q.y - r.y, q.z - r.z) < 6) [r.x, r.y, r.z] = [q.x, q.y, q.z]; s.crash(r, q.hard); } if (q.type === 'swing' && !q.hit) { const c = Math.cos(r.pitch), x = -Math.sin(r.yaw) * c, z = -Math.cos(r.yaw) * c, h = trace(r.x, r.y + eye(r) - .2, r.z, x, Math.sin(r.pitch), z, 1.7); if (h.box?.cover) s.dent(h.box.cover, 45); else if (h.box?.max) s.wallHurt(h.box, 45, { x: r.x + x * h.t, y: r.y + 1.2, z: r.z + z * h.t }, r.id); } }
      let say = true; for (const a of (Array.isArray(o.s) ? o.s : []).slice(0, 40)) { const q = shotIn(a); if (!q || q.seg) continue; q.by = r.id; q.t = s.time; s.shots.push(q); r.gun = q.gun; r.shotT = s.time; if (q.arc) s.lob(q); else s.live.push({ s: q, d: 0, len: q.len, claim: !GUNS[q.gun].boom }); if (say) { const e = { type: 'shot', who: r, s: q }; act(r, e); s.events.push(e); s.noise(r); say = !GUNS[q.gun].pellets; } }
      for (const c of (Array.isArray(o.c) ? o.c : []).slice(0, 40)) { const [id, k, head, back, age, dx, dz] = c, v = s.robots[id], gun = GUNK[k], g = GUNS[gun]; if (!v?.alive || !g || g.boom || !(v === r ? g.bounce : s.foes(r, v))) continue; s.hurt(v, g.hurt * (g.melee ? back ? 2.6 : 1 : s.T.liveK * (head ? 1.45 : 1)), { by: r.id, t: s.time - clamp(+age || 0, 0, 5), gun, dx: +dx || 0, dz: +dz || 0 }, false, null, !!(head || back), g.melee ? 'knife' : undefined); }
      if (o.a) { const p = s.items.find(q => q.id === o.a); if (p && !(p.wait > 0) && s.wants(r, p) && Math.hypot(p.x - r.x, p.z - r.z) < 4 && Math.abs(p.y - r.y) < 2.5) s.take(r, p); }
      if (Array.isArray(o.m) && o.m[0] === r.mod && !(r.modT > 1)) { // a body attachment that changes the world. If it can't work after all, they get their charge back
        const [k, ...v] = o.m; let ok = false; if (k === 'cover' && v.length === 4 && v.every(Number.isFinite) && Math.hypot(v[0] - r.x, v[1] - r.y, v[2] - r.z) < 4) { const q = s.spot(r, ...v); if (q) { s.build(r, q); ok = true; } } else if (k === 'beam') { const q = s.robots[v[0]]; if (q?.alive && q.hp < 100 && (q === r || (r.team >= 0 && q.team === r.team))) { s.beam(r, q); ok = true; } } else if (k === 'magnet') { const l = s.loose(r); if (l.length) { s.pull(r, l); ok = true; } } if (ok) r.modT = MODS[k].wait; else s.events.push({ type: 'refund', who: r }); }
      const box = s.crates[o.b]; if (box && Math.hypot(box.x - r.x, box.z - r.z) < 4 && Math.abs(box.y - r.y) < 2.5) s.unlock(r, box); if (o.h) s.patch(r);
      if (Array.isArray(o.q) && o.q.length === 3 && o.q.every(Number.isFinite)) { const l = Math.hypot(...o.q) || 1, ep = r.ep; s.useGear(r, ...o.q.map(v => v / l)); if (r.ep !== ep) m.track.clear(); }
    }
    leave(m) { // a bot climbs in where a friend left
      this.mates = this.mates.filter(q => q !== m); const s = this.sim, r = m.r; if (!r.human) return; s.events.push({ type: 'gone', who: r, was: r.name }); r.human = r.away = false; r.name = botName(r.id); r.ads = false; r.onLadder = r.hook = null; r.slideT = 0; Object.assign(r.ai, { path: [], k: 0, target: null, think: 0, rest: 1, lx: r.x, lz: r.z }); if (!GUNS[r.gun]) r.gun = r.main || r.side;
    }
  }
  const kitIn = k => ({ main: MAINS.includes(k?.main) ? k.main : '', side: SIDES.includes(k?.side) ? k.side : 'pistol', gear: Object.hasOwn(GEAR, k?.gear) ? k.gear : 'grenade', mod: Object.hasOwn(MODS, k?.mod) ? k.mod : '', fit: Object.fromEntries([k?.main, k?.side].filter(g => MAINS.includes(g) || SIDES.includes(g)).map(g => [g, clean(g, k.fit?.[g])]).filter(q => q[1])) }); // no main weapon: nothing unlocked yet

  // ---------- a friend's end of a match: the same rules, but nothing counts until the host says so ----------
  class Guest extends Sim {
    constructor(o, first, line) { // line: { send(text), pose(buffer) }
      super({ ...o, gale: first.gale }); this.line = line; this.track = new Track(.1); this.say = { k: 'g' }; this.wait = 0; this.fromHost = false;
      this.robots.forEach((r, i) => { const [x, y, z, yaw, gun] = first.robots[i]; Object.assign(r, { x, y, z, px: x, py: y, pz: z, yaw, gun, alive: true }); this.row(r, first.rows[i]); }); this.items = itemsIn(first.items); this.packs = first.packs.map(p => ({ x: p[0], y: p[1], z: p[2], wait: 0 })); this.crates = (first.crates || []).map(c => ({ x: c[0], y: c[1], z: c[2], yaw: c[3], crate: 1, open: false })); this.next = first.next;
    }
    row(r, a, t) { [r.kills, r.echoKills, r.afterKills, r.deaths] = a; const pow = a[4]; r.pow = pow ? { id: pow, t: t || S.POWER[pow].time, of: S.POWER[pow].time } : null; r.gear = a[5] ? { id: a[5], n: a[6] } : null; r.main = a[7]; r.side = a[8]; r.main2 = a[11] || ''; r.kits = a[12] || 0; r.mod = a[13] || ''; r.fit = {}; [r.main, r.side, r.main2].forEach((g, i) => { if (g && a[14 + i]) r.fit[g] = a[14 + i]; }); if (r === this.me) for (const g of [r.main, r.side, r.main2]) if (g) r.mag[g] = Math.min(r.mag[g], tuned(g, r.fit[g]).mag); if (r !== this.me) { r.human = !!a[9]; r.name = a[10]; } }
    tell(k, v) { (this.say[k] ||= []).push(v); }

    step(dt) {
      this.track.tick(dt); this.time += dt; if (this.track.now !== null) { const d = this.track.now - this.time; this.time += Math.abs(d) > .5 ? d : d * .05; }
      const me = this.me; this.robots.forEach((r, i) => {
        if (!r.alive) { r.deadT = Math.max(.05, (r.deadT || 0) - dt); return; } if (r.pow) r.pow.t = Math.max(r.pow.t, dt + .01);
        if (r === me) { const d = this.upkeep(r, dt); this.drive(r, d); return; } r.slow = this.caught(r); r.cool -= dt; r.swing = Math.max(0, r.swing - dt * 3.2); r.ghostT = Math.max(0, r.ghostT - dt); if (r.pow) r.pow.t -= dt; if (r.camoT > 0) r.camoT = Math.max(0, r.camoT - dt); if (r.beam && (r.beam.t -= dt) <= 0) r.beam = null; const p = this.track.at(i); if (p && p.f & F.alive) { wearPose(r, p); r.hp = p.hp; r.armor = p.armor; } });
      if (this.storm) this.weather(dt); const n = this.shots.length; this.fly(dt); this.shots.length = n; this.tools(dt); this.bubbles = this.bubbles.filter(b => b.real); if (this.phase === 'run') this.next = Math.max(this.next, dt + .001); this.clock(dt); this.pickups(dt);
      this.events = this.events.filter(e => { if (e.real) return true; if (e.who === me && MINE.includes(e.type)) { const o = eventOut(this, e); delete o.who; this.tell('e', o); } return LOCAL.has(e.type); });
      if (Object.keys(this.say).length > 1) { this.say.ep = me.ep || 0; this.line.send(JSON.stringify(this.say)); this.say = { k: 'g' }; } if ((this.wait -= dt) <= 0) { this.wait = Math.max(0, this.wait + 1 / 30); if (me.alive) this.line.pose(poses([me], this.time, me.ep || 0, 0, 0)); }
    }
    // the parts that only the host gets to decide
    haunt() {} explode() {} dent() {} aging() {} heal() {} crash() {} wallHurt() {} mend() { return false; } rules() {} lob(s, old, owner) { super.lob(s, old, owner); }
    localSnap(...a) { if (this.fromHost) super.localSnap(...a); }
    hurt(r, amount, s, isEcho, owner, head, how) { const me = this.me; if (isEcho || s.by !== me.id || !me.alive || how === 'boom') return; this.tell('c', [r.id, GUNK.indexOf(s.gun), head && how !== 'knife' ? 1 : 0, head && how === 'knife' ? 1 : 0, r3(Math.max(0, this.time - s.t)), r3(s.dx || 0), r3(s.dz || 0)]); }
    fire(r, ...a) { const n = this.shots.length; super.fire(r, ...a); for (const s of this.shots.splice(n)) this.tell('s', shotOut(s)); }
    build(r, q, n) { if (n) return super.build(r, q, n); this.say.m = ['cover', r3(r.x), r3(r.y), r3(r.z), r3(r.yaw)]; }
    beam(r, to) { this.say.m = ['beam', to.id]; }
    pull() { this.say.m = ['magnet']; }
    useGear(r, x, y, z) { if (!r.gear || !r.alive || (r.toolT || 0) > this.time) return false; r.toolT = this.time + .7; this.say.q = [r3(x), r3(y), r3(z)]; return true; }
    pickups(dt) {
      const me = this.me; for (const p of this.items) if (p.pull) this.glide(p, dt); for (const p of this.items) if (p.ttl) p.ttl = Math.max(.1, p.ttl - dt); me.offer = me.alive ? this.closest(me) : null;
      if (this.input.act && me.offer) { if (me.offer.add && !suits(me.gun, me.offer.add)) this.events.push({ type: 'nofit', who: me, add: me.offer.add }); else if (me.offer.crate) this.say.b = this.crates.indexOf(me.offer); else this.say.a = me.offer.id; } this.input.act = false;
    }
    patch(r) { if (!r.alive || !r.kits || r.hp >= 100 || r.kitT > this.time) return false; r.kitT = this.time + this.T.kitWait; this.say.h = 1; return true; }
    look(r) { if (r && r.id !== this.eye) { this.eye = r.id; this.line.send(JSON.stringify({ k: 'g', eye: r.id, ep: this.me.ep || 0 })); } } // out of the match, and watching this one
    setKit(kit) { this.line.send(JSON.stringify({ k: 'g', kit, ep: this.me.ep || 0 })); }

    // news from the host
    pose(buf) { const { head, list } = open(buf); if (!this.track.push(head[0], list)) return; if (this.phase === 'run') this.next = head[1]; this.snaps = this.phase === 'run' ? head[2] : this.snaps; const p = list[this.me.id], me = this.me; if (p && me.alive && p.f & F.alive) { me.hp = p.hp; me.armor = p.armor; } }
    hear(o) {
      const me = this.me; for (const a of o.s || []) { const s = shotIn(a); if (!s) continue; this.shots.push(s); if (s.by === me.id) continue; const r = this.robots[s.by]; if (!s.seg) { if (s.arc) this.lob(s); else this.live.push({ s, d: clamp(this.time - s.t, 0, .1) * (r.human ? GUNS[s.gun].speed : GUNS[s.gun].bots || GUNS[s.gun].speed), len: s.len }); } this.lastShot = this.lastShot || {}; if (!s.seg) this.lastShot[s.by] = s; }
      if (o.g && this.storm) { this.storm.listen(this.shots, this.robots); for (const a of o.g) if (this.storm.haunts.length < 80) this.storm.follow(a, this.T.echoSpeed); } // after a hiccup they'd all come at once
      for (const [i, q] of o.w || []) { const b = this.zone.breaks[i]; if (!b) continue; const v = q.split(',').map(Number); [b.y0, b.y1] = v; let k = 2; for (const c of [b.cab, b.lid]) if (c) { [c.y0, c.y1] = [v[k], v[k + 1]]; k += 2; } b.hp = b.y0 < -50 ? 0 : b.max; }
      if (o.j) this.items = this.items.filter(p => !o.j.includes(p.id)); if (o.i) for (const p of itemsIn(o.i)) { const k = this.items.findIndex(q => q.id === p.id); k < 0 ? this.items.push(p) : this.items[k] = p; } if (o.p) o.p.forEach((w, i) => { if (this.packs[i]) this.packs[i].wait = w; }); if (o.c) { this.score = [o.c[0], o.c[1]]; this.wrecked = o.c[2]; } for (const a of o.r || []) { const r = this.robots[a[0]]; if (r) this.row(r, a.slice(1), a[a.length - 1]); }
      for (const q of o.e || []) { const e = eventIn(this, q); if (e) this.news(e); } for (const [id, x, z, up] of o.v || []) if (id === me.id && me.alive) { me.vx += x; me.vz += z; me.vy = Math.max(me.vy, 2) + up; me.ground = false; me.air = 1; me.hop = 0; me.slideT = 0; }
    }
    news(e) {
      const r = e.who, me = this.me; e.real = true;
      switch (e.type) {
        case 'rewind': this.reach = e.reach >= 1e9 ? Infinity : e.reach; this.rewind(e.since); return;
        case 'burst': this.fromHost = true; this.localSnap(e.x, e.y, e.z, e.r, r); this.fromHost = false; return;
        case 'bubble': this.bubble(e.x, e.y, e.z, e.air).real = true; break;
        case 'die': r.alive = false; r.hook = r.dash = r.beam = r.slam = null; r.camoT = 0; r.hp = 0; r.deadT = this.T.respawn; r.diedAt = this.time; r.death = e; if (e.place) for (const q of this.robots) if (q === r || (r.team >= 0 && q.team === r.team)) q.place = e.place; break;
        case 'back': Object.assign(r, { x: e.x, y: e.y, z: e.z, px: e.x, py: e.y, pz: e.z }); this.fresh(r, e.main, e.side, e.gear, e.mod || '', e.fit); r.ep = e.ep; break;
        case 'cover': if (Array.isArray(e.l)) this.build(r, e, e.n); return; // building says it by itself
        case 'uncover': { const c = this.covers.find(c => c.n === e.n); if (c) this.fold(c, !!e.broke); return; }
        case 'beam': if (e.mate) r.beam = { to: e.mate, t: MODS.beam.time }; break; case 'beamOff': r.beam = null; break; case 'refund': if (r === me) me.modT = 0; break;
        case 'pull': for (const [id, x, y, z, a, b, c] of e.l || []) { const p = this.items.find(q => q.id === id); if (p) this.slide(p, [x, y, z], [a, b, c]); } break;
        case 'use': r.camoT = 0; if (e.at) this.toss(e.gear, r, e.at); else if (e.h) this.decoy(r, e.h); else if (e.to && r === me) { this.letGo(me); [me.x, me.y, me.z] = e.to; [me.px, me.py, me.pz] = e.to; me.vx = me.vy = me.vz = 0; me.slideT = 0; me.ep = e.ep; } break;
        case 'crate': if (this.crates[e.c]) this.crates[e.c].open = true; break;
        case 'gun': if (r === me) { me.gun = e.gun; me.slot = this.belt(me).indexOf(e.gun); me.mag[e.gun] = tuned(e.gun, me.fit[e.gun]).mag; me.reloadT = 0; me.cool = .35; me.swapT = 1; } else r.gun = e.gun; break;
        case 'hit': r.hurtT = this.time; break; case 'end': this.over = true; break;
        case 'shot': if (r === me) return; e.s = this.lastShot?.[r.id]; if (!e.s) return; r.gun = e.s.gun; r.shotT = this.time; act(r, e); break;
        default: if (r === me && MINE.includes(e.type)) return; if (r && MINE.includes(e.type)) act(r, e);
      }
      this.events.push(e);
    }
  }

  // ---------- the room: a five-letter code, a list of friends, and a line to each ----------
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', idOf = code => `time-snap-room-v6-${code}`, tidyCode = t => String(t || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5), tidyName = t => String(t ?? '').replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  class Line { // one friend. Talk goes over a line that never loses anything, poses over one that never waits
    constructor(conn, on) {
      this.conn = conn; this.on = on; this.heard = Date.now(); this.up = false; const lag = f => (...a) => { const ms = root.NET?.lag; ms ? setTimeout(() => f(...a), ms) : f(...a); }; const got = lag(d => { if (this.dead) return; this.heard = Date.now(); if (typeof d !== 'string') return this.on.pose?.(d); if (d[0] === '~') { this.part = (this.part || '') + d.slice(2); if (this.part.length > 4e6) return this.end('lost'); if (d[1] !== '.') return; d = this.part; this.part = ''; } let o; try { o = JSON.parse(d); } catch (e) { return; } if (o && o.k !== 'hi') try { this.on.talk?.(o); } catch (e) { console.warn('Time Snap: bad message', e); } });
      const ready = () => { if (this.up) return; this.up = true; try { const f = this.fast = conn.peerConnection.createDataChannel('pose', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer'; f.onmessage = e => got(e.data); } catch (e) { this.fast = null; } this.on.up?.(); };
      conn.on('open', ready); conn.on('data', got); conn.on('close', () => this.end('lost')); conn.on('error', () => this.end('lost')); conn.on('iceStateChanged', s => { clearTimeout(this.shaky); if (s === 'failed') this.end('lost'); else if (s === 'disconnected') this.shaky = setTimeout(() => this.end('lost'), 5000); }); if (conn.open) ready(); this.beat = setInterval(() => { if (this.up) { this.send('{"k":"hi"}'); if (Date.now() - this.heard > 9000) this.end('lost'); } }, 2000);
    }
    send(o) { if (!this.up || this.dead) return; const t = typeof o === 'string' ? o : JSON.stringify(o), N = 16000; try { if (t.length <= N) this.conn.send(t); else for (let i = 0; i < t.length; i += N) this.conn.send((i + N < t.length ? '~+' : '~.') + t.slice(i, i + N)); } catch (e) {} } // browsers refuse very long messages, so those go in pieces
    pose(buf) { if (!this.up || this.dead) return; const f = this.fast; try { if (f?.readyState === 'open') { if (f.bufferedAmount < 65536) f.send(buf); } else if ((this.conn.dataChannel?.bufferedAmount || 0) < 65536) this.conn.send(buf); } catch (e) {} }
    end(why, now) { if (this.dead) return; this.dead = true; clearInterval(this.beat); clearTimeout(this.shaky); const f = () => { try { this.conn.close(); } catch (e) {} }; now ? f() : setTimeout(f, 150); this.on.end?.(why); }
  }
  // on: change() the room looks different, load(zone), start(message), talk(player, message) and pose(player, buffer) during a match, left(player), closed(why)
  const room = {
    role: '', code: '', list: [], opts: {}, you: 0, playing: false, busy: '', note: '', on: {}, peer: null, line: null, count: 0,
    async lib() { if (root.Peer) return root.Peer; await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'peerjs.min.js?v=e22e020f'; s.onload = ok; s.onerror = no; document.head.append(s); }); return root.Peer; },
    async open(id) { const Peer = await this.lib(); return new Promise((ok, no) => { const p = new Peer(id, { debug: 0, ...root.NET.server }), t = setTimeout(() => { p.destroy(); no({ type: 'timeout' }); }, 15000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); }); }); },
    // v: the host's version. The first 7.0 and everything before it don't send one, so a host without one is the old side
    differ(v) { const n = t => String(t).split('.').map(Number), a = n(VERSION), known = typeof v === 'string' && /^\d{1,3}(\.\d{1,3}){1,2}$/.test(v), b = known ? n(v) : []; let d = known ? 0 : 1; for (let i = 0; i < 3 && !d; i++) d = (a[i] || 0) - (b[i] || 0); return d < 0 ? `Your game is the old version: you have ${VERSION} and the host has ${v}. Reload this page, or update the app you play in, then join again.` : `The host's game is the old version: you have ${VERSION} and they have ${known ? v : 'an older one'}. Ask them to reload their page, or update the app they play in, then join again.`; },
    say(why, v) { if (why === 'old') return this.differ(v); return ({ 'peer-unavailable': 'No room has that code. Check it with your friend.', timeout: 'That took too long. Check your internet and try again.', full: `That room is full. ${SEATS} can play at once.`, removed: 'The host removed you from the room.', host: 'The host closed the room.', lost: 'The connection to the host was lost.', blocked: 'Found the room, but couldn\'t connect to it. One of your networks may be blocking it.' })[why] || 'Couldn\'t reach the matchmaking service. Check your internet and try again.'; },
    fail(why, mine, v) { if (mine !== this.count) return; this.leave(); this.note = this.say(why, v); this.on.change?.(); },
    async host(who) {
      const mine = ++this.count; this.role = 'host'; this.busy = 'Opening a room'; this.note = ''; this.on.change?.();
      for (let n = 0; ; n++) { const code = Array.from({ length: 5 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join(''); try { const p = await this.open(idOf(code)); if (mine !== this.count) return p.destroy(); this.peer = p; this.code = code; break; } catch (e) { if (e?.type === 'unavailable-id' && n < 4) continue; return this.fail(e?.type, mine); } }
      this.busy = ''; this.ids = 0; this.you = 0; this.list = [{ n: 0, ...who, team: 0, crew: 0 }]; const p = this.peer; p.on('connection', c => this.arrive(c)); p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) {} }, 1500); }); p.on('error', () => {}); this.on.change?.();
    },
    arrive(conn) {
      let q = null; const line = new Line(conn, { talk: o => { if (!q) { if (o.k !== 'hello') return; const bye = why => { line.send({ k: 'bye', why, v: VERSION }); line.end(); }; if (o.v !== VERSION) return bye('old'); if (this.list.length >= SEATS) return bye('full'); const t = this.list.filter(a => a.team).length * 2 > this.list.length - 1 ? 0 : 1; q = { n: ++this.ids, line, ...this.guest(o.who), team: t, crew: 0 }; this.list.push(q); q.name = this.only(q); return this.push(); } if (o.k === 'bye') return line.end(); if (o.k === 'me') { Object.assign(q, this.guest(o.who)); q.name = this.only(q); if (!this.playing) { this.side(q, o.who?.team ? 1 : 0); this.crewUp(q, o.who?.crew); } return this.push(); } this.on.talk?.(q, o); }, pose: b => q && this.on.pose?.(q, b), end: () => { if (!q) return; this.list = this.list.filter(a => a !== q); this.on.left?.(q); this.push(); } });
    },
    guest(w) { return { name: tidyName(w?.name) || 'Player', look: this.tidy(w?.look), kit: kitIn(w?.kit) }; },
    only(q) { let name = /^you$/i.test(q.name) ? 'Player' : q.name, n = 2; const base = name.slice(0, 11); while (this.list.some(a => a !== q && a.name.toLowerCase() === name.toLowerCase())) name = `${base} ${n++}`; return name; }, // two friends with one name would make the kill list a riddle
    side(q, t) { if (t !== q.team && this.list.filter(a => a.team === t).length < 6) q.team = t; },
    // battle royale: crews of friends, as many to a crew as the host picked. Whoever doesn't fit moves on to the next one with room
    get crews() { return Math.min(SEATS, CITY / (this.opts.squad || 1)); },
    fits(q, c) { return Number.isInteger(c) && c >= 0 && c < this.crews && this.list.filter(a => a !== q && a.crew === c).length < (this.opts.squad || 1); },
    crewUp(q, c) { if (c !== q.crew && this.fits(q, c)) q.crew = c; },
    settle() { const done = []; for (const q of this.list) { const ok = c => c >= 0 && c < this.crews && done.filter(a => a.crew === c).length < (this.opts.squad || 1); if (!ok(q.crew)) { q.crew = 0; while (!ok(q.crew)) q.crew++; } done.push(q); } },
    push() { if (this.role === 'host' && !this.playing) this.settle(); if (this.role === 'host') for (const q of this.list) q.line?.send({ k: 'room', you: q.n, playing: this.playing, opts: this.opts, list: this.list.map(a => ({ n: a.n, name: a.name, look: a.look, team: a.team, crew: a.crew })) }); this.on.change?.(); },
    mine(who) { if (this.role === 'host') { const q = this.list[0]; if (!q) return; const t = who.team, c = who.crew; Object.assign(q, who, { team: q.team, crew: q.crew }); q.name = this.only(q); if (t !== undefined && !this.playing) this.side(q, t); if (!this.playing) this.crewUp(q, c); this.push(); } else this.line?.send({ k: 'me', who: { team: this.list.find(q => q.n === this.you)?.team, ...who } }); },
    all(o) { const t = JSON.stringify(o); for (const q of this.list) q.line?.send(t); },
    kick(n) { const q = this.list.find(a => a.n === n); if (q?.line) { q.line.send({ k: 'bye', why: 'removed' }); q.line.end(); } },
    async join(code, who) {
      const mine = ++this.count; code = tidyCode(code); if (code.length < 5) { this.note = 'The code has five letters.'; return this.on.change?.(); } this.role = 'guest'; this.code = code; this.busy = `Looking for room ${code}`; this.note = ''; this.on.change?.();
      try { const p = await this.open(undefined); if (mine !== this.count) return p.destroy(); this.peer = p; } catch (e) { return this.fail(e?.type, mine); }
      const p = this.peer; p.on('error', e => { if (!this.line?.up) this.fail(e?.type, mine); }); let seen = false; const late = setTimeout(() => { if (!seen) this.fail('blocked', mine); }, 20000), line = this.line = new Line(p.connect(idOf(code), { serialization: 'raw', reliable: true }), { up: () => line.send({ k: 'hello', v: VERSION, who }), pose: b => this.on.pose?.(null, b),
        talk: o => { if (o.k === 'bye') { clearTimeout(late); const was = this.playing; this.fail(o.why, mine, o.v); if (was) this.on.closed?.(o.why); return; } if (o.k === 'room') { seen = true; clearTimeout(late); this.busy = ''; this.you = o.you; this.hostPlays = o.playing; this.opts = o.opts || {}; this.list = (Array.isArray(o.list) ? o.list : []).slice(0, SEATS).map(q => ({ n: q.n, ...this.guest(q), team: q.team ? 1 : 0, crew: clamp(q.crew | 0, 0, SEATS - 1) })); return this.on.change?.(); } this.on.talk?.(null, o); },
        end: why => { clearTimeout(late); if (mine !== this.count) return; this.fail(seen ? why : 'blocked', mine); this.on.closed?.(why); } });
    },
    leave(now) { this.count++; if (this.role === 'host') this.all({ k: 'bye', why: 'host' }); else this.line?.send({ k: 'bye' }); const ends = [this.line, ...this.list.map(q => q.line)].filter(Boolean), p = this.peer; for (const l of ends) { l.on = {}; l.end('', now); } setTimeout(() => p?.destroy(), 300); Object.assign(this, { role: '', code: '', list: [], opts: {}, peer: null, line: null, playing: false, hostPlays: false, busy: '', note: '' }); this.on.change?.(); }
  };
  // The ghosts of the host's earlier matches, for everybody. On a friend's screen the host's own ghosts carry the host's name. Squeezed small, because every friend needs a copy
  const squeeze = async (d, S) => new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(S)).arrayBuffer());
  async function pastOut(past, name) { const t = JSON.stringify(past.map(m => ({ ...m, names: (m?.names || []).map(n => String(n)[0] === '*' ? name : n) }))); if (typeof CompressionStream === 'undefined') return t; try { const b = await squeeze(t, new CompressionStream('deflate')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); } catch (e) { return t; } }
  async function pastIn(t) { try { if (typeof t !== 'string' || !t) return []; if (t[0] !== '[') t = new TextDecoder().decode(await squeeze(Uint8Array.from(atob(t), c => c.charCodeAt(0)), new DecompressionStream('deflate'))); const l = JSON.parse(t); return Array.isArray(l) ? l.slice(0, 4) : []; } catch (e) { return []; } }
  const out = { VERSION, SEATS, CITY, pastOut, pastIn, Host, Guest, Track, room, tidyName, tidyCode, lag: 0, server: {} }; if (node) module.exports = out; else root.NET = out;
})(this);
