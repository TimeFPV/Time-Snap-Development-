// Time Snap: the rules of the game, with no drawing in here.
// Zones live in map.js. x and z are the ground, y is up, metres and seconds.
(function (root) {
  const MAP = typeof module !== 'undefined' ? require('./map.js') : root.MAP, Storm = typeof module !== 'undefined' ? require('./storm.js') : root.STORM;
  const STEP = .36, RAD = .42, TALL = 1.85, LOW = 1.08, EYE = 1.55, EYE_LOW = .88;

  // ---- numbers worth playing with ----
  const T = {
    snapGap: 45, memory: 'grow',      // seconds between snaps, and how much comes back: 'grow', 'all' or a number of seconds
    snaps: true,                      // false = no big time snaps, so the past only comes back through time gear
    mode: 'extract',                  // 'extract', 'last', 'team', 'ffa', 'stand' or 'royale'
    squad: 1,                         // battle royale: how many robots to a team
    // the storm, in seconds: calm at the start, swelling at the clock, the warning before each area, and filling it. eye: metres around the clock. slow and fast: between two ghosts, when you just got caught and when you stay. find: after this long inside, ghosts come looking for you
    stormWait: 40, stormSwell: 18, stormWarn: 14, stormFill: 34, stormEye: 24, stormSlow: 1, stormFast: .3, stormFind: 9,
    rewind: 1.6, liveK: 1, botK: .42, // new bullets from bots hurt less, for now
    echoSpeed: 52, kindness: .13, walk: 6.2, run: 9.2, crouch: 3.1, slide: 11.5, slideTime: .85, bot: 5.3,
    // loot in battle royale. crates: how many with 24 robots, and with fewer. botCrates: a bot that has a gun but no health kit opens another crate only if it has opened fewer than this. kitWait: seconds between two health kits
    crates: 70, cratesFew: 40, botCrates: 2, kits: 3, kitWait: 1.5, crateSize: .22, // crateSize is how wide a crate is for your feet
    packHeal: 40, packWait: 18, mendWait: 5, mend: 7,
    // kindness: how many metres wider a robot is for a player's new bullets, so a shot that looks right counts
    grip: { go: 80, turn: 115, stop: 90, air: 30, drift: 9 }, // how hard feet bite, in metres per second per second: higher is snappier, lower is slidier. air and drift are for steering, or not, in mid-air
    gateHold: 3, gateLinger: 2, gateSize: 2.2, gateOpen: 10,
    slowTime: 7, slowFull: 1.5, slowSize: 5, // the slow bubble: seconds it lasts, seconds of that at full size before it shrinks, and how many metres from its middle to its edge
    teamGoal: 30, ffaGoal: 15, teamTime: 240, respawn: 4, armor: 50,
    botError: .2, botDodge: .85, botStrafe: .68, botSight: 28, botTool: 1, botRest: 2.6,
    botEar: 30, botEarQuiet: 8 // how far away bots hear a shot, and one from a quiet barrel or the crossbow
  };
  // speed: how fast your bullets fly. bots: how fast the same bullet flies when a bot fires it, slow enough to see coming.
  // hurt: per bullet now. old: per bullet when it comes back. gap: seconds between shots. far: how far it carries. wall: extra damage to walls
  const GUNS = {
    rifle: { name: 'Machine gun', say: 'Steady and reliable', hurt: 12, old: 26, gap: .105, mag: 30, reload: 1.7, speed: 270, bots: 78, far: 90, hip: .017, aim: .004, kick: .006, auto: 1, zoom: 56, like: 16 },
    smg: { name: 'SMG', say: 'Very fast, best up close', hurt: 8.5, old: 17, gap: .066, mag: 36, reload: 1.4, speed: 250, bots: 72, far: 45, hip: .026, aim: .012, kick: .004, auto: 1, zoom: 62, like: 9 },
    burst: { name: 'Burst rifle', say: 'Three quick shots a click', hurt: 17, old: 30, gap: .4, mag: 24, reload: 1.7, speed: 300, bots: 95, far: 110, hip: .016, aim: .002, kick: .008, burst: 3, zoom: 44, like: 20 },
    shotgun: { name: 'Shotgun', say: 'Clears a doorway', hurt: 9, old: 11, gap: .78, mag: 6, reload: 2, speed: 220, bots: 62, far: 24, hip: .062, aim: .045, kick: .03, pellets: 8, zoom: 62, like: 7, wall: 1.7 },
    minigun: { name: 'Minigun', say: 'Slow to spin up, chews through walls', hurt: 8, old: 15, gap: .052, mag: 120, reload: 3.2, speed: 270, bots: 82, far: 80, hip: .034, aim: .024, kick: .0035, auto: 1, zoom: 64, like: 13, spin: .55, slow: .74, wall: 1.5 },
    sniper: { name: 'Sniper rifle', say: 'One careful shot', hurt: 84, old: 95, gap: 1.25, mag: 5, reload: 2.4, speed: 520, bots: 165, far: 120, hip: .055, aim: 0, kick: .05, zoom: 20, like: 27, wall: 1.6 },
    crossbow: { name: 'Crossbow', say: 'Silent, and one bolt at a time', hurt: 72, old: 90, gap: .3, mag: 1, reload: 1.15, speed: 170, bots: 75, far: 90, hip: .012, aim: 0, kick: .012, zoom: 42, like: 18, quiet: 1 },
    bouncer: { name: 'Bouncer', say: 'Shots bounce three times, and bounce again later', hurt: 22, old: 32, gap: .24, mag: 16, reload: 1.6, speed: 120, bots: 48, far: 60, hip: .014, aim: .004, kick: .01, bounce: 3, zoom: 60, like: 12 },
    delay: { name: 'Delay rifle', say: 'Barely stings now. Devastating when it comes back', hurt: 5, old: 85, gap: .27, mag: 12, reload: 1.6, speed: 220, bots: 70, far: 90, hip: .012, aim: .003, kick: .008, zoom: 54, like: 17 },
    rocket: { name: 'Rocket launcher', say: 'Blows holes in buildings', hurt: 0, old: 0, gap: 1, mag: 1, reload: 2.2, speed: 27, far: 110, hip: .01, aim: .002, kick: .05, boom: 4.4, blast: 105, zoom: 60, like: 17, slow: .86 },
    launcher: { name: 'Grenade launcher', say: 'Lobs bouncing bombs over walls', hurt: 0, old: 0, gap: .75, mag: 4, reload: 2.4, speed: 23, far: 40, hip: .012, aim: .006, kick: .03, boom: 3.6, blast: 80, arc: 1, zoom: 64, like: 14 },
    pistol: { name: 'Pistol', say: 'Quick and accurate', hurt: 17, old: 28, gap: .19, mag: 12, reload: 1.15, speed: 250, bots: 78, far: 60, hip: .013, aim: .004, kick: .012, zoom: 60, like: 13 },
    revolver: { name: 'Revolver', say: 'Six heavy shots', hurt: 44, old: 55, gap: .48, mag: 6, reload: 1.9, speed: 300, bots: 95, far: 75, hip: .018, aim: .003, kick: .035, zoom: 52, like: 14, wall: 1.3 },
    knife: { name: 'Laser knife', say: 'Up close', hurt: 55, gap: .5, mag: Infinity, reload: .01, kick: 0, zoom: 80, melee: 2.3, like: 1.5 }
  };
  // where the tip of each barrel is, from a point between the shoulders: right, up, forward. Matches the models in weapons.js
  const TIPS = { rifle: [.24, .088, .955], smg: [.22, .075, .7], burst: [.23, .082, .91], shotgun: [.24, .112, .878], minigun: [.25, -.07, .92], sniper: [.24, .07, 1.345], crossbow: [.24, .113, .775], bouncer: [.24, .088, .839], delay: [.24, .084, .985], rocket: [.27, .11, .8], launcher: [.24, .105, .768], pistol: [.13, .133, .635], revolver: [.13, .132, .795] };
  const MAINS = ['rifle', 'smg', 'burst', 'shotgun', 'minigun', 'sniper', 'crossbow', 'bouncer', 'delay', 'rocket', 'launcher'], SIDES = ['pistol', 'revolver'];
  const GEAR = {
    grenade: { name: 'Snap grenade', uses: 2, thrown: 1, say: 'Every old bullet near where it lands fires again' },
    slow: { name: 'Slow bubble', uses: 2, thrown: 1, say: 'Everything inside crawls, bullets included' },
    recall: { name: 'Recall', uses: 2, say: 'Snap back to where you were 4 seconds ago' },
    echo: { name: 'Echo', uses: 2, say: 'A copy of you repeats your last 10 seconds' },
    trigger: { name: 'Snap trigger', uses: 1, say: 'Sets off a big snap all around you' },
    era: { name: 'Era shift', uses: 2, say: 'Every broken wall near you is whole again' }
  };
  const GEARS = Object.keys(GEAR);
  const POWER = {
    jet: { name: 'Jetpack', time: 14, say: 'Hold jump to fly' }, sight: { name: 'X-ray eyes', time: 16, say: 'See every robot through the walls' }, boots: { name: 'Jump boots', time: 20, say: 'Jump three times as high' },
    ace: { name: 'Ace aim', time: 10, say: 'Your aim locks onto whoever is closest' }, shell: { name: 'Iron shell', time: 9, say: 'Almost nothing can hurt you' }
  };
  const POWERS = Object.keys(POWER);
  // Body attachments: you wear one, it has its own button and it recharges. wait: seconds to recharge. time: how long it works. far: metres of cable. speed: metres per second
  const MODS = {
    ghost: { name: 'Ghost sight', wait: 15, time: 5, say: 'Blue lines show where old bullets near you will fly' },
    grapple: { name: 'Grapple arm', wait: 10, far: 25, speed: 22, say: 'Pulls you to a wall, a roof or a ledge' },
    dash: { name: 'Dash', wait: 5, time: .2, speed: 30, say: 'A quick burst in the direction you are moving' },
    // wide, high: metres. hp: how much damage it takes. time: seconds until it folds up by itself
    cover: { name: 'Pop-up cover', wait: 15, time: 30, wide: 2, high: 1.2, hp: 250, say: 'Drops a low wall that stops new and old bullets' },
    beam: { name: 'Repair beam', wait: 20, time: 2, far: 15, heal: 40, self: 20, say: 'Heals a teammate you aim near, or you' }, // self: what it heals on yourself
    slam: { name: 'Ground slam', wait: 12, far: 5, low: 15, high: 30, push: 12, say: 'In the air, dives down and knocks enemies back' }, // low, high: damage from a jump and from a roof
    magnet: { name: 'Magnet hand', wait: 8, far: 12, speed: 14, say: 'Slides loose things you can see to your feet' },
    camo: { name: 'Camouflage', wait: 20, time: 8, near: 6, say: 'Stand still and you almost vanish, until you shoot' } // near: how close bots must be to notice you
  };
  const MODKEYS = Object.keys(MODS), PLAYERS = ['grapple', 'magnet']; // PLAYERS: what bots never wear
  // gun attachments, found in crates. A gun carries one on the barrel and one on the body. What sits on it is one small number, its fit: 0 is nothing
  const ADDONS = {
    long: { name: 'Long barrel', say: 'Shots carry a quarter farther', at: 0, guns: ['rifle', 'smg', 'burst', 'bouncer', 'pistol', 'shotgun', 'delay', 'revolver'] },
    quiet: { name: 'Quiet barrel', say: 'Soft shots and no flash. Bots only hear them up close', at: 0, guns: ['rifle', 'smg', 'burst', 'bouncer', 'pistol', 'shotgun', 'delay', 'sniper'] },
    scope: { name: 'Scope', say: 'Twice the zoom when you aim', at: 1, guns: ['rifle', 'smg', 'burst', 'bouncer', 'pistol', 'delay', 'revolver', 'crossbow'] },
    big: { name: 'Big magazine', say: 'Half again as many bullets', at: 1, guns: ['rifle', 'smg', 'burst', 'bouncer', 'pistol', 'shotgun', 'delay', 'minigun', 'sniper'] },
    grip: { name: 'Steady grip', say: 'The gun climbs and spreads less', at: 1, guns: ['rifle', 'smg', 'burst', 'bouncer', 'pistol', 'shotgun', 'delay', 'revolver', 'minigun'] },
    chip: { name: 'Past chip', say: 'Your old bullets hit a quarter harder when they come back, and that goes for you too', at: 1, guns: ['rifle', 'smg', 'burst', 'bouncer', 'pistol', 'shotgun', 'revolver', 'minigun'] }
  };
  const ADDKEYS = Object.keys(ADDONS), ON = [['', 'long', 'quiet'], ['', 'scope', 'big', 'grip', 'chip']];
  const parts = fit => [ON[0][(fit || 0) % 3] || '', ON[1][Math.floor((fit || 0) / 3)] || '']; // what is on the barrel, and what is on the body
  const withPart = (fit, key, at = ADDONS[key].at) => { const p = parts(fit); p[at] = key; return ON[0].indexOf(p[0]) + 3 * ON[1].indexOf(p[1]); };
  const suits = (gun, key) => !!ADDONS[key]?.guns.includes(gun), clean = (gun, fit) => Number.isInteger(fit) && fit > 0 && fit < 15 ? parts(fit).reduce((f, k) => k && suits(gun, k) ? withPart(f, k) : f, 0) : 0; // clean: only what really goes on that gun
  const longer = (gun, key) => key === 'long' ? (SIDES.includes(gun) ? .12 : gun === 'smg' ? .17 : .24) : key === 'quiet' ? (SIDES.includes(gun) ? .12 : gun === 'smg' ? .15 : .2) : 0; // how far it moves the tip of the barrel
  const made = {}, tuned = (gun, fit) => { // the numbers of a gun with what is on it
    if (!fit) return GUNS[gun]; const id = gun + fit; if (made[id]) return made[id]; const g = { ...GUNS[gun] }, [a, b] = parts(fit); g.tip = longer(gun, a); if (a === 'long') g.far *= 1.25; if (a === 'quiet') g.quiet = 1;
    if (b === 'scope') { g.zoom = Math.atan(Math.tan(g.zoom * Math.PI / 360) / 2) * 360 / Math.PI; g.scope = 1; } if (b === 'big') g.mag = Math.round(g.mag * 1.5); if (b === 'grip') { g.kick *= .6; g.hip *= .6; g.aim *= .6; g.grip = 1; } if (b === 'chip') g.old *= 1.25; return made[id] = g;
  };
  // What comes out of crates: how often each kind turns up, and each gun among the guns
  const LOOT = { gun: 42, gear: 20, armor: 18, kit: 20, power: 7, mod: 11, add: 16 }, RARE = { rifle: 10, smg: 10, burst: 9, shotgun: 9, revolver: 8, crossbow: 7, bouncer: 7, delay: 7, launcher: 5, sniper: 3, minigun: 2.5, rocket: 2.5 };
  const WORTH = { knife: 0, pistol: 1, revolver: 2, delay: 2.5, launcher: 3, crossbow: 3, bouncer: 3, smg: 4, shotgun: 4, rocket: 4, sniper: 4, burst: 5, rifle: 5, minigun: 5 }; // how much the bots like each gun

  let Z, L, HD, nodes = [], floors, GX, GZ, gx, gz, from, queue, start, next;
  const cache = {};

  function slab(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
    let lo = 0, hi = 1e9, a, b;
    if (dx > 1e-9 || dx < -1e-9) { a = (x0 - ox) / dx; b = (x1 - ox) / dx; if (a > b) { const s = a; a = b; b = s; } if (a > lo) lo = a; if (b < hi) hi = b; if (lo > hi) return -1; } else if (ox < x0 || ox > x1) return -1;
    if (dz > 1e-9 || dz < -1e-9) { a = (z0 - oz) / dz; b = (z1 - oz) / dz; if (a > b) { const s = a; a = b; b = s; } if (a > lo) lo = a; if (b < hi) hi = b; if (lo > hi) return -1; } else if (oz < z0 || oz > z1) return -1;
    if (dy > 1e-9 || dy < -1e-9) { a = (y0 - oy) / dy; b = (y1 - oy) / dy; if (a > b) { const s = a; a = b; b = s; } if (a > lo) lo = a; if (b < hi) hi = b; if (lo > hi) return -1; } else if (oy < y0 || oy > y1) return -1;
    return lo;
  }
  // Follow a line through the map. The ground is cut into squares that each know what stands on them, so only the boxes along the way are looked at, however big the map is
  const SQ = 4; let hitBox = null, tick = 0;
  function squares(zone) {
    const B = zone.solids; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const b of B) { x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1); } x0 -= 1; z0 -= 1; const nx = Math.ceil((x1 + 1 - x0) / SQ), nz = Math.ceil((z1 + 1 - z0) / SQ), bin = Array.from({ length: nx * nz }, () => []);
    B.forEach((b, i) => { b.n = i; b.seen = 0; for (let j = Math.floor((b.z0 - .01 - z0) / SQ); j <= Math.floor((b.z1 + .01 - z0) / SQ); j++) for (let k = Math.floor((b.x0 - .01 - x0) / SQ); k <= Math.floor((b.x1 + .01 - x0) / SQ); k++) bin[j * nx + k].push(b); }); return { x0, z0, nx, nz, x1: x0 + nx * SQ, z1: z0 + nz * SQ, bin };
  }
  // Pop-up cover: walls that come and go during a match. Everything solid in the game is a straight box, so a wall at an angle is a row of thin ones
  const overSquares = (b, f) => { const G = Z.squares, c = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / SQ))); for (let j = c(b.z0 - .01, G.z0, G.nz); j <= c(b.z1 + .01, G.z0, G.nz); j++) for (let i = c(b.x0 - .01, G.x0, G.nx); i <= c(b.x1 + .01, G.x0, G.nx); i++) f(G.bin[j * G.nx + i]); };
  let extra = [], extraN = 0, shut = new Map(); // shut: path squares with a cover on them
  function plant(b) { b.n = 1e6 + extraN++; b.seen = 0; extra.push(b); Z.put(b); overSquares(b, l => l.push(b)); around(b, 1); }
  function uproot(b) { extra = extra.filter(q => q !== b); Z.pull(b); overSquares(b, l => { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); }); around(b, -1); }
  function around(b, d) { for (let j = Math.floor(b.z0 - .4 - gz); j <= Math.floor(b.z1 + .4 - gz); j++) for (let i = Math.floor(b.x0 - .4 - gx); i <= Math.floor(b.x1 + .4 - gx); i++) for (const q of (i >= 0 && j >= 0 && i < GX && j < GZ && floors[j * GX + i]) || []) { const n = nodes[q]; if (n.x > b.x0 - .4 && n.x < b.x1 + .4 && n.z > b.z0 - .4 && n.z < b.z1 + .4 && n.y < b.y1 - STEP && n.y + TALL > b.y0) { const k = (shut.get(q) || 0) + d; k > 0 ? shut.set(q, k) : shut.delete(q); } } }
  function cast(ox, oy, oz, dx, dy, dz, best) { // how far until the first box. hitBox is that box
    hitBox = null; const G = Z.squares; let t0 = 0, t1 = best, a, b;
    if (dx > 1e-9 || dx < -1e-9) { a = (G.x0 - ox) / dx; b = (G.x1 - ox) / dx; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; } else if (ox < G.x0 || ox > G.x1) return best;
    if (dz > 1e-9 || dz < -1e-9) { a = (G.z0 - oz) / dz; b = (G.z1 - oz) / dz; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; } else if (oz < G.z0 || oz > G.z1) return best;
    if (!(t0 <= t1)) return best; let i = Math.max(0, Math.min(G.nx - 1, Math.floor((ox + dx * t0 - G.x0) / SQ))), j = Math.max(0, Math.min(G.nz - 1, Math.floor((oz + dz * t0 - G.z0) / SQ))); tick++;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, flatX = Math.abs(dx) <= 1e-9, flatZ = Math.abs(dz) <= 1e-9, ex = flatX ? Infinity : SQ / Math.abs(dx), ez = flatZ ? Infinity : SQ / Math.abs(dz); let tx = flatX ? Infinity : (G.x0 + (i + (sx > 0 ? 1 : 0)) * SQ - ox) / dx, tz = flatZ ? Infinity : (G.z0 + (j + (sz > 0 ? 1 : 0)) * SQ - oz) / dz;
    for (;;) {
      for (const k of G.bin[j * G.nx + i]) { if (k.seen === tick) continue; k.seen = tick; const t = slab(ox, oy, oz, dx, dy, dz, k.x0, k.y0, k.z0, k.x1, k.y1, k.z1); if (t >= 0 && (t < best || (hitBox && t === best && k.n < hitBox.n))) { best = t; hitBox = k; } }
      if (tx < tz) { if (tx > best || tx > t1) break; i += sx; tx += ex; if (i < 0 || i >= G.nx) break; } else { if (tz > best || tz > t1 || tz === Infinity) break; j += sz; tz += ez; if (j < 0 || j >= G.nz) break; }
    } return best;
  }
  const floorHit = (oy, dy, max) => dy < -1e-6 ? Math.min(max, -oy / dy) : max;
  const ray = (ox, oy, oz, dx, dy, dz, max) => cast(ox, oy, oz, dx, dy, dz, floorHit(oy, dy, max));       // the world as it is right now
  function trace(ox, oy, oz, dx, dy, dz, max) { // like ray, but also says what was hit and on which side
    const low = floorHit(oy, dy, max), best = cast(ox, oy, oz, dx, dy, dz, low), box = hitBox; let axis = low < max ? 'y' : '';
    if (box) { const x = ox + dx * best, y = oy + dy * best, z = oz + dz * best, e = Math.min(Math.abs(x - box.x0), Math.abs(x - box.x1)), f = Math.min(Math.abs(y - box.y0), Math.abs(y - box.y1)), g = Math.min(Math.abs(z - box.z0), Math.abs(z - box.z1)); axis = e < f && e < g ? 'x' : f < g ? 'y' : 'z'; } return { t: best, box, axis };
  }
  function rayHand(turn, ox, oy, oz, dx, dy, dz) { // the giant clock hand is solid and always moving
    const a = turn * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    return slab(ox * s - oz * c, oy, ox * c + oz * s, dx * s - dz * c, dy, dx * c + dz * s, HD.from, .15, -HD.half, HD.to, HD.top, HD.half);
  }
  const height = r => TALL + (LOW - TALL) * (r.cr || 0), eye = r => EYE + (EYE_LOW - EYE) * (r.cr || 0);
  const hitRobot = (r, ox, oy, oz, dx, dy, dz, k = 0) => slab(ox, oy, oz, dx, dy, dz, r.x - RAD - k, r.y, r.z - RAD - k, r.x + RAD + k, r.y + height(r) + k * .5, r.z + RAD + k);

  // ---- path finding for the bots: a 1 m grid where each square can have several floors ----
  const fits = (x, y, z, r, h = TALL) => !Z.near(x, z).some(b => y < (b.kind === 'era' ? b.whole : b.y1) - STEP && y + h > b.y0 && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r);
  const floorAt = (x, z, y) => { let f = 0; for (const b of Z.near(x, z)) if (b.y1 > f && b.y1 <= y + STEP + .001 && x >= b.x0 - .01 && x <= b.x1 + .01 && z >= b.z0 - .01 && z <= b.z1 + .01) f = b.y1; return f; };
  function use(key) {
    if (Z) { for (const b of extra.slice()) uproot(b); shut.clear(); }
    if (!cache[key]) { const zone = MAP.make[key](); Z = zone; L = zone.limit; zone.squares = squares(zone); build(zone); cache[key] = zone; }
    Z = cache[key]; L = Z.limit; HD = Z.hand; ({ nodes, floors, GX, GZ, gx, gz, start, next } = Z.nav); from = new Int32Array(nodes.length); queue = new Int32Array(nodes.length);
    for (const b of Z.breaks) { b.hp = b.max; if (b.kind === 'era') b.y1 = b.ruin; else [b.y0, b.y1] = b.home; for (const q of [b.cab, b.lid]) if (q) [q.y0, q.y1] = q.home ||= [q.y0, q.y1]; } return Z;
  }
  function build(zone) {
    gx = Math.floor(L.x0); gz = Math.floor(L.z0); GX = Math.ceil(L.x1) - gx; GZ = Math.ceil(L.z1) - gz; nodes = []; floors = Array.from({ length: GX * GZ }, () => []);
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
      const x = gx + i + .5, z = gz + j + .5; if (x < L.x0 || x > L.x1 || z < L.z0 || z > L.z1) continue;
      const here = Z.near(x, z).filter(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1), hs = new Set([0]); let step = -1;
      for (const b of here) if (b.kind === 'step' || b.kind === 'slice') step = Math.max(step, b.y1); else if (!['rail', 'parapet', 'cab', 'car', 'era', 'planter', 'barrier', 'sill', 'wall', 'front', 'diner', 'tin', 'stall', 'counter', 'shelf', 'hut', 'hutwall', 'ac', 'awning', 'peak', 'post'].includes(b.kind) && b.y1 < 8) hs.add(b.y1);
      if (step >= 0) { for (const h of [...hs]) if (h < step + .01 && h > step - 3.4) hs.delete(h); for (const b of here) if ((b.kind === 'step' || b.kind === 'slice') && !here.some(q => q !== b && (q.kind === 'step' || q.kind === 'slice') && q.y1 > b.y1 && q.y1 < b.y1 + 1.6)) hs.add(b.y1); }
      for (const h of hs) if (fits(x, h, z, .47)) { floors[j * GX + i].push(nodes.length); nodes.push({ x, y: h, z, i, j, to: [] }); }
    }
    for (const n of nodes) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const i = n.i + a, j = n.j + b; if ((!a && !b) || i < 0 || j < 0 || i >= GX || j >= GZ || !floors[j * GX + i].length) continue;
      let h = n.y, ok = true; // walk there in small steps and see where the feet end up
      for (let k = 1; k <= 6 && ok; k++) { const x = n.x + a * k / 6, z = n.z + b * k / 6, f = floorAt(x, z, h); if (h - f > .75 || !fits(x, f, z, .4)) ok = false; h = f; }
      if (!ok) continue; const g = floors[j * GX + i].find(q => Math.abs(nodes[q].y - h) < .16); if (g !== undefined) n.to.push(g);
    }
    for (const l of zone.ladders) { // ladders join the floor below to the roof above
      const pick = (x, z, y) => { let b = -1, bs = 2.4; nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (Math.abs(n.y - y) < .5 && d < bs) { bs = d; b = i; } }); return b; };
      const low = pick(l.x + l.nx * .9, l.z + l.nz * .9, l.y0); let high = -1; for (const d of [0, -.9, -1]) if (high < 0) high = pick(l.x - l.nx * 1.1, l.z - l.nz * 1.1, l.y1 + d); if (low >= 0 && high >= 0) { nodes[low].to.push(high); nodes[high].to.push(low); l.ok = true; }
    }
    // keep the biggest connected area
    const seen = new Int32Array(nodes.length).fill(-1), q = []; let top = -1, topN = 0, id = 0;
    nodes.forEach((_, s) => { if (seen[s] >= 0) return; let c = 0; q.length = 0; q.push(s); seen[s] = id; while (q.length) { c++; for (const o of nodes[q.pop()].to) if (seen[o] < 0) { seen[o] = id; q.push(o); } } if (c > topN) { topN = c; top = id; } id++; });
    nodes.forEach((n, i) => { n.ok = seen[i] === top; n.open = 0; });
    for (const n of nodes) if (n.ok) { let c = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const i = n.i + a, j = n.j + b; if (i >= 0 && j >= 0 && i < GX && j < GZ && floors[j * GX + i].some(o => nodes[o].ok && Math.abs(nodes[o].y - n.y) < .1)) c++; } n.open = c; }
    const start = new Int32Array(nodes.length + 1), next = new Int32Array(nodes.reduce((a, q) => a + q.to.length, 0)); let at = 0; nodes.forEach((q, i) => { start[i] = at; for (const o of q.to) next[at++] = o; }); start[nodes.length] = at; // every step in one flat list, which is much quicker to walk through on a big map
    zone.nav = { nodes, floors, GX, GZ, gx, gz, start, next };
  }
  function nodeNear(x, y, z) {
    const ci = Math.floor(x - gx), cj = Math.floor(z - gz); let best = -1, bs = 1e9;
    for (let r = 0; r < 4 && best < 0; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= GX || j >= GZ) continue;
      for (const q of floors[j * GX + i]) { const n = nodes[q], d = Math.abs(n.y - y) * 3 + Math.hypot(n.x - x, n.z - z); if (n.ok && d < bs) { bs = d; best = q; } }
    }
    return best;
  }
  let bar = null; // squares the next path may not step into
  function path(x0, y0, z0, x1, y1, z1, found) { // found: in place of a goal, stop at the first square that will do
    const s = nodeNear(x0, y0, z0), goal = found ? -1 : nodeNear(x1, y1, z1); let g = goal; if (s < 0 || (g < 0 && !found)) return [];
    from.fill(-1); from[s] = s; queue[0] = s; let head = 0, tail = 1;
    while (head < tail && (found ? g < 0 : from[g] < 0)) { const c = queue[head++]; if (found && found(nodes[c])) { g = c; break; } for (let k = start[c], e = start[c + 1]; k < e; k++) { const q = next[k]; if (from[q] < 0 && !(shut.size && q !== goal && shut.has(q)) && !(bar && bar(nodes[q], nodes[c]))) { from[q] = c; queue[tail++] = q; } } }
    if (g < 0 || from[g] < 0) return [];
    const out = []; for (let c = g; c !== s; c = from[c]) out.push([nodes[c].x, nodes[c].z, nodes[c].y]); return out.reverse();
  }
  // n spots spread out from each other, different every match
  // far: on a big map, this many metres apart is far enough, so nobody starts in a corner where nothing happens
  function scatter(n, pick, taken = [], k = 14, far = Z.big ? 45 : 1e9) {
    const pool = nodes.filter(pick), out = []; if (!pool.length) return out;
    for (let i = 0; i < n; i++) { let best = null, bs = -1; for (let t = 0; t < k; t++) { const p = pool[Math.floor(Math.random() * pool.length)]; let d = 1e9; for (const o of taken) d = Math.min(d, Math.hypot(o.x - p.x, o.z - p.z) + Math.abs(o.y - p.y) * 2); d = Math.min(d, far); if (d > bs) { bs = d; best = p; } } out.push({ x: best.x, y: best.y, z: best.z }); taken.push(best); }
    return out;
  }

  const NAMES = ['Cog', 'Rivet', 'Piston', 'Sprocket', 'Gasket', 'Widget', 'Dynamo', 'Ratchet', 'Flange', 'Solder', 'Torque', 'Bolt', 'Crank', 'Spanner', 'Camshaft', 'Grommet', 'Bearing', 'Pulley', 'Throttle', 'Gearbox', 'Toggle', 'Winch', 'Axle', 'Lever'];
  const botName = i => NAMES[i < 12 ? (i + 11) % 12 : i % NAMES.length], rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = a => a[Math.floor(Math.random() * a.length)];
  const draw = o => { let t = Math.random() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((t -= o[k]) < 0) return k; return Object.keys(o)[0]; }; // pick one, the heavier the likelier
  function loot() { const q = Math.random(), n = q < .2 ? 1 : q < .7 ? 2 : 3, left = { ...LOOT }, out = []; while (out.length < n) { const k = draw(left); delete left[k]; out.push(k === 'gun' ? (g => { const l = ADDKEYS.filter(q => suits(g, q)); return { gun: g, fit: l.length && Math.random() < .25 ? withPart(0, any(l)) : 0 }; })(draw(RARE)) : k === 'add' ? { add: any(ADDKEYS) } : k === 'gear' ? { gear: any(GEARS) } : k === 'power' ? { power: any(POWERS) } : k === 'kit' ? { kit: 1, n: 1 } : k === 'mod' ? { mod: any(MODKEYS) } : { armor: 1 }); } return out; }
  const BOTGUNS = ['rifle', 'rifle', 'rifle', 'smg', 'smg', 'burst', 'burst', 'shotgun', 'sniper', 'crossbow', 'bouncer', 'delay', 'minigun', 'rocket', 'launcher'];
  const pace = (g, r) => r.human ? g.speed : g.bots || g.speed;
  const gapTo = (b, x, y, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1), Math.max(b.z0 - z, 0, z - b.z1));

  class Sim {
    // human: true puts the player in slot 0. count: how many robots in total.
    // players: for a match with friends, who sits where: [{ i, name, kit: { main, side, gear }, here }]. here marks the one at this computer
    constructor({ human = true, count = 12, tune = {}, zone = 'neon', main = 'rifle', side = 'pistol', gear = 'grenade', mod = '', fit = null, players = null, past = [], gale = null, arms = null } = {}) { // gale: the host's plan of the storm. arms: what bots may start with, or null for everything
      const old = !['team', 'ffa', 'stand'].includes(tune.mode); // in the snap modes, new bullets from bots matter less
      this.arms = arms; this.T = Object.assign({}, T, old ? { botK: .25, botRest: 3.1, botError: .23, botTool: 2.2 } : tune.mode === 'stand' ? { botK: .3 } : {}, tune); this.zone = use(zone); this.GUNS = GUNS;
      const mode = this.T.mode, extract = mode === 'extract', royale = mode === 'royale', squad = royale ? this.T.squad : 1; if (royale) { this.T.snaps = false; this.T.guns = GUNS; this.T.tuned = tuned; this.T.clean = clean; this.T.ray = ray; this.T.floorAt = floorAt; this.storm = new Storm(Z, this.T, past, gale); } this.teams = mode === 'team'; this.lives = mode === 'team' || mode === 'ffa';
      this.time = 0; this.snaps = 0; this.next = this.T.snapGap; this.phase = 'run'; this.phaseT = 0; this.wave = 0; this.waveT = 2;
      this.shots = []; this.live = []; this.echo = []; this.back = []; this.ghosts = []; this.bursts = []; this.thrown = []; this.bubbles = []; this.decoys = []; this.eraOn = []; this.fuses = []; this.covers = []; this.coverN = 0;
      this.events = []; this.over = false; this.score = [0, 0]; this.wrecked = 0;
      this.input = { mx: 0, mz: 0, yaw: 0, pitch: 0, fire: false, ads: false, jump: false, sprint: false, crouch: false, reload: false, slot: -1, gear: false, kit: false, mod: false, act: false, aim: null };
      const mid = (L.x0 + L.x1) / 2, taken = [], roomy = n => n.ok && n.open > 14, spots = this.teams ? [] : royale ? this.drop(count, squad, roomy, taken) : scatter(count, roomy, taken, 30);
      this.robots = Array.from({ length: count }, (_, i) => {
        const team = this.teams ? i % 2 : mode === 'stand' ? (i ? 1 : 0) : squad > 1 ? Math.floor(i / squad) : -1, p = this.teams ? scatter(1, n => roomy(n) && (Z.sides ? n.x > Z.sides[team][0] && n.x < Z.sides[team][1] : team ? n.x > mid + 14 : n.x < mid - 14), taken)[0] : spots[i], who = players?.find(q => q.i === i), hum = players ? !!who : human && i === 0;
        if (who) ({ main, side, gear, mod = '', fit = null } = who.kit);
        const r = { id: i, human: hum, away: !!who && !who.here, kit: who?.kit, team, name: who && !who.here ? who.name : hum ? 'You' : botName(i), x: p.x, y: p.y, z: p.z, kills: 0, echoKills: 0, afterKills: 0, deaths: 0, cores: 0, shotT: -9, hurtT: -9, ai: { greed: 1 + Math.floor(Math.random() * 3), brave: Math.random() } };
        if (royale) this.fresh(r, '', 'pistol', null, ''); else this.fresh(r, hum ? main : this.botGun(), hum ? side : this.botSide(), hum ? gear : any(GEARS), hum ? mod : this.botMod(), hum ? fit : null); if (mode === 'stand' && i) r.alive = false; return r;
      });
      this.me = players ? this.robots.find(r => r.human && !r.away) || null : human ? this.robots[0] : null; this.shoves = []; // away: a friend's robot, moved by their own computer (net.js)
      const put = (n, open = 0) => scatter(n, q => q.ok && q.open > open && !Z.ladders.some(l => Math.hypot(l.x - q.x, l.z - q.z) < 1.6), taken);
      const lots = Z.big ? 2.5 : 1, some = n => Math.round(n * lots); this.room = some(26);
      this.crates = royale && !gale ? this.stow(count, taken) : []; this.packs = royale ? [] : put(some(5), 8).map(p => ({ ...p, wait: 0 })); this.cores = extract ? put(some(16)) : [];
      const guns = MAINS.slice().sort(() => Math.random() - .5), pows = POWERS.slice().sort(() => Math.random() - .5);
      this.items = royale ? [] : [...put(some(6)).map(p => ({ ...p, gear: any(GEARS), n: 0, wait: 0 })), ...put(some(6)).map((p, i) => ({ ...p, gun: guns[i % guns.length], wait: 0 })), ...put(some(4)).map((p, i) => ({ ...p, power: pows[i % pows.length], wait: 0 })), ...put(some(4)).map(p => ({ ...p, armor: 1, wait: 0 }))];
      this.gate = null; if (extract) this.pickGate();
    }
    botGun() { if (!this.arms) return any(BOTGUNS); const l = BOTGUNS.filter(g => this.arms.includes(g)); return l.length === BOTGUNS.length ? any(l) : any([...l, '', '', '']); }
    botSide() { return Math.random() < .3 && (!this.arms || this.arms.includes('revolver')) ? 'revolver' : 'pistol'; }

    botMod() { const l = MODKEYS.filter(k => !PLAYERS.includes(k) && (!this.arms || this.arms.includes(k))); return l.length && Math.random() < .5 ? any(l) : ''; } // swinging to a roof would confuse how they find their way

    // ---- loot, in battle royale ----
    stow(count, taken) { // crates all over the city, backed up against something where they can be, and facing the open
      const far = (HD?.to || 0) + 2, out = scatter(count > 12 ? this.T.crates : this.T.cratesFew, n => n.ok && n.open > 9 && n.open < 21 && Math.hypot(n.x, n.z) > far && !Z.ladders.some(l => Math.hypot(l.x - n.x, l.z - n.z) < 1.8), taken.slice(), 24, 30);
      return out.map(c => { let yaw = 0, best = -1; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, d = ray(c.x, c.y + .5, c.z, Math.sin(a), 0, Math.cos(a), 6); if (d > best) { best = d; yaw = a; } } return { ...c, yaw, crate: 1, open: false }; });
    }
    gunOf(r) { return tuned(r.gun, r.fit[r.gun]); } // the gun in hand, with what is on it
    belt(r) { return this.storm ? [r.main, r.main2, r.side, 'knife'] : [r.main, r.side, 'knife']; } // what the number keys pick
    place(r, g) { return g === r.main ? 'main' : g === r.main2 ? 'main2' : SIDES.includes(g) ? 'side' : !this.storm || !r.main ? 'main' : !r.main2 ? 'main2' : r.human ? (r.gun === r.main2 ? 'main2' : 'main') : WORTH[r.main] < WORTH[r.main2] ? 'main' : 'main2'; } // where a gun from the ground would go
    wants(r, p) { // can a player pick this up at all?
      return p.crate ? !p.open : p.gun ? (p.gun !== r.main && p.gun !== r.main2 && p.gun !== r.side) || (!!p.fit && p.fit !== r.fit[p.gun]) : p.add ? !parts(r.fit[r.gun]).includes(p.add) : p.mod ? p.mod !== r.mod : p.armor ? r.armor < 100 : p.kit ? r.kits < this.T.kits : true;
    }
    fancies(r, p) { // and would a bot bother? Whatever a teammate who is a player just spilled is theirs first
      if (p.crate) return !p.open && (!r.main || (!r.kits && r.opened < this.T.botCrates)); // bots leave most crates for the players: they look until they have a gun, and for a kit only while they have opened few
      if (p.box && !(p.gun ? !r.main : p.kit && !r.kits)) return false; // and out of a crate they take only a first gun and a first kit. The rest stays there
      if (p.add) return false; // attachments that lie loose are for the players
      if (p.for !== undefined && p.for !== r.id && this.time < p.until && r.team >= 0 && this.robots[p.for].team === r.team) return false;
      if (p.mod) return !r.mod && !PLAYERS.includes(p.mod); if (p.gear) return !r.gear; if (p.armor) return r.armor < (this.storm ? 80 : 60); if (p.power) return !r.pow && p.power !== 'jet' && p.power !== 'sight'; if (!this.storm) return false;
      return p.kit ? r.kits < this.T.kits : !!p.gun && this.wants(r, p) && WORTH[p.gun] > (r[this.place(r, p.gun)] ? WORTH[r[this.place(r, p.gun)]] : 0);
    }
    closest(r, near = 1.8) { // the closest thing this player could take, with a nod to what they are looking at
      let best = null; const c = Math.cos(r.yaw), s = Math.sin(r.yaw), look = list => { for (const p of list) { if (p.wait > 0 || Math.abs(r.y - p.y) >= 1.3 || !this.wants(r, p)) continue; const x = p.x - r.x, z = p.z - r.z, l = Math.hypot(x, z); if (l >= 1.8) continue; const d = this.storm ? l - (-s * x - c * z) / (l || 1) * .5 : l, off = p.add && !suits(r.gun, p.add) ? .7 : 0; if (d + off < near) { near = d + off; best = p; } } }; look(this.items); look(this.crates); return best;
    }
    unlock(r, c) { // open a crate: everything in it lands around the front
      if (c.open) return; c.open = true; r.opened++; this.events.push({ type: 'crate', who: r, c: this.crates.indexOf(c) }); this.spill(r, c, loot().map(q => ({ ...q, box: 1 })), c.yaw, .95); // box: came out of a crate. It stays until somebody takes it
    }
    spill(r, at, list, yaw, out) { // lay things on the floor side by side, never inside a wall
      const fan = Math.min(.85, 5.5 / list.length); list.forEach((q, i) => { let a = yaw + (i - (list.length - 1) / 2) * fan, x = at.x, z = at.z, y = at.y; for (let t = 0; t < 12; t++) { const b = a + (t % 2 ? -1 : 1) * Math.ceil(t / 2) * .5, X = at.x + Math.sin(b) * out, Z_ = at.z + Math.cos(b) * out, f = floorAt(X, Z_, at.y); if (Math.abs(f - at.y) < .5 && fits(X, f, Z_, .2)) { x = X; z = Z_; y = f; break; } } this.items.push({ ...q, x, y, z, wait: 0, loose: 1, for: r?.human ? r.id : undefined, until: this.time + 12 }); });
    }
    bag(r) { // what a robot carries, as things on the ground
      const l = [r.main, r.main2, r.side === 'pistol' && !r.fit.pistol ? '' : r.side].filter(Boolean).map(gun => ({ gun, fit: r.fit[gun] || 0 })); if (r.gear) l.push({ gear: r.gear.id, n: r.gear.n }); if (r.mod) l.push({ mod: r.mod }); if (r.kits) l.push({ kit: 1, n: r.kits }); if (r.armor >= 10) l.push({ armor: 1, n: Math.round(r.armor) }); return l;
    }
    patch(r) { if (!r.alive || !r.kits || r.hp >= 100 || r.kitT > this.time) return false; r.kits--; r.kitT = this.time + this.T.kitWait; r.hp = Math.min(100, r.hp + this.T.packHeal); this.events.push({ type: 'pack', who: r }); return true; }
    fresh(r, main, side, gear, mod, fit) { // a robot straight out of the box
      Object.assign(r, { vx: 0, vy: 0, vz: 0, yaw: Math.atan2(r.x - (L.x0 + L.x1) / 2, r.z), pitch: 0, ground: true, air: 0, wantJump: 0, jumped: false, cr: 0, slideT: 0, slideWait: 0, hp: 100, armor: this.storm ? 0 : this.T.armor, main2: '', kits: 0, opened: 0, kitT: 0, alive: true, out: false, gateT: 0, reloadT: 0, cool: 0, swing: 0, bloom: 0, spun: 0, left: 0, main: main ?? r.main ?? 'rifle', side: side || r.side || 'pistol', slot: 0, hist: [], histT: 0, pow: null, onLadder: null, bomb: 0, mod: mod ?? r.mod ?? '', modT: 0, ghostT: 0, hook: null, dash: null, beam: null, slam: null, camoT: 0 });
      r.fit = {}; if (fit) for (const g of [r.main, r.side]) if (clean(g, fit[g])) r.fit[g] = clean(g, fit[g]); r.mag = {}; for (const k in GUNS) r.mag[k] = tuned(k, r.fit[k]).mag; r.gun = r.main || r.side; r.slot = this.belt(r).indexOf(r.gun); r.gear ||= null; if (gear) r.gear = { id: gear, n: GEAR[gear].uses };
      Object.assign(r.ai, { path: [], k: 0, target: null, think: rnd(0, .3), burst: 0, rest: rnd(.2, 1), ex: 0, ey: 0, side: 1, sideT: 0, dodge: 0, lx: r.x, lz: r.z, stuck: 0, duck: 0, tool: rnd(5, 14) * this.T.botTool });
    }
    drop(count, squad, roomy, taken) { // battle royale: teams start far apart, and each team together, away from the clock
      const homes = scatter(Math.ceil(count / squad), n => roomy(n) && n.y < 4 && Math.hypot(n.x, n.z) > 32, taken, 40, 60), out = []; for (let i = 0; i < count; i++) { const h = homes[Math.floor(i / squad)], mates = out.slice(Math.floor(i / squad) * squad); out.push(i % squad ? scatter(1, n => n.ok && n.open > 9 && Math.abs(n.y - h.y) < .5 && Math.hypot(n.x - h.x, n.z - h.z) < 6, mates, 20)[0] || { ...h } : h); } return out;
    }
    get squads() { return new Set(this.robots.filter(r => r.alive).map(r => r.team < 0 ? -1 - r.id : r.team)).size; } // teams still standing
    get alive() { return this.robots.reduce((n, r) => n + r.alive, 0); }
    get turn() { return this.storm ? this.storm.aim : 1 - Math.max(0, this.next) / this.T.snapGap; } // where the clock hand points, 0 to 1
    foes(a, b) { return a !== b && (a.team < 0 || a.team !== b.team); }
    pickGate() {
      const g = scatter(1, n => n.ok && n.open >= 24, this.gate ? [this.gate] : [{ x: this.robots[0].x, y: 0, z: this.robots[0].z }], 6)[0];
      this.gate = { ...g, open: false, shut: 0, name: (g.y > 5 ? 'on the roof' : g.y > 2 ? 'upstairs' : 'at street level') + (Z.where ? `, ${Z.where(g.x, g.z)}` : '') }; this.events.push({ type: 'gate', gate: this.gate });
    }
    windowFor(n) { const m = this.T.memory; return m === 'all' ? Infinity : m === 'grow' ? (n === 0 ? 30 : n === 1 ? 60 : Infinity) : m; }
    // a slow bubble keeps its size for a moment, then shrinks to nothing. On the ground it sinks as it shrinks, so the last of it is at your feet
    bubble(x, y, z, air, who) { const b = { x, y, z, base: y, r: 0, t: 0, age: 0, air, who }; b.t = this.T.slowTime; this.swell(b); this.bubbles.push(b); return b; }
    swell(b) { const { slowTime: L, slowFull: F, slowSize: R } = this.T, k = clamp(b.t / (L - F), 0, 1); b.r = R * k; b.y = b.base + (b.air ? 1 : k); }
    caught(r) { // is any part of this robot inside one? From the soles to the top of the head
      const h = height(r); for (const b of this.bubbles) if (Math.max(0, Math.hypot(r.x - b.x, r.z - b.z) - .3) ** 2 + (clamp(b.y, r.y, r.y + h) - b.y) ** 2 < b.r * b.r) return true; return false;
    }
    slowAt(x, y, z) { for (const b of this.bubbles) if ((x - b.x) ** 2 + (y - b.y) ** 2 + (z - b.z) ** 2 < b.r * b.r) return true; return false; }

    step(dt) {
      this.time += dt;
      for (const r of this.robots) {
        if (!r.alive) { if (this.lives && !this.over && (r.deadT -= dt) <= 0) this.respawn(r); continue; }
        const d = this.upkeep(r, dt); if (r.away) { this.net?.follow(r, dt); continue; } if (r.human) this.drive(r, d); else this.think(r, d);
      }
      if (this.storm) this.weather(dt); this.fly(dt); this.tools(dt); this.clock(dt); this.pickups(dt); if (this.gate) this.leave(dt); this.rules(dt);
    }
    weather(dt) { // the storm moves on, and its ghosts fire
      const S = this.storm; S.tick(dt, this.time, e => this.events.push(e)); S.listen(this.shots, this.robots); S.feel(dt, this.robots); this.haunt(dt);
      for (const r of this.robots) if (r.alive && r.inStorm !== r.wasIn) { r.wasIn = r.inStorm; this.events.push({ type: 'stormIn', who: r, on: r.inStorm }); }
    }
    haunt(dt) { this.storm.haunt(dt, this.robots, [this.robots[this.watch] || this.me, ...(this.net?.eyes || [])].filter(Boolean), this.T.echoSpeed); }
    upkeep(r, dt) { // what goes on inside every robot, whoever is driving
        const slow = r.slow = this.caught(r), d = slow ? dt * .4 : dt; // robots in a slow bubble live at 40% speed
        if (r.hp < 100 && this.time - r.hurtT > this.T.mendWait) r.hp = Math.min(100, r.hp + this.T.mend * dt);
        r.cool -= d; r.bloom = Math.max(0, r.bloom - d * 3); r.swing = Math.max(0, r.swing - d * 3.2); r.modT = Math.max(0, r.modT - d); r.ghostT = r.mod === 'ghost' ? Math.max(0, r.ghostT - dt) : 0; if (r.camoT > 0 && ((r.camoT -= dt) <= 0 || r.mod !== 'camo')) this.show(r); if (r.beam) this.mending(r, dt); if (r.pow && (r.pow.t -= dt) <= 0) { this.events.push({ type: 'powerOff', who: r, power: r.pow.id }); r.pow = null; }
        if (r.reloadT > 0 && (r.reloadT -= d) <= 0) r.mag[r.gun] = this.gunOf(r).mag;
        if ((r.histT -= dt) <= 0) { r.histT = .1; r.hist.push([r.x, r.y, r.z, r.yaw, r.pitch, r.cr, r.vx, r.vz]); if (r.hist.length > 100) r.hist.shift(); }
        return d;
    }
    rules(dt) {
      if (this.over) return; const mode = this.T.mode, end = o => { this.over = true; this.events.push({ type: 'end', ...o }); };
      if (mode === 'team') { const w = this.score.findIndex(s => s >= this.T.teamGoal); if (w >= 0 || this.time >= this.T.teamTime) { const s = this.score; end({ side: w >= 0 ? w : s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1 }); } }
      else if (mode === 'ffa') { const top = this.robots.reduce((a, b) => b.kills > a.kills ? b : a); if (top.kills >= this.T.ffaGoal || this.time >= this.T.teamTime) end({ winner: top }); }
      else if (mode === 'stand') {
        const me = this.robots[0]; if (!me.alive) return end({ winner: null });
        if (this.alive > 1) return; if (this.wave && !this.resting) { this.resting = true; this.waveT = 6; me.hp = 100; me.armor = Math.min(100, me.armor + 50); this.events.push({ type: 'cleared', wave: this.wave }); }
        if ((this.waveT -= dt) <= 0) { this.wave++; this.resting = false; const n = Math.min(this.robots.length - 1, 2 + this.wave * 2), near = [{ x: me.x, y: me.y, z: me.z }]; this.T.botK = Math.min(.6, .24 + this.wave * .035);
          for (let i = 1; i <= n; i++) { const r = this.robots[i]; Object.assign(r, scatter(1, q => q.ok && q.open > 10 && (!Z.big || Math.hypot(q.x - me.x, q.z - me.z) < 48), near, 12)[0]); this.fresh(r, this.wave < 2 && !this.arms ? any(['rifle', 'smg', 'pistol']) : this.botGun(), 'pistol', any(GEARS)); r.armor = Math.min(100, this.wave * 12); r.ai.lost = { x: me.x, y: me.y, z: me.z }; near.push(r); } this.events.push({ type: 'wave', wave: this.wave, n }); }
      } else if (mode === 'royale') { if (this.squads > 1) return; const w = this.robots.find(r => r.alive) || this.robots.reduce((a, b) => (b.diedAt || 0) > (a.diedAt || 0) ? b : a); end({ winner: w, team: w.team });
      } else if (this.alive <= 1) end({ winner: this.robots.find(r => r.alive) || null });
    }
    respawn(r) {
      const bad = this.robots.filter(o => o.alive && this.foes(o, r)).map(o => ({ x: o.x, y: o.y, z: o.z })), p = scatter(1, n => n.ok && n.open > 14, bad, 24)[0];
      Object.assign(r, p); this.fresh(r, r.human ? r.kit?.main ?? r.main : this.botGun(), r.human ? r.kit?.side : null, r.human ? r.kit?.gear || 'grenade' : any(['grenade', 'grenade', ...GEARS]), r.human ? r.kit?.mod : undefined, r.human ? r.kit?.fit ?? r.fit : null); r.ep = (r.ep || 0) + 1; this.events.push({ type: 'back', who: r, ep: r.ep });
    }

    // ---- things on the ground. Bots help themselves; the player presses a key ----
    pickups(dt) {
      const far = (r, p) => Math.abs(r.y - p.y) < 1.3 ? Math.hypot(r.x - p.x, r.z - p.z) : 99;
      for (const p of this.packs) { if (p.wait > 0) { p.wait -= dt; continue; } for (const r of this.robots) if (r.alive && r.hp < 100 && far(r, p) < 1.1) { r.hp = Math.min(100, r.hp + this.T.packHeal); p.wait = this.T.packWait; this.events.push({ type: 'pack', who: r }); break; } }
      if (this.cores.length) this.cores = this.cores.filter(c => { for (const r of this.robots) if (r.alive && far(r, c) < 1.1) { r.cores++; this.events.push({ type: 'core', who: r }); return false; } return true; });
      const me = this.me; if (me) me.offer = null;
      for (const p of this.items) {
        if (p.pull) this.glide(p, dt); if (p.ttl && (p.ttl -= dt) <= 0) { p.gone = true; continue; } if (p.wait > 0) { p.wait -= dt; continue; }
        for (const r of this.robots) if (!r.human && r.alive && far(r, p) < 1.2 && this.fancies(r, p)) { this.take(r, p); break; }
      }
      for (const c of this.crates) if (!c.open) for (const r of this.robots) if (!r.human && r.alive && far(r, c) < 1.6 && this.fancies(r, c)) { this.unlock(r, c); break; }
      if (me?.alive) me.offer = this.closest(me);
      if (this.input.act && me?.offer) { this.take(me, me.offer); me.offer = null; } this.input.act = false; if (this.items.some(p => p.gone)) this.items = this.items.filter(p => !p.gone);
    }
    take(r, p) {
      if (p.crate) return this.unlock(r, p); const used = t => { if (p.ttl || p.loose) p.gone = true; else { p.wait = t; if (p.home) { [p.x, p.y, p.z] = p.home; p.home = null; } } }; p.pull = null;
      if (p.gear) { const old = r.gear, id = p.gear; r.gear = { id, n: p.n || GEAR[id].uses }; this.events.push({ type: 'gear', who: r, gear: id }); if (old) { p.gear = old.id; p.n = old.n; p.wait = .3; } else { p.gear = any(GEARS); p.n = 0; used(22); } }
      else if (p.mod) { const old = r.mod; r.mod = p.mod; this.letGo(r); this.events.push({ type: 'mod', who: r, mod: r.mod }); if (old) { p.mod = old; p.wait = .3; } else used(30); } // the recharge carries over, so swapping back and forth gains nothing
      else if (p.add) { // snaps onto the gun in hand
        if (!suits(r.gun, p.add)) { this.events.push({ type: 'nofit', who: r, add: p.add }); return; } const old = parts(r.fit[r.gun])[ADDONS[p.add].at], add = p.add; r.fit[r.gun] = withPart(r.fit[r.gun], add); r.mag[r.gun] = Math.min(r.mag[r.gun], this.gunOf(r).mag); this.events.push({ type: 'add', who: r, gun: r.gun, add }); if (old) { p.add = old; p.wait = .3; } else used(30); }
      else if (p.armor) { r.armor = Math.min(100, r.armor + (p.n || 50)); used(25); this.events.push({ type: 'armor', who: r }); }
      else if (p.kit) { const n = Math.min(p.n || 1, this.T.kits - r.kits); r.kits += n; p.n = (p.n || 1) - n; if (p.n <= 0) p.gone = true; this.events.push({ type: 'kit', who: r, n }); }
      else if (p.power) { r.pow = { id: p.power, t: POWER[p.power].time, of: POWER[p.power].time }; if (!p.ttl) p.power = any(POWERS); used(30); this.events.push({ type: 'power', who: r, power: r.pow.id }); }
      else { const at = this.place(r, p.gun), old = r[at], g = p.gun, fit = p.fit || 0, was = old && r.fit[old] || 0; r[at] = g; delete r.fit[old]; if (fit) r.fit[g] = fit; if (old && !(this.storm && old === 'pistol' && !was)) { p.gun = old; p.fit = was; p.wait = .3; } else { p.gun = old || any(MAINS); p.fit = 0; used(22); } r.gun = g; r.slot = this.belt(r).indexOf(g); r.mag[g] = tuned(g, fit).mag; r.reloadT = 0; r.cool = .35; r.swapT = 1; this.events.push({ type: 'gun', who: r, gun: g }); }
    }
    leave(dt) {
      const g = this.gate; if (g.open && (this.T.snaps ? this.phase === 'run' : true) && (g.shut += dt) > (this.T.snaps ? this.T.gateLinger : this.T.gateOpen)) { this.events.push({ type: 'gateShut' }); this.pickGate(); return; }
      for (const r of this.robots) { if (!r.alive) continue; const inside = g.open && Math.abs(r.y - g.y) < 1 && Math.hypot(r.x - g.x, r.z - g.z) < this.T.gateSize; r.gateT = inside ? r.gateT + dt : Math.max(0, r.gateT - dt * 2);
        if (r.gateT >= this.T.gateHold) { r.alive = false; r.out = true; this.events.push({ type: 'out', who: r }); if (r.human && !this.over) { this.over = true; this.events.push({ type: 'end', winner: r }); } } }
    }

    // ---- the time snap ----
    ghostsOf(list) { const out = [], last = {}; for (const s of list) { const g = last[s.by]; if (g && s.t - g.t < 1.2 && Math.hypot(s.bx - g.x, s.bz - g.z) < 1.5) { g.t = g.end = s.t; continue; } if (s.seg) continue; out.push(last[s.by] = { by: s.by, t: s.t, start: s.t, end: s.t, x: s.bx, y: s.fy, z: s.bz, cr: s.cr, yaw: Math.atan2(-s.dx, -s.dz) }); } return out; }
    clock(dt) {
      this.phaseT += dt; this.next -= dt;
      if (!this.T.snaps) { if (this.next <= 0) { this.next = this.T.snapGap; if (this.gate && !this.gate.open) { this.gate.open = true; this.gate.shut = 0; this.events.push({ type: 'gateOpen' }); } } return; }
      if (this.phase === 'run' && this.next <= 0) { this.reach = this.windowFor(this.snaps); this.rewind(this.time - this.reach); }
      else if (this.phase === 'rewind' && this.phaseT >= this.T.rewind) { // and now they all leave the gun again, in order, squeezed into a few seconds
        const n = this.back.length, t0 = n ? this.back[0].t : 0, span = n ? Math.max(.01, this.back[n - 1].t - t0) : 1, spread = Math.min(6, 2 + n * .003);
        this.squeeze = t => (t - t0) / span * spread; this.echo = this.back.map(s => ({ s, d: -this.squeeze(s.t) * this.T.echoSpeed, len: 1 })); this.back = []; this.snaps++; this.phase = 'replay'; this.phaseT = 0; this.next = this.T.snapGap; this.events.push({ type: 'snap', count: n });
      } else if (this.phase === 'replay' && !this.echo.length) { this.phase = 'run'; this.phaseT = 0; this.ghosts = []; this.events.push({ type: 'calm' }); }
    }
    rewind(since) { // every remembered bullet starts flying backwards to the gun it came from
        this.back = this.shots.filter(s => s.t >= since); this.phase = 'rewind'; this.phaseT = 0; if (this.gate) { this.gate.open = true; this.gate.shut = 0; } this.ghosts = this.ghostsOf(this.back);
        for (const r of this.robots) if (r.alive && !r.human && Math.random() < this.T.botDodge && !(this.gate && r.cores >= r.ai.greed)) this.dodge(r); this.events.push({ type: 'rewind', count: this.back.length, reach: this.reach, since });
    }
    // A small snap in one place. Only the old bullets that crossed this spot come back, and the dome is a hard wall for the past:
    // they appear where they came into it and are gone where they leave. Nothing old can touch anything outside.
    localSnap(x, y, z, r, who) {
      const dome = { x, y, z, r, who, t: 0, rewind: .7, phase: 'rewind', echo: [] }, hits = []; let lobs = 12; // following bombs is slow work, so only the latest few
      for (let i = this.shots.length - 1; i >= 0 && hits.length < 170; i--) { const s = this.shots[i]; if (this.time - s.t <= .8) continue;
        if (s.arc) { if (lobs > 0 && Math.hypot(s.x - x, s.y - y, s.z - z) < r + 26) { lobs--; const g = this.lobInto(s, dome); if (g) hits.push({ s, in: 0, out: 0, g }); } continue; }
        const mid = (x - s.x) * s.dx + (y - s.y) * s.dy + (z - s.z) * s.dz, t = clamp(mid, 0, s.len), near = (s.x + s.dx * t - x) ** 2 + (s.y + s.dy * t - y) ** 2 + (s.z + s.dz * t - z) ** 2; if (near >= r * r * .7) continue;
        const off = (s.x + s.dx * mid - x) ** 2 + (s.y + s.dy * mid - y) ** 2 + (s.z + s.dz * mid - z) ** 2, half = Math.sqrt(Math.max(0, r * r - off)); hits.push({ s, in: Math.max(0, mid - half), out: mid + half }); }
      hits.reverse(); const n = hits.length, t0 = n ? hits[0].s.t : 0, span = n ? Math.max(.01, hits[n - 1].s.t - t0) : 1, spread = Math.min(1.8, .5 + n * .01), squeeze = t => (t - t0) / span * spread;
      this.bursts.push(Object.assign(dome, { back: hits, squeeze, ghosts: this.ghostsOf(hits.map(h => h.s)).filter(g => Math.hypot(g.x - x, g.y + .9 - y, g.z - z) < r - .6) })); this.events.push({ type: 'burst', x, y, z, r, who, count: n });
    }
    lobInto(s, dome) { // follow an old lobbed bomb along its path until it is inside the dome
      const g = this.bomb(s, true, dome.who); g.dome = dome; for (let i = 0; i < 156; i++) { if (Math.hypot(g.x - dome.x, g.y - dome.y, g.z - dome.z) < dome.r - .1) return g; if (g.hit && g.t - g.hit > .75) return null; this.roll(g, 1 / 60, true); } return null;
    }

    // ---- bullets in flight, new and old ----
    fly(dt) {
      const turn = this.turn;
      const run = (list, isEcho, owner, dome) => {
        const add = []; let w = 0;
        for (const b of list) {
          const s = b.s, g = tuned(s.gun, s.fit), was = b.d; let v = isEcho ? this.T.echoSpeed : pace(g, this.by(s));
          if (b.done) { if ((b.done -= dt) > 0) list[w++] = b; continue; } // it already landed, and only stays a moment so the eye can see it arrive
          const kind = !isEcho && this.by(s).human && !g.boom ? this.T.kindness : 0, land = () => { if (!isEcho && was <= 0 && !g.boom) { b.done = .034; b.d = b.len = Math.max(.01, a + best); list[w++] = b; } };
          if (was > 0 && this.bubbles.length && this.slowAt(s.x + s.dx * was, s.y + s.dy * was, s.z + s.dz * was)) v = Math.min(v, 60) * .07;
          b.d += v * dt; if (b.d <= 0) { list[w++] = b; continue; }
          const i0 = b.in || 0; if (b.d <= i0) { list[w++] = b; continue; }
          if (isEcho && was <= i0) { this.events.push({ type: 'echoShot', s }); if (s.arc) { b.g ? this.thrown.push(b.g) : this.lob(s, true, owner, dome); continue; } const out = Math.min(s.far, b.out ?? s.far); b.len = i0 + ray(s.x + s.dx * i0, s.y + s.dy * i0, s.z + s.dz * i0, s.dx, s.dy, s.dz, out - i0); b.rim = b.out < s.far && b.len >= b.out - 1e-6; } // old bullets meet the world as it is now
          const a = Math.max(i0, was), end = Math.min(b.d, b.len), ox = s.x + s.dx * a, oy = s.y + s.dy * a, oz = s.z + s.dz * a; let best = end - a, who = null, hand = false;
          if (HD && oy < 3 && ox * ox + oz * oz < 260) { const t = rayHand(turn, ox, oy, oz, s.dx, s.dy, s.dz); if (t >= 0 && t <= best) { best = t; hand = true; } }
          for (const r of this.robots) {
            if (!r.alive || (!isEcho && r.id === s.by && !s.seg)) continue; // old bullets, and bounced ones, can hit the robot that fired them
            if (r.team >= 0 && r.team === (owner || this.by(s)).team && r.id !== s.by && !(isEcho && this.storm)) continue; // no hurting your own team, except with old bullets in battle royale
            const t = hitRobot(r, ox, oy, oz, s.dx, s.dy, s.dz, kind); if (t >= 0 && t <= best) { best = t; who = r; }
          }
          const p = { x: ox + s.dx * best, y: oy + s.dy * best, z: oz + s.dz * best, echo: isEcho };
          if (who || hand || b.d >= b.len) {
            if (b.rim && !who && !hand) { this.events.push({ type: 'rim', ...p }); continue; } // the past stops at the edge of the dome
            if (g.boom) { this.explode(p.x - s.dx * .15, p.y - s.dy * .15, p.z - s.dz * .15, g.boom, g.blast * (this.by(s).human ? 1 : .55), s, isEcho, owner, dome); continue; }
            if (who) { const head = p.y > who.y + height(who) * .74; if (!b.claim) this.hurt(who, (isEcho ? g.old : g.hurt * (this.by(s).human ? this.T.liveK : this.T.botK)) * (head ? 1.45 : 1), s, isEcho, owner, head); this.events.push({ type: 'spark', ...p, robot: true }); land(); continue; }
            const air = !hand && b.len >= s.far, h = hand || air ? null : trace(ox, oy, oz, s.dx, s.dy, s.dz, end - a + .4); this.events.push({ type: 'spark', ...p, air, axis: h?.axis, dx: s.dx, dy: s.dy, dz: s.dz, box: h?.box });
            if (h?.box?.cover) this.dent(h.box.cover, isEcho ? g.old * (dome === this.storm && dome ? .1 : .4) : g.hurt * (this.by(s).human ? 1 : .5), p); else if (h?.box?.max) this.wallHurt(h.box, (isEcho ? g.old * (dome === this.storm && dome ? .1 : .4) : g.hurt * (this.by(s).human ? 1 : .3)) * (g.wall || 1), p, s.by);
            if (g.bounce && !isEcho && !air && s.bounce > 0 && h) { const q = { ...s, t: this.time, bounce: s.bounce - 1, seg: true, x: p.x, y: p.y, z: p.z }; q['d' + h.axis] *= -1; q.x += q.dx * .05; q.y += q.dy * .05; q.z += q.dz * .05; q.len = ray(q.x, q.y, q.z, q.dx, q.dy, q.dz, q.far); this.shots.push(q); add.push({ s: q, d: 0, len: q.len, claim: b.claim }); this.events.push({ type: 'ping', x: p.x, z: p.z }); } land();
          } else list[w++] = b;
        }
        list.length = w; for (const q of add) list.push(q);
      };
      run(this.live, false); run(this.echo, true); if (this.storm) run(this.storm.echo, true, null, this.storm);
      for (const u of this.bursts) { u.t += dt; if (u.phase === 'rewind' && u.t >= u.rewind) { u.phase = 'replay'; u.t = 0; u.echo = u.back.map(h => ({ ...h, d: h.in - u.squeeze(h.s.t) * this.T.echoSpeed, len: h.in + 1 })); u.back = []; this.events.push({ type: 'burstGo', x: u.x, y: u.y, z: u.z }); } if (u.phase === 'replay') run(u.echo, true, u.who, u); }
      this.bursts = this.bursts.filter(u => u.phase === 'rewind' || u.echo.length || u.t < .8 || this.thrown.some(g => g.dome === u));
      for (const f of this.fuses.splice(0)) (f.t -= dt) > 0 ? this.fuses.push(f) : this.explode(f.x, f.y, f.z, f.r, f.dmg, { by: f.by, t: this.time, gun: 'car' }, false, null);
    }
    bomb(s, old, owner) { const g = GUNS[s.gun]; return { kind: 'bomb', s, old, owner, who: this.by(s), x: s.x, y: s.y, z: s.z, vx: s.dx * g.speed, vy: s.dy * g.speed + 3, vz: s.dz * g.speed, t: 0, hit: 0 }; }
    lob(s, old, owner, dome) { const g = this.bomb(s, old, owner); if (dome) g.dome = dome; this.thrown.push(g); }
    holds(dome, x, y, z) { return !dome || (dome === this.storm ? dome.has(x, z) : (x - dome.x) ** 2 + (y - dome.y) ** 2 + (z - dome.z) ** 2 < dome.r ** 2); } // is this spot inside the dome, or the storm

    // ---- breaking things ----
    wallHurt(b, amount, p, by) {
      if (!b.max || b.hp <= 0 || (b.kind === 'era' && b.y1 <= b.ruin)) return; const was = b.hp; b.hp -= amount;
      if (b.hp > 0) { if (was > b.max * .5 && b.hp <= b.max * .5) this.events.push({ type: 'crack', b }); return; }
      b.hp = 0; this.wrecked++; this.events.push({ type: 'break', b, p, y0: b.y0, y1: b.y1 });
      if (b.kind === 'era') { b.y1 = b.ruin; b.hp = b.max; this.eraOn = this.eraOn.filter(e => e.b !== b); return; }
      if (b.bomb) { this.fuses.push({ t: rnd(.1, .3), x: (b.x0 + b.x1) / 2, y: b.y0 + .7, z: (b.z0 + b.z1) / 2, r: b.kind === 'pump' ? 6.4 : 5, dmg: 100, by }); if (b.kind === 'car') { b.y1 = b.y0 + .55; if (b.cab) b.cab.y0 = b.cab.y1 = -99; return; } } b.y0 = b.y1 = -99; if (b.lid) b.lid.y0 = b.lid.y1 = -99;
    }
    mend(b) { // put a broken piece back, unless somebody is standing in it
      if (this.robots.some(r => r.alive && r.x > b.x0 - .5 && r.x < b.x1 + .5 && r.z > b.z0 - .5 && r.z < b.z1 + .5 && r.y < b.home[1] && r.y + TALL > b.home[0])) return false;
      b.hp = b.max; [b.y0, b.y1] = b.home; for (const q of [b.cab, b.lid]) if (q) [q.y0, q.y1] = q.home; this.events.push({ type: 'mend', b }); return true;
    }
    explode(x, y, z, r, dmg, s, isEcho, owner, dome) { // dome: an old blast that has to stay inside its bubble
      const held = (a, b, c) => this.holds(dome, a, b, c);
      this.events.push({ type: 'boom', x, y, z, r: dome && dome !== this.storm ? clamp(dome.r - Math.hypot(x - dome.x, y - dome.y, z - dome.z), .8, r) : r, echo: isEcho }); const by = owner || this.by(s);
      for (const o of this.robots) {
        if (!o.alive) continue; const dx = o.x - x, dy = o.y + height(o) * .5 - y, dz = o.z - z, d = Math.hypot(dx, dy, dz) || .01, k = 1 - Math.max(0, d - .5) / r; if (k <= 0 || !held(o.x, o.y + height(o) * .5, o.z)) continue;
        const open = ray(x, y, z, dx / d, dy / d, dz / d, d) > d - .5, f = k * (open ? 1 : .3), mine = o.id === s.by; o.vx += dx / d * f * 11; o.vz += dz / d * f * 11; o.vy = Math.max(o.vy, 2) + f * (mine ? 8 : 5); o.ground = false; o.air = 1; o.hop = 0; o.slideT = 0; if (o.away) this.shoves.push([o.id, dx / d * f * 11, dz / d * f * 11, f * (mine ? 8 : 5)]); // everybody gets thrown
        if (o.team >= 0 && o.team === by.team && !mine && !(isEcho && this.storm)) continue; this.hurt(o, dmg * f * (mine && !isEcho ? .45 : 1), s, isEcho, owner, false, 'boom');
      }
      for (const c of this.covers.slice()) { const d = Math.min(...c.boxes.map(b => gapTo(b, x, y, z))); if (d < r && held(c.x, c.y + .6, c.z)) this.dent(c, dmg * 2.6 * (1 - d / r)); }
      for (const b of Z.breaks) { if (b.hp <= 0 || x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue; const d = gapTo(b, x, y, z); if (d < r && held((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)) this.wallHurt(b, dmg * 2.1 * (1 - d / r), { x, y, z, boom: true }, s.by); }
    }

    // ---- pop-up cover ----
    spot(r, x = r.x, y = r.y, z = r.z, yaw = r.yaw) { // where a cover would stand, right in front. Nothing when there is no room for most of it
      const m = MODS.cover, N = 12, c = Math.cos(yaw), s = Math.sin(yaw), px = x - s * 1.15, pz = z - c * 1.15, base = floorAt(px, pz, y), l = []; if (y - base > 1.3 || (HD && Math.hypot(px, pz) < HD.to + 1)) return null;
      for (const o of this.robots) if (o.alive && o !== r) { const a = o.x - px, b = o.z - pz; if (Math.abs(a * c - b * s) < m.wide / 2 + RAD && Math.abs(a * s + b * c) < RAD + .15 && o.y < base + m.high && o.y + height(o) > base) return null; }
      const side = d => { for (let i = 0; i < N / 2; i++) { const u = d * (i + .5) * m.wide / N, a = px + c * u, b = pz - s * u, f = floorAt(a, b, base); if (Math.abs(f - base) > .5 || Z.near(a, b).some(q => !q.cover && q.y1 > f + .02 && q.y0 < base + m.high && a > q.x0 - .1 && a < q.x1 + .1 && b > q.z0 - .1 && b < q.z1 + .1 && q.y1 > base + STEP)) break; l.push([a, b, Math.min(f, base)].map(v => Math.round(v * 1000) / 1000)); } }; side(-1); side(1);
      return l.length < 8 ? null : { x: px, y: base, z: pz, yaw, l };
    }
    build(r, q, n = ++this.coverN) { // one at a time: a new one takes away your last
      for (const c of this.covers.filter(c => c.who === r)) this.fold(c); const c = { n, who: r, x: q.x, y: q.y, z: q.z, yaw: q.yaw, l: q.l, hp: MODS.cover.hp, t: MODS.cover.time, age: 0 };
      c.boxes = q.l.map(([x, z, y]) => ({ x0: x - .1, x1: x + .1, z0: z - .1, z1: z + .1, y0: y, y1: q.y + MODS.cover.high, kind: 'cover', cover: c })); c.boxes.forEach(plant); this.covers.push(c);
      for (const o of this.robots) if (!o.human && o.ai.path.some(p => Math.hypot(p[0] - c.x, p[1] - c.z) < 1.6)) o.ai.path = []; this.events.push({ type: 'cover', who: r, n, x: q.x, y: q.y, z: q.z, yaw: q.yaw, l: q.l }); return c;
    }
    fold(c, broke = false) { if (!this.covers.includes(c)) return; this.covers = this.covers.filter(q => q !== c); c.boxes.forEach(uproot); this.events.push({ type: 'uncover', n: c.n, c, broke, x: c.x, y: c.y, z: c.z, yaw: c.yaw }); }
    dent(c, amount) { if (c.hp <= 0) return; c.hp -= amount; if (c.hp <= 0) this.fold(c, true); }
    aging(dt) { for (const c of this.covers.slice()) { c.age += dt; if ((c.t -= dt) <= 0) this.fold(c); } }

    hurt(r, amount, s, isEcho, owner, head, how) {
      if (this.over) return; const by = owner || this.by(s), age = this.time - s.t; if (r.pow?.id === 'shell') amount *= .12;
      if (r.armor > 0) { const soak = Math.min(r.armor, amount * .65); r.armor -= soak; amount -= soak; if (r.armor < .5) { r.armor = 0; this.events.push({ type: 'armorBreak', who: r }); } } r.hp -= amount; r.hurtT = this.time;
      this.events.push({ type: 'hit', who: r, by, echo: isEcho, s, head, amount }); if (!isEcho && !r.human && !r.ai.target) r.ai.look = Math.atan2(-(by.x - r.x), -(by.z - r.z)); if (!r.human && Math.random() < .3) r.ai.duck = rnd(.4, 1);
      if (r.hp > 0) return; r.hp = 0; r.alive = false; r.hook = r.dash = r.beam = r.slam = null; r.camoT = 0; r.deaths++; r.deadT = this.T.respawn; r.diedAt = this.time; if (this.storm && (r.team < 0 || !this.robots.some(o => o.alive && o.team === r.team))) { const n = this.squads + 1; for (const o of this.robots) if (o === r || (r.team >= 0 && o.team === r.team)) o.place = n; }
      for (let i = 0; i < r.cores; i++) { const a = i * 2.4, d = r.cores > 1 ? .9 : 0; this.cores.push({ x: r.x + Math.cos(a) * d, z: r.z + Math.sin(a) * d, y: r.y }); } r.lost = r.cores; r.cores = 0;
      if (this.storm) { const y = floorAt(r.x, r.z, r.y); this.spill(null, { x: r.x, y, z: r.z }, this.bag(r), r.yaw + Math.PI, .8); } else if (this.items.length < this.room && r.ground && r.main) this.items.push({ x: r.x, y: r.y, z: r.z, gun: r.main, fit: r.fit[r.main] || 0, wait: 0, ttl: 25 });
      if (by !== r && by.team >= 0 && by.team === r.team) {} else if (by !== r) { by.kills++; if (isEcho) by.echoKills++; if (!by.alive) by.afterKills++; } else if (this.T.mode === 'ffa') r.kills = Math.max(0, r.kills - 1); if (this.teams) this.score[by === r ? 1 - r.team : by.team]++;
      const e = { type: 'die', who: r, by, first: this.by(s), echo: isEcho, ago: s.of?.ago || 0, place: r.place, tool: !!owner, knife: how === 'knife', slam: how === 'slam', boom: how === 'boom', head, gun: s.gun, age, dead: !by.alive && by !== r && !s.of, dir: [s.dx || 0, s.dz || 0] }; r.death = e; this.events.push(e);
    }

    // ---- shooting, stabbing, throwing ----
    muzzle(r) { // the tip of the barrel, which is where every bullet starts. If the barrel pokes through a wall or a robot, the bullet starts just short of it
      const [side, up, tip] = TIPS[r.gun] || [.25, 0, .6], out = tip + (this.gunOf(r).tip || 0), c = Math.cos(r.yaw), s = Math.sin(r.yaw), p = r.pitch || 0, cp = Math.cos(p), sp = Math.sin(p), cr = r.cr || 0, f = .03 + .1 * cr + out * cp - up * sp;
      const ex = r.x, ey = r.y + eye(r), ez = r.z, mx = c * side - s * f, my = 1.29 - .36 * cr + up * cp + out * sp - eye(r), mz = -s * side - c * f, l = Math.hypot(mx, my, mz), x = mx / l, y = my / l, z = mz / l;
      let t = ray(ex, ey, ez, x, y, z, l + .06) - .06; for (const o of this.robots) if (o.alive && o !== r) { const h = hitRobot(o, ex, ey, ez, x, y, z); if (h >= 0 && h < t) t = h; }
      const k = Math.max(0, Math.min(l, t)); return { x: ex + x * k, y: ey + y * k, z: ez + z * k, poke: k < l - .01 };
    }
    fire(r, dx, dy, dz, spread = 0) {
      const g = this.gunOf(r); r.cool = g.gap; r.kick = 1; r.shotT = this.time; r.runLock = .3; this.show(r);
      if (g.melee) { r.swing = 1; r.hand = -(r.hand || 1); let best = null, bs = g.melee; for (const o of this.robots) if (o.alive && this.foes(r, o) && Math.abs(o.y - r.y) < 1.5) { const x = o.x - r.x, z = o.z - r.z, d = Math.hypot(x, z); if (d < bs && (x * dx + z * dz) / (d * Math.hypot(dx, dz) || 1) > .55) { bs = d; best = o; } }
        this.events.push({ type: 'swing', who: r, hit: !!best }); if (best) { const back = Math.cos(wrap(best.yaw - r.yaw)) > .5; this.hurt(best, g.hurt * (r.human ? 1 : .32) * (back && r.human ? 2.6 : 1), { by: r.id, t: this.time, gun: 'knife' }, false, null, back, 'knife'); this.events.push({ type: 'spark', x: best.x, y: best.y + 1.1, z: best.z, robot: true }); }
        else { const h = trace(r.x, r.y + eye(r) - .2, r.z, dx, dy, dz, 1.7); if (h.box?.cover) this.dent(h.box.cover, 45); else if (h.box?.max) this.wallHurt(h.box, 45, { x: r.x + dx * h.t, y: r.y + 1.2, z: r.z + dz * h.t }, r.id); } return; }
      const M = this.muzzle(r); this.noise(r);
      for (let i = 0; i < (g.pellets || 1); i++) {
        const q = () => (Math.random() + Math.random() - 1) * spread; let x = dx + q(), y = dy + q(), z = dz + q(); const m = Math.hypot(x, y, z); x /= m; y /= m; z /= m;
        const s = { t: this.time, by: r.id, gun: r.gun, fit: r.fit[r.gun] || 0, x: M.x, y: M.y, z: M.z, poke: M.poke, bx: r.x, bz: r.z, fy: r.y, cr: r.cr, dx: x, dy: y, dz: z, len: 0, far: g.far, bounce: g.bounce || 0, arc: g.arc }; s.len = g.arc ? Math.min(5, ray(s.x, s.y, s.z, x, y, z, 5)) : ray(s.x, s.y, s.z, x, y, z, g.far); this.shots.push(s); if (g.arc) this.lob(s); else this.live.push({ s, d: 0, len: s.len }); if (!i) this.events.push({ type: 'shot', who: r, s });
      }
      r.bloom = Math.min(1, r.bloom + (g.auto ? .16 : .3)); if (--r.mag[r.gun] <= 0) this.reload(r);
    }
    noise(r) { // bots have ears: a shot close by makes the ones who aren't fighting look that way
      const far = this.gunOf(r).quiet ? this.T.botEarQuiet : this.T.botEar; for (const o of this.robots) { const a = o.ai; if (o.human || !o.alive || a.target || a.flee || a.dodge > 0 || (a.earT || 0) > this.time || !this.foes(o, r) || Math.hypot(r.x - o.x, r.y - o.y, r.z - o.z) > far) continue; a.earT = this.time + rnd(2, 4); a.look = Math.atan2(o.x - r.x, o.z - r.z); a.think = Math.max(a.think, .15); }
    }
    reload(r) { const g = this.gunOf(r); if (r.reloadT > 0 || g.melee || r.mag[r.gun] >= g.mag) return; r.reloadT = g.reload; r.left = 0; this.events.push({ type: 'reload', who: r, gun: r.gun }); }
    switchTo(r, slot) { const g = this.belt(r)[slot]; if (!g || g === r.gun) return; r.slot = slot; r.gun = g; r.reloadT = 0; r.left = 0; r.spun = 0; if (r.mag[g] <= 0) this.reload(r); r.cool = Math.max(r.cool, .28); this.events.push({ type: 'switch', who: r }); }
    nextGun(r, d) { const l = this.belt(r), at = Math.max(0, l.indexOf(r.gun)); for (let i = 1; i <= l.length; i++) { const k = (at + d * i + l.length * 2) % l.length; if (l[k]) return k; } return at; } // the next weapon along, for the wheel
    useGear(r, dx, dy, dz) {
      const g = r.gear; if (!g || !r.alive || (r.toolT || 0) > this.time) return false; r.toolT = this.time + .7; const say = (o = {}) => this.events.push({ type: 'use', who: r, gear: g.id, ...o });
      if (GEAR[g.id].thrown) { const v = 15, q = [r.x + dx * .5, r.y + eye(r) - .1, r.z + dz * .5, dx * v + r.vx * .4, dy * v + 3.4, dz * v + r.vz * .4]; this.toss(g.id, r, q); say({ at: q }); }
      else if (g.id === 'recall') { const h = r.hist[Math.max(0, r.hist.length - 40)]; if (!h) return false; const a = [r.x, r.y, r.z]; this.letGo(r); [r.x, r.y, r.z] = h; r.vx = r.vy = r.vz = 0; r.slideT = 0; r.hp = Math.min(100, r.hp + 15); r.ai.path = []; r.ep = (r.ep || 0) + 1; say({ from: a, to: [r.x, r.y, r.z], ep: r.ep }); }
      else if (g.id === 'echo') { if (r.hist.length < 15) return false; const h = r.hist.slice(); this.decoy(r, h); say({ h }); }
      else if (g.id === 'trigger') { this.localSnap(r.x, r.y + 1, r.z, 15, r); say(); }
      else if (g.id === 'era') { let n = 0; for (const b of Z.breaks) { if (Math.hypot((b.x0 + b.x1) / 2 - r.x, (b.z0 + b.z1) / 2 - r.z) > 16) continue; if (b.kind === 'era') { b.y1 = b.whole; b.hp = b.max; n++; const o = this.eraOn.find(e => e.b === b); if (o) o.t = 20; else this.eraOn.push({ b, t: 20 }); } else if (b.hp < b.max && this.mend(b)) n++; } if (!n) { this.events.push({ type: 'nope', who: r }); return false; } say({ n }); }
      this.show(r); if (--g.n <= 0) r.gear = null; return true;
    }

    // ---- body attachments ----
    useMod(r, aim, wx = 0, wz = 0) { // aim: which way the barrel points. wx, wz: which way the robot wants to go
      const m = MODS[r.mod], no = why => { this.events.push({ type: 'nouse', who: r, why }); return false; }; if (!m || !r.alive || r.modT > 0) return false;
      if (r.mod === 'ghost') { r.ghostT = m.time; this.events.push({ type: 'ghost', who: r }); }
      else if (r.mod === 'dash') { if (r.onLadder) return false; let l = Math.hypot(wx, wz); if (l < .1) { wx = -Math.sin(r.yaw); wz = -Math.cos(r.yaw); l = 1; } r.dash = { x: wx / l, z: wz / l, t: m.time }; r.slideT = 0; this.events.push({ type: 'dash', who: r, x: wx / l, z: wz / l }); }
      else if (r.mod === 'cover') { const q = this.spot(r); if (!q || r.onLadder) return no('room'); this.build(r, q); }
      else if (r.mod === 'beam') { const q = this.patient(r, aim); if (!q) return no('well'); this.beam(r, q); }
      else if (r.mod === 'slam') { if (r.ground || r.onLadder || r.y - floorAt(r.x, r.z, r.y) < .5) return no('ground'); r.slam = { y: r.y, t: 0 }; r.slideT = 0; this.events.push({ type: 'dive', who: r }); }
      else if (r.mod === 'magnet') { const l = this.loose(r); if (!l.length) return no('loot'); this.pull(r, l); }
      else if (r.mod === 'camo') { r.camoT = m.time; this.events.push({ type: 'camo', who: r }); }
      else { const h = this.anchor(r, aim, m.far); if (!h) { this.events.push({ type: 'nohook', who: r }); return false; } r.hook = { ...h, t: 0, best: 1e9, stall: 0 }; r.ground = false; r.dash = r.onLadder = null; this.events.push({ type: 'hook', who: r, x: h.at[0], y: h.at[1], z: h.at[2] }); }
      r.modT = m.wait; return true;
    }
    anchor(r, [dx, dy, dz], far) { // what the cable would grab, and where that puts your feet. at: where it bites
      const M = this.muzzle(r), h = trace(M.x, M.y, M.z, dx, dy, dz, far); if (!h.axis || h.t < 2.5) return null; const x = M.x + dx * h.t, y = M.y + dy * h.t, z = M.z + dz * h.t, at = [x, y, z];
      if (h.axis === 'y') return { at, x, y: dy < 0 ? y : Math.max(0, y - TALL - .1), z };
      const ox = h.axis === 'x' ? -Math.sign(dx) : 0, oz = h.axis === 'z' ? -Math.sign(dz) : 0, ix = x - ox * .6, iz = z - oz * .6, top = floorAt(ix, iz, y + 1.7); if (top > y - .1 && fits(ix, top, iz, RAD)) return { at, x: ix, y: top + .05, z: iz }; // close to the top edge: all the way up
      return { at, x: x + ox * (RAD + .06), y: Math.max(0, y - 1), z: z + oz * (RAD + .06), wall: true };
    }
    // repair beam
    patient(r, aim) { // the hurt teammate closest to where you aim, or you
      const m = MODS.beam, d = aim || [-Math.sin(r.yaw), 0, -Math.cos(r.yaw)]; let best = null, bs = .8; if (r.team >= 0) for (const o of this.robots) { if (o === r || !o.alive || o.team !== r.team || o.hp >= 100) continue; const x = o.x - r.x, y = o.y + height(o) * .6 - r.y - eye(r), z = o.z - r.z, l = Math.hypot(x, y, z) || 1, f = (x * d[0] + y * d[1] + z * d[2]) / l; if (l < m.far && f > bs && this.sees(r, o)) { bs = f; best = o; } } return best || (r.hp < 100 ? r : null);
    }
    beam(r, to) { r.beam = { to, t: MODS.beam.time }; this.events.push({ type: 'beam', who: r, mate: to }); }
    mending(r, dt) {
      const b = r.beam, o = b.to, m = MODS.beam; if (r.mod !== 'beam' || !o.alive || (o !== r && (Math.hypot(o.x - r.x, o.y - r.y, o.z - r.z) > m.far + 2 || !this.sees(r, o)))) { r.beam = null; this.events.push({ type: 'beamOff', who: r }); return; }
      const d = Math.min(dt, b.t); this.heal(o, (o === r ? m.self : m.heal) / m.time * d); if ((b.t -= dt) <= 0) r.beam = null;
    }
    heal(o, n) { o.hp = Math.min(100, o.hp + n); }
    // ground slam. hard: 0 from a small jump to 1 from a roof
    landSlam(r) { if (!r.slam) return; const hard = clamp((r.slam.y - r.y - 1.4) / 5, 0, 1); r.slam = null; this.events.push({ type: 'slam', who: r, hard, x: r.x, y: r.y, z: r.z }); this.crash(r, hard); }
    crash(r, hard) {
      const m = MODS.slam, x = r.x, y = r.y + .5, z = r.z; for (const o of this.robots) { if (!o.alive || !this.foes(r, o) || Math.abs(o.y - r.y) > 2.2) continue; const a = o.x - x, c = o.z - z, d = Math.hypot(a, c); if (d > m.far) continue; const q = [a, o.y + height(o) * .5 - y, c], l = Math.hypot(...q) || 1; if (ray(x, y, z, q[0] / l, q[1] / l, q[2] / l, l) < l - .45) continue;
        const k = m.push * (1 - d / m.far * .4), nx = d ? a / d : 1, nz = d ? c / d : 0; o.vx += nx * k; o.vz += nz * k; o.vy = Math.max(o.vy, 2) + 4; o.ground = false; o.air = 1; o.hop = 0; o.slideT = 0; if (o.away) this.shoves.push([o.id, nx * k, nz * k, 4]);
        this.hurt(o, (m.low + (m.high - m.low) * hard) * (r.human ? 1 : .6), { by: r.id, t: this.time, gun: 'knife', dx: nx, dz: nz }, false, null, false, 'slam'); }
    }
    // magnet hand
    loose(r) { const m = MODS.magnet, y = r.y + eye(r), D = p => Math.hypot(p.x - r.x, p.z - r.z); return this.items.filter(p => { if (p.wait > 0 || p.gone || p.pull) return false; const x = p.x - r.x, h = p.y + .35 - y, z = p.z - r.z, l = Math.hypot(x, h, z) || 1; return l < m.far && Math.hypot(x, z) > 1.5 && ray(r.x, y, r.z, x / l, h / l, z / l, l) > l - .3; }).sort((a, b) => D(a) - D(b)).slice(0, 12); }
    pull(r, list) { // things slide over the ground and come to rest in a ring around your feet
      this.net?.number(); const l = []; list.forEach((p, i) => { let to = [r.x, r.y, r.z]; const a0 = Math.atan2(p.x - r.x, p.z - r.z), out = i < 6 ? .85 : 1.35; for (let t = 0; t < 12; t++) { const a = a0 + (t % 2 ? -1 : 1) * Math.ceil(t / 2) * .5, x = r.x + Math.sin(a) * out, z = r.z + Math.cos(a) * out, f = floorAt(x, z, r.y); if (Math.abs(f - r.y) < .5 && fits(x, f, z, .2) && !l.some(q => Math.hypot(q[4] - x, q[6] - z) < .42)) { to = [x, f, z]; break; } } if (!p.ttl && !p.loose) p.home ||= [p.x, p.y, p.z]; l.push([p.id, p.x, p.y, p.z, ...to]); this.slide(p, [p.x, p.y, p.z], to); }); this.events.push({ type: 'pull', who: r, l });
    }
    slide(p, from, to) { p.pull = { from, to, t: 0, for: Math.max(.25, Math.hypot(...to.map((v, i) => v - from[i])) / MODS.magnet.speed) }; }
    glide(p, dt) { const q = p.pull, k = Math.min(1, (q.t += dt) / q.for), e = k * k * (3 - 2 * k); [p.x, p.y, p.z] = q.from.map((v, i) => v + (q.to[i] - v) * e); if (k >= 1) p.pull = null; }
    // camouflage
    hidden(r) { return r.camoT > 0 && Math.hypot(r.vx, r.vz) < .7 && this.time - r.hurtT > 1; } // almost gone: standing still, and not hit a moment ago
    show(r) { if (!(r.camoT > 0) && r.camoT === 0) return; r.camoT = 0; this.events.push({ type: 'camoOff', who: r }); }

    letGo(r) { r.dash = r.beam = r.slam = null; r.camoT = 0; if (!r.hook) return; r.hook = null; this.events.push({ type: 'unhook', who: r }); }
    reel(r, k, dt) { // the cable pulls. False once it lets go
      const h = r.hook; if (!h) return false; const x = h.x - r.x, y = h.y - r.y, z = h.z - r.z, l = Math.hypot(x, y, z), press = k.jump && !r.jumped; h.t += dt; if (l < h.best - .02) { h.best = l; h.stall = 0; } else h.stall += dt;
      if (l < .7 || h.t > 2 || h.stall > .35 || (press && h.t > .1)) { const near = l < .7; this.letGo(r); if (near) { r.vx *= .2; r.vz *= .2; r.vy = h.wall ? 6.5 : Math.min(2, r.vy); } else if (press) r.vy = Math.max(r.vy, 6); r.jumped = k.jump; r.wantJump = r.hop = 0; r.air = 1; return false; } // against a wall you get a hop, enough to grab a ledge
      const v = Math.min(MODS.grapple.speed, l / dt * .9); r.vx = x / l * v; r.vy = y / l * v; r.vz = z / l * v; if (h.stall > .04) r.vy = Math.max(r.vy, 7); r.slideT = 0; r.onLadder = null; r.jumped = k.jump; r.air = 1; return true;
    }
    // Ghost sight: the old bullets that will fly past this robot. Each one: the shot, from and to in metres along its path, and how soon, from 0 (some day) to 1 (now)
    foresee(r, max = 130) {
      const out = [], S = this.storm, V = this.T.echoSpeed, y = r.y + .9, pass = (s, a, b) => { const t = clamp((r.x - s.x) * s.dx + (y - s.y) * s.dy + (r.z - s.z) * s.dz, a, b); return (s.x + s.dx * t - r.x) ** 2 + (s.y + s.dy * t - y) ** 2 + (s.z + s.dz * t - r.z) ** 2 < 144; };
      const put = (s, a, b, soon) => { if (out.length >= max || s.arc || !pass(s, a, b)) return; b = Math.min(b, a + ray(s.x + s.dx * a, s.y + s.dy * a, s.z + s.dz * a, s.dx, s.dy, s.dz, b - a)); if (b - a > .4 && pass(s, a, b)) out.push({ s, from: a, to: b, soon }); };
      const coming = list => { for (const b of list) { const a = b.in || 0, end = Math.min(b.s.far, b.out ?? b.s.far); if (b.d < end) put(b.s, a, end, clamp(1 - (a - b.d) / V / 3, .15, 1)); } };
      if (S) coming(S.echo); coming(this.echo); for (const u of this.bursts) { coming(u.echo); for (const h of u.back) put(h.s, h.in, h.out, .7); } if (this.phase === 'rewind') for (const s of this.back) put(s, 0, s.far, .6);
      const some = Math.min(max, out.length + 60); if (S) { const B = 8, i0 = Math.floor((r.x - S.L.x0) / B), j0 = Math.floor((r.z - S.L.z0) / B); for (let j = Math.max(0, j0 - 4); j <= Math.min(S.nz - 1, j0 + 4); j++) for (let i = Math.max(0, i0 - 4); i <= Math.min(S.nx - 1, i0 + 4); i++) for (const g of S.bins[j * S.nx + i]) if (out.length < some && S.has(g.x, g.z)) for (const s of g.shots) if (out.length < some && pass(s, 0, s.far)) put(s, 0, S.reach(s, s.far), 0); }
      else if (this.phase === 'run') { const since = this.T.snaps ? this.time - this.windowFor(this.snaps) : -1; for (let i = this.shots.length - 1; i >= 0 && out.length < some && this.shots[i].t >= since; i--) if (this.time - this.shots[i].t > .8) put(this.shots[i], 0, this.shots[i].far, 0); }
      return out;
    }

    toss(kind, who, [x, y, z, vx, vy, vz]) { this.thrown.push({ kind, who, x, y, z, vx, vy, vz, t: 0, hit: 0 }); }
    decoy(r, h) { this.decoys.push({ of: r, h, t: 0, alive: true, decoy: true, id: -1 - r.id, team: r.team, name: r.name, x: h[0][0], y: h[0][1], z: h[0][2], vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, cr: 0, ground: true, gun: r.gun, hp: 100, armor: r.armor }); }
    roll(g, d, quiet) { // one step of something flying and bouncing
      g.t += d; g.vy -= 20 * d; const v = Math.hypot(g.vx, g.vy, g.vz), m = v * d;
        if (m > 1e-5) { const h = trace(g.x, g.y, g.z, g.vx / v, g.vy / v, g.vz / v, m + .12);
          if (h.axis && h.t < m + .1) { const f = Math.max(0, h.t - .1) / v; g.x += g.vx * f; g.y = Math.max(.08, g.y + g.vy * f); g.z += g.vz * f; g.hit = g.hit || g.t; if (v > 3 && !quiet) this.events.push({ type: 'tink', x: g.x, z: g.z }); const n = 'v' + h.axis; for (const a of ['vx', 'vy', 'vz']) g[a] *= a === n ? -.42 : .72; } else { g.x += g.vx * d; g.y += g.vy * d; g.z += g.vz * d; } }
    }
    tools(dt) {
      this.thrown = this.thrown.filter(g => {
        this.roll(g, this.bubbles.length && this.slowAt(g.x, g.y, g.z) ? dt * .1 : dt); if (g.dome && !this.holds(g.dome, g.x, g.y, g.z)) { this.events.push({ type: 'rim', x: g.x, y: g.y, z: g.z }); return false; }
        const near = this.robots.some(o => o.alive && (g.old ? true : this.foes(g.who, o)) && g.t > .12 && Math.hypot(o.x - g.x, o.y + .9 - g.y, o.z - g.z) < 1);
        if (!(near || (g.hit && g.t - g.hit > (g.kind === 'bomb' ? .75 : .35)) || g.t > 2.6)) return true;
        if (g.kind === 'bomb') { const w = GUNS[g.s.gun]; this.explode(g.x, g.y + .15, g.z, w.boom, w.blast * (g.who.human ? 1 : .55), g.s, !!g.old, g.owner, g.dome); } else if (g.kind === 'grenade') this.localSnap(g.x, g.y + .6, g.z, 9, g.who); else { const f = floorAt(g.x, g.z, g.y), air = g.y - f > 1.6 ? 1 : 0, y = air ? g.y : f; this.bubble(g.x, y, g.z, air, g.who); this.events.push({ type: 'bubble', x: g.x, y, z: g.z, air }); } return false;
      });
      this.bubbles = this.bubbles.filter(b => { b.age += dt; b.t -= dt; this.swell(b); return b.t > 0; });
      this.decoys = this.decoys.filter(d => { d.t += dt; const i = Math.floor(d.t * 10), h = d.h[i], n = d.h[i + 1]; if (!n) { d.alive = false; this.events.push({ type: 'fade', x: d.x, y: d.y, z: d.z }); return false; } const f = d.t * 10 - i; d.x = h[0] + (n[0] - h[0]) * f; d.y = h[1] + (n[1] - h[1]) * f; d.z = h[2] + (n[2] - h[2]) * f; if (Math.hypot(n[0] - h[0], n[2] - h[2]) > 2) { d.x = n[0]; d.y = n[1]; d.z = n[2]; } d.yaw = h[3] + wrap(n[3] - h[3]) * f; d.pitch = h[4]; d.cr = h[5]; d.vx = h[6]; d.vz = h[7]; return true; });
      if (this.covers.length) this.aging(dt); this.eraOn = this.eraOn.filter(e => { if ((e.t -= dt) > 0) return true; e.b.y1 = e.b.ruin; this.events.push({ type: 'crumble', b: e.b }); return false; });
    }

    // ---- moving ----
    move(r, wx, wz, k, dt) { // k: speed, jump, crouch, slide
      const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; } const box = Z.near(r.x, r.z), hits = (x, y, z, h, rad = RAD) => box.some(b => y < b.y1 - STEP && y + h > b.y0 && x > b.x0 - rad && x < b.x1 + rad && z > b.z0 - rad && z < b.z1 + rad), pow = r.pow?.id, reel = this.reel(r, k, dt);
      // ladders: push toward the wall to climb, pull away to step off
      let lad = null; for (const q of Z.ladders) { const out = (r.x - q.x) * q.nx + (r.z - q.z) * q.nz, along = Math.abs((r.x - q.x) * q.nz) + Math.abs((r.z - q.z) * q.nx); if (out > -.2 && out < .75 && along < .55 && r.y > q.y0 - .3 && r.y < q.y1 + .02) { lad = q; break; } }
      if (lad && r.vy <= 5 && !reel && !r.dash) { const into = -(wx * lad.nx + wz * lad.nz); if (into > .25 || (r.onLadder && !r.ground && into > -.25)) { const was = r.onLadder; r.onLadder = lad; r.slideT = 0; r.cr = Math.max(0, r.cr - dt * 6); r.vy = into > .25 ? 4.1 : k.crouch ? -4 : 0; r.vx *= .5; r.vz *= .5; const pull = q => q * Math.min(1, dt * 8); if (lad.nx) r.z += pull(lad.z - r.z); else r.x += pull(lad.x - r.x); r.y += r.vy * dt; r.air = 0; r.rung = (r.rung || 0) + r.vy * dt; if (!was) this.events.push({ type: 'climb', who: r }); if (k.jump && !r.jumped) { r.onLadder = null; r.vx = lad.nx * 5; r.vz = lad.nz * 5; r.vy = 5.4; r.ground = false; r.air = 1; }
          r.jumped = k.jump; if (r.y >= lad.y1 - .05) { r.y = Math.max(r.y, lad.y1); r.vx = -lad.nx * 4.6; r.vz = -lad.nz * 4.6; r.vy = 2.2; r.onLadder = null; r.ground = false; r.overTop = .3; } else if (r.onLadder) { r.ground = r.y <= lad.y0 + .01 && r.vy <= 0; if (r.y < lad.y0) r.y = lad.y0; return; } } else r.onLadder = null; } else r.onLadder = null;
      if (r.overTop > 0) { r.overTop -= dt; }
      r.slideWait -= dt; if (k.slide && r.slideT <= 0 && r.slideWait <= 0 && r.ground && !r.dash) { const v = Math.hypot(r.vx, r.vz); if (v > 4) { r.slideT = this.T.slideTime; r.sx = r.vx / v; r.sz = r.vz / v; this.events.push({ type: 'slide', who: r }); } }
      const tight = hits(r.x, r.y, r.z, TALL, RAD - .02) && !hits(r.x, r.y, r.z, LOW, RAD - .02), low = k.crouch || r.slideT > 0 || tight; // no room to stand up, so duck
      r.cr = clamp((r.cr || 0) + (low ? dt * 7.5 : -dt * 6.5), 0, 1); const tall = tight ? LOW : height(r);
      if (r.slam && (reel || r.onLadder || (r.slam.t += dt) > 3)) r.slam = null;
      if (reel) {} else if (r.slam) { r.vx *= Math.max(0, 1 - dt * 6); r.vz *= Math.max(0, 1 - dt * 6); r.wantJump = 0; } else if (r.dash) { const q = r.dash, m = MODS.dash; q.t -= dt; const v = q.t > 0 ? m.speed : this.T.run; r.vx = q.x * v; r.vz = q.z * v; r.vy = Math.max(0, r.vy); if (q.t <= 0) r.dash = null; }
      else if (r.slideT > 0) { // fast at first, then grinding down, with a little steering
        r.slideT -= dt; const f = Math.max(0, r.slideT / this.T.slideTime), v = this.T.crouch + (this.T.slide - this.T.crouch) * Math.pow(f, .55); r.sx += wx * dt * 1.4; r.sz += wz * dt * 1.4; const m = Math.hypot(r.sx, r.sz) || 1; r.sx /= m; r.sz /= m; r.vx = r.sx * v; r.vz = r.sz * v; if (r.slideT <= 0) r.slideWait = .35;
      } else { // real weight: quick to start, quicker to stop or turn, and momentum carries through the air
        const v = r.cr > .5 && r.ground ? Math.min(k.speed, this.T.crouch) : k.speed, tx = wx * v, tz = wz * v, now = Math.hypot(r.vx, r.vz); let ax = tx - r.vx, az = tz - r.vz; const need = Math.hypot(ax, az), dot = l > .1 ? (r.vx * tx + r.vz * tz) / ((now * v) || 1) : 0;
        const thrown = now > this.T.run + 1, G = this.T.grip;
        const grip = (r.human ? 1 : .5) * (r.ground ? (thrown ? 30 : l < .1 ? G.stop : dot < .2 ? G.turn : G.go) : l < .1 ? (thrown ? 2 : G.drift) : thrown ? 15 : G.air), m = Math.min(need, grip * dt); if (need > 1e-4) { r.vx += ax / need * m; r.vz += az / need * m; } }
      // jumping forgives you: a press just before landing, or just after an edge, still counts
      const press = k.jump && !r.jumped; r.jumped = k.jump; r.wantJump = press ? .13 : r.wantJump - dt; r.air = r.ground ? 0 : r.air + dt;
      if (r.wantJump > 0 && r.air < .1 && r.vy <= .1) { r.vy = pow === 'boots' ? 13.4 : 7.8; r.ground = false; r.air = 1; r.wantJump = 0; r.hop = .5; if (r.slideT > 0) { r.vx *= 1.05; r.vz *= 1.05; } r.slideT = 0; this.events.push({ type: 'jump', who: r, boots: pow === 'boots' }); }
      r.jet = false; if (pow === 'jet' && k.jump && !r.ground && r.vy < 5.5) { r.vy = Math.min(5.5, r.vy + 48 * dt); r.jet = true; }
      // never stay inside anything: if a wall came back, something shoved us, or we stood up under a ledge, take the shortest way out
      const inn = (x, y, z) => box.find(b => y < b.y1 - STEP && y + tall > b.y0 + .001 && x > b.x0 - RAD + .001 && x < b.x1 + RAD - .001 && z > b.z0 - RAD + .001 && z < b.z1 + RAD - .001);
      if (!(r.overTop > 0)) for (let i = 0; i < 4; i++) { const b = inn(r.x, r.y, r.z); if (!b) break;
        const ways = [[b.x0 - RAD, r.y, r.z], [b.x1 + RAD, r.y, r.z], [r.x, r.y, b.z0 - RAD], [r.x, r.y, b.z1 + RAD], [r.x, b.y1, r.z], [r.x, b.y0 - tall, r.z]].filter(p => p[1] >= 0 && p[0] >= L.x0 && p[0] <= L.x1 && p[2] >= L.z0 && p[2] <= L.z1).map(p => [Math.hypot(p[0] - r.x, (p[1] - r.y) * 1.5, p[2] - r.z) + (inn(...p) ? 3 : 0), p]).sort((p, q) => p[0] - q[0]); if (!ways.length) break; const y = r.y; [r.x, r.y, r.z] = ways[0][1]; if (r.y < y) r.vy = Math.min(0, r.vy); else if (r.y > y) { r.vy = Math.max(0, r.vy); this.landSlam(r); } } // a slam that ends on an edge with no room beside it counts as landed
      if (r.slam) r.vy = -26; else if (!reel) r.vy -= 22 * dt; r.hop = Math.max(0, (r.hop || 0) - dt); if (r.vy > 1.5 && !k.jump && r.hop > 0) r.vy -= 34 * dt; r.vy = Math.max(r.vy, -26); let climb = 0; // let go early for a shorter hop
      for (const ax of ['x', 'z']) {
        const from = r[ax]; r[ax] += r['v' + ax] * dt;
        for (const b of box) {
          if (r.y >= b.y1 - STEP || r.y + tall <= b.y0 || r.x <= b.x0 - RAD || r.x >= b.x1 + RAD || r.z <= b.z0 - RAD || r.z >= b.z1 + RAD) continue; if (r.overTop > 0 && b.y1 - r.y < 1.2) { r.y = Math.max(r.y, b.y1 - STEP + .01); continue; }
          if (!r.ground && (ax === 'x' ? wx * r.vx : wz * r.vz) > .3 && b.y1 - r.y < 1.15 && !hits(r.x + wx * .3, b.y1, r.z + wz * .3, LOW, .1)) climb = Math.max(climb, b.y1 - r.y); // grab the ledge and pull up
          r[ax] = from <= b[ax + '0'] - RAD + .01 ? b[ax + '0'] - RAD : from >= b[ax + '1'] + RAD - .01 ? b[ax + '1'] + RAD : from; // back to the side we came from r['v' + ax] = 0; if (r.slideT > 0) r.slideT = Math.min(r.slideT, .12);
        }
      }
      if (climb > 0 && !r.slam) { r.vy = Math.max(1.5, Math.sqrt(44 * (climb + .06))); if (!r.climb || this.time - r.climb > .5) this.events.push({ type: 'climb', who: r }); r.climb = this.time; }
      let floor = 0; for (const b of box) if (r.y >= b.y1 - STEP && b.y1 > floor && r.x > b.x0 - RAD * .8 && r.x < b.x1 + RAD * .8 && r.z > b.z0 - RAD * .8 && r.z < b.z1 + RAD * .8) if (b.y1 < r.y + .02 || !hits(r.x, b.y1, r.z, LOW, RAD - .02)) floor = b.y1;
      for (const c of this.crates) if (Math.abs(c.x - r.x) < 1 && Math.abs(c.z - r.z) < 1 && r.y < c.y + .5 && r.y > c.y - 1) { // crates are in the way, but never push you into a wall
        const x = r.x - c.x, z = r.z - c.z, l = Math.hypot(x, z) || .01, w = RAD + this.T.crateSize; if (l < w) { const X = c.x + x / l * w, Z_ = c.z + z / l * w; if (!inn(X, r.y, Z_)) { r.x = X; r.z = Z_; } } }
      r.onHand = false;
      if (HD && r.x * r.x + r.z * r.z < 200) { // the clock hand shoves you along, or carries you if you jump on
        const a = this.turn * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), u = r.x * s - r.z * c, w = r.x * c + r.z * s;
        if (u > HD.from && u < HD.to + RAD * .6 && Math.abs(w) < HD.half + RAD) { if (r.y >= HD.top - STEP) { floor = Math.max(floor, HD.top); if (r.ground && this.phase !== 'rewind') { const t = (this.storm ? this.storm.spin : dt / this.T.snapGap) * Math.PI * 2, x = r.x; r.x -= r.z * t; r.z += x * t; } } else { const p = (w < 0 ? -1 : 1) * (HD.half + RAD) - w; r.x += c * p; r.z += s * p; r.onHand = true; if (inn(r.x, r.y, r.z)) { r.x -= c * p; r.z -= s * p; r.y = floor = HD.top; r.vy = 0; } } }
      }
      r.x = clamp(r.x, L.x0, L.x1); r.z = clamp(r.z, L.z0, L.z1); if (r.y > 22) { r.y = 22; r.vy = Math.min(0, r.vy); }
      if (r.vy > 0) for (const b of box) if (b.y0 > r.y + .8 && r.y + tall + r.vy * dt > b.y0 && r.x > b.x0 - RAD + .01 && r.x < b.x1 + RAD - .01 && r.z > b.z0 - RAD + .01 && r.z < b.z1 + RAD - .01) r.vy = 0;
      r.y += r.vy * dt; const was = r.ground; r.ground = false;
      if (r.y <= floor + (r.vy <= 0 && was ? STEP : 0)) { if (!was && r.vy < -4) { r.land = clamp(-r.vy / 16, .2, 1); this.events.push({ type: 'land', who: r, hard: r.land }); } r.y = floor; r.vy = 0; r.ground = true; this.landSlam(r); } // sticks to stairs on the way down
    }
    drive(r, dt) {
      const k = this.input, c = Math.cos(k.yaw), s = Math.sin(k.yaw); if (k.slot >= 0) { this.switchTo(r, k.slot); k.slot = -1; } const g = this.gunOf(r); r.yaw = k.yaw; r.pitch = k.pitch; r.ads = k.ads && !g.melee && r.reloadT <= 0 && r.slideT <= 0 && !r.onLadder; r.runLock = (r.runLock || 0) - dt;
      const run = k.sprint && k.mz < -.3 && !r.ads && r.runLock <= 0 && !k.crouch && !(g.spin && r.spun > .1); r.run = run && Math.hypot(r.vx, r.vz) > 6.4; const back = k.mz > .1 ? .82 : Math.abs(k.mx) > .5 && k.mz > -.1 ? .92 : 1, heavy = g.slow || 1;
      const dir = () => k.aim ? k.aim(r) : [-s * Math.cos(k.pitch), Math.sin(k.pitch), -c * Math.cos(k.pitch)]; if (k.mod) this.useMod(r, dir(), k.mx * c + k.mz * s, -k.mx * s + k.mz * c); k.mod = false;
      this.move(r, k.mx * c + k.mz * s, -k.mx * s + k.mz * c, { speed: (run ? this.T.run : this.T.walk * back * (r.ads ? .6 : 1) * (g.melee ? 1.12 : 1)) * heavy, jump: k.jump, crouch: k.crouch, slide: k.slide }, dt); k.slide = false; if (k.reload) this.reload(r);
      if (k.gear) this.useGear(r, ...dir()); k.gear = false; if (k.kit) this.patch(r); k.kit = false;
      if (g.spin) r.spun = clamp(r.spun + (k.fire || r.ads ? dt : -dt * 1.4), 0, g.spin); const mv = Math.min(1, Math.hypot(r.vx, r.vz) / 7), spread = g.melee ? 0 : r.ads ? g.aim * (1 + r.bloom * .6) : g.hip * (1 + r.bloom * .8 + mv * .5 + (r.ground ? 0 : .7)) * (r.cr > .5 ? .65 : 1);
      if (r.left > 0 && r.reloadT <= 0 && (r.leftT -= dt) <= 0) { r.left--; r.leftT = .07; const wait = r.cool; this.fire(r, ...dir(), spread); r.cool = Math.max(wait, .05); }
      if (!k.fire) r.held = false; if (k.fire && !r.onLadder && r.cool <= 0 && r.reloadT <= 0 && r.mag[r.gun] > 0 && (!g.spin || r.spun >= g.spin) && (g.auto || !r.held || g.melee)) { r.held = true; this.fire(r, ...dir(), spread); if (g.burst) { r.left = Math.min(g.burst - 1, r.mag[r.gun]); r.leftT = .07; } }
    }

    // ---- bots ----
    sees(a, b) { for (const h of [.85, .5]) { const dx = b.x - a.x, dy = b.y + height(b) * h - a.y - eye(a), dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1; if (ray(a.x, a.y + eye(a), a.z, dx / l, dy / l, dz / l, l) >= l - .3) return true; } return false; }
    goTo(r, x, z, y = 0) {
      const S = this.storm; if (S && !S.done) { if (S.when(x, z) < this.time + 12) { r.ai.path = []; return; } bar = (q, c) => S.at2(q) < this.time + 3 && S.at2(c) >= this.time + 3; } // never into the storm, only out of it
      r.ai.path = path(r.x, r.y, r.z, x, y, z); r.ai.k = 0; bar = null;
    }
    flee(r) { // the shortest way to ground that stays clear the longest
      const S = this.storm; for (const lead of [55, 30, 14, 5]) { const p = path(r.x, r.y, r.z, 0, 0, 0, n => S.at2(n) > this.time + lead); if (p.length) { r.ai.path = p; r.ai.k = 0; return true; } } return false;
    }
    forage(r) { // look for loot: the less a bot has, the harder it looks
      const a = r.ai, S = this.storm, bare = !r.main, lead = r.team >= 0 && this.robots.find(o => o.alive && o.human && o.team === r.team); if (Math.random() > (bare ? 1 : !r.main2 || r.armor < 40 ? .7 : .25)) return false;
      const far = bare ? 90 : 40, near = lead ? 30 : 1e9; let best = null, bs = far; const look = l => { for (const p of l) { if (p === a.nope) continue; const d = Math.hypot(p.x - r.x, p.z - r.z) + Math.abs(p.y - r.y) * 3; if (d >= bs || !this.fancies(r, p) || Math.hypot(p.x - (lead || p).x, p.z - (lead || p).z) > near || (!S.done && S.when(p.x, p.z) < this.time + 15 + d / 4)) continue; bs = d; best = p; } }; look(this.items); look(this.crates);
      if (!best) return false; this.goTo(r, best.x, best.z, best.y); a.nope = best; return a.path.length > 0; // nope: if it turns out there is no way there, try another one next time
    }
    regroup(r) { // stay with your team: with the player if there is one, otherwise with the first who is still standing. And help whoever has found a fight
      const mates = this.robots.filter(o => o.alive && o !== r && o.team === r.team), lead = mates.find(o => o.human) || mates.find(o => o.id < r.id), busy = mates.find(o => o.ai.target && Math.hypot(o.x - r.x, o.z - r.z) < 45); if (busy && Math.random() < .7) { const t = busy.ai.target; this.goTo(r, t.x, t.z, t.y); return true; }
      if (!lead || Math.hypot(lead.x - r.x, lead.z - r.z) < 9) return !!lead && Math.random() < .6; this.goTo(r, lead.x + rnd(-5, 5), lead.z + rnd(-5, 5), lead.y); return true;
    }
    dodge(r, old = this.back) { // before the old bullets come back, look for the nearby spot the fewest of them cross
      let best = null; const back = old.filter(s => { const h = s.dx * s.dx + s.dz * s.dz, t = h < 1e-9 ? 0 : clamp(((r.x - s.x) * s.dx + (r.z - s.z) * s.dz) / h, 0, s.len); return (s.x + s.dx * t - r.x) ** 2 + (s.z + s.dz * t - r.z) ** 2 < 64; }); // only the ones that come anywhere near
      for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI * 2, d = i ? rnd(2, 7) : 0, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (!fits(x, r.y, z, .5) || Math.abs(floorAt(x, z, r.y) - r.y) > .1) continue;
        let n = d * .1; for (const s of back) { const t = (x - s.x) * s.dx + (z - s.z) * s.dz; if (t > 0 && t < s.len && Math.hypot(s.x + s.dx * t - x, s.z + s.dz * t - z) < .8 && Math.abs(s.y + s.dy * t - r.y - 1) < 1.3) n++; } if (!best || n < best.n) best = { n, x, z }; }
      if (best) { this.goTo(r, best.x, best.z, r.y); r.ai.dodge = this.T.rewind + 3; if (best.n > 2) r.ai.duck = 3; }
    }
    think(r, dt) {
      const a = r.ai, gun = this.gunOf(r); a.think -= dt; a.rest -= dt; a.sideT -= dt; a.dodge -= dt; a.duck -= dt; a.tool -= dt;
      if (a.think <= 0) {
        a.think = rnd(.18, .3); let best = null, bs = 1e9; const sight = r.gun === 'sniper' || r.gun === 'crossbow' ? this.T.botSight * 1.5 : this.T.botSight;
        for (const o of this.decoys.length ? [...this.robots, ...this.decoys] : this.robots) { // a decoy fools them
          if (o === r || o.of === r || !o.alive || !this.foes(r, o)) continue; const dx = o.x - r.x, dz = o.z - r.z, d = Math.hypot(dx, dz), front = (-Math.sin(r.yaw) * dx - Math.cos(r.yaw) * dz) / (d || 1);
          if (d > sight || (front < .1 && d > 5 && a.target !== o) || (o.camoT > 0 && d > MODS.camo.near && this.hidden(o)) || !this.sees(r, o)) continue; const sc = d - (a.target === o ? 6 : 0); if (sc < bs) { bs = sc; best = o; } }
        if (best !== a.target) { if (!best && a.target) a.lost = { x: a.target.x, y: a.target.y, z: a.target.z }; a.target = best; if (best) { a.rest = Math.max(a.rest, rnd(.25, .6)); a.burst = 0; if (a.dodge <= 0 && !a.flee) a.path = []; } }
        if (Math.hypot(r.x - a.lx, r.z - a.lz) < .25 && a.path.length && a.dodge <= 0 && !r.onLadder) { if (++a.stuck > 4) { a.path = []; a.stuck = 0; } } else a.stuck = 0; a.lx = r.x; a.lz = r.z;
        // pick a weapon for the distance
        if (best && r.reloadT <= 0 && r.cool <= 0) { const fit = g => g && !(GUNS[g].far < bs * 1.1 || (GUNS[g].boom && bs < 6.5)), mains = [r.main, r.main2].filter(fit).sort((p, q) => WORTH[q] - WORTH[p]), want = bs < 2 && a.brave > .9 && r.hp > 45 ? 'knife' : mains[0] || r.side; if (want !== r.gun && Math.random() < .5) this.switchTo(r, this.belt(r).indexOf(want)); }
        if (r.kits && r.hp < (best ? 45 : 65)) this.patch(r);
        // duck behind low cover when there is some between us
        if (best && a.duck <= 0 && a.rest > .5 && bs > 5) { const dx = (best.x - r.x) / bs, dz = (best.z - r.z) / bs; if (ray(r.x, r.y + .6, r.z, dx, 0, dz, 1.7) < 1.6) a.duck = a.rest; else if (Math.random() < .07) a.duck = rnd(.6, 1.6); }
        this.gadget(r, best, bs); if (r.mod && r.modT <= 0) this.flex(r, best); if (r.ghostT > 0 && a.dodge <= 0 && !a.flee) { const l = this.foresee(r).filter(q => q.soon > .3); if (l.length) this.dodge(r, l.map(q => q.s)); } const g = this.gate, leave = g && r.cores >= a.greed && (g.open || this.next < 12), gd = leave ? Math.hypot(r.x - g.x, r.z - g.z) : 0;
        if (leave && gd > 1.3 && !a.leaving) { this.goTo(r, g.x, g.z, g.y); a.leaving = true; } else if (!leave) a.leaving = false;
        if (this.storm && !this.storm.done) { // out of the storm's way comes before everything else
          const late = this.storm.when(r.x, r.z) - this.time; if (late > 20) a.flee = a.flee && a.k < a.path.length; else if (!a.flee || a.k >= a.path.length) a.flee = this.flee(r); }
        else a.flee = false;
        if (a.hide > this.time && (best || a.flee || !(r.camoT > 0))) a.hide = 0;
        if (a.k >= a.path.length && a.dodge <= 0 && !(a.hide > this.time)) {
          a.leaving = false; const byD = (p, q) => Math.hypot(p.x - r.x, p.z - r.z) - Math.hypot(q.x - r.x, q.z - r.z), packs = this.packs.filter(p => p.wait <= 0), kit = this.items.filter(p => p.wait <= 0 && ((p.armor && r.armor < 40) || (p.gear && !r.gear) || (p.power && !r.pow && p.power !== 'jet' && p.power !== 'sight')) && Math.hypot(p.x - r.x, p.z - r.z) < 22 && this.fancies(r, p));
          if (r.hp < 50 && packs.length) { packs.sort(byD); this.goTo(r, packs[0].x, packs[0].z, packs[0].y); }
          else if (!best && !leave && this.storm && this.forage(r)) {}
          else if (!best && !leave && this.storm && r.team >= 0 && this.regroup(r)) {}
          else if (!best && !leave) {
            const foes = this.robots.filter(o => o.alive && this.foes(r, o)), want = this.cores.slice().sort(byD);
            if (a.lost && Math.random() < .6) { this.goTo(r, a.lost.x, a.lost.z, a.lost.y); a.lost = null; }
            else if (kit.length && Math.random() < .5) { const p = any(kit); this.goTo(r, p.x, p.z, p.y); }
            else if (want.length && Math.random() < .55) { const c = want[Math.floor(Math.random() * Math.min(3, want.length))]; this.goTo(r, c.x, c.z, c.y); }
            else if (foes.length && (this.alive <= 4 || Math.random() < (r.team >= 0 || this.lives ? .75 : .35))) { const o = any(foes); this.goTo(r, o.x, o.z, o.y); }
            else { const p = any(nodes); if (p.ok) this.goTo(r, p.x, p.z, p.y); }
          }
        }
      }
      let wx = 0, wz = 0, run = false, strafe = false; while (a.k < a.path.length && Math.hypot(a.path[a.k][0] - r.x, a.path[a.k][1] - r.z) < .7 && Math.abs((a.path[a.k][2] ?? r.y) - r.y) < 1.4) a.k++;
      if (a.k < a.path.length) { wx = a.path[a.k][0] - r.x; wz = a.path[a.k][1] - r.z; const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l; run = !a.target && a.path.length - a.k > 5; }
      else if (a.target && a.dodge <= 0) { strafe = !gun.melee; if (a.sideT <= 0) { a.side = Math.random() < .5 ? -1 : 1; a.sideT = rnd(.8, 1.8); } const dx = a.target.x - r.x, dz = a.target.z - r.z, l = Math.hypot(dx, dz) || 1, push = l > gun.like * 1.2 ? .8 : l < Math.max(5, gun.like * .45) ? -.8 : 0, side = gun.melee ? 0 : a.side; wx = -dz / l * side + dx / l * (gun.melee ? 1 : push); wz = dx / l * side + dz / l * (gun.melee ? 1 : push); }
      if (this.gate?.open && Math.hypot(r.x - this.gate.x, r.z - this.gate.z) < 1.5 && r.cores >= a.greed) { wx *= .15; wz *= .15; a.duck = .2; }
      if (r.onLadder && a.k >= a.path.length) { wx = -r.onLadder.nx; wz = -r.onLadder.nz; } // never just hang there
      r.run = run && Math.hypot(r.vx, r.vz) > 5.8; const slide = (run || a.dodge > 0) && r.ground && Math.random() < dt * (a.dodge > 0 ? .8 : .12);
      this.move(r, wx, wz, { speed: this.T.bot * (run ? 1.22 : strafe ? this.T.botStrafe : 1) * (gun.slow || 1), jump: (a.leap > this.time && r.ground) || (r.onHand && Math.random() < .05) || (r.pow?.id === 'boots' && a.target && Math.random() < dt), crouch: a.duck > 0 && !(a.target && a.rest <= 0 && this.blocked(r, a.target)), slide }, dt);
      if (r.mod === 'slam' && r.modT <= 0 && a.leap > this.time - 1 && !r.ground && r.vy < 1.5) { a.leap = 0; this.useMod(r); }
      let yaw = r.yaw, pitch = 0; const t = a.target, ace = r.pow?.id === 'ace' ? .3 : 1;
      if (r.onLadder) yaw = Math.atan2(r.onLadder.nx, r.onLadder.nz);
      else if (t) { const dx = t.x - r.x, dy = t.y + (gun.boom ? .15 : height(t) * .6) - (r.y + eye(r) - .2), dz = t.z - r.z, l = Math.hypot(dx, dz), lead = gun.speed ? l / pace(gun, r) * .7 : 0; yaw = Math.atan2(-(dx + t.vx * lead), -(dz + t.vz * lead)) + a.ex * ace; pitch = Math.atan2(dy, l) + a.ey * ace + (gun.arc ? Math.min(.55, l * .016) : 0); }
      else if (a.look !== undefined) { yaw = a.look; if (Math.abs(wrap(yaw - r.yaw)) < .1) a.look = undefined; } else if (wx || wz) yaw = Math.atan2(-wx, -wz);
      const dyaw = wrap(yaw - r.yaw), lim = (t ? 6 : 4.5) * dt; r.yaw = wrap(r.yaw + clamp(dyaw, -lim, lim)); r.pitch += (pitch - r.pitch) * Math.min(1, dt * 10); if (gun.spin) r.spun = t && a.rest < .5 ? gun.spin : 0;
      if (t && t.alive && !r.onLadder && a.rest <= 0 && r.cool <= 0 && r.reloadT <= 0 && Math.abs(dyaw) < .12) {
        const l = Math.hypot(t.x - r.x, t.z - r.z); if (gun.melee && l > gun.melee) return; if (gun.boom && l < 5.5) { a.rest = .4; return; } if (a.burst <= 0) a.burst = r.gun === 'minigun' ? 9 + Math.floor(Math.random() * 9) : gun.auto ? 3 + Math.floor(Math.random() * 4) : gun.burst ? 3 : ['pistol', 'bouncer', 'delay'].includes(r.gun) ? 2 + Math.floor(Math.random() * 3) : 1;
        const p = r.pitch, c = Math.cos(p); this.fire(r, -Math.sin(r.yaw) * c, Math.sin(p), -Math.cos(r.yaw) * c, gun.pellets ? gun.hip : .02); if (!gun.melee) r.cool = gun.burst ? .08 : Math.max(gun.gap, r.gun === 'minigun' ? .07 : .13);
        if (--a.burst <= 0) { a.rest = rnd(.5, 1.3) * this.T.botRest * (gun.melee ? .2 : gun.boom ? 1.5 : 1); const e = this.T.botError * (r.gun === 'sniper' || r.gun === 'crossbow' ? .4 : r.gun === 'shotgun' ? .7 : 1); a.ex = rnd(-e, e); a.ey = rnd(-e, e) * .5; }
      }
    }
    blocked(r, t) { const dx = t.x - r.x, dz = t.z - r.z, l = Math.hypot(dx, dz) || 1; return ray(r.x, r.y + EYE_LOW - .2, r.z, dx / l, 0, dz / l, 2.2) < 2; } // crouched, the gun would hit our own cover
    gadget(r, foe, d) { // each bot uses its time gear the way a player might
      const a = r.ai; if (a.tool > 0 || !r.gear) return; const id = r.gear.id, late = this.time > 14; let ok = false;
      const toss = () => { const dx = foe.x - r.x, dz = foe.z - r.z, l = Math.hypot(dx, dz) || 1, up = clamp(l / 60 + (foe.y - r.y) * .05, 0, .5); return this.useGear(r, dx / l * .95, up, dz / l * .95); };
      if (id === 'grenade' && foe && !foe.decoy && late && d > 6 && d < 20) { let n = 0; for (let k = this.shots.length - 1; k >= 0 && k > this.shots.length - 700; k--) { const s = this.shots[k], t = clamp((foe.x - s.x) * s.dx + (foe.z - s.z) * s.dz, 0, s.len); if (Math.hypot(s.x + s.dx * t - foe.x, s.z + s.dz * t - foe.z) < 2.5) n++; } if (n > 10) ok = toss(); }
      else if (id === 'slow' && foe && d > 7 && d < 18 && Math.random() < .3) ok = toss(); else if (id === 'recall' && r.hp < 40 && this.time - r.hurtT < 1) ok = this.useGear(r); else if (id === 'echo' && late && (foe ? r.hp < 70 : Math.random() < .03)) ok = this.useGear(r);
      else if (id === 'trigger' && late && foe && this.time > 35 && Math.random() < .15) ok = this.useGear(r); else if (id === 'era' && foe && r.hp < 75) ok = this.useGear(r); a.tool = ok ? rnd(12, 22) * this.T.botTool : .8 * this.T.botTool;
    }
    flex(r, foe) { // bots: dash sideways when they get shot at, or out of the storm, and look at the past when it starts to fly
      const a = r.ai; if (r.mod === 'ghost') { if (r.inStorm || this.phase !== 'run') this.useMod(r); return; } const hot = this.time - r.hurtT < .6, d = foe ? Math.hypot(foe.x - r.x, foe.z - r.z) : 99;
      if (r.mod === 'cover') { if (foe && hot && d > 7 && r.ground && !r.inStorm && Math.abs(wrap(Math.atan2(r.x - foe.x, r.z - foe.z) - r.yaw)) < .5 && Math.random() < .5 && this.useMod(r)) { a.duck = rnd(.6, 1.2); a.path = []; } return; }
      if (r.mod === 'beam') { const o = r.team < 0 ? null : this.robots.find(o => o !== r && o.alive && o.team === r.team && o.hp < 60 && Math.hypot(o.x - r.x, o.z - r.z) < 13 && this.sees(r, o)); if (o) { const q = [o.x - r.x, o.y + 1 - r.y - eye(r), o.z - r.z], l = Math.hypot(...q) || 1; this.useMod(r, q.map(v => v / l)); } else if (r.hp < 55) this.useMod(r); return; }
      if (r.mod === 'slam') { if (foe && d < 4.5 && Math.abs(foe.y - r.y) < 1 && r.ground && !r.onLadder && Math.random() < .3 && ray(r.x, r.y + 1.8, r.z, 0, 1, 0, 2) > 1.9) a.leap = this.time + .12; return; }
      if (r.mod === 'camo') { if (!foe && !a.flee && !r.inStorm && r.ground && r.hp < 50 && this.time - r.hurtT < 6 && this.useMod(r)) { a.hide = this.time + MODS.camo.time; a.path = []; } return; }
      if (r.mod !== 'dash' || r.onLadder || !r.ground) return; let x, z;
      if (r.inStorm && a.flee && a.k < a.path.length) { x = a.path[a.k][0] - r.x; z = a.path[a.k][1] - r.z; } else if (foe && this.time - r.hurtT < .4 && Math.random() < .5) { x = -(foe.z - r.z) * a.side; z = (foe.x - r.x) * a.side; } else return;
      const l = Math.hypot(x, z) || 1; if (ray(r.x, r.y + .6, r.z, x / l, 0, z / l, 7) > 6.5 && Math.abs(floorAt(r.x + x / l * 6, r.z + z / l * 6, r.y) - r.y) < .5) this.useMod(r, null, x, z);
    }
    by(s) { return s.of || this.robots[s.by]; } // whose shot it is. A ghost from an earlier match isn't one of today's robots
    haul(r) { return [r.main, r.main2, r.side, r.gear?.id, r.mod, ...[r.main, r.main2, r.side].flatMap(g => parts(r.fit[g]))].filter(k => k && k !== 'pistol'); } // what could be kept after the match
    drain() { const e = this.events; this.events = []; return e; }
  }

  const out = { Sim, NAMES, botName, T, GUNS, TIPS, GEAR, GEARS, POWER, POWERS, MODS, MODKEYS, ADDONS, ADDKEYS, parts, withPart, suits, clean, longer, tuned, MAINS, SIDES, WORTH, use, ray, trace, rayHand, hitRobot, height, eye, floorAt, EYE, EYE_LOW, TALL, LOW, RAD, slab, get zone() { return Z; }, get nodes() { return nodes; } };
  out.wrap = wrap;
  if (typeof module !== 'undefined') module.exports = out; else root.SNAP = out;
})(this);
