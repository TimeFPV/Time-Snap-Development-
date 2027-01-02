// How everything looks: the robot, the weapons, the five zones, the sunset, and the ink and manga pass over the top.
const ART = (() => {
const { K } = MAP, TAU = Math.PI * 2, HALF = Math.PI / 2, WRIST = { r: [.022, -.02, .088], l: [-.05, -.055, .05] };
let seed = 7; const rand = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = (seed & 0xfffffff) / 0x10000000; return b === undefined ? r * a : a + (b - a) * r; };

const C = { cream: 0xf0cdb0, dark: 0x574a49, black: 0x2c2425, dial: 0xffeacb, gun: 0x40363b, steel: 0x6e6063, trim: 0xe2632f, wood: 0xa5603f, brass: 0xd9a04c, sand: 0xff6fb0, plate: 0x8d8288 };
// What each color is made of: 1 paint, 2 bare metal, 4 concrete, 5 brick, 6 wood, 7 sheet steel. Anything else stays plain.
const FINISH = new Map([...[C.cream, C.trim, K.orange, K.olive].map(c => [c, 1]), ...[C.gun, C.steel, C.brass, C.plate].map(c => [c, 2]), ...[K.stone, K.mauve, K.plum, K.pink, K.cream, K.grey, K.sand, K.white].map(c => [c, 4]), ...[K.rust, K.hot, K.wine].map(c => [c, 5]), ...[K.crate, C.wood].map(c => [c, 6])]);
const FIXED = new Set([K.dark, K.metal]), SKIN = { can: 7, pile: 7, tin: 7, shedroof: 7, car: 1, crate: 6 }; // some things are one material whatever their color
const LOOK = { uPat: { value: 1 }, uGloss: { value: 1 } }; // the switches behind Wall patterns and Highlights in Settings

// ---------- shape building: many coloured shapes joined into one ----------
class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.f = []; this.skin = 0; } // f = what each corner is made of, see FINISH
  add(g, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), c = new THREE.Color(color), o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, H = color === 0xffffff && g.attributes.color, M = H && g.attributes.fin, kind = this.skin && !FIXED.has(color) ? this.skin : FINISH.get(color) || 0, high = this.tall ?? scale[1], fin = (kind === 5 && high < 1.3) || (kind === 4 && high < .6) ? 0 : kind; // painted signs and small boxes aren't brick
    for (let i = 0; i < P.count; i++) { if (H) c.fromBufferAttribute(H, i); v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); this.f.push(M ? M.getX(i) : fin); }
    if (g.index) for (const i of g.index.array) this.i.push(i + o); else for (let i = 0; i < P.count; i++) this.i.push(i + o);
    return this;
  }
  box(x, y, z, w, h, d, c, rot) { return this.add(BOX, c, [x, y, z], rot, [w, h, d]); }
  span(x0, x1, y0, y1, z0, z1, c) { return this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c); }
  rod(a, b, r, c, r2 = r, seg = 8) { // a cylinder from point a to point b
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q), m = A.add(B).multiplyScalar(.5);
    return this.add(new THREE.CylinderGeometry(r2, r, d.length(), seg), c, m.toArray(), [e.x, e.y, e.z]);
  }
  egg(a, b, r, c, seg, over = 1.12) { // a soft bulging plate from point a to point b
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q), m = A.add(B).multiplyScalar(.5);
    return this.add(soft(r, d.length() / 2 * over, r, 2.6, seg), c, m.toArray(), [e.x, e.y, e.z]);
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('fin', new THREE.Float32BufferAttribute(this.f, 1)); g.setIndex(this.i); return g; }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
class Rec { // stands in for a Bag while a breakable block is being drawn
  constructor() { this.list = []; }
  add(...a) { this.list.push({ f: 'add', a, c: a[2] || [0, 0, 0] }); return this; }
  box(x, y, z, w, h, d, c, rot) { this.list.push(rot ? { f: 'box', a: [x, y, z, w, h, d, c, rot], c: [x, y, z] } : { q: [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2], col: c }); return this; }
  span(x0, x1, y0, y1, z0, z1, c) { this.list.push({ q: [x0, x1, y0, y1, z0, z1], col: c }); return this; }
  rod(...a) { this.list.push({ f: 'rod', a, c: a[0].map((v, i) => (v + a[1][i]) / 2) }); return this; }
  cut(k, bag) { const e = k.edge, X = [e[0] ? -1e9 : k.x0, e[1] ? 1e9 : k.x1], Y = [e[2] ? -1e9 : k.y0, e[3] ? 1e9 : k.y1], Z = [e[4] ? -1e9 : k.z0, e[5] ? 1e9 : k.z1], from = bag.p.length / 3;
    for (const o of this.list) { if (o.q) { bag.tall = o.q[3] - o.q[2]; const q = [Math.max(o.q[0], X[0]), Math.min(o.q[1], X[1]), Math.max(o.q[2], Y[0]), Math.min(o.q[3], Y[1]), Math.max(o.q[4], Z[0]), Math.min(o.q[5], Z[1])]; if (q[1] - q[0] > 1e-4 && q[3] - q[2] > 1e-4 && q[5] - q[4] > 1e-4) bag.span(...q, o.col); } else if (o.c[0] >= X[0] && o.c[0] < X[1] && o.c[1] >= Y[0] && o.c[1] < Y[1] && o.c[2] >= Z[0] && o.c[2] < Z[1]) bag[o.f](...o.a); bag.tall = null; } return [from, bag.p.length / 3]; }
}
// Two painted surfaces in exactly the same place fight over every pixel, and the picture flickers as you move.
// So wherever boxes share a plane, the smaller one is lifted off the bigger one by a centimetre or so.
function settle(bags, gap = .014) {
  const faces = [];
  bags.forEach((b, bag) => { const p = b.p, n = b.n, c = b.c; for (let v = 0; v + 3 < p.length / 3; v += 4) for (let a = 0; a < 3; a++) {
    const sg = n[v * 3 + a]; if (Math.abs(sg) < .9999) continue; const at = p[v * 3 + a], u = (a + 1) % 3, w = (a + 2) % 3; if (a === 1 && sg < 0 && at < .02) break; let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9, ok = true;
    for (let i = v; i < v + 4; i++) { const U = p[i * 3 + u], Q = p[i * 3 + w]; if (Math.abs(p[i * 3 + a] - at) > 1e-5 || Math.abs(n[i * 3 + a] - sg) > 1e-4) ok = false; u0 = Math.min(u0, U); u1 = Math.max(u1, U); w0 = Math.min(w0, Q); w1 = Math.max(w1, Q); }
    for (let i = v; ok && i < v + 4; i++) { const U = p[i * 3 + u], Q = p[i * 3 + w]; if ((U - u0 > 1e-4 && u1 - U > 1e-4) || (Q - w0 > 1e-4 && w1 - Q > 1e-4)) ok = false; }
    if (ok && u1 - u0 > .01 && w1 - w0 > .01) faces.push({ bag, v, a, s: Math.sign(sg), at, was: at, u0, u1, w0, w1, size: (u1 - u0) * (w1 - w0), c: c[v * 3] * 65025 + c[v * 3 + 1] * 255 + c[v * 3 + 2] }); break; } });
  const grid = new Map(), CELL = 4; faces.sort((a, b) => b.size - a.size); let moved = 0;
  for (const f of faces) {
    const near = new Set(), keys = []; for (let i = Math.floor(f.u0 / CELL); i <= Math.floor(f.u1 / CELL); i++) for (let j = Math.floor(f.w0 / CELL); j <= Math.floor(f.w1 / CELL); j++) for (let k = Math.floor(f.at - .5); k <= Math.floor(f.at + .5); k++) { const key = `${f.a}${f.s}|${i}|${j}|${k}`; if (k === Math.floor(f.at)) keys.push(key); for (const o of grid.get(key) || []) near.add(o); }
    const rivals = [...near].filter(o => (o.c !== f.c || o.bag !== f.bag) && Math.min(o.u1, f.u1) - Math.max(o.u0, f.u0) > .015 && Math.min(o.w1, f.w1) - Math.max(o.w0, f.w0) > .015).sort((a, b) => (a.at - b.at) * f.s);
    for (const o of rivals) if (Math.abs(o.at - f.at) < gap - 1e-4) f.at = o.at + gap * f.s;
    if (f.at !== f.was) { moved++; const p = bags[f.bag].p, v0 = Math.floor(f.v / 4) * 4; for (let i = v0; i < v0 + 4; i++) p[i * 3 + f.a] = f.at; }
    for (const key of keys) { if (!grid.has(key)) grid.set(key, []); grid.get(key).push(f); }
  }
  return moved;
}
function soft(rx, ry, rz, e = 2, seg = 14) { // between a ball (e = 2) and a box (e = 8)
  const g = new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * .7))), P = g.attributes.position, N = g.attributes.normal, n = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = Math.pow(Math.abs(x) ** e + Math.abs(y) ** e + Math.abs(z) ** e, -1 / e), k = (v, r) => Math.sign(v) * Math.abs(v * f) ** (e - 1) / r;
    P.setXYZ(i, x * f * rx, y * f * ry, z * f * rz); n.set(k(x, rx), k(y, ry), k(z, rz)).normalize(); N.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

// ---------- materials ----------
// The alpha channel carries which way each surface faces, so the ink pass can find edges.
const ramp = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 4, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
function ink(mat, opt = {}) {
  mat.onBeforeCompile = s => {
    const lit = !mat.isMeshBasicMaterial; if (lit) { Object.assign(s.uniforms, LOOK);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fin;varying float vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fin;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vF;uniform float uPat,uGloss;'); }
    if (lit && !opt.grunge && !opt.road) s.fragmentShader = s.fragmentShader.replace('#include <output_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      if(uGloss>.5&&vF>.5){ float met=step(1.5,vF)*step(vF,2.5); vec3 V=normalize(vViewPosition),Lg=directionalLights[0].direction; // a hard cartoon glint, and a warm edge that lifts dark guns out of the shade
        float lit=smoothstep(.02,.25,dot(reflectedLight.directDiffuse,vec3(.333))/max(.02,dot(diffuseColor.rgb,vec3(.333)))),h=max(0.,dot(normal,normalize(Lg+V)));
        float glint=mix(.2*smoothstep(.962,.974,h),.34*smoothstep(.925,.94,h)+.1*smoothstep(.74,.78,h),met)*lit, up=smoothstep(-.35,.25,inverseTransformDirection(normal,viewMatrix).y);
        float rim=smoothstep(.5,.92,1.-max(0.,dot(normal,V)))*up*mix(.13,.26,met)*(.55+.45*lit);
        outgoingLight+=vec3(1.,.9,.74)*glint+vec3(1.,.84,.64)*rim; }
      #endif
      #include <output_fragment>`);
    if (opt.road) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
      if(uPat>.5){ vec2 q=vW.xz; float sz=max(length(dFdx(q)),length(dFdy(q))),nr=1.-smoothstep(.008,.035,sz),g=vn(q*26.); diffuseColor.rgb*=1.+nr*(.09*smoothstep(.7,.82,g)-.12*smoothstep(.32,.2,g)); diffuseColor.rgb*=1.-.07*smoothstep(.5,.62,vn(q*.7+4.))*(1.-smoothstep(.03,.12,sz)); }`); }
    if (opt.grunge) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a=abs(vWN); vec2 q=a.y>.6?vW.xz:(a.x>a.z?vW.zy:vW.xy); float up=step(.6,a.y),sz=max(length(dFdx(q)),length(dFdy(q))),far=1.-smoothstep(.02,.09,sz),under=step(vWN.y,-.6);
        float drip=vn(vec2(q.x*5.,q.y*.45+3.))*vn(vec2(q.x*13.,q.y*1.1)); float blot=vn(q*.9)*.6+vn(q*3.7)*.4;
        float stain=mix(smoothstep(.36,.56,drip),smoothstep(.58,.8,blot),up);
        diffuseColor.rgb*=1.-.15*stain*far*(1.-.5*under); diffuseColor.rgb*=1.+.09*smoothstep(.54,.74,vn(q*2.3+9.))*far*(1.-under);
        float cr=abs(vn(q*1.6+3.)-.5)+abs(vn(q*7.)-.5)*.12,cw=sz*1.6; diffuseColor.rgb*=1.-.42*smoothstep(.022+cw,.006,cr)*step(.62,vn(q*.5+7.))*(1.-smoothstep(.006,.02,sz))*(1.-under);
        if(uPat>.5&&vF>3.5){ float nr=1.-smoothstep(.012,.05,sz);
          if(vF<4.5){ vec2 b=q/vec2(2.4,1.3),f=(.5-abs(fract(b)-.5))*vec2(2.4,1.3); float seam=1.-smoothstep(.008,.014+sz,min(f.x,f.y)); vec2 o=abs(fract(b*vec2(2.,1.))-.5)*vec2(1.2,1.3); float hole=(1.-smoothstep(.024,.03+sz,length(o)))*(1.-up); diffuseColor.rgb*=1.+(h21(floor(b))-.5)*.09*nr; diffuseColor.rgb*=1.-nr*(.3*seam+.28*hole)*(1.-under); }
          else if(vF<5.5){ if(up<.5){ float r=floor(q.y/.2); vec2 b=vec2(q.x/.52+.5*mod(r,2.),q.y/.2),f=(.5-abs(fract(b)-.5))*vec2(.52,.2); float m=1.-smoothstep(.007,.013+sz,min(f.x,f.y)),t=h21(floor(b)); diffuseColor.rgb*=1.+nr*((t-.5)*.24+.1*step(.9,t)); diffuseColor.rgb*=1.-.34*m*nr; } }
          else if(vF<6.5){ float r=floor(q.y/.24),f=(.5-abs(fract(q.y/.24)-.5))*.24,m=1.-smoothstep(.006,.011+sz,f),g=vn(vec2(q.x*1.7+r*7.,q.y*34.)); diffuseColor.rgb*=1.+nr*((h21(vec2(r,3.))-.5)*.2-.16*smoothstep(.55,.7,g)); diffuseColor.rgb*=1.-.4*m*nr; }
          else { float r=vn(q*vec2(1.1,.8)+5.)*.5+vn(q*vec2(6.,3.1))*.3+vn(q*17.)*.2,e=smoothstep(.64,.7,r)*nr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.19,.12),e*.38); diffuseColor.rgb*=1.+nr*.16*smoothstep(.74,.8,vn(vec2(q.x*3.+q.y*9.,q.y*21.)))*(1.-e); } } }`);
    }
    if (opt.suit) { const many = opt.crowd; // cream becomes the robot's own colour, orange becomes its accent
      if (!many) Object.assign(s.uniforms, mat.paint); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;' + (many ? 'attribute vec4 iS;attribute vec3 iA;varying vec4 vS;varying vec3 vA;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;' + (many ? 'vS=iS;vA=iA;' : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;' + (many ? 'varying vec4 vS;varying vec3 vA;' : 'uniform vec3 uS,uA;uniform float uK;')).replace('#include <color_fragment>', `#include <color_fragment>
      { ${many ? 'vec3 uS=vS.rgb,uA=vA;float uK=floor(vS.a+.5);' : ''} float a=1.-smoothstep(.02,.05,distance(vColor,vec3(.9412,.8039,.6902))),b=1.-smoothstep(.02,.05,distance(vColor,vec3(.8863,.3882,.1843))); float m=0.;
        if(uK>.5&&uK<1.5)m=step(.5,fract((vO.y+vO.x*.6)*9.)); else if(uK<2.5&&uK>1.5)m=step(0.,vO.x); else if(uK>2.5&&uK<3.5)m=1.-smoothstep(.3,.34,length(fract(vec2(atan(vO.x,vO.z)*2.2,vO.y*13.))-.5)); else if(uK>3.5&&uK<4.5)m=mod(floor(vO.x*14.)+floor(vO.y*14.)+floor(vO.z*14.),2.); else if(uK>4.5)m=smoothstep(-.2,.35,vO.y-.05);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(uS,uA,m),a); diffuseColor.rgb=mix(diffuseColor.rgb,uA,b); }`);
    }
    s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + (lit ? 'gl_FragColor.a=.55+.35*dot(inverseTransformDirection(normal,viewMatrix),vec3(.3,.85,-.6));' : `gl_FragColor.a=${(opt.id || .99).toFixed(2)};`));
  };
  mat.customProgramCacheKey = () => JSON.stringify(opt) + mat.type; return mat;
}
const toon = (o, opt) => ink(new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...o }), opt);
const flat = (o, opt) => ink(new THREE.MeshBasicMaterial(o), opt);
const add = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...o });

// ---------- the robot, measured from the six-view sheet (1.85 m to the top of the head) ----------
const LU = .27, LF = .31, SHOULDER = [.235, 1.245, 0]; // upper arm, forearm
function robotParts(seg) {
  const P = {}, lo = seg < 10; for (const k of ['torso', 'head', 'thigh', 'shin', 'boot', 'badge', 'upper', 'fore', 'handR', 'handL', 'openR', 'openL', 'jet', 'spring']) P[k] = new Bag(); const { torso, head, thigh, shin, boot, badge } = P;
  frame(torso, seg, lo); CHESTS.classic.add(torso, null, lo, seg); CHESTS.classic.trim(badge);
  for (const s of [-1, 1]) { P.jet.add(soft(.072, .17, .075, 2.8, 12), C.trim, [s * .1, 1.12, .25]); P.jet.add(new THREE.CylinderGeometry(.04, .065, .09, 12), C.gun, [s * .1, .93, .25]); P.jet.add(new THREE.TorusGeometry(.074, .012, 6, 16), C.brass, [s * .1, 1.17, .25], [HALF, 0, 0]); } P.jet.box(0, 1.14, .2, .2, .16, .06, C.gun);
  // head: origin at the neck, 1.36 m up
  head.add(soft(.32, .245, .275, 3.7, seg + 8), C.cream, [0, .25, 0]);
  for (const s of [-1, 1]) {
    head.add(new THREE.CylinderGeometry(.1, .108, .075, lo ? 10 : 18), C.cream, [s * .33, .22, .02], [0, 0, HALF]); head.add(new THREE.CylinderGeometry(.062, .062, .02, lo ? 8 : 16), C.dark, [s * .372, .22, .02], [0, 0, HALF]);
    if (!lo) { head.box(s * .384, .22, .02, .006, .014, .055, C.black); head.add(soft(.018, .018, .01, 2, 6), C.dark, [s * .18, .25, .277]); head.box(s * .15, .47, -.16, .035, .006, .008, C.black, [0, s * .5, s * .4]); }
  }
  if (!lo) for (let i = -1; i < 2; i++) head.box(i * .045, .15, .272, .02, .07, .014, C.black);
  // arms: each piece hangs down from its joint, and the wrist is a real ball that both sides cover
  ARMS.classic.upper(P.upper, lo, seg); ARMS.classic.fore(P.fore, lo, seg);
  for (const [b, s] of [[P.openR, -1], [P.openL, 1]]) { // the same five digits hanging loose, for when there's nothing to hold. The wrist is at 0, the palm faces the leg
    b.add(soft(.046, .046, .046, 2, seg - 2), C.dark); b.rod([0, 0, 0], [0, -.05, 0], .04, C.dark, .036, 9); b.add(soft(.036, .052, .052, 2.8, seg - 2), C.cream, [0, -.078, 0]);
    for (let i = 0; i < 4; i++) { const z = -.039 + i * .026, l = [.9, 1, .96, .78][i], a = [0, -.118, z], m = [s * .008, -.118 - .038 * l, z * 1.06], e = [s * .026, -.118 - .072 * l, z * 1.04]; b.rod(a, m, .0145, C.cream, .0142, 7); b.add(soft(.0142, .0142, .0142, 2, 7), C.dark, m); b.rod(m, e, .0138, C.cream, .0125, 7); b.add(soft(.0127, .0127, .0127, 2, 7), C.cream, e); }
    const a = [s * .012, -.06, -.04], m = [s * .026, -.092, -.07], e = [s * .032, -.126, -.074]; b.rod(a, m, .0165, C.cream, .0155, 7); b.add(soft(.0155, .0155, .0155, 2, 7), C.dark, m); b.rod(m, e, .015, C.cream, .0135, 7); b.add(soft(.0137, .0137, .0137, 2, 7), C.cream, e); }
  for (const [b, s, w] of [[P.handR, -1, WRIST.r], [P.handL, 1, WRIST.l]]) { // a palm, four fingers and a separate thumb, wrapped round something
    b.add(soft(.046, .046, .046, 2, seg - 2), C.dark, w); b.rod(w, [w[0] * .4, w[1] * .4, w[2] * .4], .04, C.dark, .042, 9); b.add(soft(.05, .058, .06, 2.4, seg - 2), C.cream, [0, 0, 0]);
    for (let i = 0; i < 4; i++) { const f = -.042 + i * .029, y = -.01 + (s < 0 ? 0 : (i - 1.5) * -.012); b.rod([s * .03, y - .035, f], [s * .075, y - .012, f], .0145, C.cream, .0145, 6); b.rod([s * .075, y - .012, f], [s * .07, y + .03, f], .0135, C.cream, .012, 6); } b.rod([-s * .02, .03, .02], [s * .02, .07, -.045], .0165, C.cream, .014, 6);
  }
  // legs: hip, knee, then a boot that can stay flat on the ground
  LEGS.classic.thigh(thigh, lo, seg); LEGS.classic.shin(shin, lo, seg); LEGS.classic.boot(boot, lo, seg);
  for (let i = 0; i < 4; i++) P.spring.add(new THREE.TorusGeometry(.11 - i * .006, .016, 6, 18), i % 2 ? C.brass : C.trim, [0, -.14 - i * .012, -.05], [HALF, 0, 0]);
  return P;
}
const TOPPER = { ball: b => b.add(soft(.058, .058, .058, 2, 12), C.cream), star: b => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + HALF, r = i % 2 ? .04 : .09; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } b.add(new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }), C.trim, [0, .02, -.015]); },
  gear: b => { b.add(new THREE.CylinderGeometry(.06, .06, .035, 16), C.brass, [0, .02, 0], [HALF, 0, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.box(Math.cos(a) * .067, .02 + Math.sin(a) * .067, 0, .026, .026, .035, C.brass, [0, 0, a]); } b.add(new THREE.CylinderGeometry(.02, .02, .045, 10), C.dark, [0, .02, 0], [HALF, 0, 0]); },
  heart: b => { const s = new THREE.Shape(); s.moveTo(0, -.06); s.bezierCurveTo(.1, 0, .09, .09, .035, .08); s.quadraticCurveTo(.005, .075, 0, .045); s.quadraticCurveTo(-.005, .075, -.035, .08); s.bezierCurveTo(-.09, .09, -.1, 0, 0, -.06); b.add(new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 6 }), C.trim, [0, .02, -.015]); },
  bolt: b => { const s = new THREE.Shape([[.02, .11], [-.045, .01], [-.005, .01], [-.025, -.075], [.05, .03], [.008, .03]].map(p => new THREE.Vector2(...p))); b.add(new THREE.ExtrudeGeometry(s, { depth: .026, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }), 0xffc45e, [0, .02, -.013]); },
  crown: b => { b.add(new THREE.CylinderGeometry(.06, .05, .05, 12, 1), C.brass, [0, .02, 0]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.add(new THREE.ConeGeometry(.018, .05, 6), C.brass, [Math.cos(a) * .05, .065, Math.sin(a) * .05]); b.add(soft(.01, .01, .01, 2, 6), C.trim, [Math.cos(a) * .05, .092, Math.sin(a) * .05]); } } };

Object.assign(TOPPER, { // the front of each one faces the way the robot looks (-z), and the rod ends just under the middle
  moon: b => { const s = new THREE.Shape(); s.absarc(0, 0, .085, .75, TAU - .75, false); s.absarc(.052, 0, .0595, TAU - 1.36, 1.36, true); b.add(new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 14 }), C.cream, [-.01, .045, .015], [0, Math.PI, .35]); for (const [x, y, q] of [[-.058, .055, .012], [-.045, .015, .009], [-.03, .09, .008]]) b.add(new THREE.CylinderGeometry(q, q, .046, 8), C.brass, [-x - .01, y, 0], [HALF, 0, 0]); b.rod([0, -.06, 0], [0, -.03, 0], .02, C.dark); },
  clover: b => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-.03, .02, -.062, .05, -.04, .077); s.quadraticCurveTo(-.016, .096, 0, .07); s.quadraticCurveTo(.016, .096, .04, .077); s.bezierCurveTo(.062, .05, .03, .02, 0, 0); const leaf = new THREE.ExtrudeGeometry(s, { depth: .026, bevelEnabled: true, bevelSize: .005, bevelThickness: .008, bevelSegments: 2, curveSegments: 6 }).translate(0, .006, -.013); for (let i = 0; i < 4; i++) b.add(leaf, C.cream, [0, .05, 0], [0, 0, HALF / 2 + i * HALF]); b.add(soft(.017, .017, .03, 2, 8), C.brass, [0, .05, 0]); b.rod([0, -.06, 0], [0, .03, 0], .014, C.dark); },
  planet: b => { b.add(soft(.062, .062, .062, 2, 12), C.cream, [0, .035, 0]); b.add(new THREE.TorusGeometry(.092, .011, 6, 22), C.brass, [0, .035, 0], [HALF - .3, .28, 0], [1, 1, .8]); b.rod([0, -.06, 0], [0, -.01, 0], .018, C.dark); },
  gem: b => { const flat = g => { g = g.toNonIndexed(); g.computeVertexNormals(); return g; }; b.add(flat(new THREE.CylinderGeometry(.045, .078, .034, 6, 1)), C.cream, [0, .077, 0]); b.add(flat(new THREE.CylinderGeometry(.078, .012, .1, 6, 1)), 0xffb52e, [0, .01, 0]); b.rod([0, -.06, 0], [0, -.03, 0], .022, C.dark); },
  skull: b => { b.add(soft(.074, .06, .068, 2.3, 12), C.cream, [0, .05, 0]); b.add(soft(.046, .03, .04, 3, 8), C.cream, [0, -.008, -.02]); for (const q of [-1, 1]) { b.add(soft(.02, .023, .014, 2, 8), C.black, [q * .031, .042, -.059]); b.box(q * .014, -.02, -.06, .004, .022, .006, C.black); } b.add(new THREE.ConeGeometry(.009, .018, 3), C.black, [0, .012, -.064]); b.rod([0, -.06, 0], [0, -.01, .01], .018, C.dark); },
  flame: b => { const f = (k, z) => { const s = new THREE.Shape(), p = (x, y) => [x * k, y * k]; s.moveTo(...p(0, -.005)); s.bezierCurveTo(...p(.075, -.005), ...p(.095, .06), ...p(.06, .115)); s.quadraticCurveTo(...p(.052, .09), ...p(.036, .085)); s.quadraticCurveTo(...p(.04, .14), ...p(-.012, .185)); s.quadraticCurveTo(...p(-.005, .135), ...p(-.034, .105)); s.quadraticCurveTo(...p(-.046, .115), ...p(-.05, .135)); s.bezierCurveTo(...p(-.1, .07), ...p(-.08, -.005), ...p(0, -.005)); return new THREE.ExtrudeGeometry(s, { depth: z, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 6 }); }; b.add(f(.85, .034), 0xe8792c, [0, -.035, -.017]); b.add(f(.45, .05), 0xffc45e, [.004, -.03, -.025]); b.add(new THREE.CylinderGeometry(.035, .028, .022, 10), C.cream, [0, -.045, 0]); },
  die: b => { b.add(new THREE.OctahedronGeometry(.088), C.cream, [0, .035, 0]); const n = 1 / Math.sqrt(3), at = (sx, sy, sz, list) => { const N = new THREE.Vector3(sx * n, sy * n, sz * n), U = new THREE.Vector3(0, 1, 0).addScaledVector(N, -N.y).normalize(), W = N.clone().cross(U), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), N)); for (const [u, w] of list) { const P = N.clone().multiplyScalar(.088 * n).addScaledVector(U, u).addScaledVector(W, w); b.add(new THREE.CylinderGeometry(.0085, .0085, .005, 8), C.black, [P.x, P.y + .035, P.z], [q.x, q.y, q.z]); } }; const A = [[0, 0]], B = [[0, .018], [0, -.018]], D = [[.022, 0], [-.012, .019], [-.012, -.019]]; at(1, 1, -1, D); at(-1, 1, -1, B); at(1, 1, 1, B); at(-1, 1, 1, A); at(1, -1, -1, A); at(-1, -1, -1, D.map(([u, w]) => [-u, w])); at(1, -1, 1, D.map(([u, w]) => [-u, w])); at(-1, -1, 1, B); b.rod([0, -.06, 0], [0, -.035, 0], .02, C.dark); },
  hourglass: b => { for (const y of [-.042, .122]) b.add(new THREE.CylinderGeometry(.056, .056, .02, 14), C.cream, [0, y, 0]); b.add(new THREE.CylinderGeometry(.044, .009, .072, 12), C.dial, [0, .076, 0]); b.add(new THREE.CylinderGeometry(.009, .044, .072, 12), C.dial, [0, .004, 0]); b.add(new THREE.CylinderGeometry(.0335, .0105, .046, 12), 0xffb52e, [0, .065, 0]); b.add(new THREE.CylinderGeometry(.03, .0465, .026, 12), 0xffb52e, [0, -.018, 0]); for (let i = 0; i < 3; i++) { const a = HALF + i * TAU / 3; b.rod([Math.cos(a) * .049, -.04, Math.sin(a) * .049], [Math.cos(a) * .049, .12, Math.sin(a) * .049], .005, C.brass, .005, 6); } }
});
// ---------- chests: one shell each around the same frame. Same neck, shoulders, waist and clock, and no bigger than the first one ----------
function frame(b, seg, lo) { // what every chest shares: waist with cables, hips, neck, shoulder caps
  b.rod([0, .9, 0], [0, 1, 0], .1, C.dark); b.add(soft(.16, .085, .13, 2.8, seg), C.cream, [0, .845, 0]); b.rod([0, 1.25, .01], [0, 1.4, .01], .075, C.dark);
  for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(.062, .026, 6, lo ? 8 : 14), C.dark, [s * .165, .955, 0]); b.add(new THREE.TorusGeometry(.05, .017, 6, lo ? 7 : 12), C.dark, [s * .07, 1.33, .07], [0, HALF, 0]); b.add(soft(.1, .082, .095, 2.5, seg), C.cream, [s * .235, 1.248, 0]); }
}
function clock(b, lo, r, color, deep) { // the two hands are separate, they turn in Body
  const n = lo ? 12 : 26; b.add(new THREE.CylinderGeometry(r, r + .008, deep, n), color, [0, 1.12, -.205 + deep / 2], [HALF, 0, 0]); b.add(new THREE.CylinderGeometry(.128, .128, .012, n), C.dial, [0, 1.12, -.206], [HALF, 0, 0]);
  if (!lo) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = .108, l = i % 3 ? .018 : .032; b.box(Math.sin(a) * r, 1.12 + Math.cos(a) * r, -.214, .009, l, .004, C.black, [0, 0, a]); }
}
const straps = (b, ring, tube) => { for (const s of [-1, 1]) b.add(soft(.107, .05, .102, 2.6, 10), C.trim, [s * .24, 1.302, 0]); b.add(new THREE.TorusGeometry(ring, tube, 6, 22), C.trim, [0, 1.12, -.205]); };
function slab(g, cuts) { // cuts a flat-sided piece out of a rounded shell. Each cut is [x, y, z, d] and keeps the side where x, y, z times the point is below d
  const P = g.attributes.position; let T = []; for (let i = 0; i < P.count; i += 3) T.push([0, 1, 2].map(k => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)]));
  for (const [a, b, c, d] of cuts) { const out = [], rim = [], f = p => p[0] * a + p[1] * b + p[2] * c - d; for (const t of T) { const poly = []; for (let i = 0; i < t.length; i++) { const p = t[i], q = t[(i + 1) % t.length], u = f(p), v = f(q); if (u <= 0) poly.push(p); if (u * v < 0) { const k = u / (u - v), m = p.map((w, j) => w + (q[j] - w) * k); poly.push(m); rim.push(m); } } if (poly.length > 2) out.push(poly); }
    if (rim.length > 2) { const N = new THREE.Vector3(a, b, c).normalize(), U = (Math.abs(N.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(N).normalize(), W = N.clone().cross(U), m = [0, 1, 2].map(j => rim.reduce((s, p) => s + p[j], 0) / rim.length), at = p => { const v = new THREE.Vector3(p[0] - m[0], p[1] - m[1], p[2] - m[2]); return Math.atan2(v.dot(W), v.dot(U)); }; rim.sort((p, q) => at(p) - at(q)); for (let i = 0; i < rim.length; i++) { const p = rim[i], q = rim[(i + 1) % rim.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-5) out.push([m, p, q]); } } T = out; }
  const pos = []; for (const t of T) for (let i = 1; i + 1 < t.length; i++) pos.push(...t[0], ...t[i], ...t[i + 1]); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return crease(o);
}
const around = (g, a, y) => { const d = [Math.sin(a), 0, -Math.cos(a)]; return touch(g, [d[0] * 2, y, d[2] * 2], [-d[0], 0, -d[2]]); }; // a spot on the shell, a = 0 in front, going round to the robot's sides
const CHESTS = {
  classic: { add(b, g, lo, seg) { b.add(soft(.185, .175, .175, 3.4, seg + 2), C.cream, [0, 1.115, 0]); b.box(0, 1.02, .165, .19, .16, .05, C.dark); clock(b, lo, .158, C.cream, .07); if (lo) return; for (let i = 0; i < 3; i++) b.box(0, .975 + i * .045, .194, .12, .016, .012, C.black); for (const q of [-1, 1]) for (const z of [-.15, .15]) b.add(soft(.016, .016, .012, 2, 6), C.dial, [q * .125, 1.225, z]); },
    trim(b) { straps(b, .15, .02); b.box(0, 1.215, .178, .22, .05, .012, C.trim); } },
  rivet: { square: 5, levels: [[.935, .125, .11, .11], [.95, .158, .138, .135], [.985, .18, .155, .155], [1.24, .185, .158, .16], [1.272, .165, .142, .145], [1.293, .12, .11, .115]],
    add(b, g, lo) { b.add(soft(.18, .168, .03, 8, lo ? 12 : 20), C.cream, [0, 1.115, -.155]); clock(b, lo, .142, C.steel, .03); b.add(soft(.135, .13, .02, 7, lo ? 10 : 16), C.cream, [0, 1.11, .158]); for (let i = -1; i < 2; i++) b.box(0, 1.085 + i * .042, .177, .11, .018, .012, C.black);
      for (const x of [-1, 1]) for (const y of [-1, 1]) { const p = [x * .141, 1.115 + y * .131, -.184]; b.add(new THREE.CylinderGeometry(.021, .024, .018, lo ? 7 : 12), C.steel, p, [-HALF, 0, 0]); if (lo) continue; for (const t of [.6, .6 + HALF]) b.box(p[0], p[1], p[2] - .009, .03, .006, .003, C.black, [0, 0, t]); screw(b, x * .105, 1.11 + y * .1, .177); } },
    trim(b) { straps(b, .142, .012); b.box(0, 1.19, .18, .13, .03, .01, C.trim); } },
  streamline: { square: 2.5, levels: [[.905, .02, .1, .03], [.925, .06, .125, .06], [.96, .11, .142, .095], [1.01, .148, .155, .125], [1.07, .172, .165, .15], [1.14, .185, .17, .166], [1.2, .184, .165, .168], [1.245, .165, .148, .155], [1.277, .13, .12, .13], [1.294, .085, .08, .09]],
    add(b, g, lo) { clock(b, lo, .142, C.steel, .06); b.rod([0, .95, .02], [0, 1.08, .02], .09, C.dark);
      for (const q of [-1, 1]) { for (const a of [1.02, 1.32]) { const [y0, y1] = a > 1.2 ? [1.155, 1.025] : [1.19, .965], pts = Array.from({ length: lo ? 4 : 9 }, (_, i) => around(g, q * (a - i / (lo ? 3 : 8) * .2), y0 + (y1 - y0) * i / (lo ? 3 : 8))); b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), lo ? 4 : 12, .013, 6), C.cream); for (const p of [pts[0], pts[pts.length - 1]]) b.add(soft(.013, .013, .013, 2, 6), C.cream, p); }
        for (let i = 0; i < 4; i++) { const y = 1.065 + i * .038, x = q * (.052 + (i === 3 ? -.006 : 0)); b.box(x, y, back(g, x, y) - .001, i === 3 ? .045 : .06, .016, .014, C.black, [0, q * .22, 0]); } }
      if (lo) return; const seam = [1.27, 1.22, 1.16, 1.1, 1.04, .98, .94].map(y => [0, y, back(g, 0, y)]); for (let i = 1; i < seam.length; i++) b.rod(seam[i - 1], seam[i], .005, C.black, .005, 5); },
    trim(b, g) { straps(b, .142, .012); for (const q of [-1, 1]) { const p = around(g, q * 2.45, 1.1), w = around(g, q * 2.45, 1.2); b.rod(p, w, .013, C.trim, .013, 6); } } },
  workshop: { core: true, cut: .05, levels: [[.935, .125, .125, .12], [.985, .178, .162, .158], [1.235, .185, .168, .166], [1.293, .128, .12, .125]],
    add(b, g, lo) { const P = (cuts, bits = []) => { b.add(slab(g, cuts), C.cream); if (!lo) for (const [x, y, z] of bits) { const f = z < 0; screw(b, x, y, f ? touch(g, [x, y, -2], [0, 0, 1])[2] : back(g, x, y)); } };
      b.add(soft(.158, .165, .142, 4, lo ? 8 : 12), C.dark, [0, 1.112, 0]); clock(b, lo, .142, C.steel, .075);
      for (const y of [1.055, 1.1, 1.145]) b.add(soft(.174, .011, .155, 4, lo ? 8 : 16), C.steel, [0, y, -.002]); // the ribs
      for (const q of [-1, 1]) { P([[-q, 0, 0, -.005], [q * .25, -1, 0, -1.158], [0, 0, 1, .02]], [[q * .135, 1.235, -1]]); P([[-q, 0, 0, -.082], [-q * .2, 1, 0, 1.012], [0, 0, 1, .03]], [[q * .14, 1, -1]]); // front: two up, two down at the sides
        P([[-q, 0, 0, -.118], [0, -1, 0, -1.125], [0, 0, -1, -.03]], [[q * .148, 1.18, 1]]); P([[-q, 0, 0, -.1], [0, 1, 0, 1.113], [0, 0, -1, -.04]], [[q * .145, 1.02, 1]]); }
      P([[1, 0, 0, .074], [-1, 0, 0, .074], [0, 1, 0, 1], [0, 0, 1, -.02]]); P([[1, .18, 0, .31], [-1, .18, 0, .31], [1, -.25, 0, -.158], [-1, -.25, 0, -.158], [0, 0, -1, -.04]]); for (let i = -1; i < 2; i++) b.box(i * .033, 1.11, back(g, 0, 1.11), .014, .08, .012, C.black); },
    trim(b, g) { straps(b, .142, .012); b.box(0, 1.205, back(g, 0, 1.205) + .003, .1, .028, .012, C.trim); } }
};
function chests(n, low) { // every chest: the whole torso, its second color parts, and the piece that flies off a wreck
  const H = { classic: { geo: G.torso, badge: G.badge } }; for (const k in CHESTS) { const d = CHESTS[k], h = H[k] ||= {}; if (d.levels) { const make = (seg, lo) => { const b = new Bag(), g = shell(d.levels, d, seg); frame(b, seg * 2, lo); if (!d.core) b.add(g, C.cream); d.add(b, g, lo); h.g ||= g; return b.geo(); }; h.geo = make(n, false); far.set(h.geo, make(low, true)); const t = new Bag(); d.trim(t, h.g); h.badge = t.geo(); } h.dead = h.geo.clone().translate(0, -1.12, 0); } return H;
}
// ---------- arms: each piece hangs down from its joint. Same length, joints and hands for all of them ----------
// The two halves can turn any way round, so every detail sits on both sides.
const joint = (b, r, seg) => b.add(soft(r, r, r, 2, seg - 2), C.dark), wrist = (b, lo) => { b.rod([0, -.22, 0], [0, -LF + .01, 0], .047, C.dark, .044, 10); b.add(new THREE.CylinderGeometry(.053, .056, .026, lo ? 9 : 14), C.steel, [0, -LF + .034, 0]); };
const ARMS = {
  classic: { upper(b, lo, seg) { joint(b, .062, seg); b.rod([0, 0, 0], [0, -LU, 0], .047, C.dark, .045); b.add(soft(.066, .08, .066, 2.5, seg - 2), C.cream, [0, -.12, 0]); },
    fore(b, lo, seg) { joint(b, .057, seg); b.add(soft(.073, .135, .073, 2.7, seg), C.cream, [0, -.15, 0]); b.rod([0, -.22, 0], [0, -LF + .03, 0], .05, C.dark, .044, 10); b.add(new THREE.CylinderGeometry(.054, .058, .04, 14), C.cream, [0, -LF + .035, 0]); } },
  piston: { upper(b, lo, seg) { const n = lo ? 9 : 16; joint(b, .062, seg); b.add(new THREE.CylinderGeometry(.064, .06, .05, n), C.cream, [0, -.068, 0]); b.rod([0, -.08, 0], [0, -LU, 0], .017, C.plate, .017, 8); b.rod([0, -.135, 0], [0, -.19, 0], .027, C.cream, .027, lo ? 7 : 10); b.rod([0, -.187, 0], [0, -.2, 0], .032, C.steel, .032, lo ? 7 : 10);
      for (const q of [-1, 1]) { b.rod([q * .042, -.07, 0], [q * .042, -LU + .02, 0], .0115, C.dark, .0115, 6); b.rod([0, -.07, q * .042], [0, -LU + .02, q * .042], .0115, C.dark, .0115, 6); } b.add(new THREE.CylinderGeometry(.056, .06, .034, n), C.cream, [0, -LU + .036, 0]); },
    fore(b, lo, seg) { joint(b, .06, seg); for (const q of [-1, 1]) { b.add(new THREE.CylinderGeometry(.034, .034, .012, lo ? 8 : 14), C.steel, [q * .058, 0, 0], [0, 0, HALF]); if (!lo) b.box(q * .0655, 0, 0, .004, .008, .04, C.black); } b.rod([0, -.04, 0], [0, -.25, 0], .058, C.dark, .05, 10);
      const g = shell([[-.25, .05, .05, .05], [-.235, .06, .06, .06], [-.17, .072, .072, .072], [-.09, .072, .072, .072], [-.06, .06, .06, .06], [-.05, .05, .05, .05]], { square: 2.4 }, lo ? 3 : 6); for (const q of [-1, 1]) b.add(slab(g, [[q, 0, 0, -.0045]]), C.cream); wrist(b, lo); } },
  guard: { upper(b, lo, seg) { joint(b, .062, seg); b.rod([0, 0, 0], [0, -LU, 0], .047, C.dark, .045); b.add(shell([[-.205, .05, .05, .05], [-.198, .058, .058, .058], [-.06, .068, .068, .068], [-.045, .058, .058, .058]], { square: 2.6 }, lo ? 3 : 6), C.cream); if (!lo) for (const q of [-1, 1]) b.box(0, -.165, q * .0605, .05, .006, .003, C.black); },
    fore(b, lo) { b.add(shell([[-.052, .052, .052, .052], [-.03, .076, .07, .07], [.026, .076, .07, .07], [.05, .05, .048, .048]], { cut: .03 }, 0), C.cream); for (const q of [-1, 1]) { b.add(new THREE.CylinderGeometry(.036, .04, .014, lo ? 8 : 14), C.dark, [q * .081, -.002, 0], [0, 0, -q * HALF]); if (!lo) b.box(q * .0885, -.002, 0, .004, .008, .042, C.black); }
      b.rod([0, -.03, 0], [0, -.25, 0], .05, C.dark, .048, 10); b.add(shell([[-.258, .05, .05, .05], [-.25, .06, .06, .06], [-.08, .074, .074, .074], [-.066, .06, .06, .06]], { cut: .022 }, 0), C.cream);
      for (const q of [-1, 1]) { const at = [0, -.163, q * .0695]; b.add(soft(.04, .07, .0075, 8, lo ? 6 : 12), C.cream, at, [q * .085, 0, 0]); if (!lo) for (const x of [-1, 1]) for (const y of [-1, 1]) b.add(soft(.0065, .0065, .004, 2, 6), C.dark, [x * .029, -.163 + y * .055, q * (.077 + y * .0047)]); } wrist(b, lo); } },
  aero: { upper(b, lo, seg) { joint(b, .062, seg); b.rod([0, 0, 0], [0, -LU, 0], .047, C.dark, .045); b.add(shell([[-.2, .046, .046, .046], [-.192, .056, .056, .056], [-.11, .06, .06, .06], [-.06, .07, .07, .07], [-.045, .06, .06, .06]], { square: 2.2 }, lo ? 3 : 6), C.cream); },
    fore(b, lo, seg) { joint(b, .055, seg); for (const q of [-1, 1]) b.add(new THREE.CylinderGeometry(.03, .03, .01, lo ? 8 : 14), C.steel, [q * .052, 0, 0], [0, 0, HALF]); b.rod([0, -.03, 0], [0, -.1, 0], .046, C.dark, .05, 9);
      const g = shell([[-.272, .044, .044, .044], [-.262, .052, .052, .052], [-.2, .066, .066, .066], [-.15, .077, .077, .077], [-.11, .078, .078, .078], [-.07, .068, .068, .068], [-.045, .052, .052, .052], [-.036, .04, .04, .04]], { square: 2.2 }, lo ? 3 : 7); b.add(g, C.cream); wrist(b, lo); if (lo) return;
      for (const q of [0, 1, 2, 3]) { const m = q % 2 ? -1 : 1, o = q > 1 ? Math.PI : 0, pts = [[.95, -.085], [.62, -.115], [.5, -.15], [.47, -.19], [.5, -.235]].map(([a, y]) => new THREE.Vector3(...around(g, o + m * a, y))); b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .0048, 5), C.black); } } }
};
// ---------- legs: a thigh, a shin and a boot each. Same hip, knee, ankle and sole height every time, so every robot walks the same. The front is -z ----------
function knee(b, lo, seg) { b.add(soft(.085, .075, .09, 2.3, seg), C.cream, [0, 0, 0]); b.rod([0, 0, 0], [0, -.24, 0], .062, C.dark, .058, 10); b.add(soft(.092, .08, .092, 2.3, seg), C.cream, [0, -.262, 0]); for (const q of [-1, 1]) { b.add(new THREE.CylinderGeometry(.056, .056, .02, lo ? 9 : 16), C.cream, [q * .09, -.262, 0], [0, 0, HALF]); b.add(new THREE.CylinderGeometry(.036, .036, .012, lo ? 8 : 14), C.dark, [q * .103, -.262, 0], [0, 0, HALF]); } }
function ankle(b, lo, x = .15) { b.rod([-x, .012, .045], [x, .012, .045], .056, C.cream, .056, lo ? 9 : 16); for (const q of [-1, 1]) b.add(new THREE.CylinderGeometry(.037, .037, .012, lo ? 8 : 14), C.dark, [q * (x + .005), .012, .045], [0, 0, HALF]); }
function sole(b, lo, o) { // dark rubber: notches round the rim, bars underneath
  const g = shell([[-.168, .195, .305, .2], [-.158, .21, .322, .215], [-.085, .21, .322, .215], [-.075, .195, .305, .2]], o, lo ? 4 : 8); b.add(g, C.dark); for (let i = 0; i < 6; i++) b.box(0, -.171, -.245 + i * .075, i && i < 5 ? .32 : .22, .01, .045, C.dark);
  if (!lo) for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU, p = around(g, a, -.12); b.box(p[0], -.122, p[2], .009, .062, .006, C.black, [0, -a, 0]); }
}
const LEGS = {
  classic: { thigh(b, lo, seg) { b.add(soft(.085, .075, .09, 2.3, seg), C.cream, [0, 0, 0]); b.rod([0, 0, 0], [0, -.24, 0], .066, C.dark, .062, 10); b.add(soft(.098, .078, .098, 2.4, seg), C.cream, [0, -.262, 0]); },
    shin(b, lo) { b.add(new THREE.LatheGeometry([[.001, -.38], [.165, -.375], [.172, -.31], [.16, -.2], [.13, -.1], [.1, -.05], [.001, -.045]].map(p => new THREE.Vector2(...p)), lo ? 8 : 18), C.cream); for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(.045, .045, .03, 10), C.dark, [s * .165, -.35, .05], [0, 0, HALF]); },
    boot(b, lo, seg) { b.add(soft(.2, .16, .235, 2.5, seg), C.cream, [0, -.03, -.05]); b.add(soft(.213, .058, .27, 5, seg + 2), C.dark, [0, -.118, -.055]); } },
  tread: { thigh: knee,
    shin(b, lo) { b.add(shell([[-.385, .075, .075, .075], [-.37, .095, .092, .095], [-.27, .132, .122, .125], [-.15, .132, .122, .125], [-.08, .108, .1, .1], [-.06, .085, .08, .08]], { square: 2.7 }, lo ? 3 : 6), C.cream); for (let i = 0; i < 4; i++) b.add(soft(i % 3 ? .088 : .08, .0165, .026, 3.4, lo ? 6 : 10), C.dark, [0, -.13 - i * .054, -.116]); if (!lo) for (const q of [-1, 1]) screw(b, q * .07, -.1, .1); },
    boot(b, lo) { ankle(b, lo, .172); b.add(shell([[-.09, .19, .295, .195], [-.05, .188, .285, .192], [-.005, .168, .245, .178], [.035, .135, .165, .15], [.06, .1, .1, .115]], { square: 2.4 }, lo ? 4 : 7), C.cream); sole(b, lo, { square: 2.6 }); } },
  speed: { thigh: knee,
    shin(b, lo) { const g = shell([[-.385, .07, .066, .075], [-.35, .08, .07, .088], [-.27, .09, .074, .108], [-.19, .114, .088, .134], [-.13, .124, .1, .138], [-.085, .108, .1, .112], [-.06, .082, .08, .082]], { square: 2.3 }, lo ? 3 : 7); b.add(g, C.cream); if (lo) return;
      for (const q of [-1, 1]) { for (const line of [[[.62, -.1], [.5, -.16], [.42, -.23], [.48, -.3], [.62, -.345]], [[1.75, -.1], [1.5, -.17], [1.45, -.24], [1.7, -.31], [1.85, -.35]]]) b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map(([a, y]) => new THREE.Vector3(...around(g, q * a, y)))), 12, .0048, 5), C.black); screw(b, q * .05, -.1, .118); } },
    boot(b, lo) { ankle(b, lo); b.add(shell([[-.09, .19, .3, .195], [-.06, .182, .285, .19], [.02, .14, .15, .16], [.055, .112, .1, .125]], { cut: .085 }, 0), C.cream); sole(b, lo, { cut: .1 }); } },
  forge: { thigh(b, lo, seg) { knee(b, lo, seg); b.add(new THREE.CylinderGeometry(.078, .09, .03, lo ? 10 : 20), C.cream, [0, -.262, -.1], [-HALF, 0, 0]); if (!lo) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(soft(.0095, .0095, .007, 2, 6), C.dark, [Math.cos(a) * .056, -.262 + Math.sin(a) * .056, -.116]); } },
    shin(b, lo) { b.add(shell([[-.385, .075, .075, .075], [-.37, .1, .095, .1], [-.11, .135, .12, .125], [-.075, .11, .095, .1], [-.06, .085, .08, .08]], { cut: .035 }, 0), C.cream); for (const f of [-1, 1]) { const z = y => f * ((f < 0 ? .12 : .125) - (y + .11) * (f < 0 ? -.096 : -.096)), tilt = f * .096; b.add(soft(.078, .1, .008, 9, lo ? 6 : 12), C.cream, [0, -.232, z(-.232)], [tilt, 0, 0]); if (!lo) for (const x of [-1, 1]) for (const y of [-.155, -.308]) b.add(soft(.009, .009, .006, 2, 6), C.dark, [x * .06, y, z(y) + f * .008]); } },
    boot(b, lo) { ankle(b, lo, .165); const g = shell([[-.09, .195, .305, .2], [-.03, .19, .285, .195], [.035, .135, .15, .155], [.06, .11, .11, .125]], { cut: .06 }, 0); b.add(g, C.cream); sole(b, lo, { cut: .075 }); if (!lo) for (const q of [-1, 1]) { const p = around(g, q * .62, -.05); b.add(soft(.012, .012, .008, 2, 6), C.dark, p, [0, -q * .7, 0]); } } }
};
const fitted = (all, parts, low) => { const H = {}; for (const k in all) { const h = H[k] = {}; for (const part of parts) { if (k === 'classic') { h[part] = G[part]; continue; } const make = (lo, seg) => { const b = new Bag(); all[k][part](b, lo, seg); return b.geo(); }; h[part] = make(false, low ? 10 : 14); far.set(h[part], make(true, 8)); } } return H; }; // every shape, near and far
// ---------- heads: one shell shape each. Same neck, height and width as the first one, so nothing about hits changes ----------
// A shell is a stack of outlines: [height, half width, how far forward, how far back]. square: how boxy the outline is, or cut: how big its flat corners are.
function shell(levels, { square = 4, cut = 0 }, seg) {
  const ring = [], pos = [], tri = (...a) => a.forEach(v => pos.push(...v)); if (!cut) for (let i = 0; i < seg * 4; i++) { const a = (i + .5) / (seg * 4) * TAU, c = Math.cos(a), q = Math.sin(a), k = (Math.abs(c) ** square + Math.abs(q) ** square) ** (-1 / square); ring.push([c * k, q * k]); }
  const L = levels.map(([y, w, f, b]) => cut ? [[w, b - cut], [w - cut, b], [cut - w, b], [-w, b - cut], [-w, cut - f], [cut - w, -f], [w - cut, -f], [w, cut - f]].map(([x, z]) => [x, y, z]) : ring.map(([x, z]) => [x * w, y, z * (z < 0 ? f : b)])), n = L[0].length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (let k = 0; k + 1 < L.length; k++) { tri(L[k][i], L[k + 1][i], L[k + 1][j]); tri(L[k][i], L[k + 1][j], L[k][j]); } const t = L[L.length - 1], m = levels[0][0], h = levels[levels.length - 1][0]; tri([0, m, 0], L[0][i], L[0][j]); tri([0, h, 0], t[j], t[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return crease(g);
}
function crease(g, sharp = .8) { // round where the surface bends gently, crisp where it folds
  const P = g.attributes.position.array, n = P.length / 9, N = [], at = new Map(), out = new Float32Array(P.length), key = i => `${Math.round(P[i] * 1e4)},${Math.round(P[i + 1] * 1e4)},${Math.round(P[i + 2] * 1e4)}`, A = new THREE.Vector3(), B = new THREE.Vector3();
  for (let t = 0; t < n; t++) { const o = t * 9; A.set(P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]); B.set(P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]); const c = A.clone().cross(B); N.push({ c, u: c.clone().normalize() }); for (let k = 0; k < 9; k += 3) { const q = key(o + k); at.has(q) ? at.get(q).push(t) : at.set(q, [t]); } }
  for (let t = 0; t < n; t++) for (let k = 0; k < 9; k += 3) { A.set(0, 0, 0); for (const q of at.get(key(t * 9 + k))) if (N[q].u.dot(N[t].u) > sharp) A.add(N[q].c); A.normalize(); out.set([A.x, A.y, A.z], t * 9 + k); } g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
const PROBE = new THREE.Raycaster(), FEEL = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function touch(g, from, dir) { PROBE.set(new THREE.Vector3(...from), new THREE.Vector3(...dir)); const h = PROBE.intersectObject(new THREE.Mesh(g, FEEL))[0]; return h ? h.point.toArray() : null; } // where a straight line first meets the shell
const top = (g, x, z) => touch(g, [x, 2, z], [0, -1, 0])?.[1] ?? .4, back = (g, x, y) => touch(g, [x, y, 2], [0, 0, -1])?.[2] ?? .2, side = (g, q, y, z) => Math.abs(touch(g, [q * 2, y, z], [-q, 0, 0])?.[0] ?? .2);
const vents = (b, g) => { for (let i = -1; i < 2; i++) b.box(i * .045, .15, back(g, i * .045, .15) - .002, .02, .07, .014, C.black); }, screw = (b, x, y, z, rot) => b.add(soft(.014, .014, .007, 2, 6), C.dark, [x, y, z], rot);
// screen: [width, height, middle, how much narrower at the bottom]. feet: how close together the antennas stand. ears: what the second color paints
const HEADS = {
  classic: { screen: [.445, .345, .235, 0], feet: 1, ears: b => { for (const q of [-1, 1]) b.add(new THREE.CylinderGeometry(.067, .067, .012, 14), C.trim, [q * .385, .22, .02], [0, 0, HALF]); } },
  scout: { screen: [.43, .32, .25, .17], feet: .86, square: 5, levels: [[.005, .15, .19, .13], [.018, .19, .232, .165], [.045, .2, .258, .18], [.3, .318, .272, .262], [.335, .324, .272, .27], [.37, .318, .27, .272], [.45, .262, .25, .25], [.482, .222, .222, .22], [.495, .165, .17, .165]],
    add(b, g, lo) { vents(b, g); for (const q of [-1, 1]) { const at = (y, z) => [q * side(g, q, y, z), y, z], tilt = -q * .39; b.add(soft(.016, .078, .062, 4, 8), C.dark, at(.235, -.01), [0, 0, tilt]); if (!lo) { for (let i = 0; i < 4; i++) { const p = at(.19 + i * .031, -.01); b.box(p[0] + q * .016, p[1] - .004, p[2], .008, .011, .072 + i * .008, C.black, [0, 0, tilt]); } screw(b, q * .2, .1, back(g, q * .2, .1)); screw(b, q * .26, .34, back(g, q * .26, .34)); } } },
    ears: (b, g) => { for (const q of [-1, 1]) b.add(soft(.0125, .095, .079, 4, 8), C.trim, [q * side(g, q, .235, -.01), .235, -.01], [0, 0, -q * .39]); } },
  brawler: { screen: [.43, .325, .245, 0], feet: 1, cut: .085, levels: [[.005, .225, .225, .2], [.085, .305, .268, .258], [.405, .305, .268, .258], [.49, .225, .225, .2]],
    add(b, g, lo) { vents(b, g); const big = HEADS.brawler.levels.map(([y, w, f, k], i) => [y + (i < 2 ? -.01 : .008), w + .012, f + .012, k + .012]), full = shell(big, { cut: .085 }, 0); // the corner caps are a slightly bigger shell with only its corners kept
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const c = full.clone(), P = c.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, x * Math.max(x * P.getX(i), .19), .247 + y * Math.max(y * (P.getY(i) - .247), .125), z * Math.max(z * P.getZ(i), .13)); b.add(crease(c), C.dark, [0, 0, 0]); if (!lo) b.add(soft(.016, .016, .007, 2, 6), C.steel, [x * .228, .247 + y * .146, z < 0 ? -.281 : .271]); }
      for (const q of [-1, 1]) { b.add(new THREE.CylinderGeometry(.088, .1, .05, lo ? 10 : 18), C.cream, [q * .325, .235, .01], [0, 0, -q * HALF]); b.add(new THREE.CylinderGeometry(.07, .078, .03, lo ? 8 : 16), C.dark, [q * .358, .235, .01], [0, 0, -q * HALF]); if (!lo) for (const y of [-.02, .02]) b.box(q * .373, .235 + y, .01, .006, .014, .07, C.black); } },
    ears: b => { for (const q of [-1, 1]) b.add(new THREE.CylinderGeometry(.089, .089, .014, 18), C.trim, [q * .347, .235, .01], [0, 0, HALF]); } },
  courier: { screen: [.39, .345, .24, .05], feet: .74, square: 4.5, levels: [[.005, .15, .2, .15], [.016, .19, .24, .19], [.045, .22, .264, .222], [.12, .236, .274, .25], [.3, .243, .274, .262], [.38, .24, .27, .25], [.44, .224, .255, .215], [.478, .19, .225, .165], [.495, .13, .17, .1]],
    add(b, g, lo) { vents(b, g); for (const q of [-1, 1]) { b.add(new THREE.CylinderGeometry(.088, .1, .05, lo ? 10 : 18), C.cream, [q * .255, .235, .01], [0, 0, -q * HALF]); b.add(new THREE.CylinderGeometry(.064, .066, .03, lo ? 8 : 16), C.dark, [q * .277, .235, .01], [0, 0, -q * HALF]); if (lo) continue; b.box(q * .293, .235, .01, .006, .014, .07, C.black); screw(b, q * .18, .2, back(g, q * .18, .2));
      for (const line of [[[.46, -.075], [.42, -.055], [.38, -.035], [.33, -.01]], [[.14, .0], [.1, -.03], [.06, -.06], [.03, -.08]]]) { const pts = line.map(([y, z]) => [q * side(g, q, y, z), y, z]); for (let i = 1; i < pts.length; i++) b.rod(pts[i - 1], pts[i], .0045, C.black, .0045, 5); } } }, // the seams of the side panels
    ears: b => { for (const q of [-1, 1]) b.add(new THREE.CylinderGeometry(.08, .08, .014, 18), C.trim, [q * .275, .235, .01], [0, 0, HALF]); } }
};
function glass(g, [w, h, y0, taper]) { // the face, laid onto the front of a shell
  const s = new THREE.PlaneGeometry(1, 1, 12, 8), S = s.attributes.position; for (let i = 0; i < S.count; i++) { const v = S.getY(i), x = S.getX(i) * -w * (1 - taper * (.5 - v)), y = y0 + v * h; S.setXYZ(i, x, y, (touch(g, [x, y, -2], [0, 0, 1])?.[2] ?? -.2) - .007); } return s;
}
function heads(n, low) { // every head: its shell with details, the face on it, its second color parts and its antennas
  const H = { classic: { geo: G.head, screen: screenGeo, lift: () => 0 } };
  for (const k in HEADS) { const d = HEADS[k], h = H[k] ||= {}; if (d.levels) { const g = shell(d.levels, d, n), b = new Bag(), l = new Bag(), q = shell(d.levels, d, low); b.add(g, C.cream); d.add(b, g, false); l.add(q, C.cream); d.add(l, q, true); h.geo = b.geo(); far.set(h.geo, l.geo()); h.screen = glass(g, d.screen); h.lift = ([x, , z]) => top(g, x * d.feet, z) - top(G.head, x, z); h.g = g; }
    const e = new Bag(); d.ears(e, h.g); h.ears = e.geo(); h.dead = h.screen.clone().translate(0, -.25, 0); h.rods = {}; h.antenna = {}; h.skull = {};
    for (const a in ANTENNA) { h.rods[a] = ANTENNA[a].map(r => { const up = h.lift(r[0]); return r.map(([x, y, z]) => [x * d.feet, y + up, z]); }); h.antenna[a] = antenna(new Bag(), h.rods[a]).geo(); const b = new Bag(); b.add(h.geo, 0xffffff); b.add(h.antenna[a], 0xffffff); h.skull[a] = b.geo().translate(0, -.25, 0); } } return H;
}
// Antennas. Each rod is a run of points from its foot on the head up to where the tip sits. The first rod is the robot's own left.
const ANTENNA = {
  left: [[[-.215, .42, .03], [-.25, .475, .03], [-.245, .465, .03], [-.315, .6, .03], [-.325, .625, .03]]],
  center: [[[0, .47, .03], [0, .52, .03], [0, .51, .03], [0, .625, .03], [0, .65, .03]]],
  twin: [-1, 1].map(s => [[s * .215, .42, .03], [s * .25, .475, .03], [s * .245, .465, .03], [s * .315, .6, .03], [s * .325, .625, .03]]),
  offset: [[[-.17, .44, .03], [-.18, .505, .03], [-.18, .49, .03], [-.195, .545, .03], [-.25, .58, .03], [-.275, .64, .03], [-.285, .665, .03]], [[.2, .43, .03], [.225, .485, .03], [.222, .47, .03], [.24, .51, .03], [.285, .535, .03], [.3, .56, .03]]]
};
function antenna(b, rods) { // the first two points are the foot, the last one is the tip's place
  for (const r of rods) { b.rod(r[0], r[1], .034, C.dark); for (let i = 2; i < r.length - 2; i++) { b.rod(r[i], r[i + 1], .018, C.dark); if (i > 2) b.add(soft(.0185, .0185, .0185, 2, 6), C.dark, r[i]); } } return b;
}

// ---------- paint: every robot has its own coat ----------
const SUITLESS = { suit: 0xf0cdb0, accent: null, eye: 0xffae1c, pattern: 'plain', head: 'classic', chest: 'classic', armL: 'classic', armR: 'classic', legL: 'classic', legR: 'classic', antenna: 'left', topper: 'ball', topper2: 'ball', face: 'neutral' }, PATTERNS = ['plain', 'stripes', 'split', 'dots', 'checks', 'fade'];
function coat() { const m = toon({}, { suit: 1 }); m.paint = { uS: { value: new THREE.Color(C.cream) }, uA: { value: new THREE.Color(C.trim) }, uK: { value: 0 } }; return m; }
// ---------- faces: the yellow shapes of the sixteen drawings, each one loose on a black glass screen ----------
const FACE = ['neutral', 'happy', 'excited', 'smug', 'angry', 'focused', 'shocked', 'afraid', 'sad', 'worried', 'confused', 'dizzy', 'pain', 'exhausted', 'laughing', 'offline'];
// Where each shape sits: left brow, right brow, left eye, right eye, mouth as [middle x, middle y, half width, half height], then 1 if there are extras. Made by tools/faces.py
const PARTS = {neutral: [[.2825,.2537,.1125,.0543], [.7312,.2567,.1125,.0528], [.3113,.5893,.085,.2128], [.7094,.5871,.0819,.2121], 0,0], happy: [[.2781,.2411,.1081,.0536], [.7375,.2411,.1087,.0521], [.2894,.5208,.1531,.1012], [.7294,.5208,.1531,.1012], [.5119,.8103,.1144,.0796], 0], excited: [[.2812,.2061,.105,.0543], [.7188,.2009,.105,.0536], [.2844,.4777,.1344,.1801], [.7125,.4777,.1362,.1801], [.4969,.782,.1231,.1243], 0], smug: [0,[.7225,.2202,.1337,.0521], [.2681,.558,.1506,.122], [.7181,.5394,.1144,.1272], [.57,.7932,.0963,.061], 0], angry: [[.2819,.4085,.1494,.099], [.7212,.4092,.1437,.0997], [.2794,.5982,.0894,.1354], [.7325,.5975,.0887,.1362], [.5088,.8393,.1038,.0506], 0], focused: [[.2906,.4315,.1319,.0759], [.7381,.4256,.1194,.0789], [.2994,.6101,.0906,.131], [.7338,.6027,.085,.1339], [.5269,.8557,.0894,.0253], 0], shocked: [[.2888,.1793,.105,.0573], [.7181,.1786,.1044,.058], [.3069,.4985,.0944,.2188], [.7106,.4978,.0944,.218], [.5081,.8259,.0681,.1042], 0], afraid: [[.2775,.2664,.1,.0833], [.7263,.2656,.1013,.0841], [.3344,.5409,.0756,.1749], [.6838,.5394,.075,.1763], [.5019,.8356,.1256,.0499], 1], sad: [[.2725,.3713,.1237,.0707], [.7431,.369,.1194,.0744], [.2838,.6086,.1237,.1131], [.735,.6101,.1188,.1116], [.5144,.8385,.1031,.0499], 0], worried: [[.2863,.2708,.1138,.0789], [.7331,.2716,.1044,.0811], [.3088,.5796,.0838,.1749], [.7144,.5632,.0794,.1749], [.5237,.8385,.075,.0454], 0], confused: [[.2588,.2954,.1075,.0632], [.6925,.4531,.1,.0513], [.3069,.5796,.0769,.1778], [.6906,.6176,.0694,.1339], [.5088,.8467,.0725,.0417], 1], dizzy: [[.2556,.2574,.1256,.0699], [.7506,.256,.1269,.067], [.2944,.5387,.1631,.1786], [.725,.5387,.1638,.1786], [.5062,.8527,.0763,.0685], 0], pain: [0,0,[.2762,.5484,.1362,.157], [.7394,.5357,.1306,.1562], [.5025,.8177,.14,.0528], 1], exhausted: [0,0,[.2819,.5938,.1469,.0699], [.7394,.5938,.1406,.0685], [.5162,.811,.0963,.058], 1], laughing: [[.2812,.2537,.1025,.0499], [.7556,.2522,.1019,.0513], [.2988,.4539,.1512,.0938], [.7412,.4509,.1512,.0908], [.5194,.7723,.1481,.1324], 1], offline: [0,0,0,0,0,1]};
const shapes = new THREE.TextureLoader().load('faceparts.png?v=6c286b1d'); shapes.minFilter = THREE.LinearFilter; shapes.generateMipmaps = false;
const GLASS = { t: { value: 0 }, sun: { value: new THREE.Vector3(-60, 46, -22).normalize() }, hit: { value: new THREE.Vector3() }, hitC: { value: new THREE.Color() }, hitK: { value: 0 } }; // what every screen reflects
const MORPH = .2, five = () => Array.from({ length: 5 }, () => new THREE.Vector4());
const faceMat = (name = 'neutral') => { const m = new THREE.ShaderMaterial({ uniforms: { ...GLASS, map: { value: shapes }, cellA: { value: new THREE.Vector2() }, cellB: { value: new THREE.Vector2() }, A: { value: five() }, B: { value: five() }, now: { value: five() }, w: { value: new Float32Array(5) }, extra: { value: new THREE.Vector2() }, turn: { value: new THREE.Vector2() }, glow: { value: 1 }, tint: { value: new THREE.Color(0xffae1c) } },
  vertexShader: 'varying vec2 v;varying vec3 P,U,T,N;void main(){v=uv;vec4 q=modelMatrix*vec4(position,1.);P=q.xyz;U=-normalize(modelMatrix[0].xyz);T=normalize(modelMatrix[1].xyz);N=-normalize(modelMatrix[2].xyz);gl_Position=projectionMatrix*viewMatrix*q;}',
  fragmentShader: `varying vec2 v;varying vec3 P,U,T,N;uniform sampler2D map;uniform vec2 cellA,cellB,extra,turn;uniform vec4 A[5],B[5],now[5];uniform float w[5];uniform float glow,t,hitK;uniform vec3 tint,sun,hit,hitC;
  const vec2 DOT=vec2(200.,168.);
  vec3 at(vec2 c,vec2 q,float low){q=clamp(q,vec2(.005),vec2(.995));return (texture2D(map,vec2(c.x+q.x*.25,1.-(c.y+low+q.y*.125))).rgb-.5)*48.;} // how deep inside each shape, in dots of the drawing
  float one(vec2 c,vec4 box,vec4 n,vec2 d,float a,int i){ float S=sin(a),C=cos(a);d*=DOT;d=mat2(C,-S,S,C)*d/DOT;vec2 k=box.zw/max(n.zw,vec2(.0015)),s=box.xy+d*k;
    if(i<4&&(s.x-.5)*(i==0||i==2?-1.:1.)<0.)return -24.;if(i==4&&(s.y<.5||abs(s.x-.5)>.3))return -24.; vec3 f=at(c,s,0.);return min((i<2?f.r:i<4?f.g:f.b)/max(1.,max(k.x,k.y)*.6),2.-length(max(abs(d)-n.zw,0.)*DOT)); }
  float h21(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
  void main(){ vec2 q=vec2(v.x,1.-v.y),e=abs((q-vec2(.5,.51))/vec2(.5,.468));float rim=pow(e.x,3.4)+pow(e.y,3.4);if(rim>1.)discard;
    float d=-24.; for(int i=0;i<5;i++){ if(now[i].z<=0.)continue; vec2 o=q-now[i].xy;float sd=i==2?-1.:i==3?1.:0.; d=max(d,mix(one(cellA,A[i],now[i],o,turn.x*sd,i),one(cellB,B[i],now[i],o,turn.y*sd,i),w[i])); }
    float fa=at(cellA,q,.5).r,fb=at(cellB,q,.5).r,aa=max(.5,length(fwidth(q)*DOT)*.55);
    float ink=smoothstep(-aa,aa,d),more=max(smoothstep(-aa,aa,fa)*extra.x,smoothstep(-aa,aa,fb)*extra.y),halo=smoothstep(-8.,0.,d)*.5+.5*max(smoothstep(-8.,0.,fa)*extra.x,smoothstep(-8.,0.,fb)*extra.y);
    float fine=1.-smoothstep(.2,.55,fwidth(q.y)*46.),line=(.5+.5*cos(q.y*46.*6.2832))*fine,roll=smoothstep(.16,0.,abs(fract(q.y*.7-t*.16)-.5)); // scan lines and the slow bar of an old monitor
    vec3 col=vec3(.026,.025,.027)*(1.25-.6*rim)+vec3(.034)*(1.-line)*fine+vec3(.022)*roll+(h21(floor(q*DOT*.6)+floor(t*12.))-.5)*.022*fine;
    col+=tint*halo*halo*.2*glow; col=mix(col,tint*glow*(1.-.24*line+.08*roll),max(ink,more));
    vec3 n=normalize(N+U*(q.x-.5)*.8+T*(.5-q.y)*1.25),I=normalize(P-cameraPosition),R=reflect(I,n);float ru=dot(R,U),rt=dot(R,T),edge=pow(1.-clamp(-dot(I,n),0.,1.),3.); // curved glass over it
    float b=ru*.9-rt*.5,streak=smoothstep(.2,.26,b)*smoothstep(.5,.44,b)*.16+smoothstep(.56,.59,b)*smoothstep(.66,.63,b)*.11;
    vec3 shine=vec3(1.,.97,.92)*(streak*smoothstep(-.5,.5,rt)+.05*smoothstep(0.,.9,rt)+edge*.3+.1*smoothstep(.72,1.,rim)*smoothstep(.55,.1,q.y));
    float g=max(dot(R,sun),0.);shine+=vec3(1.,.9,.72)*(pow(g,140.)*.9+pow(g,14.)*.14);
    vec3 L=hit-P;float far=length(L);g=max(dot(R,L/max(far,.01)),0.);shine+=hitC*hitK*(pow(g,18.)*.55+pow(g,3.)*.1+.02)/(1.+far*far*.018);
    gl_FragColor=vec4(col+shine*(1.-.45*ink),.02);}` }); m.mood = { from: name, to: name, k: 1, was: [], is: [] }; return m; };
const SPOT = new THREE.Vector4(), EYE = new THREE.Vector4(), LIP = new THREE.Vector3(), BROW = new THREE.Vector3();
function animate(mat, name, t, k, dt) { // k is a personal rhythm, so a crowd never blinks together. dt is real time: a face still changes while the game is paused
  const s = Math.sin, u = mat.uniforms, m = mat.mood, E = EYE.set(0, 0, 1, 0), M = LIP.set(1, 0, 1), B = BROW.set(0, 0, 1);
  m.k = Math.min(1, m.k + dt / MORPH); if (m.k >= 1 && m.to !== name) { m.from = m.to; m.to = name; m.k = 0; m.was = m.is; u.turn.value.x = u.turn.value.y; }
  const b = (t * .9 + k) % 3.4, blink = b < .16 ? Math.abs(b / .08 - 1) : 1, look = Math.floor((t + k) / 1.7) % 4, gaze = [0, .03, 0, -.03][look];
  switch (m.to) {
    case 'neutral': E.set(gaze, 0, blink, 0); B.x = s(t * 1.3 + k) * .012; B.y = s(t * 1.1 + k * 2) * .012; break; case 'happy': E.y = -Math.abs(s(t * 3)) * .02; M.x = 1 + s(t * 6) * .12; B.x = B.y = -Math.abs(s(t * 3)) * .02; break;
    case 'excited': E.z = 1 + s(t * 9) * .14; E.w = s(t * 5) * .25; M.x = 1 + s(t * 9) * .1; B.z = 1.05 + s(t * 9) * .12; break; case 'smug': E.set(s(t * .8 + k) * .025, 0, 1, 0); B.y = -Math.max(0, s(t * 1.6)) * .04; M.y = s(t * 1.6) * .008; break;
    case 'angry': E.set(s(t * 31) * .004, s(t * 27) * .004, 1 - Math.max(0, s(t * 2)) * .14, 0); B.x = B.y = .012 + s(t * 23) * .006; B.z = 1.02 + s(t * 7) * .06; break; case 'focused': E.set(gaze * .6, 0, .9 * blink + .06, 0); break;
    case 'shocked': E.z = 1.02 + s(t * 13) * .05; E.w = 0; M.set(1.05 + s(t * 11) * .16, 0, 1.05 + s(t * 11) * .08); B.x = B.y = -.015 + s(t * 13) * .008; break; case 'afraid': E.set(s(t * 24) * .009, 0, 1, 0); M.set(1, s(t * 21) * .008, 1 + s(t * 21) * .05); break;
    case 'sad': E.set(0, .01 + s(t * 1.2) * .008, 1 - Math.max(0, s(t * 1.2)) * .16, 0); B.x = B.y = s(t * 1.2) * .008; M.y = s(t * 1.2) * .006; break; case 'worried': E.set([-.03, .03][Math.floor(t * 1.3 + k) % 2], 0, blink, 0); M.z = 1 + s(t * 5) * .1; break;
    case 'confused': E.set(gaze, 0, blink, 0); B.x = s(t * 2.2) * .02; B.y = -s(t * 1.7) * .02; break; case 'dizzy': E.w = -t * 5; M.set(1 + s(t * 4) * .2, 0, 1 + s(t * 4) * .1); break; case 'pain': E.set(s(t * 37) * .008, 0, 1 + s(t * 20) * .06, 0); M.set(1, s(t * 33) * .008, 1.03); break;
    case 'exhausted': E.set(0, s(t * 2) * .008, 1, 0); M.set(1 + s(t * 4) * .28, 0, 1 + s(t * 4) * .12); break; case 'laughing': { const j = Math.abs(s(t * 8)); E.y = -j * .022; M.set(.86 + j * .24, 0, 1); B.x = B.y = -j * .025; break; } case 'offline': B.z = .55 + .45 * s(t * 2); break;
  }
  const j = m.k * m.k * (3 - 2 * m.k), to = [E.x, E.y, E.z, M.x, M.y, M.z, B.x, B.y, B.z], a = m.is = to.map((v, i) => j < 1 && m.was.length ? m.was[i] + (v - m.was[i]) * j : v); u.turn.value.y = E.w; u.glow.value = a[8];
  for (const [n, c] of [[m.from, u.cellA], [m.to, u.cellB]]) { const i = FACE.indexOf(n); c.value.set((i % 4) * .25, (i >> 2) * .125); } const F = PARTS[m.from], G = PARTS[m.to]; u.extra.value.set(j < 1 && m.from !== m.to ? F[5] * (1 - j) : 0, G[5] * j);
  for (let i = 0; i < 5; i++) { // slide and stretch every shape from where it was to where it goes. One that has no partner opens or closes on the spot
    const f = F[i], g = G[i], n = u.now.value[i]; if (!f && !g || !g && j >= 1) { n.set(0, 0, 0, 0); continue; } u.A.value[i].fromArray(f || g); u.B.value[i].fromArray(g || f); u.w.value[i] = f && g ? j : g ? 1 : 0;
    n.copy(u.A.value[i]).lerp(SPOT.copy(u.B.value[i]), j); if (!f) n.w *= j; if (!g) n.w *= 1 - j;
    if (i < 2) n.y += a[6 + i]; else if (i < 4) { n.x += a[0]; n.y += a[1]; n.w *= Math.max(.06, a[2]); } else { n.y += a[4]; n.z *= a[5]; n.w *= a[3]; }
  }
}

const HIP = [.165, .84], L1 = .262, L2 = .4, ANKLE = .178;
// Body attachments, each with a shape of its own: a launcher on a forearm, a thruster pack on the back, a visor in front of the screen
const MODEL = {
  launcher(b) { // sits on top of the forearm, pointing at the hand
    const z = -.105; b.box(0, -.15, z + .035, .1, .2, .05, C.dark); b.add(soft(.05, .1, .042, 3, 12), 0xe0832f, [0, -.13, z]); b.add(new THREE.CylinderGeometry(.045, .045, .11, 14), C.gun, [0, -.07, z - .035], [0, 0, HALF]); for (const q of [-1, 1]) b.add(new THREE.CylinderGeometry(.052, .052, .012, 14), C.brass, [q * .058, -.07, z - .035], [0, 0, HALF]);
    b.rod([0, -.2, z - .01], [0, -.3, z - .01], .026, C.gun); b.add(new THREE.TorusGeometry(.03, .009, 6, 14), C.brass, [0, -.285, z - .01], [HALF, 0, 0]); for (let i = 0; i < 3; i++) { const a = i * 2.094 + HALF, x = Math.cos(a), y = Math.sin(a); b.rod([0, -.3, z - .01], [x * .045, -.335, z - .01 + y * .045], .009, C.brass); b.rod([x * .045, -.335, z - .01 + y * .045], [x * .022, -.375, z - .01 + y * .022], .008, C.brass); }
  },
  claw(b) { b.rod([0, 0, .12], [0, 0, 0], .025, C.gun); for (let i = 0; i < 3; i++) { const a = i * 2.094 + HALF, x = Math.cos(a), y = Math.sin(a); b.rod([0, 0, .02], [x * .09, y * .09, -.05], .018, C.brass); b.rod([x * .09, y * .09, -.05], [x * .05, y * .05, -.14], .015, C.brass); } },
  pack(b) { // wide and flat, with two thrusters lying on their side, so nobody takes it for the jetpack
    b.add(soft(.15, .1, .05, 4, 14), C.dark, [0, 1.08, .215]); b.box(0, 1.08, .262, .1, .11, .02, C.gun); for (let i = 0; i < 3; i++) b.add(new THREE.ConeGeometry(.022, .03, 3), 0xffb52e, [-.032 + i * .032, 1.08, .276], [HALF, HALF, 0]);
    for (const q of [-1, 1]) { b.add(new THREE.CylinderGeometry(.05, .05, .13, 14), 0xe0832f, [q * .19, 1.08, .225], [HALF, 0, 0]); b.add(new THREE.CylinderGeometry(.064, .042, .07, 14), C.gun, [q * .19, 1.08, .315], [HALF, 0, 0]); b.add(new THREE.CylinderGeometry(.045, .045, .01, 14), 0xffd36a, [q * .19, 1.08, .348], [HALF, 0, 0]); b.add(new THREE.TorusGeometry(.053, .009, 6, 16), C.brass, [q * .19, 1.08, .17]); }
  },
  cover(b) { // a folded plate hanging on the right hip, a little to the back so the leg swings clear
    const q = new Bag(); q.box(0, 0, 0, .17, .075, .05, C.plate); q.box(0, -.085, 0, .17, .075, .05, C.plate); q.box(0, -.17, 0, .17, .075, .05, C.plate); q.box(0, -.085, -.012, .14, .26, .045, C.dark); q.box(0, .055, -.004, .1, .04, .045, C.gun); q.add(new THREE.TorusGeometry(.03, .01, 6, 14), C.brass, [0, .085, -.004]); q.box(0, 0, .027, .17, .02, .008, 0xe0832f); q.box(0, -.17, .027, .17, .02, .008, 0xe0832f);
    b.add(q.geo().rotateZ(.1).rotateY(1.05), 0xffffff, [.265, .9, .135]);
  },
  beam(b) { // a small jointed arm on the left shoulder with a wrench for a hand
    const o = 0xe0832f, a = [-.27, 1.31, .07], e = [-.38, 1.43, .2], w = [-.47, 1.55, .13]; b.add(soft(.065, .035, .065, 3, 12), C.dark, a); b.rod(a, e, .022, C.steel); b.add(soft(.035, .035, .035, 2, 10), C.brass, e); b.rod(e, w, .019, C.steel); b.add(soft(.03, .03, .03, 2, 10), C.gun, w);
    const q = new Bag(); q.box(0, .05, 0, .032, .1, .026, o); for (const s of [-1, 1]) { q.box(s * .032, .115, 0, .03, .05, .026, o, [0, 0, s * -.5]); q.box(s * .04, .155, 0, .022, .05, .026, o, [0, 0, s * .15]); } b.add(q.geo().rotateZ(.55).rotateX(-.35), 0xffffff, w);
  },
  slam(b) { // one tall heavy block standing on two weights, where the dash pack is wide with thrusters
    b.add(soft(.15, .095, .06, 5, 14), C.gun, [0, 1.17, .225]); b.box(0, 1.17, .283, .18, .1, .014, 0xe0832f); for (const s of [-1, 1]) { b.box(s * .032, 1.165, .293, .075, .018, .008, C.black, [0, 0, s * .5]); b.rod([s * .078, 1.1, .225], [s * .078, 1.0, .225], .03, C.steel); b.add(new THREE.CylinderGeometry(.055, .082, .13, 4), C.plate, [s * .084, .985, .235], [0, TAU / 8, 0]); b.box(s * .084, .918, .235, .125, .024, .125, 0xe0832f); }
  },
  magnet(b) { // a horseshoe on a plate, on the back of the hand
    const z = -.1, o = 0xe0832f; b.box(0, -.3, z + .035, .09, .12, .035, C.gun); b.add(new THREE.TorusGeometry(.05, .018, 8, 16, Math.PI), o, [0, -.29, z - .005]); for (const s of [-1, 1]) { b.rod([s * .05, -.29, z - .005], [s * .05, -.335, z - .005], .018, o); b.rod([s * .05, -.335, z - .005], [s * .05, -.37, z - .005], .019, C.dial); } b.rod([-.02, -.25, z + .02], [.02, -.25, z + .02], .012, C.brass);
  },
  belt(b) { // little modules all the way around the waist
    const X = .195, D = .165; for (let i = 0; i < 24; i++) { const at = k => [Math.cos(k / 24 * TAU) * X, .915, Math.sin(k / 24 * TAU) * D]; b.rod(at(i), at(i + 1), .016, C.dark, .016, 6); } for (let i = 0; i < 12; i++) { const k = (i + .5) / 12 * TAU; b.box(Math.cos(k) * (X + .008), .915, Math.sin(k) * (D + .008), .05, .085, .04, i % 3 === 1 ? 0xe0832f : i % 3 ? C.steel : C.gun, [0, HALF - Math.atan2(Math.sin(k) / D, Math.cos(k) / X), 0]); }
  },
  visor(h) { // follows the screen of each head shape with its corners rounded off, and two thin arms reach back to the ears
    const from = h.screen.attributes.position, g = h.screen.clone(), P = g.attributes.position, get = (c, r, k) => from.array[(r * 13 + c) * 3 + k], lie = (c, r, k) => { const a = Math.min(11, Math.floor(c)), b = Math.min(7, Math.floor(r)), x = c - a, y = r - b; return (get(a, b, k) * (1 - x) + get(a + 1, b, k) * x) * (1 - y) + (get(a, b + 1, k) * (1 - x) + get(a + 1, b + 1, k) * x) * y; }, mid = lie(6, 4, 1);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 13; c++) { const u = c / 6 - 1, v = r / 4 - 1, x = (u * Math.sqrt(1 - .4 * v * v) + 1) * 6, y = (v * Math.sqrt(1 - .4 * u * u) + 1) * 4; P.setXYZ(r * 13 + c, lie(x, y, 0) * 1.07, mid + (lie(x, y, 1) - mid) * 1.08, lie(x, y, 2) - .03); } g.computeVertexNormals();
    const pts = [], at = i => [P.getX(i), P.getY(i), P.getZ(i)], b = new Bag(); for (let i = 0; i < 12; i++) pts.push(i); for (let j = 0; j < 8; j++) pts.push(j * 13 + 12); for (let i = 12; i > 0; i--) pts.push(104 + i); for (let j = 8; j > 0; j--) pts.push(j * 13); pts.forEach((p, k) => b.rod(at(p), at(pts[(k + 1) % pts.length]), .01, C.gun));
    h.ears.computeBoundingBox(); const w = Math.min(.42, h.ears.boundingBox.max.x + .005); for (const i of [52, 64]) { const p = at(i), q = Math.sign(p[0]), turn = [q * (w - .03), p[1], p[2] * .45]; b.rod(p, turn, .009, C.gun); b.rod(turn, [q * w, .22, .02], .009, C.gun); b.add(new THREE.CylinderGeometry(.045, .045, .024, 14), C.brass, [q * w, .22, .02], [0, 0, HALF]); b.add(new THREE.CylinderGeometry(.026, .026, .03, 12), C.trim, [q * w, .22, .02], [0, 0, HALF]); }
    return { lens: g, frame: b.geo() };
  }
};
const far = new Map(); // every robot part, and the simpler one used in the distance
let G, lensMat, bodyMat, gunMat, screenGeo, handGeo, bladeMat, haloMat;
function prep(phone) {
  const n = phone ? 11 : 14, p = robotParts(n), q = robotParts(8); G = { gun: {}, mag: {}, spin: null, topper: {} }; far.clear(); for (const k in p) { G[k] = p[k].geo(); far.set(G[k], q[k].geo()); } bodyMat = toon(); gunMat = bodyMat;
  for (const k in WEAPONS.HOLD) { let b = new Bag(); WEAPONS.build(b, k, [0, 0, 0]); G.gun[k] = b.geo(); b = new Bag(); WEAPONS.build(b, k, [0, 0, 0], 'mag'); G.mag[k] = b.p.length ? b.geo() : null; } { const b = new Bag(); WEAPONS.build(b, 'minigun', [0, 0, 0], 'spin'); G.spin = b.geo(); }
  G.pick = {}; for (const k in G.gun) { const b = new Bag(); WEAPONS.build(b, k, [0, 0, 0]); WEAPONS.build(b, k, [0, 0, 0], 'mag'); if (k === 'minigun') b.add(G.spin, 0xffffff, [0, .05, -.26]); G.pick[k] = b.geo(); }
  // guns with attachments are put together the first time somebody has one. Where the magazine comes out, a bigger one comes out with it
  const cache = {}, hangs = k => k !== 'shotgun'; G.fitted = (k, fit, what) => { if (!fit) return what === 'pick' ? G.pick[k] : what === 'mag' ? G.mag[k] : null; const id = k + fit + what; if (id in cache) return cache[id]; const b = new Bag(), on = SNAP.parts(fit).filter(Boolean), loose = on.includes('big') && hangs(k); if (what === 'mag') { if (!loose) return cache[id] = G.mag[k]; b.add(G.mag[k], 0xffffff); WEAPONS.addon(b, k, 'big'); } else { if (what === 'pick') b.add(G.pick[k], 0xffffff); for (const q of on) if (what === 'pick' || q !== 'big' || !loose) WEAPONS.addon(b, k, q); } return cache[id] = b.p.length ? b.geo() : null; };
  G.bigfoot = G.boot.clone(); G.mod = {}; for (const k of ['launcher', 'claw', 'pack', 'cover', 'beam', 'slam', 'magnet', 'belt']) { const b = new Bag(); MODEL[k](b); G.mod[k] = b.geo(); } lensMat = add({ color: 0xff9ec4, opacity: .2, side: THREE.DoubleSide });
  for (const k in TOPPER) { const b = new Bag(); TOPPER[k](b); G.topper[k] = b.geo(); } const bl = w => { const b = new Bag(); WEAPONS.blade(b, w); return b.geo(); }; G.blade = bl(1); G.halo = bl(3.4); bladeMat = flat({ color: 0xffa6d6 }, { id: .99 }); haloMat = add({ color: 0xff2f92, opacity: .75, side: THREE.DoubleSide });
  screenGeo = new THREE.PlaneGeometry(1, 1, 12, 8); const S = screenGeo.attributes.position; // sits on the curve of the head
  for (let i = 0; i < S.count; i++) { const x = S.getX(i) * -.445, y = S.getY(i) * .345; S.setXYZ(i, x, .235 + y, -.275 * Math.pow(Math.max(.05, 1 - Math.abs(x / .32) ** 3.7 - Math.abs((y - .015) / .245) ** 3.7), 1 / 3.7) - .006); }
  const h = new Bag(); h.box(0, .04, 0, .011, .08, .006, C.black); handGeo = [h.geo()]; const m = new Bag(); m.box(0, .03, 0, .014, .06, .006, C.black); handGeo.push(m.geo()); G.heads = heads(n >> 1, 4); G.chests = chests(n >> 1, 4); G.arms = fitted(ARMS, ['upper', 'fore'], phone); G.legs = fitted(LEGS, ['thigh', 'shin', 'boot'], phone);
}
const ease = (a, b, k) => a + (b - a) * Math.min(1, k), clampA = (v, m) => Math.max(-m, Math.min(m, v)), turnA = a => Math.atan2(Math.sin(a), Math.cos(a)), smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

// Two jointed arms and whatever they hold. The hands follow the weapon, and the elbows work themselves out.
class Arms {
  constructor(parent, mat, own) {
    const m = (geo, p, mt = mat) => { const o = new THREE.Mesh(geo, mt); o.castShadow = !own; p.add(o); return o; }; this.own = own; this.parent = parent; this.aim = new THREE.Group(); parent.add(this.aim); this.gun = m(G.gun.rifle, this.aim, gunMat); this.mag = m(G.mag.rifle, this.aim, gunMat); this.spin = m(G.spin, this.aim, gunMat); this.spin.visible = false;
    this.extra = m(G.gun.rifle, this.gun, gunMat); this.extra.visible = false; this.blade = m(G.blade, this.gun, bladeMat); this.blade.castShadow = false; const h = m(G.halo, this.blade, haloMat); h.renderOrder = 6; h.castShadow = false; this.blade.visible = false; this.hand = [m(G.handR, this.aim), m(G.handL, this.aim)]; this.up = [m(G.upper, parent), m(G.upper, parent)]; this.fore = [m(G.fore, parent), m(G.fore, parent)]; this.rig = this.fore.map(f => { const o = m(G.mod.launcher, f, gunMat); o.visible = false; if (own) { o.scale.setScalar(.62); o.position.set(0, -.13, -.012); } return o; }); this.kind = ''; this.turn = 0; this.root = own ? [[.23, -.34, .16], [-.25, -.36, .12]] : [SHOULDER, [-SHOULDER[0], SHOULDER[1], SHOULDER[2]]]; this.set('rifle');
  }
  set(kind, fit = 0) { if (this.kind === kind && this.fit === fit) return; this.kind = kind; this.fit = fit; const more = G.fitted(kind, fit, 'on'); this.extra.visible = !!more; if (more) this.extra.geometry = more; this.h = WEAPONS.HOLD[kind]; this.gun.geometry = G.gun[kind]; if (G.mag[kind]) this.mag.geometry = G.fitted(kind, fit, 'mag'); this.blade.visible = kind === 'knife'; this.spin.visible = kind === 'minigun'; }
  mount(mod, left) { const g = mod === 'grapple' ? G.mod.launcher : mod === 'magnet' ? G.mod.magnet : null; this.rig.forEach((o, i) => { o.visible = !!g && left === !!i; if (g) o.geometry = g; }); }
  tip(left, v) { const f = this.fore[left ? 1 : 0]; f.updateWorldMatrix(true, false); return v.set(0, -.36, -.115).applyMatrix4(f.matrixWorld); } // where the cable comes out
  wear(right, left) { [right, left].forEach((k, i) => { const a = G.arms[k] || G.arms.classic; this.up[i].geometry = a.upper; this.fore[i].geometry = a.fore; }); }
  // load: 0 to 1 through a reload, or -1. Returns true at the moment the old magazine should drop
  update(o) {
    const h = this.h, at = h.at, g = this.gun, A = this.aim, load = o.load ?? -1, L = this.hand[1].position, R = this.hand[0].position, one = h.melee, idle = !!o.idle; if (this.idle !== idle) { this.idle = idle; this.gun.visible = !idle; this.spin.visible = !idle && this.kind === 'minigun'; this.hand.forEach((m, i) => { m.geometry = idle ? [G.openR, G.openL][i] : [G.handR, G.handL][i]; m.rotation.set(0, 0, 0); }); } g.position.set(...at); let left = one ? V1.set(-.2, -.02, -.3) : V1.set(at[0] + h.left[0], at[1] + h.left[1], at[2] + h.left[2]), drop = false; this.mag.visible = !!G.mag[this.kind] && !o.empty; this.mag.position.set(...at); this.mag.rotation.set(0, 0, 0);
    if (load >= 0 && !one) { // reach, pull the old one out, fetch a new one, push it home, back to the grip
      const M = V2.set(at[0] + h.mag[0] - .02, at[1] + h.mag[1], at[2] + h.mag[2]), away = V3.set(-.1, -.42, -.06), out = V4.copy(M).add({ x: -.05, y: -.17, z: .02 }), a = smooth(load / .14), b = smooth((load - .14) / .14), c = smooth((load - .28) / .16), d = smooth((load - .46) / .2), e = smooth((load - .68) / .1), f = smooth((load - .8) / .12); const base = L0.copy(M); left.lerp(M, a); if (load > .14) left.lerp(out, b); if (load > .28) left.lerp(away, c); if (load > .46) left.copy(away).lerp(out, d); if (load > .68) left.lerp(M, e); if (load > .8) left.copy(M).lerp(L1v.set(at[0] + h.left[0], at[1] + h.left[1], at[2] + h.left[2]), f);
      if (load > .14 && load < .8) { this.mag.position.set(at[0] + left.x - base.x, at[1] + left.y - base.y, at[2] + left.z - base.z); this.mag.rotation.z = -.3 * (load < .46 ? b : 1 - e); } const gone = load > .3 && load < .48; if (gone) this.mag.visible = false; drop = load > .3 && this.was <= .3 && this.was >= 0;
    }
    this.was = load; if (o.throwing > 0) left.set(-.3, .12 + Math.sin(o.throwing * 7) * .2, -.35); L.copy(left); R.set(at[0] + .015, at[1] - .072, at[2] + .02); if (one) R.set(at[0] + .005, at[1] - .005, at[2] + .005);
    if (this.kind === 'minigun') { this.turn += (o.spin || 0) * o.dt * 34; this.spin.position.set(at[0], at[1] + .05, at[2] - .26); this.spin.rotation.z = this.turn; } if (o.pump) { L.z += Math.sin(o.pump * Math.PI) * .09; }
    if (idle) { this.mag.visible = false; A.position.set(0, 0, 0); A.rotation.set(0, 0, 0); [R, L].forEach((p, i) => { const q = i ? -1 : 1, w = o.tick * 1.3 + i * .9; p.set(q * (.352 + Math.sin(w * .7) * .004), .715 + Math.sin(o.tick * 1.7) * .003, -.045 + Math.sin(w) * .014); this.hand[i].rotation.set(Math.sin(w) * .05 - .12, 0, q * .03); }); } // arms down, swaying a little
    A.updateMatrix(); for (let i = 0; i < 2; i++) { const w = idle ? ZERO : i ? WRIST.l : WRIST.r, S = V1.set(...this.root[i]), W = V2.copy(this.hand[i].position).add(V3.set(...w)).applyMatrix4(A.matrix), D = V3.copy(W).sub(S), len = D.length(), d = Math.min(LU + LF - .003, Math.max(.12, len)); D.normalize();
      const x = (LU * LU + d * d - LF * LF) / (2 * d), y = Math.sqrt(Math.max(0, LU * LU - x * x)), pole = idle ? V4.set(i ? -.6 : .6, 0, 1) : V4.set(i ? -.75 : .85, -1, i ? .12 : .35); pole.addScaledVector(D, -pole.dot(D)).normalize(); const st = Math.max(1, len / (LU + LF - .003)), E = L0.copy(S).addScaledVector(D, x * st).addScaledVector(pole, y); // stretch a touch rather than ever leave a gap
      this.up[i].position.copy(S); this.up[i].quaternion.setFromUnitVectors(DOWN, L1v.copy(E).sub(S).normalize()); this.up[i].scale.y = E.distanceTo(S) / LU; this.fore[i].position.copy(E); this.fore[i].quaternion.setFromUnitVectors(DOWN, L1v.copy(W).sub(E).normalize()); this.fore[i].scale.y = W.distanceTo(E) / LF; } return drop;
  }
}
const BACK = { dash: 'pack', cover: 'cover', beam: 'beam', slam: 'slam', camo: 'belt' }; // the body attachments that hang on the torso
const ZERO = [0, 0, 0], L0 = new THREE.Vector3(), L1v = new THREE.Vector3();
class Body {
  constructor(scene) {
    this.g = new THREE.Group(); this.mat = coat(); this.face = faceMat(); const m = (geo, p, y = 0, x = 0, mat = this.mat) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, 0); o.castShadow = mat !== this.face; p.add(o); return o; }, grp = (p, y) => { const o = new THREE.Group(); o.position.y = y; p.add(o); return o; };
    this.hips = grp(this.g, HIP[1]); this.spine = grp(this.g, HIP[1]); this.top = grp(this.spine, -HIP[1]); this.torso = m(G.torso, this.top); this.badge = m(G.badge, this.top); this.head = m(G.head, this.top, 1.36); this.screen = m(screenGeo, this.head, 0, 0, this.face); this.ears = m(G.heads.classic.ears, this.head); this.antenna = m(G.heads.classic.antenna.left, this.head); this.tips = [0, 1].map(() => m(G.topper.ball, this.head));
    this.jet = m(G.jet, this.top, 0, 0, bodyMat); this.jet.visible = false; this.pack = m(G.mod.pack, this.top, 0, 0, bodyMat); this.visor = m(G.mod.pack, this.head, 0, 0, bodyMat); this.lens = m(screenGeo, this.head, 0, 0, lensMat); this.lens.castShadow = false; this.lens.renderOrder = 6; this.pack.visible = this.visor.visible = this.lens.visible = false; this.arms = new Arms(this.top, this.mat); this.arms.aim.position.y = 1.3; this.arms.aim.rotation.order = 'YXZ'; // look up or down around the robot's own shoulders, so the barrel never swings sideways
    this.legs = [-1, 1].map(s => { const t = m(G.thigh, this.hips, 0, s * HIP[0]); t.rotation.order = 'ZXY'; t.knee = m(G.shin, t, -L1); t.boot = m(G.boot, t.knee, -L2); t.spring = m(G.spring, t.boot, 0, 0, bodyMat); t.spring.visible = false; return t; });
    this.seen = 1; this.bright = [this.screen, this.lens, this.arms.blade]; // seen: 1 is normal, less is how much is left of a camouflaged robot
    this.hands = handGeo.map(g => { const h = m(g, this.top, 1.12, 0, bodyMat); h.position.z = -.216; return h; }); Object.assign(this, { tick: Math.random() * 9, walk: Math.random() * 6, roll: 0, lean: 0, hy: 0, sl: 0, rn: 0, sq: 0, tuck: 0, k: 0, vf: 0, spin: 0, beat: Math.random() * 3, twist: 0, ld: 0 }); this.dress(SUITLESS); this.look('neutral'); scene.add(this.g);
  }
  look(name) { this.now = name; }
  fit(mod, jet) { // put on a body attachment. The jetpack power-up sits in the same place as the packs on the back, so those hide while it lasts
    const worn = BACK[mod]; this.pack.visible = !!worn && !(jet && (mod === 'dash' || mod === 'slam')); if (worn) this.pack.geometry = G.mod[worn]; this.arms.mount(mod, this.wear.hookArm !== 'right'); const on = this.visor.visible = this.lens.visible = mod === 'ghost'; if (on) { const v = this.shape.visor ||= MODEL.visor(this.shape); this.visor.geometry = v.frame; this.lens.geometry = v.lens; }
  }
  dress(o) { const p = this.mat.paint; this.wear = o; p.uS.value.set(o.suit); p.uA.value.set(o.accent ?? o.suit); p.uK.value = Math.max(0, PATTERNS.indexOf(o.pattern)); this.badge.visible = this.ears.visible = o.accent !== null && o.accent !== undefined; this.face.uniforms.tint.value.set(o.eye ?? 0xffae1c); this.kind = ANTENNA[o.antenna] ? o.antenna : 'left'; const T = this.trunk = G.chests[o.chest] || G.chests.classic, H = this.shape = G.heads[o.head] || G.heads.classic; this.arms.wear(o.armR, o.armL); [o.legL, o.legR].forEach((k, i) => { const l = this.legs[i], a = G.legs[k] || G.legs.classic; l.geometry = a.thigh; l.knee.geometry = a.shin; l.boot.geometry = a.boot; }); this.torso.geometry = T.geo; this.badge.geometry = T.badge; this.head.geometry = H.geo; this.screen.geometry = H.screen; this.ears.geometry = H.ears; this.antenna.geometry = H.antenna[this.kind]; this.tips.forEach((t, i) => { const rod = H.rods[this.kind][i]; t.visible = !!rod; if (rod) t.position.set(...rod[rod.length - 1]); t.geometry = G.topper[i ? o.topper2 : o.topper] || G.topper.ball; }); }
  veil(k) { const was = this.seen; this.seen = k; if (k > .98 && was > .98) return; this.screen.visible = k > .98; if (k <= .98) this.lens.visible = this.arms.blade.visible = false; else this.arms.blade.visible = this.arms.kind === 'knife'; }
  xray(on, mat) { // a glowing twin of every big part, drawn only where something is in front of it
    if (!on && !this.twins) return; if (!this.twins) this.twins = [this.torso, this.head, this.antenna, this.arms.gun, ...this.arms.up, ...this.arms.fore, ...this.legs.flatMap(l => [l, l.knee, l.boot])].map(m => { const t = new THREE.Mesh(m.geometry, mat); t.renderOrder = 9; m.add(t); return t; }); for (const t of this.twins) { t.visible = on; if (on) t.geometry = t.parent.geometry; }
  }
  hold(gun, fit = 0) { if (this.arms.kind === gun && this.arms.fit === fit) return; this.arms.set(gun, fit); this.swap = 1; }
  pose(r, dt, rewinding, real = dt) {
    this.g.position.set(r.x, r.y, r.z); this.g.rotation.y = r.yaw; if (r.gun) this.hold(r.gun, r.fit?.[r.gun]); if (r.slow) dt *= .4; this.tick += dt; animate(this.face, this.now, this.tick, this.beat, real);
    const pow = r.pow?.id; this.jet.visible = pow === 'jet'; this.fit(r.mod ?? r.of?.mod, pow === 'jet'); for (const l of this.legs) { l.spring.visible = pow === 'boots'; } this.mat.paint.uS.value.set(pow === 'shell' ? 0xffc74a : this.wear.suit);
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw), f = -s * r.vx - c * r.vz, sd = c * r.vx - s * r.vz, v = Math.hypot(f, sd), cr = r.cr || 0, sliding = r.slideT > 0, lad = !!r.onLadder;
    this.k = ease(this.k, Math.min(1, v / 3.2), dt * 12); this.sl = ease(this.sl, sliding ? 1 : 0, dt * 13); this.rn = ease(this.rn, r.run && !sliding ? 1 : 0, dt * 8); this.tuck = ease(this.tuck, r.ground || lad ? 0 : 1, dt * 11); this.ld = ease(this.ld, lad ? 1 : 0, dt * 10); if (r.land) { this.sq = r.land; r.land = 0; } this.sq = ease(this.sq, 0, dt * 7);
    // hips turn toward where the feet are going, while the chest keeps facing the target
    let m = v > .4 ? Math.atan2(sd, f) : 0, dir = 1; if (Math.abs(m) > 1.75) { m = turnA(m + Math.PI); dir = -1; } const use = clampA(m, 1.15) * .75; this.hy = ease(this.hy, -use * this.k, dt * 10); this.hips.rotation.y = this.hy;
    const step = .5 + v * .085; this.walk += v * dt / step * Math.PI * dir; const A = Math.min(.36, step * .4) * this.k * (1 - cr * .25), H = (.07 + v * .018) * this.k, gf = Math.cos(m - use), gs = Math.sin(m - use), k = this.k * (1 - this.sl) * (1 - this.tuck) * (1 - this.ld);
    const bob = Math.cos(this.walk * 2) * .022 * k * (1 + this.rn * .5), drop = cr * .29 * (1 - this.sl) + this.sl * .52 + this.sq * .16 + this.rn * .03, hy = HIP[1] - drop - bob + Math.sin(this.tick * 1.7) * .004; this.hips.position.y = this.spine.position.y = hy; const stance = (1 - this.k) * (1 - this.sl) * (1 - this.tuck);
    for (let i = 0; i < 2; i++) {
      const Lg = this.legs[i], sgn = i ? 1 : -1, p = this.walk + i * Math.PI, along = Math.cos(p) * A, lift = Math.max(0, -Math.sin(p) * dir) * H;
      let fx = gf * along + (i ? -.13 : .15) * Math.max(cr, .55 * stance) * (1 - this.k), sx = gs * along + sgn * (.035 + cr * .05 + stance * .02), y = hy - ANKLE - lift; // where the ankle should be, from the hip
      fx += ((i ? -.05 : .2) - fx) * this.tuck; y += (.43 + (i ? .06 : -.05) - y) * this.tuck; fx += ((i ? .24 : .56) - fx) * this.sl; y += ((i ? .16 : .13) - y) * this.sl; sx += (sgn * .07 - sx) * this.sl; if (this.ld > .01) { const q = Math.sin((r.rung || 0) * 5 + i * Math.PI); fx += (.2 - fx) * this.ld; y += (.46 + q * .13 - y) * this.ld; }
      const d = Math.max(.16, Math.min(L1 + L2 - .004, Math.hypot(fx, sx, y))), a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))), b = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
      Lg.rotation.set(Math.atan2(fx, Math.hypot(y, sx)) + a, 0, Math.atan2(sx, y)); Lg.knee.rotation.x = -b; Lg.boot.rotation.x = -(Lg.rotation.x - b) * (1 - this.sl * .45) - (Math.sin(p) * dir < 0 ? lift * 2.4 : 0) - this.tuck * .3; Lg.boot.rotation.z = -Lg.rotation.z;
    }
    // the body leans into speeding up, stopping, corners and crouching; head and gun stay on target
    const push = clampA((f - this.vf) / Math.max(dt, .008) * .006, .22); this.vf = ease(this.vf, f, dt * 14); const lean = -(Math.max(-3, f) * .018 + push + cr * .3 * (1 - this.sl) + this.rn * .1 + this.sq * .25 + stance * .05) + this.sl * .52 + this.ld * .06; this.lean = ease(this.lean, lean, dt * 11);
    const H0 = this.arms.h, two = !H0.melee && !H0.side; this.twist = ease(this.twist, r.idle ? 0 : two ? -.46 * (1 - this.rn * .5) : H0.melee ? .1 : -.1, dt * 9); this.roll = ease(this.roll, clampA(-sd * .017, .13), dt * 8); this.spine.rotation.x = this.lean; this.spine.rotation.z = this.roll; this.spine.rotation.y = this.twist + this.hy * .22 + Math.sin(this.walk) * .05 * k;
    this.head.rotation.x = r.pitch * .7 - this.lean * .9; this.head.rotation.y = -this.spine.rotation.y; this.head.rotation.z = -this.roll * .7;
    r.kick = Math.max(0, (r.kick || 0) - dt * 8); this.swap = Math.max(0, (this.swap || 0) - dt * 4); const g = r.gun && SNAP.GUNS[r.gun], load = r.reloadT > 0 && g ? 1 - r.reloadT / g.reload : -1, tilt = load >= 0 ? Math.sin(Math.min(1, load) * Math.PI) : 0, sw = r.swing || 0, cut = Math.sin((1 - sw) * Math.PI) * (sw > 0 ? 1 : 0), heavy = g && g.kick > .02 ? 2 : 1, melee = !!H0.melee, a = this.arms.aim;
    a.rotation.x = r.pitch - this.lean - this.rn * (melee ? .1 : .5) + tilt * .16 - this.swap * .6 + r.kick * .05 * heavy + this.ld * .9; a.rotation.y = -this.spine.rotation.y + this.rn * (melee ? 0 : .5) + cut * (r.hand || 1) * 1.15; a.rotation.z = -this.roll + tilt * .3 + cut * .3; a.position.set(0, 1.3 + Math.sin(this.walk * 2) * .008 * k, r.kick * .05 * heavy - cut * .16); r.throwT = Math.max(0, (r.throwT || 0) - dt);
    const pump = (r.gun === 'shotgun' || r.gun === 'sniper') && r.cool > .1 && load < 0 ? 1 - Math.min(1, r.cool / g.gap / .7) : 0; this.dropped = this.arms.update({ idle: r.idle, tick: this.tick, load, dt, spin: g?.spin ? r.spun / g.spin : 0, throwing: r.throwT, pump, empty: (r.gun === 'rocket' || r.gun === 'crossbow') && r.mag?.[r.gun] <= 0 && load < .46 });
    this.spin += dt * (rewinding ? 14 : -1.2); this.hands[0].rotation.z = this.spin; this.hands[1].rotation.z = this.spin / 6 + 1;
  }
}
function ghostGeo() { // one light body for the crowds of past selves
  const p = robotParts(7), b = new Bag(), put = (g, x, y, z = 0, rot) => b.add(g, 0xffffff, [x, y, z], rot); put(p.torso.geo(), 0, 0); put(p.head.geo(), 0, 1.36); put(antenna(new Bag(), ANTENNA.left).geo(), 0, 1.36); b.add(soft(.058, .058, .058, 2, 7), 0xffffff, [-.325, 1.985, .03]); const h = WEAPONS.HOLD.rifle, W = new Bag(); WEAPONS.build(W, 'rifle', [h.at[0], 1.3 + h.at[1], h.at[2]]); put(W.geo(), 0, 0);
  for (const s of [-1, 1]) { put(p.thigh.geo(), s * HIP[0], HIP[1]); put(p.shin.geo(), s * HIP[0], HIP[1] - L1); put(p.boot.geo(), s * HIP[0], ANKLE); const e = s > 0 ? [.38, 1.06, .04] : [-.2, 1.1, -.24], w = s > 0 ? [.27, 1.24, -.16] : [.17, 1.24, -.5]; b.egg([s * .235, 1.245, 0], e, .06, 0xffffff, 7); b.egg(e, w, .07, 0xffffff, 7); } return b.geo();
}

// ---------- painted textures ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
function palmShape(g, x, y, s, col) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath(); g.moveTo(-3, 60); g.quadraticCurveTo(4, 20, -1, 0); g.lineTo(3, 0); g.quadraticCurveTo(9, 25, 4, 60); g.fill();
  for (const a of [-2.9, -2.35, -1.75, -1.3, -.75, -.2, .25, 2.85]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(16, -9, 34, 5); for (let i = 5; i > 0; i--) { g.lineTo(i * 5.6 + 1, 5 - i * .4 + 3); g.lineTo(i * 5.6 - 2, -1); } g.fill(); g.restore(); } g.restore(); }
const bannerTex = () => canvas(256, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#c65f86'); q.addColorStop(1, '#d98a8a'); g.fillStyle = q; g.fillRect(0, 0, w, h); palmShape(g, 128, 200, 3.2, '#5b3a52'); g.strokeStyle = '#f2e2dc'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); });
const muralTex = () => canvas(1024, 384, (g, w, h) => { g.fillStyle = '#dcc8a4'; g.fillRect(0, 0, w, h); g.fillStyle = '#cc7a54'; g.beginPath(); g.arc(360, 250, 190, 0, 7); g.fill(); g.fillStyle = '#dcc8a4'; for (let i = 0; i < 6; i++) g.fillRect(160, 250 + i * 26, 420, 5 + i * 2); g.fillStyle = '#5f958c'; g.beginPath(); g.moveTo(420, 384); g.quadraticCurveTo(700, 200, 1024, 190); g.lineTo(1024, 384); g.fill(); palmShape(g, 560, 130, 3.6, '#4a4a50'); palmShape(g, 690, 190, 2.6, '#4a4a50'); });
const INKS = { walk: '#a1988c', road: '#57575c', floor: '#84776b', deck: '#8d8a86', plaza: '#9c9182', paint: '#dcd6c8' };
// A big map gets its ground in pieces side by side: part says which one. Every piece paints the whole floor and keeps its own bit, so the seams match
function groundTex(zone, w, part = 0, parts = 1) {
  const X0 = zone.limit.x0 - 4, Z0 = zone.limit.z0 - 4, W = zone.limit.x1 + 4 - X0, H = zone.limit.z1 + 4 - Z0, wide = W / parts, left = X0 + wide * part, more = zone.big ? 6 : 1; seed = 11;
  const t = canvas(w, Math.round(w * H / wide), g => {
    const s = w / wide; g.setTransform(s, 0, 0, s, -left * s, -Z0 * s); const X1 = X0 + W, Z1 = Z0 + H;
    const rect = (x0, x1, z0, z1, c) => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); }, line = (pts, wd, c) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.lineWidth = wd; g.strokeStyle = c; g.stroke(); };
    const deck = zone.base === 'deck'; rect(X0, X1, Z0, Z1, deck ? '#8d8a86' : '#57575c'); if (deck) { for (let x = -30; x <= 30; x += 6) line([[x, -20], [x, 20]], .06, '#6f6d6b'); for (let z = -20; z <= 20; z += 5) line([[-30, z], [30, z]], .06, '#6f6d6b'); }
    for (let i = 0; i < 700 * more; i++) { g.fillStyle = rand() < .5 ? (deck ? '#7f7d7a55' : '#4f4f5455') : (deck ? '#9a979255' : '#62626655'); g.beginPath(); g.ellipse(rand(X0, X1), rand(Z0, Z1), rand(.2, 1.6), rand(.1, .7), rand(3), 0, 7); g.fill(); }
    for (const [a, b, c, d, k] of zone.rects) { rect(a, b, c, d, INKS[k]); if (k === 'deck') { for (let x = a + 3.4; x < b; x += 6) line([[x, c], [x, d]], .06, '#6f6d6b'); for (let z = c + 4.4; z < d; z += 5) line([[a, z], [b, z]], .06, '#6f6d6b'); } if (k === 'walk' || k === 'floor') { line([[a, c], [b, c], [b, d], [a, d], [a, c]], .16, '#cbbfae'); line([[a - .1, c - .1], [b + .1, c - .1], [b + .1, d + .1], [a - .1, d + .1], [a - .1, c - .1]], .05, '#2a282a'); } if (k === 'plaza') { for (let x = a; x <= b; x += 2.15) line([[x, c], [x, d]], .04, '#857b70'); for (let z = c; z <= d; z += 2.15) line([[a, z], [b, z]], .04, '#857b70'); } }
    // wet reflections: stacks of dabs under the signs and the sun
    zone.smears.forEach(([x, z], i) => { const c = ['#c98a9c', '#e8b878', '#d09a78', '#a79aae', '#e3c08c'][i % 5]; for (let k = 0; k < 40; k++) { g.globalAlpha = rand(.2, .7); g.fillStyle = c; g.beginPath(); g.ellipse(x + rand(-1.9, 1.9), z + rand(-.6, .6), rand(.15, .6), rand(.03, .08), 0, 0, 7); g.fill(); } g.globalAlpha = 1; });
    for (const [p, wd, c] of zone.lines) line(p, wd, INKS[c]); for (const [x, z, v] of zone.cross) for (let i = 0; i < 7; i++) v ? rect(x + i * .75, x + i * .75 + .42, z, z + 2.2, '#dcd6c8cc') : rect(x, x + 2, z + i * .95, z + i * .95 + .5, '#dcd6c8cc');
    for (const [x, z, a] of zone.arrows) { g.save(); g.translate(x, z); g.rotate(a); g.fillStyle = '#dcd6c8'; g.beginPath(); for (const p of [[-1.3, -.17], [.3, -.17], [.3, -.5], [1.3, 0], [.3, .5], [.3, .17], [-1.3, .17]]) g.lineTo(...p); g.fill(); g.restore(); }
    if (zone.disc) {
      const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }, ring = (r, wd, c) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = wd; g.strokeStyle = c; g.stroke(); };
      disc(15.2, '#6b6560'); disc(14.8, '#b3a793'); disc(8.6, '#9f9180'); disc(4.4, '#b3a793'); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; line([[Math.cos(a) * 4.4, Math.sin(a) * 4.4], [Math.cos(a) * 14.8, Math.sin(a) * 14.8]], .05, '#8d8071'); }
      for (const [r, wd] of [[14.8, .14], [13.7, .09], [8.6, .16], [4.4, .12], [11.2, .04], [6.5, .04]]) ring(r, wd, '#3d3a3b'); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, l = i % 5 ? .5 : .95; line([[Math.cos(a) * 14.7, Math.sin(a) * 14.7], [Math.cos(a) * (14.7 - l), Math.sin(a) * (14.7 - l)]], i % 5 ? .08 : .2, '#3d3a3b'); }
      g.fillStyle = '#3d3a3b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 2.5px Georgia,"Times New Roman",serif'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = i / 12 * TAU; g.save(); g.translate(Math.sin(a) * 11.7, -Math.cos(a) * 11.7); g.rotate(a); g.fillText(t, 0, 0); g.restore(); });
    }
    for (let i = 0; i < 80 * more; i++) { let x = rand(X0 + 3, X1 - 3), z = rand(Z0 + 3, Z1 - 3), a = rand(TAU); const p = [[x, z]]; for (let k = rand(3, 8); k > 0; k--) { a += rand(-.7, .7); x += Math.cos(a) * .5; z += Math.sin(a) * .5; p.push([x, z]); } line(p, .035, '#2c2a2b'); }
  });
  return { t, X0: left, Z0, W: wide, H };
}

// ---------- building a zone ----------
function palm(b, x, z, y = 0, h = 6) { let px = x, pz = z, a = rand(TAU); for (let i = 0; i < 6; i++) { const nx = px + Math.cos(a) * .13 * i, nz = pz + Math.sin(a) * .13 * i; b.rod([px, y + h * i / 6, pz], [nx, y + h * (i + 1) / 6 + .02, nz], .2 - i * .015, i % 2 ? 0x9a5a48 : 0x86493f, .16 - i * .012, 7); px = nx; pz = nz; }
  for (let i = 0; i < 9; i++) leaf(b, px, y + h, pz, i / 9 * TAU + rand(.4), rand(2, 2.7), rand(.1, .7), i % 3 ? 0x7f6b2f : 0x9a7f35, .42); }
function leaf(b, x, y, z, yaw, len, lift, c, w) { // a folded blade that arches over
  const n = 4, P = [], I = []; for (let i = 0; i <= n; i++) { const t = i / n, wd = w * Math.sin(Math.PI * Math.min(.97, t * .85 + .12)), px = len * t, py = lift * len * (t - 1.35 * t * t); P.push(px, py - wd * .35, -wd, px, py, 0, px, py - wd * .35, wd); if (i < n) for (const o of [0, 1]) { const k = i * 3 + o; I.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k, k + 3, k + 1, k + 1, k + 3, k + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); b.add(g, c, [x, y, z], [0, yaw, 0]); }
function bush(b, x, y, z, s = 1) { const red = rand() < .35; for (let i = 0; i < 8; i++) leaf(b, x, y, z, i / 8 * TAU + rand(.5), s * rand(.6, 1), rand(.9, 1.7), red ? [0xc93a6a, 0xe0557a][i % 2] : [0x7d7f32, 0x9c9a3c, 0x5f6a2f][i % 3], .17 * s); }
let bannerT, muralT;
function city(scene, zone, phone) {
  seed = 7; bannerT ||= bannerTex(); muralT ||= muralTex(); const root = new THREE.Group(); scene.add(root);
  const { blocks: solids, limit: Q } = zone, banners = [], lights = [], mid = (Q.x0 + Q.x1) / 2, [NX, NZ] = zone.tiles || [1, 1]; let b, lit, leaves; // b = painted, lit = glowing
  // A big map is drawn in square pieces, so the ones behind you cost nothing. A small one is a single piece
  const tiles = Array.from({ length: NX * NZ }, () => ({ b: new Bag(), lit: new Bag(), leaves: new Bag() })), at = (x, z) => { const i = Math.max(0, Math.min(NX - 1, Math.floor((x - Q.x0) / (Q.x1 - Q.x0) * NX))), j = Math.max(0, Math.min(NZ - 1, Math.floor((z - Q.z0) / (Q.z1 - Q.z0) * NZ))), t = tiles[j * NX + i]; ({ b, lit, leaves } = t); return t; }; at(mid, 0);
  // Place something on a wall. n is which way the wall faces: 'n','s','e','w'.
  const on = (n, along, y, at, w, h, d, c, bag) => { bag ||= b; const o = d / 2; if (n === 's') bag.box(along, y, at + o, w, h, d, c); if (n === 'n') bag.box(along, y, at - o, w, h, d, c); if (n === 'e') bag.box(at + o, y, along, d, h, w, c); if (n === 'w') bag.box(at - o, y, along, d, h, w, c); };
  const awning = (n, along, at, w, y = 2.75, c = [0xb65c42, 0xdcc194]) => { const k = Math.max(3, Math.round(w / .55)); for (let i = 0; i < k; i++) { const a = along - w / 2 + (i + .5) * w / k, s = w / k, col = c[i % c.length], t = .5;
    if (n === 's' || n === 'n') { const z = n === 's' ? 1 : -1; b.box(a, y, at + z * .62, s, .07, 1.35, col, [z * t, 0, 0]); b.box(a, y - .42, at + z * 1.2, s, .26, .05, col); } else { const x = n === 'e' ? 1 : -1; b.box(at + x * .62, y, a, 1.35, .07, s, col, [0, 0, -x * t]); b.box(at + x * 1.2, y - .42, a, .05, .26, s, col); } } };
  const lamp = (n, along, y, at) => { on(n, along, y, at, .3, .62, .22, K.dark); on(n, along, y, at + (n === 's' || n === 'e' ? .06 : -.06), .2, .44, .2, 0xffc45e, lit); };
  function facade({ n, a0, a1, at, y0, bays }, y1) { // shops at street level, flats above
    const len = a1 - a0, k = Math.max(1, Math.round(len / 3.6)), w = len / k;
    on(n, (a0 + a1) / 2, y0 + .25, at, len, .5, .1, K.stone); on(n, (a0 + a1) / 2, y1 - .16, at, len + .2, .34, .16, K.cream); if (y1 - y0 > 5) on(n, (a0 + a1) / 2, y0 + 3.55, at, len, .3, .22, K.stone); if (rand() < .6) on(n, (a0 + a1) / 2, y0 + 1.3, at, len, .5, .03, K.teal);
    for (let i = 0; i < k; i++) { rand(); const m = a0 + (i + .5) * w, r = bays[i], wd = Math.min(2.5, w * .72); if (r === null) continue; // map.js decides what goes here, because awnings are solid
      if (y0 < .1) { if (r < .5) { on(n, m, 1.25, at, wd, 2.3, .06, K.metal); for (let j = 0; j < 7; j++) on(n, m, .3 + j * .32, at, wd - .1, .05, .1, K.dark); awning(n, m, at, wd + .4, 2.85, rand() < .5 ? [0xb65c42, 0xdcc194] : [0xa8665a, 0xdccdb5]); }
        else if (r < .8) { on(n, m, 1.5, at, wd, 1.7, .06, K.dark); on(n, m, 1.5, at, wd - .2, 1.5, .08, 0xffb24d, lit); for (const o of [-.33, 0, .33]) on(n, m + o * wd, 1.5, at, .07, 1.6, .12, K.dark); on(n, m, 1.75, at, wd, .06, .12, K.dark); awning(n, m, at, wd + .3, 2.9, [0x6e938c, 0x5f807b]); }
        else { on(n, m, 1.15, at, 1.2, 2.3, .08, K.metal); on(n, m, 1.15, at, 1, 2.1, .1, K.plum); lamp(n, m + 1, 1.9, at); } }
      for (let y = Math.max(y0 + 1.7, 5); y < y1 - 1; y += 2.7) { const q = rand();
        if (q < .56) { on(n, m, y, at, 1.9, 1.15, .1, K.dark); on(n, m, y, at, 1.7, .95, .12, q < .4 ? 0xffc050 : 0xf28a5b, lit); on(n, m, y, at, .07, 1, .16, K.dark); on(n, m, y - .68, at, 2.1, .14, .3, K.cream); if (rand() < .3) bush(leaves, ...(n === 's' ? [m, y - .6, at + .25] : n === 'n' ? [m, y - .6, at - .25] : n === 'e' ? [at + .25, y - .6, m] : [at - .25, y - .6, m]), .7); }
        else if (q < .72 && y1 - y > 2.6) { banners.push([n, m, y + .6, at, 1.7, 3.4]); y += 1; } else if (q < .9) { on(n, m, y, at, 1, .75, .5, K.grey); on(n, m, y, at, .62, .5, .54, K.dark); } } }
    on(n, a0 + .35, (y0 + y1) / 2, at, .13, y1 - y0 - .4, .16, K.metal); if (rand() < .5) on(n, a1 - .5, (y0 + y1) / 2 + .8, at, .1, y1 - y0 - 1.6, .13, K.metal);
  }
  const ribs = (x0, x1, y0, y1, z0, z1, c, gap = .42) => { const h = y1 - y0 - .3, y = (y0 + y1) / 2; for (let x = x0 + gap / 2; x < x1; x += gap) b.box(x, y, (z0 + z1) / 2, gap * .42, h, z1 - z0 + .09, c); for (let z = z0 + gap / 2; z < z1; z += gap) b.box((x0 + x1) / 2, y, z, x1 - x0 + .09, h, gap * .42, c); };
  const draw = s => {
    const { x0, x1, y0, y1, z0, z1, kind, c } = s, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lx = w > d;
    if (kind === 'car' && y0 > 1) for (const o of [-1.35, 1.35]) s.turn ? b.box(cx + o, y0 + .006, cz, .1, .012, 5, 0xf0d3b4) : b.box(cx, y0 + .006, cz + o, 5, .012, .1, 0xf0d3b4);
    if (kind === 'slice' || kind === 'era') return;
    if (kind === 'hub') { b.add(new THREE.CylinderGeometry(1.45, 1.8, .55, 20), K.metal, [0, .27, 0]); b.add(new THREE.CylinderGeometry(1.15, 1.35, .7, 20), 0xb28a55, [0, .8, 0]); b.add(new THREE.CylinderGeometry(.75, .95, .4, 16), K.metal, [0, 1.32, 0]); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(Math.cos(a) * 1.55, .72, Math.sin(a) * 1.55, .34, .3, .34, K.dark, [0, -a, 0]); } return; }
    if (kind === 'car') { const t = s.turn, L = t ? d : w, P = (a, y, o, l, h, wd, col, bag = b) => t ? bag.box(cx + o, y0 + y, cz + a, wd, h, l, col) : bag.box(cx + a, y0 + y, cz + o, l, h, wd, col), W = t ? w : d;
      P(0, .58, 0, L, .44, W, c); P(0, .84, 0, L * .94, .14, W * .92, c); P(0, .36, 0, L * .98, .12, W * 1.02, K.dark); P(0, .6, 0, L * 1.004, .06, W * 1.012, K.cream); for (const e of [-1, 1]) { P(e * L / 2, .42, 0, .14, .2, W * .98, K.metal); for (const o of [-1, 1]) { P(e * (L / 2 + .01), .66, o * W * .36, .05, .15, .3, e > 0 ? 0xffe0a0 : 0xe8412e, lit); const p = t ? [cx + o * (W / 2 - .06), y0 + .34, cz + e * L * .31] : [cx + e * L * .31, y0 + .34, cz + o * (W / 2 - .06)], rot = t ? [0, 0, HALF] : [HALF, 0, 0]; b.add(new THREE.CylinderGeometry(.34, .34, .24, 14), K.dark, p, rot); b.add(new THREE.CylinderGeometry(.17, .17, .26, 10), K.white, p, rot); } } return; }
    if (kind === 'cab') { b.span(x0, x1, y0, y1 - .1, z0, z1, K.dark); b.span(x0 - .02, x1 + .02, y1 - .1, y1, z0 - .02, z1 + .02, c); for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.span(px - .05, px + .05, y0, y1, pz - .05, pz + .05, c); s.turn ? b.span(x0 - .02, x1 + .02, y0, y1, cz - .05, cz + .05, c) : b.span(cx - .05, cx + .05, y0, y1, z0 - .02, z1 + .02, c); for (const e of [-1, 1]) s.turn ? b.box(cx, y0 + .32, e > 0 ? z1 : z0, w * .8, .1, .03, 0xa9a5a2, [0, 0, .5]) : b.box(e > 0 ? x1 : x0, y0 + .32, cz, .03, .1, d * .8, 0xa9a5a2, [.5, 0, 0]); return; }
    if (kind === 'arm') { const n = Math.max(2, Math.round((lx ? w : d) / 2.4)), r = (lx ? d : w) / 2; for (let i = 0; i < n; i++) { const t = (i + .5) / n; lx ? b.add(soft(w / n * .56, y1 / 2 * 1.04, r * 1.04, 3.2, 12), i % 2 ? K.dark : K.white, [x0 + w * t, y1 / 2, cz], [0, 0, 0], i % 2 ? [1, .72, .72] : [1, 1, 1]) : b.add(soft(r * 1.04, y1 / 2 * 1.04, d / n * .56, 3.2, 12), i % 2 ? K.dark : K.white, [cx, y1 / 2, z0 + d * t], [0, 0, 0], i % 2 ? [.72, .72, 1] : [1, 1, 1]); } return; }
    if (kind === 'fist') { b.add(soft(w * .42, y1 * .5, d * .5, 3, 12), K.white, [cx + w * .1, y1 * .5, cz]); for (let i = 0; i < 4; i++) { const z = z0 + d * (.14 + i * .24); b.add(soft(w * .26, y1 * .28, d * .11, 2.6, 10), K.white, [x0 + w * .2, y1 * .62, z]); b.add(soft(w * .16, y1 * .3, d * .1, 2.6, 10), K.stone, [x0 + w * .05, y1 * .3, z]); } return; }
    if (kind === 'skull') { const r = Math.min(w, d) / .64 * .98, m = [cx, -.35, cz], rot = [.18, 1.9, .16]; b.add(G.head, 0xffffff, m, rot, [r * .92, r * .78, r * .92]); b.add(screenGeo, 0x241a22, m, rot, [r * .925, r * .782, r * .93]); return; }
    b.span(x0, x1, y0, y1, z0, z1, c); const lip = (col, h = .14, o = .06) => b.span(x0 - o, x1 + o, y1 - h, y1 + .005, z0 - o, z1 + o, col);
    if (kind === 'barrier') { const n = Math.round((lx ? w : d) / .55); for (let i = 0; i < n; i++) if (i % 2) lx ? b.box(x0 + (i + .5) * w / n, y0 + .56, cz, w / n * .8, .5, d + .03, K.rust) : b.box(cx, y0 + .56, z0 + (i + .5) * d / n, w + .03, .5, d / n * .8, K.rust); b.span(x0 - .08, x1 + .08, y0, y0 + .2, z0 - .08, z1 + .08, K.stone); lip(K.cream, .1, .02); }
    else if (kind === 'planter') { lip(K.cream); b.span(x0 + .15, x1 - .15, y1, y1 + .04, z0 + .15, z1 - .15, K.dark); const n = Math.max(1, Math.round(Math.max(w, d) / .9)); for (let i = 0; i < n; i++) bush(leaves, lx ? x0 + (i + .5) * w / n : cx, y1, !lx ? z0 + (i + .5) * d / n : cz, 1); for (const n of lx ? ['n', 's'] : ['w', 'e']) on(n, lx ? cx : cz, y0 + .45, n === 'n' ? z0 : n === 's' ? z1 : n === 'w' ? x0 : x1, .9, .22, .05, 0xffb851, lit); }
    else if (kind === 'crate') { for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.span(px - .06, px + .06, y0, y1 + .02, pz - .06, pz + .06, K.rust); for (const y of [y0 + .08, y1 - .06]) b.span(x0 - .05, x1 + .05, y - .07, y + .07, z0 - .05, z1 + .05, K.rust); }
    else if (kind === 'counter') { lip(K.teal, .1, .08); for (let i = 0; i < 3; i++) b.box(x0 + w * (.25 + i * .25), y1 + .12, z0 + d * (lx ? .5 : .25 + i * .25), .3, .24, .26, [K.cream, K.orange, K.olive][i]); }
    else if (kind === 'shelf') { const n = 4; for (let i = 0; i < n; i++) { const y = .3 + i * .5; b.span(x0 - .03, x1 + .03, y, y + .06, z0 - .03, z1 + .03, K.cream); const m = Math.round(Math.max(w, d) / .5); for (let j = 0; j < m; j++) { const t = (j + .5) / m, h = rand(.18, .34); b.box(lx ? x0 + w * t : cx, y + .06 + h / 2, lx ? cz : z0 + d * t, lx ? .3 : w + .1, h, lx ? d + .1 : .3, [K.pink, K.teal, K.orange, K.olive, K.hot, K.white][Math.floor(rand(6))]); } } lip(K.cream, .06, .03); }
    else if (kind === 'stall') { lip(K.cream, .1, .08); for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.span(px - .04, px + .04, 0, 2.5, pz - .04, pz + .04, K.metal); const n = 5; for (let i = 0; i < n; i++) lx ? b.box(x0 - .2 + (i + .5) * (w + .4) / n, 2.55, cz, (w + .4) / n, .08, d + .7, i % 2 ? 0xdcc194 : 0xb65c42, [.12, 0, 0]) : b.box(cx, 2.55, z0 - .2 + (i + .5) * (d + .4) / n, w + .7, .08, (d + .4) / n, i % 2 ? 0xdcc194 : 0xb65c42, [0, 0, .12]); lit.box(cx, 2.35, cz, .5, .12, .2, 0xffc45e); for (let i = 0; i < 3; i++) b.box(x0 + w * (.25 + .25 * i), y1 + .13, z0 + d * (.35 + .15 * i), .32, .26, .3, [K.olive, K.crate, K.rust][i]); }
    else if (kind === 'rail') lip(K.stone, .12, .05);
    else if (kind === 'parapet') { lip(K.cream, .12, .04); lx ? b.span(x0, x1, y0 + .5, y0 + .85, z0 - .02, z1 + .02, K.teal) : b.span(x0 - .02, x1 + .02, y0 + .5, y0 + .85, z0, z1, K.teal); }
    else if (kind === 'deck') { b.span(x0 - .02, x1 + .02, y0, y0 + .08, z0 - .02, z1 + .02, K.cream); if (c === K.metal) for (let x = x0 + .5; x < x1; x += 1) b.span(x - .03, x + .03, y1, y1 + .012, z0, z1, K.dark); else for (let x = x0 + 2; x < x1 - 1; x += 5.5) for (let z = z0 + 2; z < z1 - 1; z += 5.5) { lit.box(x, y0 - .05, z, 1.8, .08, .16, 0xffc45e); b.box(x, y0 - .02, z, 2, .06, .3, K.dark); } }
    else if (kind === 'pillar') { b.span(x0 - .03, x1 + .03, y0 + .9, y0 + 1.7, z0 - .03, z1 + .03, K.teal); for (let i = 0; i < 4; i++) b.span(x0 - .04, x1 + .04, y0 + .04 + i * .2, y0 + .16 + i * .2, z0 - .04, z1 + .04, i % 2 ? K.dark : 0xf0a63c); }
    else if (kind === 'hutwall') { for (const n of ['s', 'e']) { on(n, n === 's' ? cx : cz, 1.15, n === 's' ? z1 : x1, 1.1, 2.2, .06, K.metal); lamp(n, (n === 's' ? cx : cz) + .9, 2.1, n === 's' ? z1 : x1); } b.span(x0 - .03, x1 + .03, 2.2, 2.6, z0 - .03, z1 + .03, K.cream); }
    else if (kind === 'step') b.span(x0 - .01, x1 + .01, y1 - .05, y1 + .004, z0 - .01, z1 + .01, 0xd9cfbd);
    else if (kind === 'banner') { lip(K.cream); for (const [n, at] of [['n', z0], ['s', z1]]) banners.push([n, cx, 1.55, at, 1, 2]); }
    else if (kind === 'totem' || kind === 'sign') { lip(K.cream); if (kind === 'totem') banners.push(['e', cz, 1.4, x1, 1.6, 2.3], ['w', cz, 1.4, x0, 1.6, 2.3]); else { for (const o of [-1.4, 0, 1.4]) b.add(new THREE.CylinderGeometry(.5, .5, 5 - Math.abs(o), 12), o ? K.pink : K.cream, [cx + o, y0 + 2.5 - Math.abs(o) / 2, z1]); for (const y of [y0 + 1, y0 + 1.4, y0 + 1.8]) lit.span(x0 - .1, x1 + .1, y, y + .1, z0 - .06, z1 + .5, 0xe58aa8); } for (const z of [z0, z1]) lit.box(cx, (y0 + y1) / 2, z, w + .04, .09, .06, 0xe58aa8); }
    else if (kind === 'lintel') { for (const o of [-.3, 0, .3]) lx ? lit.box(cx + o * w, y0 - .03, cz, 1, .06, .3, 0xffc45e) : lit.box(cx, y0 - .03, cz + o * d, .3, .06, 1, 0xffc45e); for (let i = 0; i < 4; i++) bush(leaves, x0 + w * rand(.1, .9), y1, z0 + d * rand(.1, .9), .8); }
    else if (kind === 'ac') { on('s', cx, (y0 + y1) / 2, z1, w * .7, .8, .05, K.dark); on('e', cz, (y0 + y1) / 2, x1, d * .7, .8, .05, K.dark); lip(K.stone, .1); }
    else if (kind === 'hut') { lip(K.cream); on('e', cz, y0 + 1.1, x1, 1, 2, .06, K.metal); lamp('e', cz + .9, y0 + 1.6, x1); on('s', cx, y0 + 1.6, z1, 1.6, .8, .06, 0xffc050, lit); }
    else if (kind === 'bridge') { const n = Math.max(1, Math.round(Math.max(w, d) / 3)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; lx ? lit.box(x0 + w * t, y0 - .03, cz, .3, .06, 1.3, 0xffc45e) : lit.box(cx, y0 - .03, z0 + d * t, 1.4, .06, .24, 0xffc45e); } }
    else if (kind === 'roof') { b.span(x0 - .06, x1 + .06, y0, y0 + .1, z0 - .06, z1 + .06, K.cream); for (let x = x0 + 2.5; x < x1; x += 5) lit.box(x, y0 - .04, cz, 1.6, .07, .2, 0xffc45e); }
    else if (kind === 'wall' || kind === 'diner' || kind === 'front') { const lo = y0 + (kind === 'wall' ? .9 : .5); b.span(x0 - .03, x1 + .03, lo, lo + .45, z0 - .03, z1 + .03, c === K.teal ? K.pink : K.teal); if (kind === 'front' && lx) b.span(x0, x1, 3, 3.6, z1, z1 + .1, K.cream); if (lx && w > 2) { const q = rand(); for (const n of ['n', 's']) if (q < .5) on(n, cx, 1.95, n === 'n' ? z0 : z1, w * .6, .6, .05, 0xffb24d, lit); else on(n, cx, 1.9, n === 'n' ? z0 : z1, 1, 1.3, .04, [K.hot, K.orange, K.cream][Math.floor(q * 6) % 3]); } }
    else if (kind === 'sill') lip(K.cream, .1, .06);
    else if (kind === 'canopy') { for (const y of [y0 + .1, y0 + .3]) lit.span(x0 - .05, x1 + .05, y, y + .07, z0 - .05, z1 + .05, 0xe58aa8); lip(K.cream, .1, .08); for (const x of [x0 + 3, x1 - 3]) lit.box(x, y0 - .04, cz, 1.8, .08, .5, 0xffc45e); }
    else if (kind === 'pump') { lip(K.cream, .3, .04); for (const n of ['e', 'w']) { on(n, cz - .6, 1.1, n === 'e' ? x1 : x0, .6, .4, .05, 0xffb24d, lit); on(n, cz + .6, .8, n === 'e' ? x1 : x0, .5, .7, .1, K.dark); } }
    else if (kind === 'can' || kind === 'pile') { const n = kind === 'pile' ? Math.max(1, Math.round(y1 / 2.6)) : 1, h = (y1 - y0) / n; for (let i = 0; i < n; i++) { const col = i ? [K.teal, K.orange, K.rust, K.wine][(Math.abs(Math.round(cx + cz)) + i) % 4] : c, a = y0 + i * h; if (i) b.span(x0 - .01, x1 + .01, a, a + h, z0 - .01, z1 + .01, col); ribs(x0, x1, a, a + h, z0, z1, col); for (const y of [a + .07, a + h - .07]) b.span(x0 - .07, x1 + .07, y - .07, y + .07, z0 - .07, z1 + .07, K.dark); }
      for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.span(px - .09, px + .09, y0, y1, pz - .09, pz + .09, K.dark); if (kind === 'can') { const e = lx ? 'e' : 's', at = lx ? x1 : z1, m = lx ? cz : cx; for (const o of [-.7, -.25, .25, .7]) on(e, m + o, (y0 + y1) / 2, at + .04, .06, y1 - y0 - .4, .08, K.cream); on(lx ? 's' : 'e', (lx ? cx : cz) - 1, (y0 + y1) / 2 + .2, (lx ? z1 : x1) + .045, 1.7, .9, .02, K.cream); } }
    else if (kind === 'tin') { for (let a = (lx ? x0 : z0) + .15; a < (lx ? x1 : z1); a += .34) lx ? b.box(a, (y0 + y1) / 2, cz, .13, y1 - y0, d + .1, c) : b.box(cx, (y0 + y1) / 2, a, w + .1, y1 - y0, .13, c); b.span(x0 - .06, x1 + .06, y0, y0 + .3, z0 - .06, z1 + .06, K.dark); if (Math.max(w, d) > 5 && y1 > 5) for (const n of lx ? ['n', 's'] : ['e', 'w']) on(n, lx ? cx : cz, 4.4, n === 'n' ? z0 : n === 's' ? z1 : n === 'e' ? x1 : x0, 2.6, .9, .12, 0xffb24d, lit); }
    else if (kind === 'shedroof') { const h = 2.6, a = Math.atan2(h, d / 2 + .8), l = Math.hypot(h, d / 2 + .8); for (const e of [-1, 1]) { b.box(cx, y1 + h / 2, cz + e * (d / 4 + .3), w + 1.4, .16, l, K.rust, [e * a, 0, 0]); for (let x = x0 - .4; x < x1 + .6; x += .8) b.box(x, y1 + h / 2 + .1, cz + e * (d / 4 + .3), .16, .12, l, 0xc9664a, [e * a, 0, 0]); } for (const x of [x0 + .2, x1 - .2]) { const g = new THREE.CylinderGeometry(1, 1, .3, 3, 1, false, HALF); b.add(g, K.teal, [x, y1 + h * .33, cz], [0, 0, HALF], [h * .66, 1, d * .577]); } for (const x of [cx - 5, cx, cx + 5]) for (const z of [cz - 1.5, cz + 4.5]) { lit.box(x, y0 - .3, z, 1.6, .12, .3, 0xffc45e); b.box(x, y0 - .15, z, .06, .3, .06, K.dark); } }
    else if (kind === 'garage') { for (let f = 0; f < 3; f++) { const y = f * 3.4; b.span(x0, x1, y + 1.05, y + 3.0, z1 + .01, z1 + .03, K.dark); b.span(x0, x1, y + 3.0, y + 4.45 - (f === 2 ? .4 : 0), z1, z1 + .35, K.grey); for (let x = x0 + 3; x < x1; x += 7) lit.box(x + 1.5, y + 2.75, z1 + .06, 1.7, .1, .05, 0xffc45e); } for (let x = x0 + 1; x < x1 + 1; x += 6.5) { b.span(x - .5, x + .5, 0, y1, z1, z1 + .5, K.stone); b.span(x - .52, x + .52, 1.6, 2.7, z1, z1 + .52, K.teal); for (let i = 0; i < 4; i++) b.box(x, .2 + i * .32, z1 + .27, 1.06, .16, .53, i % 2 ? K.dark : 0xf0a63c); } }
    else if (kind === 'mall') { b.span(x0, x1, 4.2, 4.6, z0 - .2, z0, K.cream); b.span(x0, x1, 5.6, 6.1, z0 - .25, z0, 0xc4ab95); for (let x = x0 + 2.4; x < x1 - 1; x += 4.4) { on('n', x, 1.6, z0, 3.3, 2.4, .06, K.dark); on('n', x, 1.6, z0, 3.1, 2.2, .08, 0xffb24d, lit); for (const o of [-1, 0, 1]) on('n', x + o, 1.6, z0, .08, 2.3, .12, K.dark); const cloth = rand() < .5 ? [0xa8665a, 0xe0d3bf] : [0x5f807b, 0x6e938c]; if (zone.awnings.some(a => a.m === x && a.at === z0)) awning('n', x, z0, 3.8, 3.3, cloth); } const mx = cx + w * .2; for (const o of [-1.4, 0, 1.4]) b.add(new THREE.CylinderGeometry(.8, .8, 11 - Math.abs(o) * 1.6, 14), o ? K.pink : K.cream, [mx + o, 5.5 - Math.abs(o) * .8, z0 + .5]); }
    if (kind === 'shop' || kind === 'over') {
      for (const f of s.fronts) facade(f, y1);
      if (y1 > 6 && !s.walk) { b.span(x0 + .4, x1 - .4, y1, y1 + .5, z0 + .4, z1 - .4, K.metal); const n = Math.round(w / 3); for (let i = 0; i < n; i++) { if (s.tidy) break; const q = rand(), x = x0 + (i + .6) * w / n, z = cz + rand(-1.5, 1.5); if (q < .4) b.box(x, y1 + .9, z, 1.4, 1, 1.2, K.grey); else if (q < .7) b.add(new THREE.CylinderGeometry(.8, .8, 1.7, 12), K.metal, [x, y1 + 1.2, z]); else { b.rod([x, y1, z], [x, y1 + 3.4, z], .05, K.dark); b.box(x, y1 + 2.8, z, .9, .05, .05, K.dark); b.box(x, y1 + 3.1, z, .6, .05, .05, K.dark); } } }
    }
  };
  const boxes = (bag, from, of) => { for (let v = from; v + 23 < bag.p.length / 3; v += 24) { const q = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = v; i < v + 24; i++) for (let a = 0; a < 3; a++) { q[a * 2] = Math.min(q[a * 2], bag.p[i * 3 + a]); q[a * 2 + 1] = Math.max(q[a * 2 + 1], bag.p[i * 3 + a]); } lights.push({ q, c: new THREE.Color(bag.c[v * 3], bag.c[v * 3 + 1], bag.c[v * 3 + 2]).getHex(), of }); } };
  for (const s of solids) {
    const T = at((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2), f0 = b.p.length / 3, l0 = lit.p.length / 3; b.skin = SKIN[s.kind] || 0; s.tile = T;
    if (s.chunks) { const R = b = new Rec(), Q = lit = new Rec(); draw(s); b = T.b; lit = T.lit; for (const k of s.chunks) { k.tile = T; k.vr = R.cut(k, b); k.lr = Q.cut(k, lit); } for (const o of Q.list) if (o.q && s.kind !== 'car') lights.push({ q: o.q, c: o.col, of: s }); }
    else { draw(s); if (s.kind !== 'car') boxes(lit, l0, s); if (s.bomb || s.kind === 'cab') { s.vr = [f0, b.p.length / 3]; s.lr = [l0, lit.p.length / 3]; } }
  }
  for (const t of tiles) t.b.skin = 0; for (const l of zone.ladders) { at(l.x, l.z); const w = .36, o = .16, px = l.x + l.nx * o, pz = l.z + l.nz * o, ax = l.nx ? 0 : 1, az = l.nx ? 1 : 0; for (const q of [-1, 1]) b.rod([px + ax * w * q, l.y0, pz + az * w * q], [px + ax * w * q, l.y1 + .7, pz + az * w * q], .035, 0xf0a63c); for (let y = l.y0 + .3; y < l.y1 + .3; y += .36) b.rod([px - ax * w, y, pz - az * w], [px + ax * w, y, pz + az * w], .024, 0xf0a63c, .024, 6); for (let y = l.y0 + .6; y < l.y1; y += 1.6) for (const q of [-1, 1]) b.rod([px + ax * w * q, y, pz + az * w * q], [px - l.nx * o + ax * w * q, y, pz - l.nz * o + az * w * q], .022, K.dark, .022, 5); }
  for (const r of zone.ramps || []) { at(r.x0, r.z0); const lx = r.dir === 'e' || r.dir === 'w', len = lx ? r.x1 - r.x0 : r.z1 - r.z0, w = lx ? r.z1 - r.z0 : r.x1 - r.x0, sg = r.dir === 'e' || r.dir === 's' ? 1 : -1, a = Math.atan2(r.rise, len), l = Math.hypot(r.rise, len), cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, y = r.y + r.rise / 2; lx ? b.box(cx, y - .12, cz, l, .3, w, r.c, [0, 0, sg * a]) : b.box(cx, y - .12, cz, w, .3, l, r.c, [-sg * a, 0, 0]); for (let i = 0; i < 3; i++) { const t = (i - 1) * len * .28; lx ? b.box(cx + t, y + t * sg * r.rise / len + .045, cz, .9, .02, .3, K.cream, [0, 0, sg * a]) : 0; } }
  // the pastel far side: taller blocks behind, hills, a skyline and islands by the sun
  if (zone.big) { const t = { b: new Bag(), lit: new Bag(), leaves: new Bag(), far: true }; tiles.push(t); b = t.b; } else at(mid, 0);
  const far = Math.max(1, Math.round((Q.x1 - Q.x0) / 3.4)); for (let i = 0; i < far * 2; i++) { const n = i % 2, x = Q.x0 + i * 1.75, h = rand(9, 24); b.box(x, h / 2, n ? Q.z0 - 14 - rand(8) : Q.z1 + 14 + rand(8), rand(6, 10), h, 9, [K.mauve, K.plum, K.hot, K.grey][i % 4]); }
  for (let i = 0; i < Math.max(9, Math.ceil((Q.z1 - Q.z0) / 6.6)); i++) b.box(Q.x1 + 14 + rand(5), 6, Q.z0 + i * 6.6, 8, rand(10, 22), rand(5, 7), [K.rust, K.mauve, K.orange][i % 3]);
  for (let i = 0; i < 30; i++) { const a = -1.5 + i * .105, r = zone.big ? 290 : 210; if (Math.abs(a - .05) < .3) continue; const h = rand(8, 46) * (i % 3 ? .6 : 1); b.box(mid - Math.cos(a) * r, h / 2 - 2, -Math.sin(a) * r, rand(5, 9), h, rand(6, 12), 0x8f9aa0); }
  b.add(new THREE.SphereGeometry(1, 16, 8), 0x6f7f7c, [zone.sea - 132, -4, -95], [0, 0, 0], [30, 16, 34]); b.add(new THREE.SphereGeometry(1, 16, 8), 0x8f9aa0, [zone.sea - 172, -6, 90], [0, 0, 0], [40, 22, 60]);
  if (zone.crane) { const X = Q.x1 + 3.4; b.box(X, 7.5, -13, 1.4, 15, 1.4, K.orange); b.box(X, 7.5, 9, 1.4, 15, 1.4, K.orange); b.box(X, 15.4, -2, 1.6, 1.5, 28, 0xb98446); b.box(X - 1.4, 14, -4, 2, 1.4, 2.4, K.metal); b.rod([X - 1.4, 13.4, -4], [X - 1.4, 9.6, -4], .06, K.dark); for (let i = 0; i < 4; i++) { const a = i * HALF + .6; b.rod([X - 1.4, 9.5, -4], [X - 1.4 + Math.cos(a) * .9, 8.7, -4 + Math.sin(a) * .9], .14, K.metal); b.rod([X - 1.4 + Math.cos(a) * .9, 8.7, -4 + Math.sin(a) * .9], [X - 1.4 + Math.cos(a) * .35, 7.7, -4 + Math.sin(a) * .35], .12, K.metal, .04); } }
  for (const p of zone.palms) at(p[0], p[1]), palm(leaves, p[0], p[1], p[2], p[3]);
  for (const [x, z, y = 0] of zone.lamps) { at(x, z); lights.push({ post: 1, q: [x - .16, x + .16, y + 3.6, y + 4.1, z - .16, z + .16], c: 0xffc45e, floor: y }); b.rod([x, y, z], [x, y + 3.6, z], .07, K.dark); b.rod([x, y, z], [x, y + .5, z], .14, K.dark); b.box(x, y + 4.15, z, .46, .1, .46, K.dark); lit.box(x, y + 3.85, z, .32, .5, .32, 0xffc45e); b.box(x, y + 3.6, z, .4, .08, .4, K.dark); }
  for (const [p, q, n] of zone.cables) for (let o = 0; o < 3; o++) { at(p[0], p[2]); let last = p; for (let i = 1; i <= 7; i++) { const t = i / 7, c = [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * t); c[1] -= Math.sin(Math.PI * t) * (n + o * .35); c[0] += o * .3; b.rod(last, c, .035, K.dark, .035, 5); last = c; } }
  for (const [x, y, z, w, d, k] of zone.sails) at(x, z).b.box(x, y, z, w, .06, d, k ? 0xb65c42 : 0xc98a55, [.1, 0, .08]);
  const mesh = (g, m, cast, get) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = get; o.matrixAutoUpdate = false; root.add(o); return o; };
  settle(tiles.flatMap(t => [t.b, t.lit])); mats.street ||= toon({}, { grunge: 1 }); mats.lit ||= flat({ vertexColors: true }, { id: .97 }); mats.leaf ||= toon(); mats.banner ||= flat({ map: bannerT }, { id: .93 }); const keep = [], sign = { s: 0, n: Math.PI, e: HALF, w: -HALF };
  for (const t of tiles) { // corners: where everything in this piece started, so a broken wall can be put back
    const put = (bag, m, cast, get) => { if (!bag.p.length) return null; const o = mesh(bag.geo(), m, cast, get); o.geometry.computeBoundingSphere(); return o; }, corners = m => { if (!m) return null; const k = { m, p: m.geometry.attributes.position.array.slice(), c: m.geometry.attributes.color.array.slice() }; keep.push(k); return k; };
    t.keep = [corners(put(t.b, mats.street, !t.far, true)), corners(put(t.lit, mats.lit, false, false))]; put(t.leaves, mats.leaf, true, true); t.flags = [];
  }
  for (const q of banners) ('ns'.includes(q[0]) ? at(q[1], q[3]) : at(q[3], q[1])).flags.push(q);
  const flag = ([n, a, y, at, w, h]) => { const g = new THREE.PlaneGeometry(w, h).rotateY(sign[n]), e = .14; return g.translate(n === 'e' ? at + e : n === 'w' ? at - e : a, y, n === 's' ? at + e : n === 'n' ? at - e : a); };
  for (const { flags: l } of tiles) { if (!l.length) continue; const P = [], N = [], U = [], I = []; for (const q of l) { const g = flag(q), o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); for (const i of g.index.array) I.push(i + o); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); root.add(new THREE.Mesh(g, mats.banner)); }
  if (zone.mural) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 3.6), flat({ map: muralT }, { id: .9 })); m.position.set(zone.mural[0], zone.mural[1], zone.mural[2]); m.rotation.y = zone.mural[3]; root.add(m); b.span(0, 0, 0, 0, 0, 0, 0); }
  const floors = Array.from({ length: zone.big && !phone ? 2 : 1 }, (_, i) => { const gt = groundTex(zone, zone.big ? (phone ? 3072 : 3584) : phone ? 2048 : 4096, i, zone.big && !phone ? 2 : 1), gm = ink(new THREE.MeshToonMaterial({ gradientMap: ramp, map: gt.t }), { road: 1 }), gr = new THREE.Mesh(new THREE.PlaneGeometry(gt.W, gt.H), gm); gr.rotation.x = -HALF; gr.position.set(gt.X0 + gt.W / 2, 0, gt.Z0 + gt.H / 2); gr.receiveShadow = true; root.add(gr); return { gt, gm }; });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), mats.sand ||= flat({ color: 0xcdb994 }, { id: .8 })); sand.rotation.x = -HALF; sand.position.set(zone.sea + 244, -.06, 0); root.add(sand);
  // ruined walls: a stump that is always there, and the wall it used to be
  const era = zone.era.map(e => { const w = e.x1 - e.x0, d = e.z1 - e.z0, lx = w > d, len = Math.max(w, d), base = e.y0, s = new Bag(), f = new Bag(), n = Math.round(len / .5); for (let i = 0; i < n; i++) { const t = (i + .5) / n, h = rand(.2, .5); s.box(lx ? e.x0 + w * t : (e.x0 + e.x1) / 2, base + h / 2, lx ? (e.z0 + e.z1) / 2 : e.z0 + d * t, lx ? w / n * .96 : w, h, lx ? d : d / n * .96, i % 3 ? K.sand : K.stone, [0, rand(-.12, .12), 0]); } for (let i = 0; i < 5; i++) s.box((e.x0 + e.x1) / 2 + (lx ? rand(-w, w) * .5 : rand(-.9, .9)), base + .1, (e.z0 + e.z1) / 2 + (lx ? rand(-.9, .9) : rand(-d, d) * .5), rand(.2, .4), .22, rand(.2, .4), K.sand, [rand(1), rand(3), 0]);
    f.span(e.x0 + .01, e.x1 - .01, 0, e.whole - base, e.z0 + .01, e.z1 - .01, K.cream); f.span(e.x0 - .05, e.x1 + .05, e.whole - base - .2, e.whole - base + .01, e.z0 - .05, e.z1 + .05, 0xffc45e); f.span(e.x0 - .02, e.x1 + .02, .9, 1.4, e.z0 - .02, e.z1 + .02, K.pink); f.span(e.x0 - .02, e.x1 + .02, 1.5, 1.6, e.z0 - .02, e.z1 + .02, K.orange); for (let i = 0; i < 3; i++) { const t = (i + .5) / 3; lx ? f.box(e.x0 + w * t, 2, (e.z0 + e.z1) / 2, w * .2, .6, d + .06, K.teal) : f.box((e.x0 + e.x1) / 2, 2, e.z0 + d * t, w + .06, .6, d * .2, K.teal); }
    mesh(s.geo(), mats.street, true, true); const o = new THREE.Mesh(f.geo(), mats.leaf); o.castShadow = o.receiveShadow = true; o.position.y = base; o.visible = false; o.scale.y = .01; root.add(o); return { e, o }; });
  let hand = null;
  if (zone.hand) { const h = new Bag(), brass = 0xd39a4e, len = zone.hand; h.box(0, .62, -(len.to - 3) / 2 - .6, .9, .84, len.to - 3.4, brass); h.box(0, 1.05, -(len.to - 3) / 2 - .6, 1.1, .1, len.to - 3.4, 0xf0c070); h.box(0, .55, -(len.to - 3) / 2 - .6, 1, .25, len.to - 4, K.metal);
    h.add(new THREE.CylinderGeometry(0, 1, 1, 4, 1), brass, [0, .62, -len.to + 1.3], [-HALF, 0, 0], [1.25, 3, .72]); h.add(new THREE.CylinderGeometry(.85, .85, .98, 14), brass, [0, .6, -7.4]); h.add(new THREE.CylinderGeometry(.5, .5, 1.12, 14), K.metal, [0, .56, -7.4]); hand = new THREE.Mesh(h.geo(), mats.leaf); hand.castShadow = hand.receiveShadow = true; root.add(hand); }
  // breaking, cracking and mending just moves or tints that piece's own corners
  const piece = (k, how) => [k.vr, k.lr].forEach((r, i) => { if (!r || r[0] === r[1]) return; const { m, p, c } = k.tile.keep[i], P = m.geometry.attributes.position, L = m.geometry.attributes.color, mx = (k.x0 + k.x1) / 2, mz = (k.z0 + k.z1) / 2; for (let v = r[0] * 3; v < r[1] * 3; v += 3) {
      if (how === 'gone') { P.array[v] = mx; P.array[v + 1] = -90; P.array[v + 2] = mz; } else if (how === 'wreck') { P.array[v] = p[v]; P.array[v + 1] = k.home[0] + (p[v + 1] - k.home[0]) * .5; P.array[v + 2] = p[v + 2]; } else { P.array[v] = p[v]; P.array[v + 1] = p[v + 1]; P.array[v + 2] = p[v + 2]; }
      const t = how === 'crack' ? .66 : how === 'wreck' ? .26 : 1; for (let q = 0; q < 3; q++) L.array[v + q] = c[v + q] * t; } for (const A of [P, L]) { const u = A.updateRange; A.needsUpdate = true; if (A.full) continue; const fresh = u.count < 0, lo = fresh ? r[0] * 3 : Math.min(u.offset, r[0] * 3), hi = fresh ? r[1] * 3 : Math.max(u.offset + u.count, r[1] * 3); u.offset = lo; u.count = hi - lo; } });
  return { lights, hand, era, piece, reset() { for (const k of keep) for (const [n, a] of [['position', k.p], ['color', k.c]]) { const A = k.m.geometry.attributes[n]; A.array.set(a); A.updateRange.offset = 0; A.updateRange.count = -1; A.full = true; A.needsUpdate = true; } }, drawn() { for (const k of keep) for (const n of ['position', 'color']) k.m.geometry.attributes[n].full = false; }, free() { scene.remove(root); root.traverse(o => o.geometry?.dispose()); for (const f of floors) { f.gt.t.dispose(); f.gm.dispose(); } } };
}
const mats = {};

// ---------- sky and sea ----------
const SUN = new THREE.Vector3(-1, .1, -.13).normalize();
function sky(scene) {
  const u = { k: { value: 0 }, t: { value: 0 }, s: { value: SUN }, shore: { value: -58 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(340, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOISE + `varying vec3 p;uniform vec3 s;uniform float k,t;
    vec2 h22(vec2 q){return vec2(h21(q),h21(q+17.3));}
    void main(){vec3 n=normalize(p);float h=max(n.y,0.),w=max(0.,dot(normalize(vec2(n.x,n.z)),normalize(s.xz)));
      float gold=pow(w,2.);vec3 low=mix(vec3(.76,.78,.77),vec3(.97,.84,.64),gold);vec3 c=mix(low,vec3(.66,.72,.76),smoothstep(0.,.3,h));c=mix(c,vec3(.45,.54,.63),smoothstep(.2,.9,h));
      vec2 q=n.xz/(h+.22);float f=vn(q*vec2(.9,1.7)+t*.006)*.5+vn(q*vec2(2.3,4.1)+4.-t*.008)*.28+vn(q*vec2(5.7,9.))*.14+vn(q*vec2(13.,19.))*.08;
      float a=smoothstep(.46,.72,f)*smoothstep(.02,.16,h),b=smoothstep(.6,.84,f);c=mix(c,mix(vec3(.9,.9,.89),vec3(1.,.93,.82),gold),a*.8);c=mix(c,vec3(.72,.73,.75),b*a*.55);
      float d=dot(n,s);c+=vec3(.2,.13,.05)*smoothstep(.82,1.,d);c=mix(c,vec3(1.,.97,.87),smoothstep(.9966,.9976,d));
      if(k>.01){vec2 g=n.xz/(h+.35)*3.2,i=floor(g),r=fract(g);float m1=9.,m2=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y);float l=length(o+h22(i+o)-r);if(l<m1){m2=m1;m1=l;}else m2=min(m2,l);}
        float e=m2-m1;c=mix(c,vec3(.02),smoothstep(.05,.03,e)*step(.03,h)*k);c=mix(c,vec3(1.),smoothstep(.09,.07,e)*smoothstep(.045,.06,e)*k*step(.03,h));}
      gl_FragColor=vec4(c,0.);}` })); dome.renderOrder = -2; dome.frustumCulled = false; scene.add(dome);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(330, 700, 1, 1), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: NOISE + `varying vec3 p;uniform float t,shore;void main(){float d=shore-p.x;
      vec3 c=mix(vec3(.3,.42,.45),vec3(.68,.7,.67),smoothstep(5.,190.,d));float r=vn(vec2(p.x*.35+t*.5,p.z*.12))*.6+vn(vec2(p.x*1.1-t*.8,p.z*.3))*.4;c=mix(c,vec3(.24,.35,.4),smoothstep(.5,.62,r)*.5);
      float q=abs(p.z+ -d*-.13*-1.);float g=smoothstep(.45+min(q*.018,.5),.5+min(q*.018,.5),r);c=mix(c,vec3(.98,.88,.68),g*.8);
      float edge=d-5.-sin(p.z*.2+t*.7)*.8;c=mix(vec3(.72,.64,.5),c,smoothstep(0.,.3,edge));c=mix(c,vec3(.95,.95,.92),smoothstep(.0,.3,edge)*smoothstep(1.3,1.,edge));gl_FragColor=vec4(c,.8);}` }));
  sea.rotation.x = -HALF; sea.position.set(-223.6, -.5, 0); scene.add(sea);
  u.move = x => { u.shore.value = x + .3; sea.position.x = x - 165.3; }; return u;
}

// ---------- the ink pass, and the manga page during a snap ----------
function page(gl, phone) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: phone ? 2 : 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const u = { c: { value: rt.texture }, d: { value: rt.depthTexture }, r: { value: new THREE.Vector2() }, k: { value: 0 }, t: { value: 0 }, rush: { value: 0 }, px: { value: 1 }, near: { value: .08 }, far: { value: 420 }, calm: { value: 0 }, fine: { value: phone ? 0 : 1 }, solo: { value: 0 }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, sph: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, kind: { value: new Float32Array(8) }, st: { value: null }, sb: { value: new THREE.Vector4() }, son: { value: 0 }, now: { value: 0 } };
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D c,d;uniform vec2 r;uniform float k,t,rush,px,near,far,calm,fine,solo;uniform mat4 inv;uniform vec3 eye;uniform vec4 sph[8];uniform float kind[8];uniform sampler2D st;uniform vec4 sb;uniform float son,now;
    float iz(vec2 u){return (1.-texture2D(d,u).x*(1.-near/far))/near;}
    float h(float n){return fract(sin(n*91.7)*4375.5);}
    float edge(vec2 p,vec2 e){ float z=iz(p),l=iz(p-vec2(e.x,0)),q=iz(p+vec2(e.x,0)),n=iz(p+vec2(0,e.y)),b=iz(p-vec2(0,e.y)); float ed=max(abs(l+q-2.*z),abs(n+b-2.*z))/z;
      float A=texture2D(c,p+e).a,B=texture2D(c,p-e).a,C=texture2D(c,p+vec2(e.x,-e.y)).a,D=texture2D(c,p+vec2(-e.x,e.y)).a; return max(smoothstep(.05,.15,ed),smoothstep(.07,.17,abs(A-B)+abs(C-D))); }
    void main(){ vec2 e=px*1.05/r; vec4 s=texture2D(c,v); float z=iz(v),dist=1./z;
      float line=edge(v,e); if(fine>.5){ vec2 h1=vec2(.62,.24)/r,h2=vec2(-.24,.62)/r; line=line*.28+(edge(v+h1,e)+edge(v-h1,e)+edge(v+h2,e)+edge(v-h2,e))*.18; } // the average of a few spots in the pixel, so thin lines don't crawl
      line*=mix(1.,.2,smoothstep(18.,110.,dist)); if(s.a<.005&&z<.0028)line*=.4;
      vec3 col=mix(s.rgb,vec3(.09,.08,.1),line*.9); float body=step(texture2D(d,v).x,.99999); if(solo>.5&&body<.5)col=vec3(.09,.08,.1);
      vec2 o=v-.5; o.x*=r.x/r.y; float rad=length(o);
      float loc=0.,slow=0.,rim=0.; vec4 W=inv*vec4(v*2.-1.,texture2D(d,v).x*2.-1.,1.); vec3 wp=W.xyz/W.w,rd=normalize(wp-eye); float wl=length(wp-eye);
      for(int i=0;i<8;i++){ if(kind[i]<.5)continue; vec3 q=sph[i].xyz-eye; float R=sph[i].w,h=dot(q,rd),m2=dot(q,q)-h*h; float in_=step(distance(wp,sph[i].xyz),R); if(kind[i]<1.5)loc=max(loc,in_); else slow=max(slow,in_);
        if(m2<R*R){ float hf=sqrt(R*R-m2),t0=h-hf,t1=h+hf,e=1.-hf/R; float vis=max(step(0.,t0)*step(t0,wl),.0); rim=max(rim,vis*smoothstep(.62,.97,e)); if(abs(wl-t0)<.09||abs(wl-t1)<.09)rim=max(rim,1.); } }
      if(son>.5&&solo<.5){ vec2 g=body>.5?wp.xz:eye.xz; loc=max(loc,step(texture2D(st,(g-sb.xy)/sb.zw).r,now)); } // inside the storm of battle royale. The sky goes with you
      if(slow>.5){ vec2 f2=gl_FragCoord.xy/px; float L2=dot(col,vec3(.34,.5,.16)); vec3 g2=mix(vec3(.45,.16,.1),vec3(1.,.86,.5),smoothstep(.05,.75,L2)); g2*=.86+.14*step(.5,fract((f2.y+f2.x*.4)/6.-t*.6)); col=mix(col,g2,.72*(1.-smoothstep(.28,.45,s.b-s.r))); }
      if(k>.003||loc>.5){ float w=max(loc,smoothstep(0.,.18,k*1.35-rad*.32-.02)); // colour drains outwards from the middle, or only inside a small snap
        float L=pow(dot(s.rgb,vec3(.34,.5,.16)),.92); vec2 f=gl_FragCoord.xy/px; mat2 R=mat2(.866,.5,-.5,.866); vec2 g=fract(R*f/5.2)-.5; float dot1=length(g);
        vec3 paper=vec3(.965,.955,.935),inkc=vec3(.075,.06,.09);
        float tone=smoothstep(.62,.18,L); float a=smoothstep(.06,-.06,dot1-tone*.66); float m=L>.62?0.:L<.17?1.:a; float hatch=smoothstep(.12,.0,abs(fract((f.x+f.y)/7.)-.5)-.12)*step(L,.3)*.0; vec3 manga=mix(paper*mix(.86,1.,smoothstep(.3,.75,L)),inkc,clamp(max(m*.9,line)+hatch,0.,1.));
        float gb=s.g/max(s.b,.01),blue=smoothstep(.28,.45,s.b-s.r)*smoothstep(.4,.46,gb)*(1.-smoothstep(.88,.96,gb)); manga=mix(manga,s.rgb,blue); col=mix(col,manga,w);
        float an=atan(o.y,o.x),sl=floor(an*42.); float on=step(.62,h(sl+floor(t*14.*(1.-calm))*.37)); float len=h(sl*1.7+3.)*.25+.56-rush*.16; float sp=on*smoothstep(len,len+.22,rad)*rush*smoothstep(.5,.1,abs(fract(an*42.)-.5)); col=mix(col,inkc,sp*w*.85*(1.-blue)); }
      col=mix(col,slow>.5?vec3(1.,.9,.6):vec3(1.),rim*.75); col*=1.-.22*smoothstep(.55,1.15,rad); gl_FragColor=vec4(col,solo>.5?max(body,line*.9):1.);}` });
  const sc = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); quad.frustumCulled = false; sc.add(quad);
  return { u, smooth(n, fine) { u.fine.value = fine ? 1 : 0; if (rt.samples !== n) { rt.samples = n; rt.dispose(); } }, size(w, h, p) { rt.setSize(w, h); u.r.value.set(w, h); u.px.value = Math.max(1, p); }, draw(scene, camera) { u.near.value = camera.near; u.far.value = camera.far; u.eye.value.copy(camera.position); camera.updateMatrixWorld(); u.inv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); gl.setRenderTarget(rt); gl.render(scene, camera); gl.setRenderTarget(null); gl.render(sc, cam); },
    // Draws one robot again on top of the finished picture, in full color. A snap, an explosion or a passing robot can't touch it.
    alone(scene, camera, body, lights, flash) {
      const K = u.kind.value, was = [u.k.value, u.rush.value, K.slice(), camera.layers.mask, scene.background, gl.autoClear, gl.shadowMap.autoUpdate, gl.getClearAlpha(), flash.intensity, GLASS.hitK.value]; for (const o of [...lights, flash]) o.layers.enable(2); body.traverse(o => o.layers.enable(2)); flash.intensity = GLASS.hitK.value = 0;
      u.k.value = u.rush.value = 0; K.fill(0); u.solo.value = 1; camera.layers.set(2); scene.background = null; gl.shadowMap.autoUpdate = false; gl.setClearAlpha(0);
      gl.setRenderTarget(rt); gl.clear(); gl.render(scene, camera); gl.setRenderTarget(null); gl.autoClear = false; gl.render(sc, cam);
      u.k.value = was[0]; u.rush.value = was[1]; K.set(was[2]); u.solo.value = 0; camera.layers.mask = was[3]; scene.background = was[4]; gl.autoClear = was[5]; gl.shadowMap.autoUpdate = was[6]; gl.setClearAlpha(was[7]); flash.intensity = was[8]; GLASS.hitK.value = was[9]; body.traverse(o => o.layers.disable(2)); } };
}
return { LOOK, GLASS, far, Bag, soft, toon, flat, add, ink, C, K, prep, Body, ghostGeo, city, sky, page, SUN, FACE, HOLD: WEAPONS.HOLD, MODEL, faceMat, animate, Arms, coat, SUITLESS, PATTERNS, TOPPERS: Object.keys(TOPPER), ANTENNAS: Object.keys(ANTENNA), HEADS: Object.keys(HEADS), CHESTS: Object.keys(CHESTS), ARMS: Object.keys(ARMS), LEGS: Object.keys(LEGS), get parts() { return G; }, get bodyMat() { return bodyMat; }, get screenGeo() { return screenGeo; } };
})();
