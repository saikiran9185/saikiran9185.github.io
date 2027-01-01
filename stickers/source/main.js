import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Rig, wrap, castCloth, softNormal, slap, smooth, clamp } from './core.js';
import { makeShirt } from './shirt.js';
import data from './files.js';
import more from './more.json';
import { roles } from './cloth.js';
import { Name, lettersReady } from './names.js';

const V3 = THREE.Vector3, v3 = (x, y, z) => new V3(x, y, z), $ = q => document.querySelector(q);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 3 : 1;
const canvas = $('#c'), over = $('#bones'), octx = over.getContext('2d');
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: location.hash.includes('test') });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
const pm = new THREE.PMREMGenerator(R); const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.AmbientLight(0xffffff, Math.PI * 0.5));
const key = new THREE.DirectionalLight(0xffffff, Math.PI * 0.62); key.position.set(-4.5, 6.5, 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -11, right: 11, top: 7.6, bottom: -7.6, near: 1, far: 24 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5; scene.add(key);
for (const [x, y, z, i] of [[7, 3, -5, 3.2], [-7, 2, -5, 3.2], [0, 8, -3, 1.6]]) { const l = new THREE.DirectionalLight(0xffffff, i); l.position.set(x, y, z); scene.add(l); }

// ---- T-shirt
const BLACK = '#201e21', WHITE = '#f2f1ee', { main, shirt, cloth, setColour, role, twin, rail, ready: shirtReady } = makeShirt(env, BLACK), HY = main.carry.position.y;
const board = new THREE.Group(), ZB = -2.4; scene.add(board);
// One T-shirt for every role, in a ring on a rail. The one in the middle is big, its two neighbours look in from the sides, smaller and further back. At the last stop all of them hang side by side.
const LIST = roles.list, N = LIST.length, mod = i => ((i % N) + N) % N, BACK = 1.2, SMALL = .74, ring = d => d - N * Math.round(d / N);
const T = LIST.map((r, i) => { const t = i ? twin() : main; Object.assign(t, { i, sw: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 } }); role(t.uni, r.name); scene.add(t.carry); return t; });
let X1 = 7.7, bar = null, grid = null; const rows = new THREE.Group(), railZ = x => -BACK * smooth(0, 1, Math.abs(x) / X1); scene.add(rows);
function placeShirt(t) {
  const d = ring(t.i - at.f), a = Math.min(1, Math.abs(d)), A = smooth(0, 1, at.a * 1.3 - .3 * (t.i * 7 % N) / N), B = 1 - A, k = 1 - (1 - SMALL) * smooth(0, 1, a), x = d * X1, c = grid.cells[t.i], w = t.sw; t.d = d; t.carry.visible = Math.abs(d) < 1.76 || at.a > .001; if (!t.carry.visible) return;
  t.carry.position.set(x * B + c[0] * A, HY * B + c[1] * A, railZ(x) * B); t.carry.scale.setScalar(k * B + grid.s * A); t.turn.rotation.set(spin.x + w.x, spin.y + w.y + (.28 * a - .42 * clamp(d, -1, 1)) * B + .28 * A, w.z); t.hook.rotation.set(spin.x + w.x, 0, w.z); t.uni.uShade.value = 1 - .3 * a * B; t.carry.updateMatrixWorld(true); }
const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.24 })); wall.position.z = ZB; wall.receiveShadow = true; scene.add(wall);

// ---- Stickers
const NX = 30, NY = 30, NV = (NX + 1) * (NY + 1), ST = [], tmp = v3(), tq = v3(), m4 = new THREE.Matrix4();
const time = { value: 0 }; let order = 1;
const PLACE = data.stickers.map(d => d.id), LOOKS = Object.fromEntries(data.stickers.map(d => [d.id, [d, ...(more[d.id] || [])]])), pics = new Map();
function picture(id) { // every picture is loaded once and shared
  let p = pics.get(id); if (p) return p; const img = new Image(), tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; p = { tex, alpha: null }; pics.set(id, p);
  p.ready = new Promise((ok, no) => { img.onload = () => { tex.needsUpdate = true; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 64); p.alpha = x.getImageData(0, 0, 64, 64).data; ok(); }; img.onerror = () => { pics.delete(id); no(new Error(id)); }; }); img.src = `${id}.webp`; return p;
}
class Sticker {
  constructor(d, place, look = 0) {
    Object.assign(this, { d, place, look, home: true, on: -1, z: 1, pu: [0, 0], w: d.w, h: d.h, state: 'rest', t: 9, order: order++, hover: 0, hv: 0, over: false, ang: 0, base: 0, life: 0, hx: 0, hy: 0, kx: 0, ky: 0 });
    this.rig = new Rig(d.w, d.h); this.Q = new Float32Array(NV * 3); this.N = new Float32Array(NV * 3); this.F = new Float32Array(NV * 3); this.s = new Float32Array(NV); this.r = new Float32Array(NV);
    const g = this.g = new THREE.BufferGeometry(), uv = [], ix = [], li = [];
    for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) { uv.push(x / NX, 1 - y / NY); if (x < NX && y < NY) { const a = y * (NX + 1) + x, b = a + NX + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); if (!(x % 2) && !(y % 2)) { const e = Math.min(2, NX - x), f = Math.min(2, NY - y) * (NX + 1); li.push(a, a + e, a, a + f, a + e, a + f); } } }
    for (let x = 0; x < NX; x += 2) li.push(NY * (NX + 1) + x, NY * (NX + 1) + x + 2); for (let y = 0; y < NY; y += 2) li.push(y * (NX + 1) + NX, (y + 2) * (NX + 1) + NX);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NV * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NV * 3), 3));
    this.pic = picture(d.id); this.tex = this.pic.tex; this.ready = this.pic.ready;
    this.u = { uLife: { value: 0 }, uTime: time, uFront: { value: 0 } };
    const m = this.m = new THREE.MeshLambertMaterial({ map: this.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, polygonOffset: true });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFront;').replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z-=uFront*gl_Position.w;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLife,uTime;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing) diffuseColor.rgb=vec3(.80,.78,.74);')
        .replace('#include <opaque_fragment>', `
          vec3 vw=normalize(vViewPosition); float bend=clamp(dot(normal,vw),-1.,1.); outgoingLight=clamp(outgoingLight,0.,1.);
          float band=vMapUv.x*.75+vMapUv.y*.55+(1.-bend)*1.5+normal.x*.9+normal.y*.5+uTime*.03;
          float sweep=pow(clamp(.5+.5*cos(6.2831*band*1.15),0.,1.),9.);
          vec3 foil=.5+.5*cos(6.2831*(band*1.6+vec3(0.,.33,.67)));
          if(gl_FrontFacing) outgoingLight=mix(outgoingLight,outgoingLight+(foil*.6+.4)*sweep*.34,uLife);
          outgoingLight=clamp(outgoingLight,0.,1.);
          #include <opaque_fragment>`); };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    this.wire = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthTest: true })); this.wire.geometry.setAttribute('position', g.attributes.position); this.wire.geometry.setIndex(li); this.wire.frustumCulled = false; this.wire.visible = false; this.wire.renderOrder = 99; this.mesh.add(this.wire);
    this.parent = null; ST.push(this);
  }
  gone() { this.mesh.removeFromParent(); this.g.dispose(); this.m.dispose(); this.mesh.customDepthMaterial.dispose(); this.wire.geometry.dispose(); ST.splice(ST.indexOf(this), 1); }
  attach(par) { if (this.parent) this.parent.remove(this.mesh); this.parent = par; par.add(this.mesh); }
  lay(par, p, n, ang, pu = [0, 0]) { // work out where every point of the sticker ends up; p,n in par space; pu is the point it is held by, from the middle
    const cloth_ = par !== board, W = this.w * (cloth_ ? 1 : this.z), HH = this.h * (cloth_ ? 1 : this.z), press = [pu[0] * W, pu[1] * HH], [u, v] = frame(n, ang); let nn = n; this.spot = p.clone(); this.level = 0; if (cloth_) for (const o of ST) if (o !== this && o.on === this.on && o.state !== 'held' && o.spot && o.spot.distanceTo(p) < (Math.hypot(o.w, o.h) + Math.hypot(this.w, this.h)) * 0.45) this.level = Math.max(this.level, o.level + 1);
    const gap = cloth_ ? 0.017 + 0.009 * this.level : 0.03 + 0.004 * (this.order % 40);
    if (cloth_) { nn = softNormal(cloth, p, n, u, v, Math.min(W, HH) * 0.35); const f = frame(nn, ang); const hit = castCloth(cloth, p.clone().addScaledVector(n, 0.08), n.clone().negate(), 0.3); const r = hit && hit.uv ? cloth.pattern.wrap(hit.uv, f[0], W, HH, NX, NY, gap, press[0], press[1]) : wrap(cloth, p, nn, f[0], f[1], W, HH, NX, NY, gap, press[0], press[1]); this.Q.set(r.Q); this.N.set(r.N); }
    else for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) { tmp.copy(p).addScaledVector(u, (i / NX - 0.5) * W - press[0]).addScaledVector(v, (0.5 - j / NY) * HH - press[1]).addScaledVector(n, gap); tmp.toArray(this.Q, k * 3); n.toArray(this.N, k * 3); }
    this.attach(par); this.m.polygonOffsetFactor = -1 - (this.order % 40) * 0.25; this.m.polygonOffsetUnits = -2 - (this.order % 40) * 2; this.mesh.renderOrder = this.order; this.radii([pu[0] * this.w, pu[1] * this.h]);
  }
  radii([px, py]) { const m = Math.max(this.w, this.h); for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) this.r[k] = Math.hypot((i / NX - 0.5) * this.w - px, (0.5 - j / NY) * this.h - py) / m; }
  bonePoint(b, out) { const [i, j] = [[NX / 2, NY / 2], [NX, NY / 2], [0, NY / 2], [NX / 2, 0], [NX / 2, NY]][b]; return out.fromBufferAttribute(this.g.attributes.position, j * (NX + 1) + i).applyMatrix4(this.mesh.matrixWorld); }
  grab(hit) {
    this.mesh.updateWorldMatrix(true, false); this.pu = [hit.uv.x - 0.5, hit.uv.y - 0.5]; this.z = zoom(); this.rig.w = this.w * this.z; this.rig.h = this.h * this.z; this.press = [this.pu[0] * this.rig.w, this.pu[1] * this.rig.h];
    this.rig.set([0, 1, 2, 3, 4].map(b => this.bonePoint(b, v3()))); this.home0 = this.parent; this.QW = this.parent; this.radii([this.pu[0] * this.w, this.pu[1] * this.h]); this.order = order++; this.mesh.renderOrder = 500; this.state = 'held'; this.t = 0; this.over = false; this.on = -1; this.attach(scene); this.m.polygonOffsetFactor = -4; this.m.polygonOffsetUnits = -200; this.base = this.ang; this.swing = 0; this.sv = 0; held = this;
  }
  drop() { const s = surf; this.F.set(this.g.attributes.position.array); this.rigV = this.rig.v[0].clone(); this.on = s.par === board ? -1 : s.i; m4.copy(s.par.matrixWorld).invert(); this.ang = this.base + this.swing; const p = s.p.clone().applyMatrix4(m4), n = s.n.clone().transformDirection(m4); this.lay(s.par, p, n, this.ang, this.pu); this.state = 'stick'; this.t = 0; held = null;
    if (s.par !== board) { const c = T[s.i].carry, w = T[s.i].sw; w.vx += 0.06 * (c.position.y - s.p.y) / c.scale.x; w.vy -= (s.p.x - c.position.x) / c.scale.x * 0.4; if (this.home) { this.home = false; refill(this.place, this.look + 1, s.i); } } said(this.d.name + (s.par === board ? ' back on the wall' : ` stuck on the ${LIST[s.i].name} T-shirt`)); }
  update(dt) {
    this.t += dt; const P = this.g.attributes.position.array, n = 3; let busy = true;
    const target = this.state === 'held' ? 1 : this.over ? 0.6 : this.on >= 0 ? Math.min(0.5, 0.06 + Math.abs(spin.vy) * 0.12) : 0; this.life += (target - this.life) * (1 - Math.exp(-dt * 7)); this.u.uLife.value = this.life; this.busy = this.state !== 'rest' || this.dirty || this.over || Math.abs(target - this.life) > .01 || Math.abs(this.hover) > .002 || Math.abs(this.hv) > .01;
    if (this.state === 'held') {
      const [u, v] = frame(surf.sn, this.base + this.swing), c = tq.copy(surf.sp).addScaledVector(surf.sn, 0.62 * this.z).addScaledVector(u, -this.press[0]).addScaledVector(v, -this.press[1]).clone();
      this.rig.step(dt, c, u, v, surf.sn, calm); keepOut(this.rig); this.u.uFront.value = 0.0007 * smooth(0, 0.12, this.t); this.QW.updateWorldMatrix(true, false);
      for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) { this.rig.at(i / NX * 2 - 1, 1 - j / NY * 2, tmp); const a = smooth(0, 1, (this.t - this.r[k] * 0.26) / 0.15); if (a < 1) { tq.fromArray(this.Q, k * n).applyMatrix4(this.QW.matrixWorld); tmp.lerpVectors(tq, tmp, a); } tmp.toArray(P, k * n); }
    } else if (this.state === 'stick') {
      m4.copy(this.parent.matrixWorld).invert(); const T = this.t; this.u.uFront.value = T > 0.5 ? 0 : 0.0007 * Math.exp(-Math.max(0, T) * 14); this.rigV.multiplyScalar(Math.exp(-dt * 18));
      for (let k = 0; k < NV; k++) { const f = slap(T - this.r[k] * 0.13), q = k * n; tmp.fromArray(this.F, q).applyMatrix4(m4); const o = 1 - f; let x = (tmp.x - this.Q[q]) * o, y = (tmp.y - this.Q[q + 1]) * o, z = (tmp.z - this.Q[q + 2]) * o; const h = x * this.N[q] + y * this.N[q + 1] + z * this.N[q + 2]; if (h < 0) { x -= 2 * h * this.N[q]; y -= 2 * h * this.N[q + 1]; z -= 2 * h * this.N[q + 2]; } P[q] = this.Q[q] + x; P[q + 1] = this.Q[q + 1] + y; P[q + 2] = this.Q[q + 2] + z; }
      if (T > 0.75) { if (this.leave) return this.gone(); this.state = 'rest'; this.dirty = true; }
    } else if (this.state === 'fly') { // a long way over the wall: it stays flat, and comes a little towards the viewer
      const f = smooth(0, 1, this.t / .55), up = Math.sin(Math.PI * f) * .5; for (let q = 0; q < NV * 3; q += 3) { P[q] = this.F[q] + (this.Q[q] - this.F[q]) * f; P[q + 1] = this.F[q + 1] + (this.Q[q + 1] - this.F[q + 1]) * f; P[q + 2] = this.F[q + 2] + (this.Q[q + 2] - this.F[q + 2]) * f + up; } if (f >= 1) { if (this.leave) return this.gone(); this.state = 'rest'; this.dirty = true; }
    } else { // resting: the edge nearest the pointer lifts a little
      this.hv += ((this.over ? 1 : 0) - this.hover) * 190 * dt - this.hv * 13 * calm * dt; this.hover += this.hv * dt; busy = this.dirty || Math.abs(this.hover) > 0.002 || Math.abs(this.hv) > 0.01; this.dirty = false; if (!busy) return;
      this.kx += (this.hx - this.kx) * 0.2; this.ky += (this.hy - this.ky) * 0.2; const amp = 0.17 * Math.min(this.w, this.h) * this.hover;
      for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) { const q = k * n, s = i / NX * 2 - 1, t = 1 - j / NY * 2, l = Math.max(0, amp * smooth(0.15, 1.25, s * this.kx + t * this.ky)); P[q] = this.Q[q] + this.N[q] * l; P[q + 1] = this.Q[q + 1] + this.N[q + 1] * l; P[q + 2] = this.Q[q + 2] + this.N[q + 2] * l; }
    }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.g.boundingSphere = null; this.g.boundingBox = null;
  }
}
// a held sticker never passes through the cloth: each bone is pushed back out towards the viewer
const kd = v3(), ko = v3(), kq = v3();
function keepOut(rig) {
  let push = 0; for (const t of T) { if (!t.carry.visible) continue; const k = t.carry.scale.x; m4.copy(t.turn.matrixWorld).invert(); ko.copy(cam.position).applyMatrix4(m4); for (let b = 0; b < 5; b++) { kq.copy(rig.p[b]).applyMatrix4(m4); kd.copy(kq).sub(ko); const L = kd.length(); kd.divideScalar(L); const h = castCloth(cloth, ko, kd, L + 0.14); if (h) push = Math.max(push, (L + 0.14 - h.distance) * k); } }
  if (push > 0) for (let b = 0; b < 5; b++) { kd.copy(cam.position).sub(rig.p[b]).normalize(); rig.p[b].addScaledVector(kd, push); const f = rig.v[b].dot(kd); if (f < 0) rig.v[b].addScaledVector(kd, -f); } // the whole sticker moves together, so it never crumples
}
const Y = v3(0, 1, 0), Zm = v3(0, 0, -1);
function frame(n, a) { const v = Y.clone().addScaledVector(n, -Y.dot(n)); if (v.lengthSq() < 1e-3) v.copy(Zm).addScaledVector(n, -Zm.dot(n)); v.normalize(); const u = v.clone().cross(n), c = Math.cos(a), s = Math.sin(a); return [u.clone().multiplyScalar(c).addScaledVector(v, s), v.clone().multiplyScalar(c).addScaledVector(u, -s)]; }

// ---- pointer
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), spin = { y: -0.28, x: 0, vy: 0, vx: 0, down: false }; let held = null, bones = false, lastX = 0, lastY = 0, px = 0;
const surf = { p: v3(), n: v3(0, 0, 1), sp: v3(), sn: v3(0, 0, 1), hp: v3(), hn: v3(0, 0, 1), par: board };
function aim(e) { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam); }
function findSurface() { // the nearest T-shirt under the pointer, or the wall
  let near = Infinity; surf.i = -1; surf.uv = null;
  for (const t of T) { if (!t.carry.visible) continue; m4.copy(t.turn.matrixWorld).invert(); const o = ray.ray.origin.clone().applyMatrix4(m4), d = ray.ray.direction.clone().transformDirection(m4), h = castCloth(cloth, o, d, 90); if (!h || h.back) continue; tq.copy(h.point).applyMatrix4(t.turn.matrixWorld); const L = tq.distanceTo(ray.ray.origin); if (L > near) continue; near = L; surf.p.copy(tq); surf.n.copy(h.normal).transformDirection(t.turn.matrixWorld); surf.par = t.turn; surf.i = t.i; surf.uv = h.uv; }
  if (surf.i >= 0) return true;
  const t = (ZB - ray.ray.origin.z) / ray.ray.direction.z; surf.p.copy(ray.ray.origin).addScaledVector(ray.ray.direction, t); surf.n.set(0, 0, 1); surf.par = board; return false;
}
// where a held sticker floats: just over the cloth, or lifted off the wall
function hover(t) { if (surf.par !== board) { surf.hp.copy(surf.p); surf.hn.copy(surf.n).multiplyScalar(0.6).add(tmp.copy(cam.position).sub(surf.p).normalize().multiplyScalar(0.6)).normalize(); } else { const z = ZB + (0.25 - ZB) * smooth(0, 0.45, t), o = ray.ray.origin, d = ray.ray.direction; surf.hp.copy(o).addScaledVector(d, (z - o.z) / d.z); surf.hn.set(0, 0, 1); } }
function pick() {
  findSurface(); const lim = surf.p.distanceTo(ray.ray.origin) + 0.25; let best = null;
  for (const s of ST) { if (s.state === 'held' || s.leave || away(s)) continue; for (const h of ray.intersectObject(s.mesh, false)) { if (h.distance > lim) continue; const a = s.pic.alpha && s.pic.alpha[(clamp(Math.floor((1 - h.uv.y) * 64), 0, 63) * 64 + clamp(Math.floor(h.uv.x * 64), 0, 63)) * 4 + 3]; if (a > 90 && (!best || s.order > best.s.order)) best = { s, uv: h.uv.clone() }; } }
  return best;
}
canvas.addEventListener('pointerdown', e => { if (held || e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch {} aim(e); const h = pick(); lastX = e.clientX; lastY = e.clientY; if (h) { surf.sp.copy(surf.p); surf.sn.copy(surf.n); tap = { x: e.clientX, y: e.clientY, i: h.s.on }; h.s.grab(h); } else { spin.down = true; tap = { x: e.clientX, y: e.clientY, i: surf.i, name: onName() && Math.cos(spin.y) < 0, stop: at.stop, touch: e.pointerType === 'touch' }; } cursor(); });
canvas.addEventListener('pointermove', e => { aim(e); const dx = e.clientX - lastX, dy = e.clientY - lastY; if (held) { findSurface(); px += dx; } else if (spin.down) { spin.vy = dx * 0.0085 * 60; spin.y += dx * 0.0085; spin.x = clamp(spin.x + dy * 0.0012, -0.1, 0.16); } else { const h = pick(); for (const s of ST) { s.over = !!h && h.s === s; if (s.over) { const L = Math.hypot(h.uv.x - 0.5, h.uv.y - 0.5) || 1; s.hx = (h.uv.x - 0.5) / L; s.hy = (h.uv.y - 0.5) / L; } } } lastX = e.clientX; lastY = e.clientY; cursor(e); });
let tap = null; const beside = () => surf.i >= 0 && !held && (all() || surf.i !== mod(at.n));      // a click on a neighbour brings it in, and so does a click on one of all
const up = e => { if (held) { const see = all() && tap && tap.i >= 0 && e.type === 'pointerup' && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6 ? tap.i : -1; held.drop(); if (see >= 0) go(see + 1); } else if (tap && e.type === 'pointerup') { const dx = e.clientX - tap.x, dy = e.clientY - tap.y; if (Math.hypot(dx, dy) < 6) { ask = tap.name ? tap.i : -1; if (ask < 0 && tap.i >= 0) { if (all()) go(tap.i + 1); else if (tap.i !== mod(at.n)) { const d = Math.sign(ring(tap.i - at.f)); go(at.stop ? at.stop + d : d > 0 ? 2 : 0); } } } else if (tap.touch && !EMBED && Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.4) go(at.stop - Math.sign(dy)); } tap = null; spin.down = false; cursor(e); }; canvas.addEventListener('pointerup', up);
let ask = -1; canvas.addEventListener('click', () => { if (ask >= 0) box.focus({ preventScroll: true }); ask = -1; });      // a click on the name writes on the cloth
canvas.addEventListener('pointerdown', () => { if (typing() && !(tap?.name && tap.i === mine())) box.blur(); });canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', () => { if (!held) ST.forEach(s => { s.over = false; }); });
// wheel: rotates the sticker in your hand, or brings the next T-shirt. Inside the page, up and down is left for the page, which scrolls through the T-shirts.
let roll = 0, calmT = 0, lock = 0; canvas.addEventListener('wheel', e => { const side = Math.abs(e.deltaX) > Math.abs(e.deltaY); box.blur(); if (held) { held.base -= e.deltaY * 0.004; return e.preventDefault(); } if (EMBED && !side) return; e.preventDefault(); const now = performance.now(); clearTimeout(calmT); calmT = setTimeout(() => { roll = 0; }, 140); if (now < lock) return; roll += side ? e.deltaX : e.deltaY; if (Math.abs(roll) > 30) { go(at.stop + Math.sign(roll)); roll = 0; lock = now + 420; } }, { passive: false });
// touch: a finger on a sticker carries it, a finger beside it may scroll the page
for (const t of ['touchstart', 'touchmove']) canvas.addEventListener(t, e => { if (held && e.cancelable) e.preventDefault(); }, { passive: false });
const EMBED = document.documentElement.classList.contains('embed') && parent !== window, tell = m => { if (EMBED) parent.postMessage(m, location.origin); };
addEventListener('keydown', e => { if (e.key === 'Escape') { if (typing()) box.blur(); else tell('play-esc'); } });
addEventListener('keydown', e => { if (e.target === box) return; if (held && e.key === 'ArrowLeft') held.base += 0.15; else if (held && e.key === 'ArrowRight') held.base -= 0.15; else if (e.key === 'ArrowLeft') go(at.stop - 1); else if (e.key === 'ArrowRight') go(at.stop + 1); });
function cursor(e) { canvas.style.cursor = held || spin.down ? 'grabbing' : ST.some(s => s.over) ? 'grab' : e && onName() && Math.cos(spin.y) < 0 ? 'text' : e && beside() ? 'pointer' : 'default'; }
function said(t) { $('#live').textContent = t; }

// ---- layout
let first = true;
function homes() { return all() ? grid.wall : homesNormal(); }      // under all the T-shirts: one strip
function homesNormal() {
  const d = cam.position.z - ZB, H = 2 * Math.tan(cam.fov * Math.PI / 360) * d, W = H * cam.aspect, wide = cam.aspect > 1.05, out = {};
  if (wide) { const inX = 2.72 * d / cam.position.z, edge = (X1 - 2.15 * SMALL) / (half(BACK)) * W / 2, room = Math.min(edge, W / 2) - inX, a = inX + room * 0.27, b = inX + room * 0.74, k = Math.min(1, room / 3.1);      // the same two columns on each side, between the shirt and its neighbours
    const L = { 'wordmark-stacked': [-(a + b) / 2, .335, .04], 'motif-asterisk': [-b, .13, -.12], 'motif-sun': [-a, .085, .15], 'see-sounds': [-(a + b) / 2, -.075, .08], 'motif-clover': [-b, -.225, .1], 'motif-sparkle': [-a, -.24, -.1], date: [a, .345, .1], 'motif-flower': [b, .3, -.14], bumper: [(a + b) / 2, .155, -.05], 'motif-quatrefoil': [b, .0, .12], 'three-point-o': [a, -.03, -.08], 'hear-colours': [(a + b) / 2, -.17, .06], 'motif-pinwheel': [a, -.32, .1], 'hello-tag': [b, -.315, -.07] };
    for (const id in L) out[id] = [L[id][0], L[id][1] * H, L[id][2], k]; }
  else { PLACE.forEach((id, i) => { const top = i < 7, c = i % 7, row = c < 3 ? 0 : 1, n = row ? 4 : 3, x = (row ? c - 3 : c); out[id] = [((x + 0.5) / n - 0.5) * W * 0.94, (top ? (row ? 4.08 : 5.1) : (row ? -4.08 : -5.2)) * d / cam.position.z, (i % 2 ? 1 : -1) * 0.1, Math.min(1, W / n / 2.2)]; }); }
  return out;
}
const away = s => s.on >= 0 && !T[s.on].carry.visible, zoom = () => all() ? grid.z : 1;
const ahead = (place, look) => LOOKS[place][look % LOOKS[place].length];
function resize1(s, k) { s.w = s.d.w * k; s.h = s.d.h * k; s.rig.w = s.w; s.rig.h = s.h; }
function goHome(s, h, late) { const [x, y, a, , z = 1] = h[s.place]; s.mesh.updateWorldMatrix(true, false); const from = s.g.attributes.position.array.slice(); for (let q = 0; q < NV; q++) tmp.fromArray(from, q * 3).applyMatrix4(s.mesh.matrixWorld).toArray(s.F, q * 3); s.on = -1; s.z = z; s.ang = a; s.lay(board, v3(x, y, ZB), v3(0, 0, 1), a); s.state = 'fly'; s.t = -late; }
// the stickers on the wall make room when all T-shirts come, and go back to their old places after that
function rehang() { const h = homes(); let n = 0; for (const s of [...ST]) { if (s.on >= 0 || s === held || s.leave) continue; if (!s.home) s.leave = true; goHome(s, h, n++ * .012); } }
// A place on the wall is never empty: when its sticker is on the T-shirt, the next variation pops up there. After the last one the first comes again.
function refill(place, look, i) { const d = ahead(place, look), p = picture(d.id); picture(ahead(place, look + 1).id).ready.catch(() => {}); p.ready.then(() => { if (ST.some(s => s.place === place && s.home)) return; const h = homes(), [x, y, a, k, z = 1] = h[place], s = new Sticker(d, place, look % LOOKS[place].length); resize1(s, k); s.z = z; s.ang = a; s.wire.visible = bones; s.lay(board, v3(x, y, ZB), v3(0, 0, 1), a);
  for (let q = 0; q < NV * 3; q += 3) { s.F[q] = x + (s.Q[q] - x) * .15; s.F[q + 1] = y + (s.Q[q + 1] - y) * .15; s.F[q + 2] = ZB + .05; } s.rigV = v3(); s.state = 'stick'; s.t = -.12; s.update(0);
  const on = ST.filter(q => q.on === i && q.state === 'rest'); if (on.length > MOST) { const o = on.sort((m, n) => m.order - n.order)[0]; o.leave = true; goHome(o, h, 0); } }).catch(() => {}); }
const MOST = 44;   // more than this on one T-shirt: the oldest one goes
function putBack(clear) { const h = homes(); let n = 0;
  const these = all() ? () => true : i => i === mod(at.n), other = ST.some(s => s.on >= 0 && !these(s.on));      // stickers on the other T-shirts stay where they are, and then the wall does too
  if (clear) { for (const s of [...ST]) { if ((s.on >= 0 && !these(s.on)) || (other && s.home)) continue; if (s.look || !s.home) { if (!s.home) { s.leave = true; goHome(s, h, n++ * 0.02); } else s.gone(); } } for (const id of PLACE) if (!ST.some(s => s.place === id && s.home)) { const s = new Sticker(LOOKS[id][0], id); resize1(s, h[id][3]); s.z = h[id][4] || 1; s.wire.visible = bones; s.ang = h[id][2]; s.lay(board, v3(h[id][0], h[id][1], ZB), v3(0, 0, 1), s.ang); s.state = 'rest'; s.dirty = true; } return; }
  ST.forEach((s, i) => { if (s.on >= 0 || !s.home || s === held) return; const [x, y, a, k] = h[s.place]; if (first) { resize1(s, k); s.ang = a; s.lay(board, v3(x, y, ZB), v3(0, 0, 1), a); s.state = 'rest'; s.dirty = true; } else goHome(s, h, i * 0.03); }); first = false; }
function size() { quiet = 0; const w = innerWidth, h = innerHeight, dp = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(dp); R.setSize(w, h, false); over.width = w * dp; over.height = h * dp; octx.setTransform(dp, 0, 0, dp, 0, 0); cam.aspect = w / h; 
  if (cam.aspect > 1.05) { cam.clearViewOffset(); cam.position.set(0, 0, 14.6); }
  else { // phone: two rows of stickers over the shirt and two under it, clear of the words on top and the buttons below
    const top = document.documentElement.classList.contains('embed') ? 40 : 74, low = 112, H0 = Math.max(7.17 / cam.aspect, 11.4 / (1 - (top + low) / h)); cam.position.set(0, 0, H0 / 2 / Math.tan(Math.PI / 12)); cam.setViewOffset(w, h, 0, 0.05 * h / H0 + (low - top) / 2, w, h); }
  cam.updateProjectionMatrix(); const far = half(BACK), out = cam.aspect > 1.05 ? Math.min(1.5, far * .2) : .8; X1 = far + 2.15 * SMALL - out; if (bar) { bar.removeFromParent(); bar.geometry.dispose(); } bar = rail(railZ, X1 * 1.7); scene.add(bar); layout(); if (ST.length) putBack(false); }
// all T-shirts at once: as many columns as give the biggest T-shirts, and the stickers in a strip under them
function layout() {
  const h = innerHeight, H = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.z, W = H * cam.aspect, wide = cam.aspect > 1.05, inside = document.documentElement.classList.contains('embed'), off = cam.view?.enabled ? cam.view.offsetY : 0, yOf = px => H / 2 - (px + off) / h * H, top = yOf(wide ? (inside ? 58 : 104) : inside ? 46 : 80), low = yOf(h - (wide ? 76 : 116)), d = (cam.position.z - ZB) / cam.position.z;
  const lines = wide ? [PLACE] : [PLACE.slice(0, 6), PLACE.slice(6)], wid = id => LOOKS[id][0].w + .3, size1 = Math.min(wide ? .62 : .5, ...lines.map(l => W * .97 / l.reduce((a, id) => a + wid(id), 0))), strip = lines.length * (1.06 * size1 + .1), high = top - low - strip; let best = null;
  for (let c = 2; c <= N; c++) { const r = Math.ceil(N / c), k = Math.min(W * .985 / c / 4.5, high / r / 7.05); if (!best || k > best.k) best = { k, c, r }; }
  const { k, c, r } = best, step = Math.min(W * .985 / c, k * 5.4), rowH = high / r, cells = LIST.map((_, i) => { const row = Math.floor(i / c), n = Math.min(c, N - row * c); return [(i - row * c - (n - 1) / 2) * step, top - row * rowH]; });
  const wall = {}; lines.forEach((l, j) => { const all_ = l.reduce((a, id) => a + wid(id) * size1, 0); let x = -all_ / 2; l.forEach((id, i) => { const w = wid(id) * size1, k0 = homesNormal()[id][3]; wall[id] = [(x + w / 2) * d, (low + strip - (j + .5) * strip / lines.length) * d, (i % 2 ? 1 : -1) * .05, k0, size1 * d / k0]; x += w; }); });
  rows.children.slice().forEach(m => { m.removeFromParent(); m.geometry.dispose(); }); for (let j = 0; j < r; j++) { const m = rail(() => 0, W * .75); m.position.y = top - j * rowH; m.scale.set(1, k, k); rows.add(m); }
  grid = { cells, s: k, z: size1 / homesNormal()[PLACE[0]][3], wall, H };
}
const half = back => Math.tan(cam.fov * Math.PI / 360) * (cam.position.z + back) * cam.aspect;   // half the width one sees, that far behind the T-shirt

function drawBones() {
  octx.clearRect(0, 0, innerWidth, innerHeight); if (!bones) return; const q = v3(), S = b => { q.project(cam); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; };
  for (const s of ST) { if (away(s)) continue; if (s.on >= 0) { s.bonePoint(0, q); tmp.fromArray(s.N, (NY / 2 * (NX + 1) + NX / 2) * 3).transformDirection(s.parent.matrixWorld); if (tmp.dot(cam.position.clone().sub(q)) < 0) continue; } const pts = [0, 1, 2, 3, 4].map(b => { if (s.state === 'held' && s.t > 0.4) q.copy(s.rig.p[b]); else s.bonePoint(b, q); return S(); });
    octx.lineCap = 'round'; octx.strokeStyle = '#ff7a2f'; octx.lineWidth = s === held ? 5 : 3; for (let b = 1; b < 5; b++) { octx.beginPath(); octx.moveTo(...pts[0]); octx.lineTo(...pts[b]); octx.stroke(); } for (const p of pts) { octx.beginPath(); octx.arc(...p, s === held ? 8 : 5, 0, 7); octx.fillStyle = '#ff7a2f'; octx.fill(); octx.lineWidth = s === held ? 3 : 2; octx.strokeStyle = '#fff'; octx.stroke(); } }
}
let last = 0;
function tick(now) {
  const dt = clamp((now - last) / 1000 || 0.016, 0.001, 0.033); last = now; time.value += dt;
  if (!spin.down) { spin.y += spin.vy * dt; spin.vy *= Math.exp(-dt * 3.2); spin.x += (0 - spin.x) * (1 - Math.exp(-dt * 1.6)); } else spin.vy *= Math.exp(-dt * 9);
  walk(dt); const lean = clamp(at.v * (calm > 1 ? 0 : .05), -.13, .13);
  for (const t of T) { const w = t.sw; for (const a of ['x', 'y', 'z']) { w['v' + a] += (((a === 'z' ? lean : 0) - w[a]) * (a === 'x' ? 34 : 70) - w['v' + a] * (a === 'x' ? 2.6 : 5) * calm) * dt; w[a] += w['v' + a] * dt; } placeShirt(t); }
  const A = smooth(0, 1, at.a); bar.position.y = HY + A * 6; bar.visible = A < .999; rows.position.y = (1 - A) * grid.H * 1.1; rows.visible = A > .001;
  if (held) { const v = px / Math.max(dt, 0.008) / 1000; px = 0; held.sv += ((-clamp(v, -2.2, 2.2) * 0.22 - held.swing) * 90 - held.sv * 11 * calm) * dt; held.swing += held.sv * dt; ray.setFromCamera(ptr, cam); findSurface(); }
  if (held) { hover(held.t); surf.sp.lerp(surf.hp, 1 - Math.exp(-dt * 30)); surf.sn.lerp(surf.hn, 1 - Math.exp(-dt * 11)).normalize(); }
  for (const s of [...ST]) s.update(dt);
  // nothing moves: the shadows stay as they are, and the picture is only redrawn now and then for the shine on the stickers
  const moves = held || spin.down || flip !== null || Math.abs(spin.vy) > .002 || Math.abs(spin.x) > .0006 || T.some(({ sw: w }) => Math.abs(w.x) + Math.abs(w.y) + Math.abs(w.z) > .0006 || Math.abs(w.vx) + Math.abs(w.vy) + Math.abs(w.vz) > .002) || Math.abs(at.to - at.f) + Math.abs(at.v) + Math.abs(at.ta - at.a) > .0008 || ST.some(s => s.busy);
  quiet = moves ? 0 : quiet + 1; R.shadowMap.autoUpdate = quiet < 4; if (quiet < 4 || (quiet % 6 === 0 && ST.some(s => s.on >= 0))) { R.render(scene, cam); drawBones(); drawn++; }
}
let quiet = 0, drawn = 0;

// ---- from one T-shirt to the next. Stop 0 is the front of the first one; at stop 1 it turns round, every stop after that brings in the next role, and the last stop shows all of them.
const at = { to: 0, f: 0, v: 0, n: 0, a: 0, ta: 0, stop: 0, led: false }, STOPS = N + 1, all = () => at.stop === STOPS; let back = 1;      // `back`: the stop before all of them came
// the name on the back: every T-shirt has its own, and it is typed in the box or right on the cloth
const blank = new Name(), names = [], box = $('#name'), mine = () => all() ? 0 : Math.max(0, at.stop - 1), typing = () => document.activeElement === box; let caret = true, beat = 0, late = null;
function write() { const i = mine(); if (!names[i] && (typing() || box.value)) { names[i] = new Name(); T[i].uni.uName.value = names[i].tex; } const n = names[i]; quiet = 0; if (!n) return ''; n.text = box.value; return n.draw(typing(), caret); }
const onName = () => { if (!surf.uv || all() || surf.i !== mine()) return false; const [x, y, w, h] = LIST[surf.i].at, a = (surf.uv[0] - x) / w, b = (surf.uv[1] - y) / h; return a > .04 && a < .96 && b > .04 && b < .96; };
if (matchMedia('(max-width:820px)').matches) box.placeholder = 'Your name';
box.addEventListener('input', () => { caret = true; write(); });
box.addEventListener('focus', () => { if (Math.cos(spin.y) > 0) flip = aim2(true); clearInterval(beat); caret = true; beat = setInterval(() => { caret = !caret; write(); }, 530); write(); });
box.addEventListener('blur', () => { clearInterval(beat); write(); if (late !== null) { const r = late; late = null; reach(r); } });
$('#nm').addEventListener('submit', e => { e.preventDefault(); said(`The ${LIST[mine()].name} T-shirt says ${write()}`); box.blur(); });
function label() { const r = all() ? { name: 'All teams', color: '#f3efe6' } : LIST[Math.max(0, at.stop - 1)]; $('#who').firstChild.textContent = r.name; $('#who').style.color = r.color; $('#n').textContent = all() ? '' : `${Math.max(1, at.stop)}/${N}`; $('#prev').disabled = !at.stop; $('#next').disabled = all(); $('#all').setAttribute('aria-pressed', all()); document.documentElement.classList.toggle('all', all()); $('#hint').textContent = all() ? 'All the teams. Pick a T-shirt to see it big.' : HINT; box.value = names[mine()]?.text || ''; }
const HINT = $('#hint').textContent;
const face = () => aim2(at.stop > 0), aim2 = back => { const b = -0.28 + (back ? Math.PI : 0); return b + 2 * Math.PI * Math.round((spin.y - b) / 2 / Math.PI); };
function reach(stop) { // `stop` may lie between two stops
  if (held) return; if (typing()) { late = stop; return; } const n = clamp(Math.round(stop), 0, STOPS), was = all(); at.ta = clamp(stop - N, 0, 1); if (n < STOPS) { at.to = clamp(stop - 1, 0, N - 1); if (at.a > .985 && at.to !== at.f) { at.f = at.to; at.v = 0; } } else if (!was) back = at.stop;      // out of all of them straight to the one that was picked
  if (n !== at.stop) { at.stop = n; flip = face(); label(); if (was !== all()) rehang(); said(all() ? 'All T-shirts' : `${LIST[Math.max(0, n - 1)].name} T-shirt${n ? '' : ', front'}`); } }
function go(stop) { box.blur(); stop = clamp(stop, 0, STOPS); if (at.led) tell(`play-to:${stop}${all() || Math.abs(stop - at.stop) > 1 ? ':now' : ''}`); else reach(stop); }        // inside the page, the page scrolls there
function walk(dt) { const h = dt / 4; for (let k = 0; k < 4; k++) { at.v += ((at.to - at.f) * 110 - at.v * 20) * h; at.f += at.v * h; } at.a += (at.ta - at.a) * (1 - Math.exp(-dt * 6)); if (Math.abs(at.ta - at.a) < .0005) at.a = at.ta; at.n = Math.round(at.f); }
addEventListener('message', e => { if (e.source !== parent || e.origin !== location.origin || typeof e.data !== 'string' || !e.data.startsWith('play-at:')) return; const r = clamp(+e.data.slice(8) || 0, 0, STOPS), now = late ?? at.stop; at.led = true; if (Math.abs(r - now) > .58) reach(Math.round(r)); });     // the page tells how far it is scrolled. A T-shirt never waits halfway: it always comes all the way to the middle

// ---- buttons
const cols = [['All black', BLACK], ['All white', WHITE]];
cols.forEach(([n, c], i) => { const b = document.createElement('button'); b.className = 'sw'; b.style.setProperty('--c', c); b.title = b.ariaLabel = n + ' T-shirts'; b.ariaPressed = !i; b.onclick = () => { setColour(c); quiet = 0; document.querySelectorAll('.sw').forEach(x => { x.ariaPressed = x === b; }); }; $('#sw').append(b); });
$('#prev').onclick = () => go(at.stop - 1); $('#next').onclick = () => go(at.stop + 1); $('#all').onclick = () => go(all() ? back : STOPS);
$('#bb').onclick = e => { bones = !bones; quiet = 0; e.currentTarget.ariaPressed = bones; ST.forEach(s => { s.wire.visible = bones; }); };
$('#rb').onclick = () => { putBack(true); said(all() ? 'All stickers are back on the wall' : 'The stickers of this T-shirt are back on the wall'); };
$('#fb').onclick = () => { const t = Math.round((spin.y + 0.28) / Math.PI) + 1; flip = t * Math.PI - 0.28; };
let flip = null; const base = tick; function loop(now) { if (flip !== null) { if (spin.down) flip = null; else { spin.vy = (flip - spin.y) * 6; if (Math.abs(flip - spin.y) < 0.01) flip = null; } } base(now); going = seen && !window.__hold; if (going) requestAnimationFrame(loop); }
let seen = true, going = false;   // rests while it is scrolled out of view
const watch = () => new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen && !going && !window.__hold) { going = true; requestAnimationFrame(loop); } }).observe(canvas);
data.stickers.forEach(d => new Sticker(d, d.id)); T.forEach(t => { t.uni.uName.value = blank.tex; }); size(); label(); addEventListener('resize', size);
Promise.all([shirtReady, lettersReady, ...ST.map(s => s.ready)]).then(() => { blank.draw(false); document.body.classList.add('on'); going = true; requestAnimationFrame(loop); watch(); tell('play-ready'); });
// the second look of every sticker is fetched once the page is calm, so it is there when a place empties
shirtReady.then(() => setTimeout(() => PLACE.forEach(p => picture(ahead(p, 1).id).ready.catch(() => {})), 2500));
window.__app = { scene, ST, shirt, T, surf, get grid() { return grid; }, at, go, reach, half, get X1() { return X1; }, names, blank, onName, get drawn() { return drawn; }, LOOKS, PLACE, spin, cam, R, get held() { return held; }, run: loop, homes, bones: () => $('#bb').click() };
