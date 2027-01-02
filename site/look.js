// Extra looks and the graphics settings: robots drawn in groups, soft shadows under things, and the glow around lamps.
// Nothing in here changes a rule. Everything can be switched off in Settings.
const QUALITY = { // sharp: most pixels per screen dot. far: how many metres away robots get simpler. fine: smoother ink lines
  low: { sharp: 1, shadow: 1024, samples: 2, fine: 0, far: 9, bits: 240, halos: 1 },
  mid: { sharp: 1.25, shadow: 2048, samples: 4, fine: 1, far: 16, bits: 420, halos: 0 },
  high: { sharp: 1.75, shadow: 3072, samples: 4, fine: 1, far: 26, bits: 620, halos: 0 }
};
class LOOKS {
  constructor(scene, { gl, sun, ink, fx, phone }) {
    Object.assign(this, { scene, gl, sun, ink, fx, phone, groups: new Map(), merged: true, far: 26, cap: fx.max, spots: [], lamps: [], tick: 0, ms: 16, said: 0, ball: new THREE.Sphere(new THREE.Vector3(), 4.5), see: new THREE.Frustum(), M: new THREE.Matrix4(), O: new THREE.Object3D(), on: { ground: 1, glow: 1 } });
    this.coat = ART.toon({}, { suit: 1, crowd: 1 }); this.plain = ART.toon(); this.mist = this.veil(); this.haze = this.veil(); // camouflage: one for crowds, one for your own arms
    this.under = this.patch(160, false); this.still = this.patch(1400, false); this.shine = this.patch(1400, true);
    this.label = document.createElement('div'); this.label.id = 'rate'; this.label.hidden = true; document.body.append(this.label);
  }
  // ---------- settings ----------
  apply(set, screen) { // returns how sharp to draw
    const q = QUALITY[set.gfx] || QUALITY.high, s = this.sun.shadow; if (s.mapSize.x !== q.shadow) { s.mapSize.set(q.shadow, q.shadow); s.map?.dispose(); s.map = null; }
    this.ink.smooth(q.samples, q.fine); this.far = q.far; this.fx.max = Math.min(this.cap, q.bits); this.few = q.halos; this.on = { ground: set.ground, glow: set.glow }; ART.LOOK.uPat.value = set.walls; ART.LOOK.uGloss.value = set.gloss; this.label.hidden = !set.fps; this.tick = 0; return Math.min(screen, this.phone && set.gfx === 'low' ? 1.25 : q.sharp);
  }
  rate(dt) { this.ms += (dt * 1000 - this.ms) * .05; if (!this.label.hidden && ++this.said % 20 === 0) this.label.textContent = `${Math.round(1000 / this.ms)} frames a second`; }

  // ---------- robots: the same part of every robot is drawn in one go ----------
  add(body) { body.pieces = []; const walk = o => { if (o.isMesh && (o.material === body.mat || o.material === ART.bodyMat)) { body.pieces.push(o); o.layers.set(1); } o.children.forEach(walk); }; walk(body.g); return body; }
  merge(on, bodies) { this.merged = on; for (const b of bodies) for (const m of b.pieces) m.layers.set(on ? 1 : 0); for (const g of this.groups.values()) g.count = 0; } // for comparing the two ways
  // A camouflaged robot: only its edges shimmer, in gray. It leaves no mark in depth, so it gets no ink outline
  veil() {
    return new THREE.ShaderMaterial({ uniforms: { k: { value: 1 }, t: this.clock ||= { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `uniform float k;varying float a;varying vec3 n,v,w;
        #ifdef USE_INSTANCING
        attribute float iV;
        #endif
        void main(){ mat4 m=modelMatrix;a=k;
        #ifdef USE_INSTANCING
        m=m*instanceMatrix;a=iV;
        #endif
        vec4 p=m*vec4(position,1.);w=p.xyz;p=viewMatrix*p;v=-p.xyz;n=mat3(viewMatrix)*mat3(m)*normal;gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform float t;varying float a;varying vec3 n,v,w;void main(){ float e=pow(1.-abs(dot(normalize(n),normalize(v))),1.6),s=.75+.25*sin(w.y*26.-t*7.+sin(w.x*9.+w.z*7.+t*2.));float q=.5+.5*sin(w.y*13.+t*3.);gl_FragColor=vec4(mix(vec3(.3,.29,.29),vec3(.97,.96,.94),q),a*(.2+.8*e)*s); }` });
  }
  group(geo, suit) {
    const key = geo.uuid + suit; let g = this.groups.get(key); if (g) return g; const own = new THREE.BufferGeometry(), N = 90; for (const k in geo.attributes) own.setAttribute(k, geo.attributes[k]); own.setIndex(geo.index);
    g = new THREE.InstancedMesh(own, suit === 2 ? this.mist : suit ? this.coat : this.plain, N); if (suit === 2) own.setAttribute('iV', new THREE.InstancedBufferAttribute(new Float32Array(N), 1)); else if (suit) for (const [k, n] of [['iS', 4], ['iA', 3]]) own.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(N * n), n)); g.frustumCulled = false; g.castShadow = suit !== 2; if (suit === 2) g.renderOrder = 5; g.count = 0; this.scene.add(g); this.groups.set(key, g); return g;
  }
  robots(cam, list) {
    for (const g of this.groups.values()) g.count = 0; if (!this.merged) return; this.see.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const zoom = Math.tan(cam.fov * Math.PI / 360) / .7265;
    for (const b of list) {
      if (!b.g.visible) continue; this.ball.center.copy(b.g.position); this.ball.center.y += 1; if (!this.see.intersectsSphere(this.ball)) continue; // wide enough to keep the shadow of a robot just off screen
      b.g.updateWorldMatrix(false, true); const away = b.g.position.distanceTo(cam.position) * zoom > this.far, p = b.mat.paint;
      for (const m of b.pieces) { let o = m; while (o !== b.g && o.visible) o = o.parent; if (!o.visible) continue; const suit = b.seen <= .98 ? 2 : m.material === b.mat, g = this.group(away && ART.far.get(m.geometry) || m.geometry, suit); if (g.count >= 90) continue; const i = g.count++; g.setMatrixAt(i, m.matrixWorld); if (suit === 2) g.geometry.attributes.iV.setX(i, b.seen); else if (suit) { const a = g.geometry.attributes, s = p.uS.value, c = p.uA.value; a.iS.setXYZW(i, s.r, s.g, s.b, p.uK.value); a.iA.setXYZ(i, c.r, c.g, c.b); } }
    }
    for (const g of this.groups.values()) if (g.visible = g.count > 0) { g.instanceMatrix.needsUpdate = true; const a = g.geometry.attributes; if (a.iV) a.iV.needsUpdate = true; if (a.iS) a.iS.needsUpdate = a.iA.needsUpdate = true; }
  }

  // ---------- soft patches: dark ones under things, warm ones around lamps ----------
  // Each patch is a soft-edged box. box = half width, half depth, how far it fades out, how strong. turn 1 always faces you.
  patch(n, warm) {
    const g = new THREE.PlaneGeometry(2, 2); g.setAttribute('box', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: warm ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 box,tint;varying vec2 p;varying vec4 b,c;void main(){ b=box;c=tint;p=position.xy*(box.xy+box.z); vec4 w; if(tint.a>.5){ w=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); w.xy+=p; w.z+=.3; } else w=viewMatrix*instanceMatrix*vec4(p,0.,1.); gl_Position=projectionMatrix*w; }`,
      fragmentShader: `varying vec2 p;varying vec4 b,c;void main(){ float d=1.-clamp(length(max(abs(p)-b.xy,0.))/b.z,0.,1.); gl_FragColor=vec4(c.rgb,d*d*b.w); }` }), n);
    m.frustumCulled = false; m.renderOrder = 1; m.count = 0; this.scene.add(m); return m;
  }
  lay(m, x, y, z, hx, hz, fade, k, c = [.07, .055, .08], face = 'up', round = 0) {
    const i = m.count; if (i >= m.instanceMatrix.count || k <= .01) return; const O = this.O; O.position.set(x, y, z); O.scale.set(1, 1, 1); O.rotation.set(face === 'up' ? -Math.PI / 2 : 0, face === 'x' ? Math.PI / 2 : face === '-x' ? -Math.PI / 2 : face === '-z' ? Math.PI : 0, 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); const g = m.geometry.attributes; g.box.setXYZW(i, hx, hz, fade, k); g.tint.setXYZW(i, c[0], c[1], c[2], round); m.count++;
  }
  sent(m) { m.instanceMatrix.needsUpdate = m.geometry.attributes.box.needsUpdate = m.geometry.attributes.tint.needsUpdate = true; }
  zone(zone, town) { // work out once per zone where everything stands and which way each lamp shines
    this.place = zone; this.tick = 0; this.spots = zone.blocks.filter(s => s.y0 < .05 && s.y1 > .35 && !['slice', 'era', 'step', 'skull', 'hub', 'arm', 'fist'].includes(s.kind) && s.x1 - s.x0 < 60).map(s => ({ x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, hx: (s.x1 - s.x0) / 2, hz: (s.z1 - s.z0) / 2, fade: Math.min(.6, .2 + (s.y1 - s.y0) * .16), k: .46, of: s.chunks ? s.chunks.filter(c => c.y0 < .05) : s.max ? [s] : [] }));
    const solid = (x, y, z) => zone.blocks.some(s => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1 && z > s.z0 && z < s.z1), down = (x, y, z) => y - SNAP.ray(x, y, z, 0, -1, 0, 9), C = new THREE.Color(); this.lamps = [];
    for (const l of town.lights) {
      const [x0, x1, y0, y1, z0, z1] = l.q, w = x1 - x0, h = y1 - y0, d = z1 - z0, x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2, c = C.setHex(l.c).toArray().map((v, i) => v * [1, .78, .5][i]); if (l.c === 0xe8412e || l.c === 0xe58aa8) continue; // tail lights and pink neon trim keep to themselves
      const near = l.of?.chunks ? [l.of.chunks.reduce((a, b) => { const q = o => Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.y0 - y, 0, y - o.y1), Math.max(o.z0 - z, 0, z - o.z1)); return q(b) < q(a) ? b : a; })] : l.of?.max ? [l.of] : [], glare = [c[0], c[1] * .72, c[2] * .6], put = (...a) => this.lamps.push({ a, of: near, top: l.post || Math.max(w, h, d) < .75 });
      if (l.post) { put(x, y, z, .05, .05, .85, .5, glare, 'up', 1); put(x, l.floor + .03, z, .2, .2, 2.5, .3, c); continue; }
      if (h < .16 && y0 > 1.9 && Math.max(w, d) > .25) { const f = down(x, y0 - .12, z); if (y0 - f < 7 && y0 - f > 1) put(x, f + .03, z, w / 2, d / 2, 1.7, .24, c); continue; } // a strip on a ceiling lights the floor below
      const flat = w < d ? 'x' : 'z', lo = flat === 'x' ? solid(x0 - .04, y, z) : solid(x, y, z0 - .04), hi = flat === 'x' ? solid(x1 + .04, y, z) : solid(x, y, z1 + .04); if (lo === hi) continue; const s = lo ? 1 : -1, back = flat === 'x' ? (lo ? x0 : x1) : lo ? z0 : z1, out = back + s * .035, hw = (flat === 'x' ? d : w) / 2, small = Math.max(hw * 2, h) < .75;
      const face = (s < 0 ? '-' : '') + flat; flat === 'x' ? put(out, y, z, hw, h / 2, small ? .8 : .5, small ? .34 : .2, c, face) : put(x, y, out, hw, h / 2, small ? .8 : .5, small ? .34 : .2, c, face); if (small) put(flat === 'x' ? back + s * .2 : x, y, flat === 'z' ? back + s * .2 : z, .04, .04, .5, .4, glare, 'up', 1);
      if (y < 3.2 && hw > .5) { const o = back + s * 1.05, fx = flat === 'x' ? o : x, fz = flat === 'x' ? z : o; if (solid(fx, y, fz)) continue; const f = down(fx, y, fz); flat === 'x' ? put(fx, f + .03, fz, .25, hw * .8, 1, .17, c) : put(fx, f + .03, fz, hw * .8, .25, 1, .17, c); }
    }
  }
  steady(cam) { // things that only change when a wall goes or comes back. On a big map, only what is near enough to notice
    const c = cam.position, big = this.place.big, near = (x, z) => !big || (x - c.x) ** 2 + (z - c.z) ** 2 < 3600, up = l => l.every(c => !c.home || c.y1 > c.home[1] - .1); this.still.count = this.shine.count = 0;
    if (this.on.ground) for (const s of this.spots) if (near(s.x, s.z) && up(s.of)) this.lay(this.still, s.x, .022, s.z, s.hx, s.hz, s.fade, s.k); if (this.on.glow) for (const l of this.lamps) if (near(l.a[0], l.a[2]) && (!this.few || l.top) && up(l.of)) this.lay(this.shine, ...l.a); this.sent(this.still); this.sent(this.shine);
  }
  moving({ bodies, fakes, hero, sim }) {
    const m = this.under; m.count = 0; if (!this.on.ground) return; const ray = SNAP.ray;
    const foot = b => { if (!b.g.visible) return; const p = b.g.position, y = p.y + .3 - ray(p.x, p.y + .3, p.z, 0, -1, 0, 7), up = Math.max(0, p.y - y); this.lay(m, p.x, y + .03, p.z, .12, .12, .5 + up * .12, .8 * Math.max(0, 1 - up / 5) * (b.seen > .98 ? 1 : b.seen * .5)); }; bodies.forEach(foot); fakes.forEach(foot); foot(hero);
    for (const p of sim.packs) if (p && p.wait <= 0) this.lay(m, p.x, p.y + .03, p.z, .22, .16, .34, .4); for (const c of sim.cores) this.lay(m, c.x, c.y + .03, c.z, .05, .05, .28, .36); for (const p of sim.items) if (p) this.lay(m, p.x, p.y + .03, p.z, .3, .3, .28, .36); this.sent(m);
  }
  before(cam, all) { this.clock.value = all.t; this.robots(cam, [...all.bodies, ...all.fakes, all.hero]); this.moving(all); if (this.tick-- <= 0) { this.tick = 12; this.steady(cam); } }
}
