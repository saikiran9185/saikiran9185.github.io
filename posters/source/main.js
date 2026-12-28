import * as THREE from 'three';

// The seven posters of Synesthesia 3.0 as cloth, with foil on the wordmark, the title and the flower strips.
const P = [
  { id: 'glass', name: 'Glass Workshop', kind: 'Workshop', flower: 'calm', c: '#01C2B0', at: [0.7, 0.42] },
  { id: 'designathon', name: 'Designathon', kind: 'Competition', flower: 'warmth', c: '#FDAF00', at: [0.7, 0.53] },
  { id: 'kirigami', name: 'Kirigami', kind: 'Workshop', flower: 'trust', c: '#1298FF', at: [0.8, 0.42] },
  { id: 'wallcarpet', name: 'Wall Carpet Art', kind: 'Workshop', flower: 'passion', c: '#FE4F00', at: [0.85, 0.55] },
  { id: 'scrap', name: 'Scrap to Sculpture', kind: 'Workshop', flower: 'growth', c: '#5BAD00', at: [0.76, 0.42] },
  { id: 'gear', name: 'Gear Carnage', kind: 'Competition', flower: 'care', c: '#F496FF', at: [0.85, 0.42] },
  { id: 'concept', name: 'Concept to Reality', kind: 'Workshop', flower: 'wonder', c: '#895BFD', at: [0.8, 0.52] },
];
const N = P.length, $ = (q) => document.querySelector(q), MEDIA = '../media/synesthesia/', clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mod = (a, n) => ((a % n) + n) % n;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, TEST = !!window.__hold, EMBED = document.documentElement.classList.contains('embed') && parent !== window, tell = (m) => { if (EMBED) parent.postMessage(m, location.origin); };
const canvas = $('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: TEST }); R.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.5, 60), small = Math.min(innerWidth, screen.width || 9999) < 760;

// ---- the cloth of one poster: a net of points that cannot stretch
const W = 2, HH = 2 * 1754 / 1240, NX = 23, NY = 33, DX = W / (NX - 1), DY = HH / (NY - 1), DG = Math.hypot(DX, DY), PT = NX * NY, FX = NX * 2 - 1, FY = NY * 2 - 1, FT = FX * FY;
const LX = new Float32Array(PT), LY = new Float32Array(PT), IU = new Float32Array(PT), IV = new Float32Array(PT); for (let j = 0, q = 0; j < NY; j++) for (let i = 0; i < NX; i++, q++) { IU[q] = i / (NX - 1); IV[q] = j / (NY - 1); LX[q] = (IU[q] - 0.5) * W; LY[q] = (0.5 - IV[q]) * HH; }
const INDEX = (() => { const a = []; for (let j = 0; j < FY - 1; j++) for (let i = 0; i < FX - 1; i++) { const q = j * FX + i; a.push(q, q + FX, q + 1, q + 1, q + FX, q + FX + 1); } return new THREE.BufferAttribute(new Uint16Array(a), 1); })();
const UVS = (() => { const a = new Float32Array(FT * 2); for (let j = 0; j < FY; j++) for (let i = 0; i < FX; i++) a.set([i / (FX - 1), 1 - j / (FY - 1)], (j * FX + i) * 2); return new THREE.BufferAttribute(a, 2); })();
const VS = 'attribute float ao;varying vec2 vu;varying vec3 vn,vp;varying float va;void main(){vu=uv;vn=normal;vp=position;va=ao;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
// Print stays print. Foil is a mirror of a small studio (three strips of light) with a thin rainbow in it; `lamp` follows the pointer
const FS = `uniform sampler2D map,foil;uniform vec2 lamp;uniform vec3 eye;uniform float dim;varying vec2 vu;varying vec3 vn,vp;varying float va;
float g(float x,float w){return exp(-x*x/(w*w));} float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 N=normalize(vn),V=normalize(eye-vp);bool bk=!gl_FrontFacing;if(bk)N=-N;
vec3 c=texture2D(map,vu).rgb;float f=texture2D(foil,vu).r;
vec3 L=normalize(vec3(-.42,.55,.95));float d=dot(N,L)-L.z*.0,l0=L.z;float li=1.+1.05*(dot(N,L)-l0);li=clamp(li,.22,1.42);li*=1.-.55*clamp(va,0.,1.)+.12*clamp(-va,0.,1.);
vec3 Hh=normalize(L+V);float sat=pow(max(dot(N,Hh),0.),18.)-pow(max(dot(vec3(0.,0.,1.),Hh),0.),18.);
vec2 w=vu*vec2(210.,297.);float fine=1.-smoothstep(.25,.7,max(fwidth(w.x),fwidth(w.y)));float thread=mix(1.,.965+.07*step(.5,fract((floor(w.x)+floor(w.y))*.5+.25)),fine);
vec3 body=c*li*thread+vec3(.10)*max(sat,0.)*(1.-f);
vec3 Q=reflect(-V,N);vec2 e=vec2(Q.x,Q.y)*1.15-(lamp-vp.xy)*vec2(.34,.26);float s=e.x*.86+e.y*.5;
float band=g(s,.13)+.55*g(s-.52,.07)+.7*g(s+.62,.22)+.25*g(s-1.05,.3);
vec3 rain=.5+.5*cos(6.2832*(s*.9+e.y*.35+vu.y*.6+vec3(0.,.33,.67)));
float grain=.9+.2*h(floor(vu*vec2(620.,877.)));
float lum=dot(c,vec3(.3,.59,.11));vec3 deep=mix(vec3(lum),c,1.25);
vec3 metal=max(deep,0.)*(.50+1.05*band)*grain*mix(1.,li,.8)+rain*(.17+.40*band)*grain*(.30+.70*lum)+vec3(.42)*band*band*(.4+.6*lum);
vec3 col=mix(body,metal,f);
float hem=min(min(vu.x*2.,(1.-vu.x)*2.),min(vu.y,1.-vu.y)*2.83);col*=1.-.22*(1.-smoothstep(.0,.012,hem));
if(bk)col=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.55)*.42*li;
gl_FragColor=vec4(col*dim,1.);
#include <colorspace_fragment>
}`;
const eye = new THREE.Vector3(), lamp = new THREE.Vector2(-1, 1), cr = (a, b, c, d) => (9 * (b + c) - a - d) / 16;   // the point halfway on a smooth curve
class Sheet {
  constructor(d, i, map, foil) {
    Object.assign(this, { d, i, p: new Float32Array(PT * 3), o: new Float32Array(PT * 3), hx: 0, hy: 0, hz: 0, vx: 0, vy: 0, vz: 0, rz: 0, open: 0, off: 0, grab: null, over: 0, wild: 0, dim: 1 });
    const g = this.geo = new THREE.BufferGeometry(), dyn = (n) => new THREE.BufferAttribute(new Float32Array(FT * n), n).setUsage(THREE.DynamicDrawUsage); g.setIndex(INDEX); g.setAttribute('uv', UVS); g.setAttribute('position', dyn(3)); g.setAttribute('normal', dyn(3)); g.setAttribute('ao', dyn(1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: { map: { value: map }, foil: { value: foil }, lamp: { value: lamp }, eye: { value: eye }, dim: { value: 1 } } })); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  at(x, y, z, rz) { this.hx = x; this.hy = y; this.hz = z; this.rz = rz; this.vx = this.vy = this.vz = 0; const { p } = this, c = Math.cos(rz), s = Math.sin(rz); for (let q = 0; q < PT; q++) { p[q * 3] = x + LX[q] * c - LY[q] * s; p[q * 3 + 1] = y + LX[q] * s + LY[q] * c; p[q * 3 + 2] = z; } this.o.set(p); }
  shift(x) { this.hx += x; for (let q = 0; q < PT * 3; q += 3) { this.p[q] += x; this.o[q] += x; } }
  step(h, T, to) { // to: where the poster belongs now
    const { p, o } = this, hh = h * h, K = cur >= 0 ? 46 : 26, D = cur >= 0 ? 12.4 : 9, sp = calm ? 0 : 1; const oz = this.hz;
    this.vx += ((to.x - this.hx) * K - (this.vx - to.v) * D) * h; this.vy += ((to.y - this.hy) * K - this.vy * D) * h; this.vz += ((to.z - this.hz) * K - this.vz * D) * h; this.hx += this.vx * h; this.hy += this.vy * h; this.hz += this.vz * h; this.rz += (to.rz - this.rz) * (1 - Math.exp(-h * 6)); this.open += ((to.open ? 1 : 0) - this.open) * (1 - Math.exp(-h * 3.2)); this.dim += (to.dim - this.dim) * (1 - Math.exp(-h * 7));
    const c = Math.cos(this.rz), s = Math.sin(this.rz), O = this.open, dp = Math.exp(-h * (2.4 + O * 4)), go = Math.hypot(this.vx, this.vy), wv = sp * (1.0 + Math.min(9, go * 3.2)) * (1 - O * 0.9) * hh * 1.35, ph = T * (2.1 + Math.min(4, go)) + this.i * 2.1, drift = to.v * h * (1 - dp);
    const br = brush.on === this && !this.grab ? brush : null, r2 = 0.62 * 0.62;
    for (let q = 0, k = 0; q < PT; q++, k += 3) {
      const u = IU[q], v = IV[q], hold = (9 + 150 * Math.exp(-v * 26) + O * 90) * (this.grab && !O ? 0.55 : 1), X = this.hx + LX[q] * c - LY[q] * s, Y = this.hy + LX[q] * s + LY[q] * c, a = hold * hh, free = 0.15 + 0.85 * v;
      const x = p[k], y = p[k + 1], z = p[k + 2]; let fx = (X - x) * a, fy = (Y - y) * a, fz = (this.hz - z) * a * 0.8 + Math.sin(u * 5.2 + v * 3.6 - ph) * wv * free + Math.sin(v * 8.4 - u * 2.3 - ph * 1.27) * wv * 0.5 * free;
      if (br) { const ex = x - br.x, ey = y - br.y, e = (ex * ex + ey * ey) / r2; if (e < 1) { const f = (1 - e) * (1 - e) * (1 - O * 0.8); fz -= f * br.push * hh; fx += f * br.vx * hh * 34; fy += f * br.vy * hh * 34; } }
      p[k] = x + (x - o[k]) * dp + fx + drift; o[k] = x; p[k + 1] = y + (y - o[k + 1]) * dp + fy; o[k + 1] = y; p[k + 2] = z + (z - o[k + 2]) * dp + fz; o[k + 2] = z;
    }
    const G = this.grab, pin = G ? G.w : ONES; if (G) for (const [q, ox, oy] of G.pts) { const k = q * 3; p[k] += (G.x + ox - p[k]) * 0.5; p[k + 1] += (G.y + oy - p[k + 1]) * 0.5; p[k + 2] += (this.hz + G.z - p[k + 2]) * 0.3; }
    const link = (a, b, L, f) => { const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, wa = pin[a / 3], wb = pin[b / 3], e = (l - L) / l * f / (wa + wb), ea = e * wa, eb = e * wb; p[a] += x * ea; p[a + 1] += y * ea; p[a + 2] += z * ea; p[b] -= x * eb; p[b + 1] -= y * eb; p[b + 2] -= z * eb; };
    const n3 = NX * 3; for (let it = 0; it < 4; it++) { const up = it & 1; for (let jj = 0; jj < NY; jj++) { const j = up ? NY - 1 - jj : jj; for (let i = 0; i < NX; i++) { const a = (j * NX + i) * 3; if (i < NX - 1) link(a, a + 3, DX, 1); if (j < NY - 1) { link(a, a + n3, DY, 1); if (i < NX - 1) { if ((i + j + it) & 1) link(a, a + n3 + 3, DG, 0.6); else link(a + 3, a + n3, DG, 0.6); } } if (!(it & 1)) { if (i < NX - 2) link(a, a + 6, DX * 2, 0.16); if (j < NY - 2) link(a, a + n3 * 2, DY * 2, 0.16); } } } }
  }
  draw() {
    const { p, geo } = this, X = geo.attributes.position.array, M = geo.attributes.normal.array, A = geo.attributes.ao.array, F3 = FX * 3;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = (j * NX + i) * 3, b = (j * 2 * FX + i * 2) * 3; for (let e = 0; e < 3; e++) { X[b + e] = p[a + e]; if (i < NX - 1) X[b + 3 + e] = i && i < NX - 2 ? cr(p[a - 3 + e], p[a + e], p[a + 3 + e], p[a + 6 + e]) : (p[a + e] + p[a + 3 + e]) / 2; } }
    for (let j = 1; j < FY; j += 2) for (let i = 0; i < FX; i++) { const b = (j * FX + i) * 3, m = j > 1 && j < FY - 2; for (let e = 0; e < 3; e++) X[b + e] = m ? cr(X[b - 3 * F3 + e], X[b - F3 + e], X[b + F3 + e], X[b + 3 * F3 + e]) : (X[b - F3 + e] + X[b + F3 + e]) / 2; }
    for (let j = 0, q = 0; j < FY; j++) for (let i = 0; i < FX; i++, q++) {
      const l = (i ? q - 1 : q) * 3, r = (i < FX - 1 ? q + 1 : q) * 3, t = (j ? q - FX : q) * 3, d = (j < FY - 1 ? q + FX : q) * 3, ax = X[r] - X[l], ay = X[r + 1] - X[l + 1], az = X[r + 2] - X[l + 2], bx = X[t] - X[d], by = X[t + 1] - X[d + 1], bz = X[t + 2] - X[d + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= n; ny /= n; nz /= n; const k = q * 3; M[k] = nx; M[k + 1] = ny; M[k + 2] = nz;
      const i4 = 4, L = (i >= i4 ? q - i4 : q - i) * 3, Rr = (i < FX - i4 ? q + i4 : q + FX - 1 - i) * 3, Tt = (j >= i4 ? q - i4 * FX : i) * 3, Dd = (j < FY - i4 ? q + i4 * FX : (FY - 1) * FX + i) * 3; A[q] = (nx * (X[L] + X[Rr] + X[Tt] + X[Dd] - 4 * X[k]) + ny * (X[L + 1] + X[Rr + 1] + X[Tt + 1] + X[Dd + 1] - 4 * X[k + 1]) + nz * (X[L + 2] + X[Rr + 2] + X[Tt + 2] + X[Dd + 2] - 4 * X[k + 2])) * 3.2;
    }
    for (const a of ['position', 'normal', 'ao']) geo.attributes[a].needsUpdate = true; this.mesh.material.uniforms.dim.value = this.dim;
  }
}
const ONES = new Float32Array(PT).fill(1), brush = { on: null, x: 0, y: 0, vx: 0, vy: 0, push: 0 };

// ---- the row
const GAP = 2.46, LEN = GAP * N, V = calm ? 0 : 0.16; let S = [], cur = -1, seenAt = 0, off = 0, vel = 0, T = 0, VH = 4, VW = 7, narrow = false, down = null, hover = null, g = 60; const ptr = { x: 0, y: 0, in: false };
const wrap = (x) => mod(x + LEN / 2, LEN) - LEN / 2;
function where(s, to) {
  const x = wrap(s.i * GAP - off); to.v = 0; to.open = false; to.dim = 1;
  if (cur < 0) { to.x = x; to.y = low() + 0.1 * Math.sin(x * 0.9 + 0.6) * (narrow ? 0.4 : 1); to.z = -0.05 * Math.abs(x); to.rz = 0.055 * Math.cos(x * 0.9 + 0.6); to.v = down || hover ? 0 : -V; }
  else if (s.i === cur) { to.x = open.x; to.y = open.y; to.z = open.z; to.rz = 0; to.open = true; }
  else { const d = wrap(s.i * GAP - cur * GAP) || 1, m = Math.sign(d); to.x = m * (VW / 2 + 1.6 + Math.abs(d) * 0.7); to.y = low(); to.z = -0.6; to.rz = m * 0.2; to.dim = 0.8; }
  return to;
}
const open = { x: 0, y: 0, z: 0 }, low = () => (narrow ? 0.085 * VH : 0.045 * VH);
function choose(i, say = true) {
  if (i != null) i = mod(i, N); if (i == null) i = -1; if (i === cur) return; const was = cur; cur = i; hover = null; document.body.classList.toggle('open', i >= 0); press();
  if (i >= 0) { off = i * GAP; const d = P[i]; $('#name').textContent = d.name; $('#kind').textContent = `${d.kind}. The flower stands for ${d.flower}.`; $('#flower').src = `${MEDIA}flowers/${d.flower}.webp`; if (!narrow) { const m = $('#look img'); m.src = `${MEDIA}posters/${d.id}.webp`; const big = new Image(); big.onload = () => { if (cur === i) m.src = big.src; }; big.src = `${MEDIA}posters/${d.id}-full.webp`; } look(...d.at); $('#back').tabIndex = 0; if (say) said(`${d.name}, open`); }
  else { vel = 0; if (say) said('All posters'); }
}
function press() { document.querySelectorAll('.sw').forEach((b, i) => b.setAttribute('aria-pressed', String(i === cur))); }
function said(t) { $('#live').textContent = t; }
const middle = () => mod(Math.round(off / GAP), N), next = (d) => (cur < 0 ? choose(middle()) : choose(cur + d));
function look(u, v) { // the close-up shows the part of the poster under the pointer, at 2.6 times its size on the stage
  const box = $('#look'), w = box.clientWidth, h = box.clientHeight, k = 2.6, iw = g * 10 / 1754 * 1240 * k, ih = g * 10 * k, m = $('#look img'); if (!w) return; m.style.width = `${iw}px`; m.style.height = `${ih}px`; m.style.transform = `translate(${-clamp(u * iw - w / 2, 0, iw - w)}px,${-clamp(v * ih - h / 2, 0, ih - h)}px)`;
  const r = $('#frame'); r.style.width = `${w / k}px`; r.style.height = `${h / k}px`; const pw = iw / k, ph = ih / k; r.style.transform = `translate(${clamp(u * pw - w / k / 2, 0, pw - w / k)}px,${clamp(v * ph - h / k / 2, 0, ph - h / k)}px)`;
}

// ---- pointer
const world = (e, z = 0) => { const r = canvas.getBoundingClientRect(), D = cam.position.z, k = (D - z) / D; return [((e.clientX - r.left) / r.width - 0.5) * VW * k, (0.5 - (e.clientY - r.top) / r.height) * VH * k]; };
function hit(e) { // the nearest poster under the pointer, and the point of its cloth
  let best = null; for (const s of S) { if (!s.mesh.visible) continue; const [x, y] = world(e, s.hz), c = Math.cos(-s.rz), n = Math.sin(-s.rz), a = x - s.hx, b = y - s.hy, u = (a * c - b * n) / W + 0.5, v = 0.5 - (a * n + b * c) / HH; if (u > -0.01 && u < 1.01 && v > -0.01 && v < 1.01 && (!best || s.hz > best.s.hz)) best = { s, u, v, x, y }; } return best;
}
const hand = () => { canvas.style.cursor = down ? 'grabbing' : hover ? (cur >= 0 ? 'crosshair' : 'grab') : 'default'; };
canvas.addEventListener('pointerdown', (e) => {
  if (down || e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch {} const t = hit(e), [x, y] = world(e); down = { x0: e.clientX, y0: e.clientY, lx: x, moved: 0, t: performance.now(), s: t?.s || null, far: 0 }; vel = 0; $('#hint').classList.add('used');
  if (t && cur < 0) { const s = t.s, G = { x: t.x, y: t.y, z: 0.1, w: new Float32Array(PT).fill(1), pts: [] }; for (let q = 0; q < PT; q++) { const a = s.p[q * 3] - t.x, b = s.p[q * 3 + 1] - t.y; if (a * a + b * b < 0.021) { G.pts.push([q, a, b]); G.w[q] = 0.04; } } if (G.pts.length) s.grab = G; } hand();
});
canvas.addEventListener('pointermove', (e) => {
  const [x, y] = world(e), dx = x - ptr.x, dy = y - ptr.y; ptr.x = x; ptr.y = y; ptr.in = true;
  if (down) { down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x0, e.clientY - down.y0)); if (cur < 0) { const G = down.s?.grab; if (G) { const [a, b] = world(e, down.s.hz); G.x = a; G.y = b; G.z = 0.1 + Math.min(0.55, down.moved / innerHeight * 1.6); } else { off -= x - down.lx; vel = -(x - down.lx) * 60; } } down.lx = x; }
  else { const t = hit(e); hover = t ? t.s : null; if (t) { brush.on = t.s; brush.x = t.x; brush.y = t.y; const f = calm ? 0 : 1; brush.vx += clamp(dx * 60, -9, 9) * 0.35 * f; brush.vy += clamp(dy * 60, -9, 9) * 0.35 * f; brush.push = Math.min(26, brush.push + Math.hypot(dx, dy) * 60 * f); } }
  if (cur >= 0) { const t = hit(e); if (t && t.s.i === cur && !narrow) look(t.u, t.v); } hand();
});
const letGo = (e) => {
  if (!down) return; const d = down, tap = e.type === 'pointerup' && d.moved < 7 && performance.now() - d.t < 500; down = null; if (d.s) d.s.grab = null; vel = clamp(vel, -9, 9);
  if (tap) { if (cur < 0) { if (d.s) choose(d.s.i); } else if (!d.s || d.s.i === cur) choose(null); } hand();
};
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo); canvas.addEventListener('pointerleave', () => { ptr.in = false; if (!down) hover = null; });
canvas.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); if (cur < 0) { off += e.deltaX / innerHeight * VH; vel = clamp(e.deltaX / innerHeight * VH * 20, -6, 6) * 0.3; } }, { passive: false });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (cur >= 0) { choose(null); return; } return tell('play-esc'); } if (e.key === 'ArrowRight') next(1); else if (e.key === 'ArrowLeft') next(-1); });

// ---- size, clock
function size() {
  const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(w, h, false); cam.aspect = w / h; narrow = cam.aspect < 1.05; VH = narrow ? Math.max(4.4, 3.1 / cam.aspect) : HH / 0.72; VW = VH * cam.aspect; cam.position.set(0, 0, VH / 2 / Math.tan(13 * Math.PI / 180)); cam.updateProjectionMatrix(); eye.copy(cam.position);
  g = Math.min(h / 12, w / 22.8); document.documentElement.style.setProperty('--g', `${g}px`); const D = cam.position.z, want = narrow ? Math.min(0.9 * w, (h - 190) * 1240 / 1754) : g * 10 / 1754 * 1240, k = want / (W * h / VH);   // how much bigger the open poster is
  open.z = D * (1 - 1 / k); open.x = narrow ? 0 : (-10.5 * g + want / 2) / h * VH / k; open.y = (narrow ? (h / 2 - 14 - want * 1754 / 1240 / 2) : g * 1) / h * VH / k; if (!narrow) open.y = (h / 2 - g * 0.5 - g * 5) / h * VH / k;
  if (S.length && !going) for (const s of S) { const t = where(s, {}); s.at(t.x, t.y, t.z, t.rz); } if (cur >= 0) look(...P[cur].at);
}
let last = 0, rest = 0; const H = 1 / 100, TO = P.map(() => ({}));
function tick(now) { const dt = clamp((now - last) / 1000 || 0.016, 0.001, 0.04); last = now; move(dt); paint(); }
function move(dt) {
  if (cur < 0) { const G = down?.s?.grab; if (G) { const pull = G.x - down.s.hx, e = Math.abs(pull) - 0.95; if (e > 0) { vel += (-Math.sign(pull) * e * 9 - vel) * (1 - Math.exp(-dt * 6)); } else vel *= Math.exp(-dt * 5); off += vel * dt; } else if (!down) { off += vel * dt; vel *= Math.exp(-dt * 2.2); if (!hover) off += V * dt; } }
  const aim = ptr.in ? ptr : { x: Math.sin(T * 0.35) * VW * 0.4, y: Math.cos(T * 0.27) * VH * 0.3 }, f = 1 - Math.exp(-dt * (ptr.in ? 6 : 1.2)); lamp.x += (aim.x - lamp.x) * f; lamp.y += (aim.y - lamp.y) * f; const q = Math.exp(-dt * 7); brush.push *= q; brush.vx *= q; brush.vy *= q;
  rest += dt; while (rest >= H) { rest -= H; T += H; for (const s of S) { const to = where(s, TO[s.i]); if (cur < 0 && Math.abs(to.x - s.hx) > LEN / 2 && !s.grab) s.shift(Math.sign(to.x - s.hx) * LEN); if (s.mesh.visible || Math.abs(to.x) < VW / 2 + 1.8) s.step(H, T, to); else s.at(to.x, to.y, to.z, to.rz); } }
  for (const s of S) s.mesh.visible = Math.abs(s.hx) < VW / 2 + 1.7;
}
function paint() {
  for (const s of S) { s.mesh.renderOrder = s.i === cur ? 2 : 0; if (s.mesh.visible) s.draw(); } R.render(scene, cam);
}
let seen = true, going = false; function loop(now) { tick(now); going = seen && !TEST; if (going) requestAnimationFrame(loop); }
const watch = () => new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen && !going && !TEST) { going = true; requestAnimationFrame(loop); } }).observe(canvas);

P.forEach((d, i) => { const b = document.createElement('button'); b.className = 'sw'; b.style.setProperty('--c', d.c); b.title = d.name; b.setAttribute('aria-label', `${d.name} poster`); b.onclick = () => choose(cur === i ? null : i); $('#cols').append(b); }); press();
$('#prev').onclick = () => next(-1); $('#next').onclick = () => next(1); $('#back').onclick = () => { choose(null); $('#next').focus({ preventScroll: true }); };
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; }), tex = (img, c) => { const t = new THREE.Texture(img); if (c) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); t.needsUpdate = true; return t; };
Promise.all([document.fonts.load('40px J', 'Abc'), ...P.flatMap((d) => [load(`${MEDIA}posters/${d.id}${small ? '-small' : ''}.webp`), load(`${d.id}-foil.webp`)])]).then(([, ...im]) => {
  S = P.map((d, i) => new Sheet(d, i, tex(im[i * 2], true), tex(im[i * 2 + 1]))); const start = () => { T = off = rest = 0; lamp.set(-1, 1); size(); if (!calm) for (let i = 0; i < 90; i++) move(1 / 60); }; start(); addEventListener('resize', size);   // the cloth has already settled in soft folds when it is first seen
  window.__app = { S, R, cam, choose, next, run: tick, start, get cur() { return cur; }, get off() { return off; }, get grab() { return !!S.find((s) => s.grab); } };
  if (!TEST) tick(performance.now()); document.body.classList.add('on'); if (!TEST) { going = true; requestAnimationFrame(loop); watch(); } tell('play-ready');
});
