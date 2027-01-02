// Quick checks of the rules, no browser needed: node check.js, or node check.js city for one place
// 1. Nobody ends up stuck inside something solid. 2. Nothing from the past leaves a snap dome. 3. Nothing from the past leaves the storm of battle royale, and every match ends. 4. Things out of crates stay until somebody takes them, and bots leave crates they don't need.
const S = require('./site/sim.js'), R = (a, b) => a + Math.random() * (b - a), zones = process.argv[2] ? process.argv[2].split(',') : ['neon', 'garage', 'mall', 'rust', 'plaza', 'city']; let fail = 0;
for (const zone of zones) {
  const s = new S.Sim({ zone, tune: { mode: 'ffa' } }), m = s.robots[0], I = s.input; s.robots.forEach((r, i) => { if (i) { r.alive = false; r.deadT = 1e9; } }); let steps = 0, inside = 0, stuck = 0, hooks = 0, hooked = false, from = 0, top = 0;
  const hit = () => { const h = S.height(m); return S.zone.solids.some(b => m.y < b.y1 - .37 && m.y + h > b.y0 + .02 && m.x > b.x0 - .4 && m.x < b.x1 + .4 && m.z > b.z0 - .4 && m.z < b.z1 + .4); }, floor = S.nodes.filter(n => n.ok);
  for (const end = Date.now() + (zone === 'city' ? 15000 : 5000); Date.now() < end;) { // run, jump, fly and get thrown about at random
    const n = floor[Math.random() * floor.length | 0], fly = Math.random() < .5; let deep = 0; Object.assign(m, { x: n.x, y: n.y, z: n.z, vx: 0, vy: 0, vz: 0, hp: 100, alive: true, ground: true, slideT: 0, cr: 0, onLadder: null, overTop: 0, pow: fly ? { id: Math.random() < .5 ? 'jet' : 'boots', t: 9, of: 9 } : null }); I.yaw = R(-3, 3);
    for (let i = 0; i < 360; i++) { if (i % 40 === 0) { I.yaw += R(-1, 1); I.mx = R(-1, 1); I.mz = -1; I.sprint = Math.random() < .6; I.jump = Math.random() < .6; I.crouch = Math.random() < .2; I.slide = Math.random() < .3; if (Math.random() < .5) { m.mod = Math.random() < .7 ? 'grapple' : 'dash'; m.modT = 0; I.pitch = R(-.6, 1.3); I.mod = true; } } if (m.hook) { if (!hooked) { hooks++; from = m.y; } top = Math.max(top, m.y - from); } hooked = !!m.hook; if (Math.random() < .004) { m.vx += R(-14, 14); m.vz += R(-14, 14); m.vy += R(0, 8); } m.hp = 100; s.next = 99; s.step(1 / 60); steps++; if (!(m.overTop > 0) && !m.onLadder && hit()) { inside++; if (++deep === 30) stuck++; } else deep = 0; } s.events.length = 0; }
  if (stuck) fail++; console.log(zone, 'solid world:', stuck ? `STUCK ${stuck} times` : 'ok', `(${steps} steps, ${(inside / steps * 100).toFixed(3)}% brushing something, ${hooks} grapples, highest pull ${top.toFixed(1)} m)`);
}
let drawn = 0, out = 0; for (const zone of zones) {
  const s = new S.Sim({ human: false, zone, count: zone === 'city' ? 24 : 12, tune: { mode: 'team' } }); s.robots.forEach((r, i) => { if (i % 3 === 0) r.main = r.gun = i % 2 ? 'launcher' : 'rocket'; r.ai.tool = 1e9; });
  for (let i = 0; i < 4200; i++) { s.step(1 / 60); s.events.length = 0; const a = s.robots[i / 200 % s.robots.length | 0]; if (i > 1200 && i % 200 === 0 && a.alive) s.localSnap(a.x, a.y + .6, a.z, 9, a);
    const far = (u, x, y, z) => { drawn++; if (Math.hypot(x - u.x, y - u.y, z - u.z) > u.r + 1e-6) out++; }; for (const u of s.bursts) for (const b of u.echo) if (b.d > b.in) { const d = Math.min(b.d, b.len), q = b.s; far(u, q.x + q.dx * d, q.y + q.dy * d, q.z + q.dz * d); } for (const g of s.thrown) if (g.dome) far(g.dome, g.x, g.y, g.z); }
}
if (out || !drawn) fail++; console.log('snap domes:', out ? `${out} OLD SHOTS GOT OUT` : 'ok', `(${drawn} positions checked)`);
{ // A slow bubble shrinks all the way to nothing, and on the ground your feet are the last thing it holds
  const s = new S.Sim({ zone: zones[0], tune: { mode: 'ffa' } }), m = s.robots[0], T = s.T; s.robots.forEach((r, i) => { if (i) { r.alive = false; r.deadT = 1e9; } }); let bad = '', last = 1e9, feet = 0, t = 0; const b = s.bubble(m.x, m.y, m.z, 0, m), up = s.bubble(m.x, m.y + 9, m.z, 1, m), base = up.y;
  while (s.bubbles.length && t < 9) { s.next = 99; s.step(1 / 60); t += 1 / 60; if (b.r > last + 1e-9) bad = 'it grew'; last = b.r; if (Math.abs(up.y - base) > 1e-9) bad = 'the one in the air moved'; if (b.r > 0 && !s.caught(m)) bad = 'let go too soon'; if (b.r > 0 && b.r < .6 && !s.slowAt(m.x, m.y + .9, m.z) && m.slow) feet++; }
  if (Math.abs(t - T.slowTime) > .1 || last > .02 || !feet || s.caught(m)) bad ||= `lasted ${t.toFixed(1)} s, last size ${last.toFixed(2)}`; if (bad) fail++; console.log('slow bubble:', bad || `ok (${feet} steps with only the feet inside)`);
}
if (zones.includes('city')) { // 3. Battle royale: old shots stay inside the storm, it covers every spot in the end, and somebody always wins
  let lost = 0, greedy = 0, boxes = 0, emptied = 0, past = [], seen = 0, loose = 0, bad = 0, later = 0; for (const squad of [1, 3, 4]) {
    const s = new S.Sim({ human: false, zone: 'city', count: 24, past, tune: { mode: 'royale', squad } }), W = s.storm; let last = null, lay = []; const taken = new Set(), { take, unlock } = s;
    s.take = function (r, p) { taken.add(p); if (!r.human && p.box && !(p.gun ? !r.main : p.kit && !r.kits)) greedy++; return take.call(this, r, p); }; s.unlock = function (r, c) { if (!r.human && r.main && (r.kits || r.opened >= this.T.botCrates)) greedy++; return unlock.call(this, r, c); };
    while (!s.over && s.time < 600) { s.step(1 / 60); const now = new Set(s.items); for (const p of lay) if (!now.has(p)) { if (!taken.has(p)) lost++; if (p.box) emptied++; } for (const p of s.items) if (p.box && !p.seen) { p.seen = 1; boxes++; } lay = s.items; for (const e of s.drain()) { if (e.type === 'end') last = e; if (e.type === 'die' && e.ago) later++; } for (const b of W.echo) if (b.d > (b.in || 0)) { const d = Math.min(b.d, b.len), q = b.s; seen++; if (W.when(q.x + q.dx * d, q.z + q.dz * d) > s.time + .1) loose++; } }
    if (!last || !(last.winner || last.team >= 0) || S.nodes.some(n => n.ok && !(W.when(n.x, n.z) < W.full + 1))) bad++; past = [JSON.parse(JSON.stringify(W.memoir(S.GUNS))), ...past];
  }
  if (loose || bad || !seen) fail++; console.log('storm:', loose ? `${loose} OLD SHOTS GOT OUT` : bad ? 'A MATCH NEVER ENDED' : 'ok', `(${seen} positions checked, ${later} robots lost to ghosts of earlier matches)`);
  if (lost || greedy || !boxes) fail++; console.log('crates:', lost ? `${lost} THINGS VANISHED` : greedy ? `BOTS TOOK TOO MUCH ${greedy} times` : boxes ? 'ok' : 'NOTHING CAME OUT', `(${boxes} things came out, ${boxes - emptied} still there at the end)`);
}
try { require('child_process').execFileSync(process.execPath, [`${__dirname}/tools/stamp.js`, 'check'], { stdio: 'inherit' }); } catch (e) { fail++; } // 5. every file is asked for by its newest mark
process.exit(fail ? 1 : 0);
