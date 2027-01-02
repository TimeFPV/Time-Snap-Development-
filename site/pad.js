// Game controllers: reads the sticks and buttons, names the buttons, and moves the highlight through the menus. What a button does in a match is in game.js.
// Every browser hands over an Xbox, PlayStation or similar controller with its buttons in the same order, called the standard layout.
const PAD = (() => {
  const BUTTON = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
  const NAME = { xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', start: 'Menu' }, sony: { a: 'Cross', b: 'Circle', x: 'Square', y: 'Triangle', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', start: 'Options' } };
  const P = { on: false, live: false, sony: false, move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, down: {}, hit: {}, up: {}, any: false }; // on: the controller was touched last. live: one is plugged in. hit and up: pressed or let go since the last look
  let wait = 0, dirWas = '', index = -1;
  // inside the dead middle of a stick nothing happens, and from there it starts at zero
  const stick = (x, y, dead) => { const l = Math.hypot(x || 0, y || 0); if (!(l > dead)) return { x: 0, y: 0 }; const k = Math.min(1, (l - dead) / (.95 - dead)) / l; return { x: x * k, y: y * k }; };
  const held = (b, was) => !!b && (b.pressed || b.value > (was ? .25 : .4));
  P.read = () => {
    let all = []; try { all = [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected !== false && g.buttons.length > 9); } catch (e) {} // a page inside another page may be refused
    const busy = g => g.buttons.some(b => held(b)) || Math.hypot(g.axes[0], g.axes[1]) > .5 || Math.hypot(g.axes[2], g.axes[3]) > .5, g = all.find(busy) || all.find(q => q.index === index) || all[0], was = P.live; P.hit = {}; P.up = {}; P.any = false; P.live = !!g; P.lost = was && !g;
    if (!g) { P.down = {}; P.move = P.look = { x: 0, y: 0 }; P.on = false; return P; }
    index = g.index; P.sony = /sony|054c|dualsense|dualshock|^wireless controller/i.test(g.id); P.move = stick(g.axes[0], g.axes[1], .2); P.look = stick(g.axes[2], g.axes[3], .13);
    BUTTON.forEach((k, i) => { const d = held(g.buttons[i], P.down[k]); if (d && !P.down[k]) P.hit[k] = P.any = true; if (!d && P.down[k]) P.up[k] = true; P.down[k] = d; }); if (P.any || P.move.x || P.move.y || P.look.x || P.look.y) P.on = true; return P;
  };
  P.name = k => NAME[P.sony ? 'sony' : 'xbox'][k] || { ls: 'Left stick', rs: 'Right stick', up: 'D-pad up' }[k] || k;
  // ---------- menus ----------
  const spots = root => [...root.querySelectorAll('button,input')].filter(e => !e.disabled && e.type !== 'color' && e.getClientRects().length);
  const light = e => { document.querySelectorAll('.lit').forEach(q => q.classList.remove('lit')); if (!e) return; e.classList.add('lit'); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  P.light = light; P.dark = () => document.querySelectorAll('.lit').forEach(q => q.classList.remove('lit'));
  // goes to the closest thing in that direction. Straight ahead counts for more than off to the side
  const go = (root, dir) => {
    const list = spots(root), now = document.activeElement, from = list.includes(now) ? now.getBoundingClientRect() : null; if (!from) return light(root.querySelector('#go:not([disabled])') || list[0]);
    if (now.type === 'range' && (dir === 'left' || dir === 'right')) { now.value = +now.value + (dir === 'left' ? -1 : 1) * +now.step; now.dispatchEvent(new Event('input', { bubbles: true })); return light(now); }
    const side = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1, gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1), mid = r => side ? (r.left + r.right) / 2 : (r.top + r.bottom) / 2; let best = null, d = 1e9;
    const pane = now.closest('#pane'), box = root.querySelector('#pane')?.getBoundingClientRect(), shown = e => { const r = e.getBoundingClientRect(); return r.bottom > box.top + 8 && r.top < box.bottom - 8; };
    // what has scrolled out of sight lies behind the other buttons, so it can't be reached from there
    for (const e of list) { if (e === now || (!pane && e.closest('#pane') && !shown(e))) continue; const r = e.getBoundingClientRect(), ahead = (mid(r) - mid(from)) * sign; if (ahead < 6) continue; const off = side ? gap(from.top, from.bottom, r.top, r.bottom) : gap(from.left, from.right, r.left, r.right); if (side && off > 0) continue; const s = ahead + off * 2 + Math.abs(side ? r.top - from.top : r.left - from.left) * .05 + (pane && !side && !e.closest('#pane') ? 1e6 : 0); if (s < d) { d = s; best = e; } } light(best || now);
  };
  P.menu = (root, dt) => { // the d-pad or the left stick moves, held down it repeats
    const s = P.move, dir = P.down.up ? 'up' : P.down.down ? 'down' : P.down.left ? 'left' : P.down.right ? 'right' : Math.hypot(s.x, s.y) < .5 ? '' : Math.abs(s.x) > Math.abs(s.y) ? (s.x > 0 ? 'right' : 'left') : s.y > 0 ? 'down' : 'up';
    if (dir !== dirWas) { dirWas = dir; wait = .38; if (dir) go(root, dir); } else if (dir && (wait -= dt) <= 0) { wait = .12; go(root, dir); }
    if (P.hit.a) { const e = document.activeElement; if (spots(root).includes(e)) { const id = e.id; if (e.type !== 'range') e.click(); const n = id && document.getElementById(id); light(n && spots(root).includes(n) ? n : root.querySelector('#go:not([disabled])')); } else light(root.querySelector('#go:not([disabled])') || spots(root)[0]); }
  };
  return P;
})();
