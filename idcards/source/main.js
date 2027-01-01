import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// The eight ID cards of Synesthesia 3.0, floating with their lanyards.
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

const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });      // the start goes in small steps, so the page around it never stands still
const canvas = $('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: TEST });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.5, 60);
await breathe(); const env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.03).texture; await breathe();
const amb = new THREE.AmbientLight(0xffffff, Math.PI * 0.52); scene.add(amb);
const key = new THREE.DirectionalLight(0xffffff, Math.PI * 0.6); key.position.set(-4, 7, 11); key.target.position.set(0, 0, -1.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -12, right: 12, top: 7, bottom: -7, near: 1, far: 34 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.012; key.shadow.radius = 4; scene.add(key, key.target); amb.layers.enableAll(); key.layers.enableAll();

// ---- sizes. The card art is 1301 x 2076; the origin of a card is its middle
const CW = 2, CH = CW * 2076 / 1301, SLOT = { w: 0.4, h: 0.1, y: CH / 2 - 0.25 }, LINK = 0.92, HANG = SLOT.y + SLOT.h / 2, STRAP = 0.42;
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().catch(() => {}).then(() => ok(i)); i.onerror = () => no(new Error(src)); i.src = src; });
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
  vertexShader: 'varying vec3 n;varying vec2 q;varying float k;void main(){n=normalize(normalMatrix*normal);q=position.xy;vec4 m=modelViewMatrix*vec4(position,1.);k=1.;gl_Position=projectionMatrix*m;}',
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

// ---- one card with its whole lanyard, floating. The strap is a closed band: the word outside, the flower tiles inside
const ROWS = 66, SUB = 2, RR = (ROWS - 1) * SUB + 1, a3 = v3(), b3 = v3(), c3 = v3(), d3 = v3(), m4 = new THREE.Matrix4(), rt = v3(), fw = v3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler();
const basis = (g, at, u, f) => { fw.copy(f).addScaledVector(u, -f.dot(u)).normalize(); rt.crossVectors(u, fw); m4.makeBasis(rt, u, fw); g.quaternion.setFromRotationMatrix(m4); g.position.copy(at); };
// how the strap lies in the air: [x, y, z,  which way its outside looks]. x is away from the way the card moves
const SHAPES = [
  [[0, .46, .02, 0, 0, 1], [.15, 1.1, .1, -.2, 0, 1], [.72, 2.0, .35, -.3, .2, 1], [1.65, 2.5, .3, 0, .5, .8], [2.7, 2.1, .1, .5, .3, .8], [3.3, 1.0, .25, .3, 0, .95], [3.35, -.2, .5, .2, -.1, .97], [3.25, -1.2, .5, -.2, -.5, .85], [3.6, -1.95, .1, 0, -1, .1], [4.35, -1.65, -.4, .3, -.6, -.7], [4.6, -.5, -.6, .3, 0, -.95], [4.35, .9, -.7, .3, 0, -.95], [3.6, 2.15, -.8, .2, .3, -.9], [2.3, 2.85, -.6, 0, .5, -.85], [.95, 2.5, -.3, -.3, .3, -.9], [.2, 1.4, -.1, -.2, 0, -1], [0, .46, -.02, 0, 0, -1]],
  [[0, .46, .02, 0, 0, 1], [.35, 1.15, .15, -.2, .2, 1], [1.25, 1.55, .45, 0, .3, .95], [2.4, 1.1, .6, 0, .2, .98], [3.4, .55, .35, 0, .4, .9], [4.4, .9, .1, 0, -.2, .97], [5.05, 1.75, -.15, 1, 0, .1], [4.75, 2.55, -.5, .3, .6, -.7], [3.7, 2.55, -.7, 0, .3, -.95], [2.6, 2.1, -.7, 0, .3, -.95], [1.5, 2.5, -.6, 0, .4, -.9], [.5, 2.15, -.35, -.4, .3, -.85], [.05, 1.2, -.1, -.2, 0, -1], [0, .46, -.02, 0, 0, -1]],
];
const cat = (A, B, C, D, u) => 0.5 * (2 * B + (C - A) * u + (2 * A - 5 * B + 4 * C - D) * u * u + (3 * B - A - 3 * C + D) * u * u * u);
class Card {
  constructor(role, i, art, strapT, strapL, tileT) {
    Object.assign(this, { role, i, lane: i % 2, slot: i >> 1, dir: i % 2 ? -1 : 1, hero: 0, over: false, yaw: 0, yv: 0, M: v3(), V: v3(), A: v3(), W: v3(), J: v3(), C: v3(), cd: v3(0, 1, 0), cv: v3(), Bq: new THREE.Quaternion(), Tq: new THREE.Quaternion(), Fq: new THREE.Quaternion(), mid: v3() });
    this.m = -this.dir; this.tilt = -this.m * [0.2, 0.3, 0.1, 0.24][this.slot] * (this.lane ? 0.9 : 1); this.lean = 0.28; this.up = i % 2 ? [0.9, -0.5, 0.6, -0.8][i >> 1] : [0.12, -0.12, 0.05, -0.05][i >> 1]; this.lean2 = [0.62, 0.3, 0.5, 0.36][(i >> 1) % 4]; this.shape = SHAPES[(this.slot + this.lane) % 2];
    const g = this.g = new THREE.Group(), side = new THREE.MeshLambertMaterial({ color: 0xf3f0ea }), face = new THREE.MeshLambertMaterial({ map: art });
    const card = new THREE.Mesh(G.card, [face, side]); card.castShadow = card.receiveShadow = true; g.add(card);
    const cy = CH / 2 - CH * (1085 + 1672) / 2 / 2076; for (const s of [1, -1]) { const n = new THREE.Mesh(G.name, nameM); n.position.set(s * CW * ((78 + 1231) / 2 / 1301 - 0.5), cy, s * 0.0195); if (s < 0) n.rotation.y = Math.PI; n.receiveShadow = true; g.add(n); const f = new THREE.Mesh(G.film, film); f.position.z = s * 0.036; if (s < 0) f.rotation.y = Math.PI; f.renderOrder = 3; g.add(f); const l = new THREE.Mesh(G.lip, lipM); l.position.z = s * 0.0365; l.renderOrder = 4; g.add(l); }
    const rim = new THREE.Mesh(G.rim, plastic); rim.renderOrder = 2; g.add(rim); this.hit = new THREE.Mesh(G.hit, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); this.hit.visible = false; this.hit.userData.card = this; g.add(this.hit);
    const add = (par, geo, y, ry = 0, m = steel) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.rotation.y = ry; o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    this.clip = new THREE.Group(); add(this.clip, G.eye, -0.31); add(this.clip, G.swivel, -0.41); add(this.clip, G.hook, -LINK + 0.478 - 0.033, 0.85); add(this.clip, G.lever, -LINK + 0.478 - 0.033, 0.85);
    this.tab = new THREE.Group(); add(this.tab, G.ring, -0.115);
    const tt = tileT.clone(); tt.repeat.set(1 / 7, 1); tt.offset.set(role.flower / 7, 0); tt.needsUpdate = true; add(this.tab, G.tab, 0.24, 0, new THREE.MeshLambertMaterial({ map: tt }));
    // the band: two edges of ROWS points
    const n = ROWS * 2; this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.band();
    const geo = new THREE.BufferGeometry(), ix = [], dyn = () => new THREE.BufferAttribute(new Float32Array(RR * 6), 3).setUsage(THREE.DynamicDrawUsage), U = [new Float32Array(RR * 4), new Float32Array(RR * 4)], len = this.h * (ROWS - 1);
    geo.setAttribute('position', dyn()); geo.setAttribute('normal', dyn()); for (let k = 0; k < RR - 1; k++) { const q = k * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } geo.setIndex(ix);
    const wn = Math.max(1, Math.round(len / strapL)), tn = Math.max(1, Math.round(len / (STRAP * 7) * 7)) / 7; for (let k = 0; k < RR; k++) { const f = k / (RR - 1); U[0].set(this.m > 0 ? [f * wn, 0, f * wn, 1] : [(1 - f) * wn, 1, (1 - f) * wn, 0], k * 4); U[1].set([f * tn, 0, f * tn, 1], k * 4); }
    this.geo = geo; this.strap = new THREE.Group(); [[strapT, THREE.FrontSide], [tileT, THREE.BackSide]].forEach(([map, sd], k) => { const q = k ? new THREE.BufferGeometry() : geo; if (k) { q.setIndex(geo.index); q.setAttribute('position', geo.attributes.position); q.setAttribute('normal', geo.attributes.normal); } q.setAttribute('uv', new THREE.BufferAttribute(U[k], 2)); const o = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map, side: sd, shadowSide: THREE.DoubleSide })); o.frustumCulled = false; o.castShadow = !k; o.receiveShadow = true; this.strap.add(o); });
    scene.add(g, this.clip, this.tab, this.strap);
  }
  band() { // lay the strap along its curve, then let it settle like a real band that cannot stretch
    const S = this.shape, m = this.m, at = (f, out, nr) => { const k = Math.min(S.length - 2, Math.floor(f)), u = f - k, q = [S[Math.max(0, k - 1)], S[k], S[k + 1], S[Math.min(S.length - 1, k + 2)]], c = (j) => cat(q[0][j], q[1][j], q[2][j], q[3][j], u); out.set(c(0) * m, c(1), c(2)); nr.set(c(3) * m, c(4), c(5)); };
    const D = 600, pts = [], ns = [], L = [0]; for (let i = 0; i <= D; i++) { const p = v3(), n = v3(); at(i / D * (S.length - 1) * 0.99999, p, n); pts.push(p); ns.push(n); if (i) L.push(L[i - 1] + p.distanceTo(pts[i - 1])); }
    const len = L[D]; this.h = len / (ROWS - 1); const p = this.p, t = v3(), w = v3(); let j = 0;
    for (let k = 0; k < ROWS; k++) { const s = k * this.h; while (j < D - 1 && L[j + 1] < s) j++; const u = (s - L[j]) / (L[j + 1] - L[j] || 1), c = pts[j].clone().lerp(pts[j + 1], u); t.copy(pts[Math.min(D, j + 3)]).sub(pts[Math.max(0, j - 2)]).normalize(); w.crossVectors(ns[j], t).normalize().multiplyScalar(STRAP / 2); if (k < 2) w.set(STRAP / 2, 0, 0).multiplyScalar(-1); if (k > ROWS - 3) w.set(-STRAP / 2, 0, 0); if (k < 2) { c.set(0, 0.3 + k * this.h, 0.03); } if (k > ROWS - 3) c.set(0, 0.3 + (ROWS - 1 - k) * this.h, -0.03); c.clone().sub(w).toArray(p, k * 6); c.clone().add(w).toArray(p, k * 6 + 3); }
    const g = p.slice(), o = p.slice(), h = this.h; this.b2 = null; for (let it = 0; it < 500; it++) { const K = it < 380 ? 0.004 : 0.0015; for (let q = 6 * 2; q < p.length - 6 * 2; q++) { const v = (p[q] - o[q]) * 0.9; o[q] = p[q]; p[q] += v + (g[q] - p[q]) * K; } this.solve(p, 6, 0.12, true); }
    this.r.set(p); const box = new THREE.Box3(); for (let q = 0; q < p.length; q += 3) box.expandByPoint(a3.set(p[q], p[q + 1], p[q + 2])); this.box = box;
    this.b2 = new Float32Array(ROWS * 2); for (let k = 0; k < ROWS - 2; k++) for (const e of [0, 1]) { const q = (k * 2 + e) * 3; this.b2[k * 2 + e] = Math.hypot(p[q + 12] - p[q], p[q + 13] - p[q + 1], p[q + 14] - p[q + 2]); }
  }
  solve(p, n, bend, rest = false) {
    const h = this.h, dg = Math.hypot(h, STRAP), last = (ROWS - 2) * 6;
    const link = (a, b, L, s) => { const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, wa = a >= 12 && a < last ? 1 : 0, wb = b >= 12 && b < last ? 1 : 0; if (!(wa + wb)) return; const e = (l - L) / l / (wa + wb) * s, ea = e * wa, eb = e * wb; p[a] += x * ea; p[a + 1] += y * ea; p[a + 2] += z * ea; p[b] -= x * eb; p[b + 1] -= y * eb; p[b + 2] -= z * eb; };
    for (let it = 0; it < n; it++) for (let kk = 0; kk < ROWS; kk++) { const k = it & 1 ? ROWS - 1 - kk : kk, a = k * 6, b = a + 3; link(a, b, STRAP, 1); if (k < ROWS - 1) { link(a, a + 6, h, 1); link(b, b + 6, h, 1); link(a, b + 6, dg, 0.7); link(b, a + 6, dg, 0.7); } if (k < ROWS - 2) { link(a, a + 12, rest ? h * 2 : this.b2[k * 2], bend); link(b, b + 12, rest ? h * 2 : this.b2[k * 2 + 1], bend); } }
  }
  frames(now) { // where the clip, the tab and the strap start, from the card
    this.Bq.setFromEuler(eu.set(this.A.x, this.A.y, this.A.z, 'ZYX')); const up = a3.set(0, 1, 0).applyQuaternion(this.Bq); this.C.copy(this.M).addScaledVector(up, HANG);
    if (now) this.cd.set(Math.sin(this.lean) * this.m, Math.cos(this.lean), 0).applyQuaternion(this.Bq); this.J.copy(this.C).addScaledVector(this.cd, LINK);
    b3.set(Math.sin(this.lean2) * this.m, Math.cos(this.lean2), 0).applyQuaternion(this.Bq); if (!now) { a3.set(0, 0, 0); for (const k of [5, ROWS - 6]) for (const e of [0, 3]) { const q = k * 6 + e; a3.x += this.p[q]; a3.y += this.p[q + 1]; a3.z += this.p[q + 2]; } a3.multiplyScalar(0.25).sub(this.J).normalize(); b3.lerp(a3, 0.35).normalize(); }
    fw.set(0, 0, 1).applyQuaternion(this.Bq); fw.addScaledVector(b3, -fw.dot(b3)).normalize(); rt.crossVectors(b3, fw); m4.makeBasis(rt, b3, fw); this.Tq.setFromRotationMatrix(m4); if (now) this.Fq.copy(this.Tq);
  }
  place(x, y, z) { // float still at a place
    this.M.set(x, y, z); this.V.set(0, 0, 0); this.A.set(0, this.dir * 0.16, this.tilt); this.W.set(0, 0, 0); this.cv.set(0, 0, 0); this.frames(true); const p = this.p, r = this.r; for (let q = 0; q < p.length; q += 3) { a3.set(r[q], r[q + 1], r[q + 2]).applyQuaternion(this.Fq).add(this.J).toArray(p, q); } this.o.set(p);
  }
  extent() { // middle and size of card + strap, seen from the front
    const b = new THREE.Box3(), p = this.p; for (let q = 0; q < p.length; q += 3) b.expandByPoint(a3.set(p[q], p[q + 1], p[q + 2])); for (const x of [-1, 1]) for (const y of [-1, 1]) b.expandByPoint(a3.set(x * CW / 2, y * CH / 2, 0).applyQuaternion(this.Bq).add(this.M)); return b;
  }
  shift(x, y = 0, z = 0) { this.M.x += x; this.M.y += y; this.M.z += z; const { p, o } = this; for (let q = 0; q < p.length; q += 3) { p[q] += x; o[q] += x; p[q + 1] += y; o[q + 1] += y; p[q + 2] += z; o[q + 2] += z; } }
  step(h, T, to) {
    const s = this.i * 1.7, live = calm ? 0 : 1, H = this.hero, hold = held === this, K = hold ? 90 : 7 + H * 3, D = hold ? 15 : 4.4 + H * 0.8;
    const tx = hold ? grab.to.x - grab.off.x : to.x, ty = hold ? grab.to.y - grab.off.y : to.y + live * 0.1 * Math.sin(T * 0.55 + s), tz = hold ? grab.to.z - grab.off.z : to.z + live * 0.12 * Math.sin(T * 0.41 + s * 2), ox = this.V.x;
    this.V.x += ((tx - this.M.x) * K - (this.V.x - to.v) * D) * h; this.V.y += ((ty - this.M.y) * K - this.V.y * D) * h; this.V.z += ((tz - this.M.z) * K - this.V.z * D) * h; const vm = this.V.length(); if (vm > 16) this.V.multiplyScalar(16 / vm); this.M.addScaledVector(this.V, h);
    // it leans as it is pulled, then rocks back
    const gx = live * 0.05 * Math.sin(T * 0.5 + s), gy = this.dir * 0.2 * (1 - H) + live * 0.11 * Math.sin(T * 0.37 + s * 1.3), gz = this.tilt * (1 - 0.55 * H) + live * 0.055 * Math.sin(T * 0.46 + s * 0.7), vx = clamp((this.V.x - to.v) * 0.05, -0.5, 0.5), vy = clamp(this.V.y * 0.04, -0.4, 0.4);
    this.W.x += ((gx - vy - this.A.x) * 14 - this.W.x * 3.4) * h; this.W.y += ((gy + vx - this.A.y) * 14 - this.W.y * 3.4) * h; this.W.z += ((gz - vx * 0.8 - this.A.z) * 14 - this.W.z * 3.2) * h; this.A.addScaledVector(this.W, h);
    const near = Math.round(this.yaw / Math.PI) * Math.PI; let tq = (near - this.yaw) * 13; if (spinTo && spinTo.c === this) { tq = (spinTo.y - this.yaw) * 16; if (Math.abs(spinTo.y - this.yaw) < 0.2) spinTo = null; } if (hold) tq *= 0.35; this.yv = (this.yv + tq * h) * Math.exp(-h * (calm ? 7 : 2.6)); this.yaw += this.yv * h;
    this.frames(false); a3.set(Math.sin(this.lean) * this.m, Math.cos(this.lean), 0).applyQuaternion(this.Bq).sub(this.cd); this.cv.addScaledVector(a3, 60 * h).multiplyScalar(Math.exp(-h * 6)); this.cd.addScaledVector(this.cv, h).normalize(); this.J.copy(this.C).addScaledVector(this.cd, LINK);
    this.Fq.slerp(this.Tq, 1 - Math.exp(-h * 5)); m4.makeRotationFromQuaternion(this.Fq); const e = m4.elements, { p, o, r, J } = this, dp = Math.exp(-h * 2.6), hh = h * h, bx = to.v * h * (1 - dp);
    for (let k = 2; k < ROWS - 2; k++) { const f = k / (ROWS - 1), far = Math.sin(Math.PI * f), Kk = (34 - 20 * far) * hh, wn = live * 0.55 * far * hh, n1 = Math.sin(T * 0.8 + f * 9 + s) * wn, n2 = Math.cos(T * 0.63 + f * 7 + s) * wn;
      for (const q of [k * 6, k * 6 + 3]) { const X = r[q], Y = r[q + 1], Z = r[q + 2], gx = e[0] * X + e[4] * Y + e[8] * Z + J.x, gy = e[1] * X + e[5] * Y + e[9] * Z + J.y, gz = e[2] * X + e[6] * Y + e[10] * Z + J.z; let v = p[q]; p[q] += (v - o[q]) * dp + bx + (gx - v) * Kk + n1 * 0.4; o[q] = v; v = p[q + 1]; p[q + 1] += (v - o[q + 1]) * dp + (gy - v) * Kk + n2; o[q + 1] = v; v = p[q + 2]; p[q + 2] += (v - o[q + 2]) * dp + (gz - v) * Kk + n1; o[q + 2] = v; } }
    m4.makeRotationFromQuaternion(this.Tq); for (const k of [0, 1, ROWS - 2, ROWS - 1]) for (const q of [k * 6, k * 6 + 3]) { const X = r[q], Y = r[q + 1], Z = r[q + 2]; o[q] = p[q] = e[0] * X + e[4] * Y + e[8] * Z + J.x; o[q + 1] = p[q + 1] = e[1] * X + e[5] * Y + e[9] * Z + J.y; o[q + 2] = p[q + 2] = e[2] * X + e[6] * Y + e[10] * Z + J.z; }
    this.solve(p, 5, 0.25);
  }
  layer(l) { if (this.l === l) return; this.l = l; for (const q of [this.g, this.clip, this.tab, this.strap]) q.traverse((o) => o.layers.set(l)); }
  draw() {
    const f = b3.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).applyQuaternion(this.Bq); basis(this.g, this.M, c3.set(0, 1, 0).applyQuaternion(this.Bq), f); basis(this.clip, this.J, this.cd, f); this.tab.position.copy(this.J); this.tab.quaternion.copy(this.Tq);
    const P = this.geo.attributes.position, Q = this.geo.attributes.normal, X = P.array, p = this.p;
    for (let r = 0; r < RR; r++) { const k = Math.min(ROWS - 2, Math.floor(r / SUB)), u = r / SUB - k, A = Math.max(0, k - 1) * 6, B = k * 6, C = B + 6, D = Math.min(ROWS - 1, k + 2) * 6; for (let e = 0; e < 6; e++) X[r * 6 + e] = u ? cat(p[A + e], p[B + e], p[C + e], p[D + e], u) : p[B + e]; }
    for (let r = 0; r < RR; r++) { const a = Math.max(0, r - 1) * 6, b = Math.min(RR - 1, r + 1) * 6, q = r * 6; c3.set(X[b] - X[a] + X[b + 3] - X[a + 3], X[b + 1] - X[a + 1] + X[b + 4] - X[a + 4], X[b + 2] - X[a + 2] + X[b + 5] - X[a + 5]); d3.set(X[q + 3] - X[q], X[q + 4] - X[q + 1], X[q + 5] - X[q + 2]); c3.cross(d3).normalize(); c3.toArray(Q.array, q); c3.toArray(Q.array, q + 3); }
    P.needsUpdate = Q.needsUpdate = true;
  }
}

// ---- the flow: one row goes left to right in front, one goes right to left behind it, softly out of focus
const LANE = [{ gap: 7.6, y: 0, z: 0, v: 0.62 }, { gap: 8.6, y: 0.2, z: -7.5, v: 0.5 }];
let flow = 0, push = 0, turning = false, CARDS = [], held = null, spinTo = null, T = 0, narrow = false, hero = null, last5 = 0, blur = 1, blurTo = 1, sort = true; const grab = { to: v3(), off: v3(), z: 0, x0: 0, y0: 0, moved: 0, t: 0, lx: 0 };
let S = [];
function where(c, out) { // where card c belongs now
  const L = LANE[c.lane], len = L.gap * 4, x = ((c.slot * L.gap + (c.lane ? 2.2 : 0) + c.dir * flow * L.v) % len + len * 1.5) % len - len / 2, back = hero && !narrow ? 1 : 0;
  if (hero === c) { out.x = -c.mid.x * 0.8; out.y = -c.mid.y; out.z = narrow ? 1.5 : 1.3; out.v = 0; } else { out.x = x - c.mid.x; out.y = L.y + c.up * (narrow ? 0.4 : 1) - c.mid.y; out.z = L.z - (c.lane ? 0 : back * 3.4); out.v = calm || turning ? 0 : c.dir * L.v; } return out;
}
function choose(i, say = true) { const c = i == null ? null : CARDS[((i % N) + N) % N]; if (c === hero) return; hero = c; sort = false; last5 = T; press(); if (say) said(c ? `${c.role.name} card, close up` : 'All cards are moving again'); }
const nearest = () => CARDS.filter((c) => !c.lane).sort((a, b) => Math.abs(a.M.x) - Math.abs(b.M.x))[0].i;
const next = (d) => choose(hero ? hero.i + d : nearest());
function press() { document.querySelectorAll('.sw').forEach((b, i) => b.setAttribute('aria-pressed', String(!!hero && i === hero.i))); }
function said(t) { $('#live').textContent = t; }
function spin(c = hero) { if (!c) { choose(nearest()); c = hero; } const near = Math.round(c.yaw / Math.PI) * Math.PI; spinTo = { c, y: near + Math.PI * (calm ? 1 : 2) }; said('The card turns'); }

// ---- pointer
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), aim = (e) => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam); }; ray.layers.enableAll();
const pick = () => { const h = ray.intersectObjects(CARDS.map((c) => c.hit), false)[0]; return h ? { c: h.object.userData.card, p: h.point } : null; };
const onPlane = (z, out) => out.copy(ray.ray.origin).addScaledVector(ray.ray.direction, (z - ray.ray.origin.z) / ray.ray.direction.z);
const hand = () => { canvas.style.cursor = held || turning ? 'grabbing' : CARDS.some((c) => c.over) ? 'grab' : 'default'; };
canvas.addEventListener('pointerdown', (e) => {
  if (held || e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch {} aim(e); const h = pick(); Object.assign(grab, { x0: e.clientX, y0: e.clientY, lx: e.clientX, moved: 0, t: performance.now() }); $('#hint').classList.add('used');
  if (h) { held = h.c; grab.z = h.p.z; grab.off.copy(h.p).sub(h.c.M); grab.to.copy(h.p); grab.lever = h.c.g.worldToLocal(h.p.clone()).x; } else { turning = true; push = 0; } hand();
});
canvas.addEventListener('pointermove', (e) => {
  aim(e); const dx = e.clientX - grab.lx; grab.lx = e.clientX; grab.moved = Math.max(grab.moved, Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0));
  if (held) { onPlane(grab.z, grab.to); held.yv += clamp(dx / innerHeight * 7, -0.5, 0.5) * (0.3 + Math.abs(grab.lever)); }
  else if (turning) { const k = dx / innerHeight * VH / LANE[0].v; flow += k; push = k * 60; }
  else { const h = pick(); for (const c of CARDS) c.over = !!h && h.c === c; if (h && !calm && e.pointerType === 'mouse') { const f = clamp(dx / innerHeight, -0.04, 0.04); h.c.V.x += f * 9; h.c.yv += f * 2.4 * Math.sign(h.c.g.worldToLocal(h.p).x || 1); } }
  hand();
});
const letGo = (e) => {
  const tap = e.type === 'pointerup' && grab.moved < 7 && performance.now() - grab.t < 500;
  if (held) { const c = held; held = null; if (tap) { if (c !== hero) choose(c.i); else spin(c); } } else if (turning) { turning = false; push = clamp(push, -26, 26); if (tap && hero) choose(null); } hand();
};
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo); canvas.addEventListener('pointerleave', () => { if (!held) CARDS.forEach((c) => { c.over = false; }); });
canvas.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); flow -= e.deltaX / innerHeight * VH / LANE[0].v; }, { passive: false });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (hero) { choose(null); return; } return tell('play-esc'); } if (e.target.matches?.('input')) return; if (e.key === 'ArrowRight') next(1); else if (e.key === 'ArrowLeft') next(-1); });

// ---- the row behind is drawn small, blurred, and laid under the row in front
let VH = 7.5; const rtO = { type: THREE.HalfFloatType, samples: 4 }, back = new THREE.WebGLRenderTarget(4, 4, rtO), soft = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), post = new THREE.Scene().add(quad); quad.frustumCulled = false;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
const GA = 'uniform sampler2D t;uniform vec2 d;varying vec2 u;vec4 B(){vec4 s=vec4(0.);float w=0.;for(int i=-8;i<=8;i++){float f=float(i)/4.,g=exp(-f*f*.5);s+=texture2D(t,u+d*f)*g;w+=g;}return s/w;}';
const blurX = pass(GA + 'void main(){gl_FragColor=B();}', { t: { value: back.texture }, d: { value: new THREE.Vector2() } }), lay = pass(GA + 'uniform float k;void main(){vec4 c=B();vec3 q=c.rgb/max(c.a,.02);gl_FragColor=vec4(clamp(q,0.,1.)*k,1.);\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*c.a,c.a);}', { t: { value: soft.texture }, d: { value: new THREE.Vector2() }, k: { value: 0.6 } }, { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
function render() {
  const px = blur * innerHeight * 0.0042, w = back.width, h = back.height; R.autoClear = true; cam.layers.set(1); R.setRenderTarget(back); R.render(scene, cam); quad.material = blurX; blurX.uniforms.d.value.set(px * w / innerWidth / w, 0); R.setRenderTarget(soft); R.render(post, flatCam);
  R.setRenderTarget(null); quad.material = lay; lay.uniforms.d.value.set(0, px * h / innerHeight / h); lay.uniforms.k.value = 1 - 0.42 * blur; R.render(post, flatCam); R.autoClear = false; R.clearDepth(); cam.layers.set(0); R.render(scene, cam); R.autoClear = true;
}

// ---- size, clock
function size() {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(d); R.setSize(w, h, false); for (const q of [back, soft]) q.setSize(Math.round(w * d * 0.6), Math.round(h * d * 0.6)); cam.aspect = w / h; narrow = cam.aspect < 1.05;
  const low = narrow ? 112 : 52; VH = narrow ? 12.6 : Math.max(7.5, 6.5 * h / (h - low - 24)); LANE[0].y = narrow ? -2.2 : 0; LANE[1].y = narrow ? 3.3 : 0.5; LANE[1].z = narrow ? -5 : -7.5; cam.position.set(0, 0, VH / 2 / Math.tan(Math.PI / 12)); cam.setViewOffset(w, h, 0, low * 0.4, w, h); cam.updateProjectionMatrix();
  if (!going) settle();
}
function settle() { for (const c of CARDS) { c.mid.set(0, 0, 0); c.place(0, 0, 0); const b = c.extent(); b.getCenter(c.mid); c.mid.z = 0; const s = where(c, {}); c.place(s.x, s.y, s.z); c.layer(c.lane); } }
let last = 0, rest = 0; const H = 1 / 120;
function tick(now) {
  const dt = clamp((now - last) / 1000 || 0.016, 0.001, 0.04); last = now; if (!turning) { if (!calm) flow += dt; flow += push * dt; push *= Math.exp(-dt * 2.4); }
  // changing focus: everything gets sharp, the cards change places, then the back goes soft again
  if (!sort) { blurTo = 0; if (blur < 0.05) { sort = true; blurTo = 1; for (const c of CARDS) c.layer(hero ? (c === hero ? 0 : 1) : c.lane); } } blur += (blurTo - blur) * (1 - Math.exp(-dt * (blurTo ? 3 : 14)));
  rest += dt; while (rest >= H) { rest -= H; T += H; for (const c of CARDS) { const s = where(c, S[c.i] ??= {}), len = LANE[c.lane].gap * 4; if (c !== hero && c !== held && Math.abs(s.x - c.M.x) > len / 2) c.shift(Math.sign(s.x - c.M.x) * len); c.hero += ((c === hero ? 1 : 0) - c.hero) * (1 - Math.exp(-H * 4)); c.step(H, T, s); } }
  for (const c of CARDS) c.draw(); render();
}
let seen = true, going = false; function loop(now) { tick(now); going = seen && !TEST; if (going) requestAnimationFrame(loop); }
const watch = () => new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen && !going && !TEST) { going = true; requestAnimationFrame(loop); } }).observe(canvas);

// ---- buttons
ROLES.forEach((r, i) => { const b = document.createElement('button'); b.className = 'sw'; b.style.setProperty('--c', r.c); b.title = r.name; b.setAttribute('aria-label', `${r.name} card`); b.onclick = () => choose(hero && hero.i === i ? null : i); $('#cols').append(b); }); press();
$('#spin').onclick = () => spin(); $('#prev').onclick = () => next(-1); $('#next').onclick = () => next(1);
$('#name').addEventListener('input', (e) => { write(e.target.value); if (!hero) choose(nearest(), false); }); $('#who').addEventListener('submit', (e) => { e.preventDefault(); $('#name').blur(); said(`The cards now say ${label}`); });

Promise.all([load('tiles.webp'), load('word.webp'), load('word-white.svg'), document.fonts.load('100px J', 'YOUR NAME'), ...ROLES.map((r) => load(`card-${r.id}.webp`))]).then(async ([tiles, colour, white, , ...arts]) => {
  const [tc, tx] = sheet(tiles.width, tiles.height); tx.drawImage(tiles, 0, 0); weave(tx, tc.width, tc.height); const tileT = tex(tc, true); write(''); await breathe();
  const all = [], pics = [tileT, nameT]; for (const [i, r] of ROLES.entries()) { const [s, L] = wordStrap(r, white, colour), art = tex(arts[i]); all.push(new Card(r, i, art, s, L, tileT)); pics.push(s, art); await breathe(); } CARDS = all; size(); settle(); addEventListener('resize', size);
  window.__app = { CARDS, R, cam, scene, choose, spin, write, next, run: tick, get held() { return held; }, get cur() { return hero ? hero.i : -1; }, get flow() { return flow; } };
  for (const t of pics) { R.initTexture(t); await breathe(); }
  for (const to of [back, null]) { R.setRenderTarget(to); const done = R.compileAsync(scene, cam); R.setRenderTarget(null); await done; await breathe(); }
  if (!TEST) tick(performance.now()); await breathe(); document.body.classList.add('on'); if (!TEST) { going = true; requestAnimationFrame(loop); watch(); } tell('play-ready');
});
