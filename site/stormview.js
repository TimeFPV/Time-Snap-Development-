// How the storm of battle royale looks: the black-and-white inside, the torn paper wall around it, and the little map. Where it is comes from storm.js.
class STORMVIEW {
  constructor(scene, ink, box, phone) {
    this.ink = ink; this.box = box; this.storm = null; this.max = 2400; const n = this.max * 4, ix = []; for (let i = 0; i < this.max; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix); g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform float t;float h(float n){return fract(sin(n*91.7)*4375.5);}
        void main(){ float y=p.y/13.,s=(p.x+p.z*1.37)*2.2,a=floor(s),q=h(a),top=.35+.65*h(a*1.3+floor(t*5.+q*7.)*.17); if(y>top)discard;
          float bar=step(.5,h(a*2.1+floor(t*7.+q*3.)*.31)),far=smoothstep(1.5,5.,distance(p,cameraPosition)); // uneven strips of paper and ink, flickering like a film that slips
          vec3 c=mix(vec3(.97,.95,.92),vec3(.09,.08,.1),bar*.9); float e=smoothstep(.07,.0,y); c=mix(c,vec3(.09,.08,.1),e*.9); gl_FragColor=vec4(c,max((1.-y/top)*.62,e*.9)*mix(.25,1.,far)); }` });
    this.wall = new THREE.Mesh(g, this.mat); this.wall.frustumCulled = false; this.wall.visible = false; this.wall.renderOrder = 7; scene.add(this.wall);
    this.cv = box.appendChild(document.createElement('canvas')); this.k = phone ? 2 : 3; this.back = document.createElement('canvas'); this.fog = document.createElement('canvas'); this.next = 0;
  }
  set(storm, zone) { // a new match: storm or null
    this.storm = storm; const u = this.ink.u; u.son.value = storm ? 1 : 0; this.wall.visible = !!storm; this.box.hidden = !storm; this.tex?.dispose(); this.tex = null; if (!storm) return;
    const { w, h, at, full, L } = storm, d = new Uint16Array(w * h); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(at[i] / full); const t = this.tex = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; u.st.value = t; u.sb.value.set(L.x0 - 1, L.z0 - 1, w * 2, h * 2);
    const k = this.k, W = Math.round((L.x1 - L.x0) * k), H = Math.round((L.z1 - L.z0) * k); for (const c of [this.cv, this.back]) { c.width = W; c.height = H; } this.fog.width = w; this.fog.height = h; const g = this.back.getContext('2d'); g.fillStyle = '#4b4a50'; g.fillRect(0, 0, W, H); // the streets, then everything tall enough to matter
    for (const b of zone.solids) { if (b.y1 < 1.9 || b.home?.[1] < 1.9 || b.x1 - b.x0 < .5 || b.z1 - b.z0 < .5 || ['awning', 'post', 'peak'].includes(b.kind)) continue; g.fillStyle = b.y1 > 6 ? '#a39a90' : b.y1 > 3.2 ? '#8d8580' : '#79736f'; g.fillRect((b.x0 - L.x0) * k, (b.z0 - L.z0) * k, (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); } this.next = 0;
  }
  draw(sim, me, yaw, t, seen) { // seen: the robot you watch once you're out
    const S = this.storm; if (!S) return; this.ink.u.now.value = S.time / S.full; this.mat.uniforms.t.value = t; if (t < this.next && t > this.next - 1) return; this.next = t + .06; this.edge(S); this.map(S, sim, me, seen && me ? seen.yaw : yaw, t, seen && me ? seen : me);
  }
  edge(S) { // walk over the grid and put a piece of wall wherever the storm's edge crosses a square
    const { w, h, at, L } = S, T = S.time, P = this.geo.attributes.position.array; let n = 0; const H = 13, c = [0, 0, 0, 0];
    for (let j = 0; j < h - 1 && n < this.max; j++) for (let i = 0; i < w - 1 && n < this.max; i++) {
      const k = j * w + i, a = at[k] - T, b = at[k + 1] - T, d = at[k + w + 1] - T, e = at[k + w] - T; if ((a < 0) === (b < 0) && (b < 0) === (d < 0) && (d < 0) === (e < 0)) continue; let m = 0; const X = L.x0 + i * 2, Z = L.z0 + j * 2;
      const cut = (p, q, x0, z0, x1, z1) => { if ((p < 0) === (q < 0) || m > 2) return; const f = p / (p - q); c[m++] = x0 + (x1 - x0) * f; c[m++] = z0 + (z1 - z0) * f; }; cut(a, b, X, Z, X + 2, Z); cut(b, d, X + 2, Z, X + 2, Z + 2); cut(d, e, X + 2, Z + 2, X, Z + 2); cut(e, a, X, Z + 2, X, Z); if (m < 4) continue;
      const o = n++ * 12; P[o] = P[o + 6] = c[0]; P[o + 2] = P[o + 8] = c[1]; P[o + 3] = P[o + 9] = c[2]; P[o + 5] = P[o + 11] = c[3]; P[o + 1] = P[o + 4] = 0; P[o + 7] = P[o + 10] = H;
    }
    this.geo.setDrawRange(0, n * 6); this.geo.attributes.position.needsUpdate = true;
  }
  map(S, sim, me, yaw, t, spot) {
    const g = this.cv.getContext('2d'), f = this.fog.getContext('2d'), { w, h, at, own, L } = S, k = this.k, W = this.cv.width, H = this.cv.height, d = f.createImageData(w, h), leg = S.legs[Math.max(0, S.leg)], hot = S.leg >= 0 ? leg.a : -2, glow = 95 + Math.sin(t * 5) * 45;
    for (let i = 0; i < w * h; i++) { const o = i * 4; if (at[i] < S.time) { d.data[o] = 255; d.data[o + 1] = 246; d.data[o + 2] = 232; d.data[o + 3] = 222; } else if (own[i] === hot) { d.data[o] = 255; d.data[o + 1] = 150; d.data[o + 2] = 40; d.data[o + 3] = glow; } } f.putImageData(d, 0, 0);
    g.drawImage(this.back, 0, 0); g.drawImage(this.fog, -k, -k, w * 2 * k, h * 2 * k); const X = x => (x - L.x0) * k, Y = z => (z - L.z0) * k, u = k * 2.1;
    g.lineWidth = u * .9; g.strokeStyle = '#211f27'; g.fillStyle = '#fff1dc'; g.beginPath(); g.arc(X(0), Y(0), u * 3.4, 0, 7); g.fill(); g.stroke(); const a = S.aim * Math.PI * 2; g.strokeStyle = '#e2492f'; g.lineWidth = u * 1.2; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(0) + Math.sin(a) * u * 3.2, Y(0) - Math.cos(a) * u * 3.2); g.stroke();
    if (!me) return; for (const r of sim.robots) if (r !== me && r.alive && r.team >= 0 && r.team === me.team) { g.fillStyle = '#ffb52e'; g.strokeStyle = '#211f27'; g.lineWidth = u * .6; g.beginPath(); g.arc(X(r.x), Y(r.z), u * 1.5, 0, 7); g.fill(); g.stroke(); }
    if (spot?.alive) { g.save(); g.translate(X(spot.x), Y(spot.z)); g.rotate(-yaw); g.fillStyle = '#ff3f9f'; g.strokeStyle = '#fff'; g.lineWidth = u * .7; g.beginPath(); g.moveTo(0, -u * 2.9); g.lineTo(u * 1.9, u * 2); g.lineTo(0, u * 1); g.lineTo(-u * 1.9, u * 2); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  }
}
