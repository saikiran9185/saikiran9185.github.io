import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// The eight ID cards of Synesthesia 3.0, hanging on their lanyards.
const ROLES = [
  { id: 'core', name: 'Core', c: '#01C2B0', flower: 2 },
  { id: 'facultycoord', name: 'Faculty Coordinator', c: '#FDAF00', flower: 6 },
  { id: 'progcoord', name: 'Program Coordinator', c: '#FE4F00', flower: 5 },
  { id: 'studentcoord', name: 'Student Coordinator', c: '#F496FF', flower: 4 },
  { id: 'teamhead', name: 'Team Head', c: '#1298FF', flower: 0 },
  { id: 'participant', name: 'Participant', c: '#5BAD00', flower: 3 },
  { id: 'presenter', name: 'Workshop Presenter', c: '#CBB8A5', flower: 1 },
  { id: 'media', name: 'Media Team', c: '#2B2B2D', flower: 0 },
];
const N = ROLES.length, $ = (q) => document.querySelector(q), V3 = THREE.Vector3, v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, TEST = !!window.__hold;
const EMBED = document.documentElement.classList.contains('embed') && parent !== window, tell = (m) => { if (EMBED) parent.postMessage(m, location.origin); };

const canvas = $('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: TEST });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.5, 60); scene.fog = new THREE.Fog(0x0d0d0e, 13.2, 27);
const env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.03).texture;
scene.add(new THREE.AmbientLight(0xffffff, Math.PI * 0.52));
const key = new THREE.DirectionalLight(0xffffff, Math.PI * 0.6); key.position.set(-4, 7, 11); key.target.position.set(0, 0, -1.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 30 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.012; key.shadow.radius = 4; scene.add(key, key.target);

// ---- sizes. The card art is 1301 x 2076; the origin of a card is its middle
const CW = 2, CH = CW * 2076 / 1301, SLOT = { w: 0.4, h: 0.1, y: CH / 2 - 0.25 }, LINK = 0.92, HANG = SLOT.y + SLOT.h / 2, STRAP = 0.42;
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const tex = (img, rep) => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); if (rep) t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function round(s, w, h, r, x = 0, y = 0) { const a = x - w / 2, b = y - h / 2; s.moveTo(a + r, b); s.lineTo(a + w - r, b); s.absarc(a + w - r, b + r, r, -Math.PI / 2, 0); s.lineTo(a + w, b + h - r); s.absarc(a + w - r, b + h - r, r, 0, Math.PI / 2); s.lineTo(a + r, b + h); s.absarc(a + r, b + h - r, r, Math.PI / 2, Math.PI); s.lineTo(a, b + r); s.absarc(a + r, b + r, r, Math.PI, Math.PI * 1.5); return s; }
const slot = () => round(new THREE.Path(), SLOT.w, SLOT.h, SLOT.h / 2 - 1e-4, 0, SLOT.y);
const flat = (w, h, r) => { const s = round(new THREE.Shape(), w, h, r); s.holes.push(slot()); return s; };

const G = {};
{ const s = flat(CW, CH, 0.1); G.card = new THREE.ExtrudeGeometry(s, { depth: 0.036, bevelEnabled: false, curveSegments: 10 }); G.card.translate(0, 0, -0.018);
  const p = G.card.attributes.position, n = G.card.attributes.normal, uv = G.card.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (n.getZ(i) < -0.5 ? -1 : 1) * p.getX(i) / CW, 0.5 + p.getY(i) / CH);
  G.film = new THREE.ShapeGeometry(flat(CW + 0.1, CH + 0.1, 0.14), 10);
  const rim = round(new THREE.Shape(), CW + 0.13, CH + 0.13, 0.155); rim.holes.push(round(new THREE.Path(), CW + 0.03, CH + 0.03, 0.11)); G.rim = new THREE.ExtrudeGeometry(rim, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }); G.rim.translate(0, 0, -0.035);
  const lip = round(new THREE.Shape(), SLOT.w + 0.1, SLOT.h + 0.1, (SLOT.h + 0.1) / 2 - 1e-4, 0, SLOT.y); lip.holes.push(slot()); G.lip = new THREE.ShapeGeometry(lip, 10);
  G.name = new THREE.PlaneGeometry(CW * 1153 / 1301 * 0.94, CH * 587 / 2076 * 0.9); G.hit = new THREE.PlaneGeometry(CW + 0.14, CH + 0.14);
  G.ring = new THREE.TorusGeometry(0.175, 0.024, 12, 40); G.eye = new THREE.TorusGeometry(0.062, 0.024, 10, 24); G.eye.rotateY(Math.PI / 2);
  G.swivel = new THREE.LatheGeometry([[0, 0.075], [0.05, 0.075], [0.066, 0.055], [0.066, 0.02], [0.05, 0.008], [0.05, -0.008], [0.078, -0.022], [0.078, -0.062], [0.05, -0.085], [0, -0.085]].map((q) => new THREE.Vector2(...q)), 24);
  const loop = new THREE.CatmullRomCurve3([[0.0, 0], [0.085, -0.045], [0.112, -0.16], [0.112, -0.33], [0.075, -0.445], [0, -0.478], [-0.075, -0.445], [-0.108, -0.34], [-0.1, -0.17], [-0.075, -0.05]].map((q) => v3(q[0], q[1], 0)), true, 'catmullrom', 0.5); G.hook = new THREE.TubeGeometry(loop, 72, 0.033, 10, true);
  G.lever = new THREE.CapsuleGeometry(0.026, 0.075, 6, 12); G.lever.rotateZ(1.05); G.lever.translate(0.165, -0.12, 0);
  G.tab = new THREE.BoxGeometry(0.52, 0.52, 0.1, 1, 6, 1); { const p = G.tab.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.26; p.setZ(i, p.getZ(i) * (1 - 0.45 * y * y * y * y)); } G.tab.computeVertexNormals(); } }
const steel = new THREE.MeshStandardMaterial({ color: 0xc3c6cc, metalness: 1, roughness: 0.24, envMap: env, envMapIntensity: 0.62 });
// the clear holder: one soft diagonal shine that slides across as the card turns, so the print keeps its colours
const film = new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 n;varying vec2 q;varying float k;void main(){n=normalize(normalMatrix*normal);q=position.xy;vec4 m=modelViewMatrix*vec4(position,1.);k=1.-smoothstep(14.,24.,-m.z);gl_Position=projectionMatrix*m;}',
  fragmentShader: 'varying vec3 n;varying vec2 q;varying float k;float g(float x,float w){return exp(-x*x/(w*w));}void main(){float a=q.x*.62+q.y*.36+n.x*5.5+n.y*3.,s=.062*g(a+.95,.30)+.05*g(a+.35,.10)+.03*g(a-2.3,.5);s+=.10*pow(1.-abs(n.z),2.);gl_FragColor=vec4(vec3(s*k),0.);\n#include <colorspace_fragment>\n}' });
const plastic = new THREE.MeshStandardMaterial({ color: 0xaeb4bd, metalness: 0, roughness: 0.18, envMap: env, envMapIntensity: 0.5, transparent: true, opacity: 0.2, depthWrite: false });
const lipM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });

// ---- the name on the white box: one picture shared by all eight cards
const [nc, nx] = sheet(1024, 499), nameT = tex(nc); let label = '';
const nameM = new THREE.MeshLambertMaterial({ map: nameT, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
function write(t) {
  const s = (t.trim() || 'Your name').toUpperCase(), words = s.split(/\s+/), W = nc.width, H = nc.height; label = s; nx.clearRect(0, 0, W, H); nx.fillStyle = t.trim() ? '#2b2a2c' : '#8a888c'; nx.textAlign = 'center'; nx.textBaseline = 'alphabetic';
  const fit = (lines) => { nx.font = '100px J, sans-serif'; const w = Math.max(...lines.map((l) => nx.measureText(l).width)); return Math.min(300, 100 * W * 0.9 / w, H * 1.16 / lines.length); };
  let best = [s], size = fit([s]); for (let k = 1; k < words.length; k++) { const l = [words.slice(0, k).join(' '), words.slice(k).join(' ')], z = fit(l); if (z > size * 1.3) { best = l; size = z; } }
  nx.font = `${size}px J, sans-serif`; const cap = size * 0.536, gap = size * 0.72, top = (H - (cap + gap * (best.length - 1))) / 2; best.forEach((l, i) => nx.fillText(l, W / 2, top + cap + i * gap)); nameT.needsUpdate = true;
}

// ---- lanyard cloth
function weave(x, w, h) { x.globalAlpha = 1; for (let i = 0; i < w; i += 5) { x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(i, 0, 1.6, h); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(i + 2.4, 0, 1.4, h); } for (const y of [0, h - 9]) { x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, y, w, 9); } }
function wordStrap(role, white, colour) { const h = 192, k = h / 128, w = Math.round(667 * k), [c, x] = sheet(w, h); x.fillStyle = role.id === 'media' ? '#231F20' : role.c; x.fillRect(0, 0, w, h); if (role.id === 'media') x.drawImage(colour, 0, 0, w, h); else { const H = h * 0.5, L = H * 966 / 132; x.drawImage(white, (w - L) / 2, (h - H) / 2, L, H); } weave(x, w, h); return [tex(c, true), w / h * STRAP]; }

// ---- one card on its lanyard
const SEG = 13, SUB = 3, ROWS = (SEG - 1) * SUB + 1, TOP = 5.5, SPREAD = 0.46, REST_Y = -1.06, JY = REST_Y + HANG + LINK, a3 = v3(), b3 = v3(), c3 = v3(), d3 = v3(), e3 = v3(), c4 = v3(), m4 = new THREE.Matrix4(), up = v3(), fw = v3(), rt = v3();
const basis = (g, at, u, yaw) => { fw.set(Math.sin(yaw), 0, Math.cos(yaw)); fw.addScaledVector(u, -fw.dot(u)).normalize(); rt.crossVectors(u, fw); m4.makeBasis(rt, u, fw); g.quaternion.setFromRotationMatrix(m4); g.position.copy(at); };
class Card {
  constructor(role, i, art, strapT, strapL, tileT) {
    Object.assign(this, { role, i, home: v3(), hv: v3(), yaw: 0, yv: 0, rest: (i % 2 ? 1 : -1) * 0.05, drop: [0, 0.1, -0.06, 0.05, -0.09, 0.07, -0.03, 0.02][i], over: false });
    const g = this.g = new THREE.Group(), side = new THREE.MeshLambertMaterial({ color: 0xf3f0ea }), face = new THREE.MeshLambertMaterial({ map: art });
    const card = new THREE.Mesh(G.card, [face, side]); card.castShadow = card.receiveShadow = true; g.add(card);
    const cy = CH / 2 - CH * (1085 + 1672) / 2 / 2076; for (const s of [1, -1]) { const n = new THREE.Mesh(G.name, nameM); n.position.set(s * CW * ((78 + 1231) / 2 / 1301 - 0.5), cy, s * 0.0195); if (s < 0) n.rotation.y = Math.PI; n.receiveShadow = true; g.add(n); const f = new THREE.Mesh(G.film, film); f.position.z = s * 0.036; if (s < 0) f.rotation.y = Math.PI; f.renderOrder = 3; g.add(f); const l = new THREE.Mesh(G.lip, lipM); l.position.z = s * 0.0365; l.renderOrder = 4; g.add(l); }
    const rim = new THREE.Mesh(G.rim, plastic); rim.renderOrder = 2; g.add(rim); this.hit = new THREE.Mesh(G.hit, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); this.hit.visible = false; this.hit.userData.card = this; g.add(this.hit);
    const add = (par, geo, y, ry = 0, m = steel) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.rotation.y = ry; o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    this.clip = new THREE.Group(); add(this.clip, G.eye, -0.31); add(this.clip, G.swivel, -0.41); add(this.clip, G.hook, -LINK + 0.478 - 0.033, 0.85); add(this.clip, G.lever, -LINK + 0.478 - 0.033, 0.85);
    this.tab = new THREE.Group(); add(this.tab, G.ring, -0.115);
    const tt = tileT.clone(); tt.repeat.set(1 / 7, 1); tt.offset.set(role.flower / 7, 0); tt.needsUpdate = true; const tf = new THREE.MeshLambertMaterial({ map: tt }); add(this.tab, G.tab, 0.24, 0, tf);
    this.strands = [[-1, tileT, STRAP * 7], [1, strapT, strapL]].map(([s, t, L]) => {
      const geo = new THREE.BufferGeometry(), ix = []; geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage)); const uv = new Float32Array(ROWS * 4), len = 1; geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      for (let k = 0; k < ROWS - 1; k++) { const q = k * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } geo.setIndex(ix);
      const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
      return { s, L, mesh, p: Array.from({ length: SEG }, () => v3()), o: Array.from({ length: SEG }, () => v3()), len };
    });
    this.J = v3(); this.Jo = v3(); this.C = v3(); this.Co = v3(); this.M = v3(); this.Mo = v3(); this.rl = Math.hypot(SPREAD, TOP - JY) / (SEG - 1); scene.add(g, this.clip, this.tab);
  }
  place(x, z) { // hang still at a place
    this.home.set(x, this.drop, z); this.hv.set(0, 0, 0); const y = this.drop; this.J.set(x, JY + y, z); this.C.set(x, JY + y - LINK, z); this.M.set(x, REST_Y + y, z);
    for (const t of this.strands) t.p.forEach((q, k) => { q.set(x + t.s * SPREAD * (1 - k / (SEG - 1)), TOP + y + (JY - TOP) * k / (SEG - 1), z); t.o[k].copy(q); }); this.Jo.copy(this.J); this.Co.copy(this.C); this.Mo.copy(this.M); this.yaw = this.rest;
  }
  step(h, T) { // one small step of the swing
    const damp = Math.exp(-h * (calm ? 5 : 1.7)), g = -30 * h * h, mv = (p, o, gy) => { a3.copy(p).sub(o).multiplyScalar(damp); o.copy(p); p.add(a3); p.y += gy; };
    for (const t of this.strands) for (let k = 1; k < SEG - 1; k++) mv(t.p[k], t.o[k], g); mv(this.J, this.Jo, g); mv(this.C, this.Co, g); mv(this.M, this.Mo, g);
    if (!calm) { this.M.x += Math.sin(T * 0.9 + this.i * 1.9) * 0.10 * h * h; this.M.z += Math.cos(T * 0.7 + this.i * 2.3) * 0.14 * h * h; }
    if (held === this) { d3.copy(grab.to).sub(grab.off); a3.copy(d3).sub(this.M); const far = a3.length(); if (far > 2.6) a3.multiplyScalar(2.6 / far); this.M.addScaledVector(a3, 1 - Math.exp(-h * 26)); }
    const link = (p, q, L, wp, wq) => { a3.copy(q).sub(p); const l = a3.length() || 1e-6, e = (l - L) / l / (wp + wq); p.addScaledVector(a3, e * wp); q.addScaledVector(a3, -e * wq); };
    for (let n = 0; n < 9; n++) { for (const t of this.strands) { t.p[0].set(this.home.x + t.s * SPREAD, TOP + this.home.y, this.home.z); t.p[SEG - 1].copy(this.J); for (let k = 0; k < SEG - 1; k++) { a3.copy(t.p[k + 1]).sub(t.p[k]); const l = a3.length() || 1e-6; if (l <= this.rl && k) continue; const wa = k ? 1 : 0, wb = k === SEG - 2 ? 0.22 : 1, e = (l - this.rl) / l / (wa + wb); t.p[k].addScaledVector(a3, e * wa); if (k === SEG - 2) this.J.addScaledVector(a3, -e * wb); else t.p[k + 1].addScaledVector(a3, -e * wb); } } link(this.J, this.C, LINK, 1, 0.6); link(this.C, this.M, HANG, 1, 0.25); }
    for (const t of this.strands) t.p[SEG - 1].copy(this.J);
    // the card turns freely on its swivel and comes to rest facing you
    const near = Math.round((this.yaw - this.rest - this.face) / Math.PI) * Math.PI + this.rest + this.face; let tq = (near - this.yaw) * 13; if (spinTo && spinTo.c === this) { tq = (spinTo.y - this.yaw) * 16; if (Math.abs(spinTo.y - this.yaw) < 0.2) spinTo = null; } if (held === this) tq *= 0.35; this.yv = (this.yv + tq * h) * Math.exp(-h * (calm ? 7 : 2.6)); this.yaw += this.yv * h;
  }
  carry(dx, dy, dz) { a3.set(dx, dy, dz); for (const t of this.strands) for (let k = 0; k < SEG; k++) { t.p[k].add(a3); t.o[k].add(a3); } for (const q of [this.J, this.Jo, this.C, this.Co, this.M, this.Mo]) q.add(a3); }
  show(on) { if (this.on === on) return; this.on = on; this.g.visible = this.clip.visible = this.tab.visible = on; for (const t of this.strands) t.mesh.visible = on; }
  draw() {
    up.copy(this.C).sub(this.M).normalize(); basis(this.g, this.M, up.clone(), this.yaw); up.copy(this.J).sub(this.C).normalize(); basis(this.clip, this.J, up.clone(), this.yaw);
    a3.set(0, 0, 0); for (const t of this.strands) a3.add(b3.copy(t.p[SEG - 3]).sub(this.J)); up.copy(a3).normalize(); const ty = 0.22 * Math.sin(this.yaw - this.face) + this.face * 0.2; basis(this.tab, this.J, up.clone(), ty); const X = c3.set(Math.cos(ty), 0, -Math.sin(ty)).clone(), F = b3.set(Math.sin(ty), 0, Math.cos(ty)).clone();
    for (const t of this.strands) { const P = t.mesh.geometry.attributes.position, Q = t.mesh.geometry.attributes.normal, U = t.mesh.geometry.attributes.uv, p = t.p; let s = 0; const prev = v3(), at = v3(), tan = v3();
      for (let r = ROWS - 1; r >= 0; r--) { const f = r / SUB, k = Math.min(SEG - 2, Math.floor(f)), u = f - k, A = p[Math.max(0, k - 1)], B = p[k], C = p[k + 1], D = p[Math.min(SEG - 1, k + 2)], u2 = u * u, u3 = u2 * u;
        for (const ax of ['x', 'y', 'z']) { at[ax] = 0.5 * (2 * B[ax] + (C[ax] - A[ax]) * u + (2 * A[ax] - 5 * B[ax] + 4 * C[ax] - D[ax]) * u2 + (3 * B[ax] - A[ax] - 3 * C[ax] + D[ax]) * u3); tan[ax] = 0.5 * ((C[ax] - A[ax]) + (4 * A[ax] - 10 * B[ax] + 8 * C[ax] - 2 * D[ax]) * u + (9 * B[ax] - 3 * A[ax] - 9 * C[ax] + 3 * D[ax]) * u2); }
        if (r < ROWS - 1) s += at.distanceTo(prev); prev.copy(at); tan.normalize(); const inn = 1 - smooth(0.46, 0.95, s); if (inn > 0) { at.lerp(c4.copy(this.J).addScaledVector(up, s), inn); tan.lerp(c4.copy(up).negate(), inn).normalize(); } d3.copy(X).addScaledVector(tan, -X.dot(tan)).normalize(); e3.crossVectors(tan, d3).normalize(); if (e3.dot(F) < 0) e3.negate(); at.addScaledVector(e3, t.s * (0.03 - 0.02 * inn));
        for (const w of [0, 1]) { const q = r * 2 + w, o = (w - 0.5) * STRAP; P.setXYZ(q, at.x + d3.x * o, at.y + d3.y * o, at.z + d3.z * o); Q.setXYZ(q, e3.x, e3.y, e3.z); U.setXY(q, 1 - (s - 0.5) / t.L, w); } }
      P.needsUpdate = Q.needsUpdate = U.needsUpdate = true; }
  }
}

// ---- where the cards hang: one in front, three each side going back, the eighth behind
let cur = 0, pos = 0, pv = 0, turning = false, CARDS = [], held = null, spinTo = null, T = 0, narrow = false; const grab = { to: v3(), off: v3(), z: 0, x0: 0, y0: 0, moved: 0, t: 0, lx: 0 };
const PATH = [[0, 0], [2.85, -1.5], [4.95, -3.2], [6.9, -4.9], [0, -13]];
function spot(d) { d = ((d % N) + N) % N; if (d > N / 2) d -= N; const s = Math.sign(d) || 1, a = Math.abs(d), k = Math.min(3, Math.floor(a)), u = a - k, e = u * u * (3 - 2 * u), m = (i) => u * PATH[k + 1][i] + (1 - u) * PATH[k][i]; const x = m(0), z = m(1) - (k === 3 ? Math.sin(Math.PI * e) * 0.8 : 0); return { x: s * x * (narrow ? 0.86 : 1), z, face: -s * 0.3 * smooth(0, 1, a) }; }
const wrapd = (d) => { d = ((d % N) + N) % N; return d > N / 2 ? d - N : d; };
function go(i, say = true) { i = ((i % N) + N) % N; pos = pos + 0; goal = pos + wrapd(i - pos); cur = i; press(); if (say) said(`${ROLES[i].name} card in front`); }
let goal = 0;
function press() { document.querySelectorAll('.sw').forEach((b, i) => b.setAttribute('aria-pressed', String(i === cur))); }
function said(t) { $('#live').textContent = t; }
function spin(c = CARDS[cur]) { const near = Math.round((c.yaw - c.rest - c.face) / Math.PI) * Math.PI; spinTo = { c, y: near + Math.PI * (calm ? 1 : 2) + c.rest + c.face }; c.Mo.x += 0.012; said('The card turns'); }

// ---- pointer
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), aim = (e) => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam); };
const pick = () => { const h = ray.intersectObjects(CARDS.map((c) => c.hit), false)[0]; return h ? { c: h.object.userData.card, p: h.point } : null; };
const onPlane = (z, out) => out.copy(ray.ray.origin).addScaledVector(ray.ray.direction, (z - ray.ray.origin.z) / ray.ray.direction.z);
const hand = () => { canvas.style.cursor = held || turning ? 'grabbing' : CARDS.some((c) => c.over) ? 'grab' : 'default'; };
canvas.addEventListener('pointerdown', (e) => {
  if (held || e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch {} aim(e); const h = pick(); Object.assign(grab, { x0: e.clientX, y0: e.clientY, lx: e.clientX, moved: 0, t: performance.now() }); $('#hint').classList.add('used');
  if (h) { held = h.c; grab.z = h.p.z; grab.off.copy(h.p).sub(h.c.M); grab.to.copy(h.p); grab.lever = h.c.g.worldToLocal(h.p.clone()).x; } else turning = true; hand();
});
canvas.addEventListener('pointermove', (e) => {
  aim(e); const dx = e.clientX - grab.lx; grab.lx = e.clientX; grab.moved = Math.max(grab.moved, Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0));
  if (held) { onPlane(grab.z, grab.to); grab.to.z += Math.min(0.9, grab.moved / innerHeight * 2.2); held.yv += clamp(dx / innerHeight * 9, -0.6, 0.6) * (0.35 + Math.abs(grab.lever)); }
  else if (turning) { const k = dx / innerWidth * (narrow ? 2.2 : 4.2); goal = pos -= k; pv = -k * 60; }
  else { const h = pick(); for (const c of CARDS) c.over = !!h && h.c === c; if (h && !calm && e.pointerType === 'mouse') { const f = clamp(dx / innerHeight, -0.04, 0.04); h.c.Mo.x -= f * 0.055; h.c.yv += f * 2.4 * Math.sign(h.c.g.worldToLocal(h.p).x || 1); } }
  hand();
});
const letGo = (e) => {
  if (held) { const c = held; held = null; if (e.type === 'pointerup' && grab.moved < 7 && performance.now() - grab.t < 500) { if (c.i !== cur) go(c.i); else spin(c); } }
  else if (turning) { turning = false; const i = Math.round(pos + clamp(pv * 0.16, -1.4, 1.4)); goal = i; cur = ((i % N) + N) % N; press(); said(`${ROLES[cur].name} card in front`); } hand();
};
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo); canvas.addEventListener('pointerleave', () => { if (!held) CARDS.forEach((c) => { c.over = false; }); });
canvas.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); wheel += e.deltaX; if (Math.abs(wheel) > 60) { go(cur + Math.sign(wheel)); wheel = 0; wait = performance.now() + 260; } if (performance.now() < wait) wheel = 0; }, { passive: false }); let wheel = 0, wait = 0;
addEventListener('keydown', (e) => { if (e.key === 'Escape') return tell('play-esc'); if (e.target.matches?.('input')) return; if (e.key === 'ArrowRight') go(cur + 1); else if (e.key === 'ArrowLeft') go(cur - 1); });

// ---- size, clock
function size() {
  const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(w, h, false); cam.aspect = w / h; narrow = cam.aspect < 1.05;
  const low = narrow ? 112 : 58, H = Math.max(6.55 / (1 - (low - 30) / h * 0.7), narrow ? 3.35 / cam.aspect : 0); cam.position.set(0, 0, H / 2 / Math.tan(Math.PI / 12)); cam.setViewOffset(w, h, 0, low * 0.42, w, h); cam.updateProjectionMatrix();
  if (CARDS.length && !going) CARDS.forEach((c) => { const s = spot(c.i - pos); c.face = s.face; c.place(s.x, s.z); });
}
let last = 0, rest = 0; const H = 1 / 120;
function tick(now) {
  const dt = clamp((now - last) / 1000 || 0.016, 0.001, 0.04); last = now; if (!turning) { const f = 1 - Math.exp(-dt * (calm ? 30 : 5.2)); pos += (goal - pos) * f; if (Math.abs(goal - pos) < 1e-4) { pos = goal = ((goal % N) + N) % N; } }
  if (held) { ray.setFromCamera(ptr, cam); }
  rest += dt; while (rest >= H) { rest -= H; T += H; for (const c of CARDS) { const s = spot(c.i - pos); c.face = s.face; const k = 1 - Math.exp(-H * 14), hx = c.home.x, hy = c.home.y, hz = c.home.z, away = Math.abs(wrapd(c.i - pos)); c.home.x += (s.x - hx) * k; c.home.z += (s.z - hz) * k; c.home.y = c.drop * smooth(0, 1, away); c.carry((c.home.x - hx) * 0.8, (c.home.y - hy) * 0.8, (c.home.z - hz) * 0.8); c.show(away < 3.85); c.step(H, T); } }
  for (const c of CARDS) c.draw(); R.render(scene, cam);
}
let seen = true, going = false; function loop(now) { tick(now); going = seen && !TEST; if (going) requestAnimationFrame(loop); }
const watch = () => new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen && !going && !TEST) { going = true; requestAnimationFrame(loop); } }).observe(canvas);

// ---- buttons
ROLES.forEach((r, i) => { const b = document.createElement('button'); b.className = 'sw'; b.style.setProperty('--c', r.c); b.title = r.name; b.setAttribute('aria-label', `${r.name} card`); b.onclick = () => go(i); $('#cols').append(b); }); press();
$('#spin').onclick = () => spin(); $('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => go(cur + 1);
$('#name').addEventListener('input', (e) => write(e.target.value)); $('#who').addEventListener('submit', (e) => { e.preventDefault(); $('#name').blur(); said(`The cards now say ${label}`); });

Promise.all([load('tiles.webp'), load('word.webp'), load('word-white.svg'), document.fonts.load('100px J', 'YOUR NAME'), ...ROLES.map((r) => load(`card-${r.id}.webp`))]).then(([tiles, colour, white, , ...arts]) => {
  const [tc, tx] = sheet(tiles.width, tiles.height); tx.drawImage(tiles, 0, 0); weave(tx, tc.width, tc.height); const tileT = tex(tc, true); write('');
  CARDS = ROLES.map((r, i) => { const [s, L] = wordStrap(r, white, colour); return new Card(r, i, tex(arts[i]), s, L, tileT); }); size(); addEventListener('resize', size);
  window.__app = { CARDS, R, cam, scene, go, spin, write, run: loop, get held() { return held; }, get cur() { return cur; }, spot };
  if (!TEST) tick(performance.now()); document.body.classList.add('on'); if (!TEST) { going = true; requestAnimationFrame(loop); watch(); } tell('play-ready');
});
