// Pure maths: the 5 wiggle bones, and wrapping a flat sticker over cloth.
import { Vector3, Ray, DoubleSide, Triangle } from 'three';
const V = () => new Vector3();
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TUNE = { centreK: 300, centreC: 24, tipK: 170, tipC: 9.5, follow: 0.55, droop: 0.12, curl: 0.34 };

// bones: 0 centre, 1 right, 2 left, 3 top, 4 bottom
export class Rig {
  constructor(w, h) { this.w = w; this.h = h; this.p = [V(), V(), V(), V(), V()]; this.v = [V(), V(), V(), V(), V()]; this._a = V(); this._g = V(); this._d = V(); }
  set(points) { points.forEach((q, i) => { this.p[i].copy(q); this.v[i].set(0, 0, 0); }); }
  step(dt, c, u, v, n, calm = 1) {
    const T = TUNE, { p, v: vel, _a: a, _g: g, _d: d } = this, sub = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / sub;
    for (let k = 0; k < sub; k++) {
      a.copy(c).sub(p[0]).multiplyScalar(T.centreK).addScaledVector(vel[0], -T.centreC * calm);
      vel[0].addScaledVector(a, h); p[0].addScaledVector(vel[0], h);
      const speed = Math.min(1, vel[0].length() / 14);
      for (let i = 1; i < 5; i++) {
        const ax = i < 3 ? u : v, half = (i < 3 ? this.w : this.h) / 2, sg = i % 2 ? 1 : -1;
        g.copy(p[0]).addScaledVector(ax, sg * half).addScaledVector(n, -half * (T.droop + T.curl * speed));
        d.copy(vel[i]).addScaledVector(vel[0], -T.follow);
        a.copy(g).sub(p[i]).multiplyScalar(T.tipK).addScaledVector(d, -T.tipC * calm);
        vel[i].addScaledVector(a, h); p[i].addScaledVector(vel[i], h);
        d.copy(p[i]).sub(p[0]); const L = d.length() || 1e-6, M = clamp(L, half * 0.72, half * 1.22);
        // a tip may swing at most ~47 degrees from flat, so the sticker bends but never folds shut
        const f = d.dot(ax) * sg / L; if (f < 0.68) { d.addScaledVector(ax, -d.dot(ax)); const q = d.length() || 1e-6; d.multiplyScalar(0.733 * M / q).addScaledVector(ax, sg * 0.68 * M); p[i].copy(p[0]).add(d); vel[i].lerp(vel[0], 0.12); } else if (M !== L) { d.multiplyScalar(M / L); p[i].copy(p[0]).add(d); }
      }
    }
  }
  // smooth sheet through the five bones; s,t run -1..1
  at(s, t, out) {
    const [C, R, L, T, B] = this.p, s1 = s / 2, s2 = s * s / 2, t1 = t / 2, t2 = t * t / 2;
    for (const k of ['x', 'y', 'z']) out[k] = C[k] + (R[k] - L[k]) * s1 + (R[k] + L[k] - 2 * C[k]) * s2 + (T[k] - B[k]) * t1 + (T[k] + B[k] - 2 * C[k]) * t2;
    return out;
  }
}

const ray = new Ray(), A = V(), Bv = V(), Cv = V(), nA = V(), nB = V(), nC = V();
export function castCloth(cloth, o, dir, far) {
  ray.origin.copy(o); ray.direction.copy(dir);
  const hit = cloth.bvh.raycastFirst(ray, DoubleSide, 0, far); if (!hit) return null;
  const { index: ix, pos, nor } = cloth, f = hit.faceIndex * 3, a = ix[f], b = ix[f + 1], c = ix[f + 2];
  A.fromArray(pos, a * 3); Bv.fromArray(pos, b * 3); Cv.fromArray(pos, c * 3);
  nA.fromArray(nor, a * 3); nB.fromArray(nor, b * 3); nC.fromArray(nor, c * 3);
  const n = V(); Triangle.getInterpolation(hit.point, A, Bv, Cv, nA, nB, nC, n); n.normalize();
  const back = n.dot(dir) > 0; if (back) n.negate();
  let uv = null; if (cloth.uv) { const w = Triangle.getBarycoord(hit.point, A, Bv, Cv, V()), U = cloth.uv; uv = [0, 1].map(k => U[a * 2 + k] * w.x + U[b * 2 + k] * w.y + U[c * 2 + k] * w.z); }
  return { point: hit.point.clone(), normal: n, distance: hit.distance, back, uv };
}
// average direction of the cloth under the sticker, so it lands level over small folds
export function softNormal(cloth, p, n, u, v, r) {
  const sum = n.clone(), o = V(), d = n.clone().negate();
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; o.copy(p).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).addScaledVector(n, r); const h = castCloth(cloth, o, d, r * 2.2); if (h && !h.back && h.normal.dot(n) > 0.2) sum.add(h.normal); }
  return sum.normalize();
}
// walk outwards from the press point along the cloth, so lengths stay true and nothing stretches
export function wrap(cloth, p, n, u, v, w, h, nx, ny, gap, cx = 0, cy = 0) {
  const Q = new Float32Array((nx + 1) * (ny + 1) * 3), N = new Float32Array(Q.length), off = new Uint8Array((nx + 1) * (ny + 1));
  const pos = V(), nr = V(), dir = V(), o = V(), dn = V();
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) {
    const x = (i / nx - 0.5) * w - cx, y = (0.5 - j / ny) * h - cy, L = Math.hypot(x, y);
    pos.copy(p); nr.copy(n); dir.set(0, 0, 0).addScaledVector(u, x).addScaledVector(v, y); if (L > 1e-6) dir.divideScalar(L);
    const steps = Math.max(1, Math.ceil(L / 0.09)), st = L / steps; let free = false;
    for (let s = 0; s < steps && L > 1e-6; s++) {
      if (!free) {
        const up = 0.16; o.copy(pos).addScaledVector(dir, st).addScaledVector(nr, up); dn.copy(nr).negate();
        const hit = castCloth(cloth, o, dn, up + 0.24);
        if (hit && !hit.back && hit.normal.dot(nr) > 0.15) {
          dir.copy(hit.point).sub(pos); const len = dir.length() || 1; pos.addScaledVector(dir, st / len);
          nr.lerp(hit.normal, 0.7).normalize(); dir.divideScalar(len).addScaledVector(nr, -dir.dot(nr)).normalize(); continue;
        }
        free = true;
      }
      pos.addScaledVector(dir, st);
    }
    if (!free) { o.copy(pos).addScaledVector(nr, 0.2); const hit = castCloth(cloth, o, dn.copy(nr).negate(), 0.5); if (hit && !hit.back) pos.copy(hit.point); }
    off[k] = free ? 1 : 0;
    Q[k * 3] = pos.x + nr.x * gap; Q[k * 3 + 1] = pos.y + nr.y * gap; Q[k * 3 + 2] = pos.z + nr.z * gap; N[k * 3] = nr.x; N[k * 3 + 1] = nr.y; N[k * 3 + 2] = nr.z;
  }
  // the part that hangs past an edge keeps its real size instead of tearing
  if (off.includes(1)) { const W1 = nx + 1, dx = w / nx, dy = h / ny, dd = Math.hypot(dx, dy), E = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * W1 + i; if (i < nx) E.push([k, k + 1, dx]); if (j < ny) E.push([k, k + W1, dy]); if (i < nx && j < ny) E.push([k, k + W1 + 1, dd], [k + 1, k + W1, dd]); }
    const act = E.filter(([a, b]) => off[a] || off[b]);
    for (let it = 0; it < 60; it++) for (const [a, b, L] of act) { const A3 = a * 3, B3 = b * 3, x = Q[B3] - Q[A3], y = Q[B3 + 1] - Q[A3 + 1], z = Q[B3 + 2] - Q[A3 + 2], l = Math.hypot(x, y, z) || 1e-6, f = (l - L) / l / (off[a] + off[b]); if (off[a]) { Q[A3] += x * f; Q[A3 + 1] += y * f; Q[A3 + 2] += z * f; } if (off[b]) { Q[B3] -= x * f; Q[B3 + 1] -= y * f; Q[B3 + 2] -= z * f; } } }
  return { Q, N, off };
}
// The flat sewing pattern of the shirt. A sticker is laid flat on the pattern and the cloth carries it into 3D,
// so it follows every fold, goes round the side seams, and never stretches.
export class Pattern {
  constructor(cloth, weld, sizeX, sizeY, cell = 0.09) {
    Object.assign(this, { cloth, sizeX, sizeY, cell }); const { index: ix, uv } = cloth, n = uv.length / 2, q = this.q = new Float32Array(n * 2); this.half = sizeX / 2;
    // front keeps x, back is mirrored so both panels share the same seam lines
    for (let i = 0; i < n; i++) { const back = uv[2 * i] > 0.5; q[2 * i] = back ? sizeX * 0.75 - uv[2 * i] * sizeX : uv[2 * i] * sizeX - sizeX * 0.25; q[2 * i + 1] = -uv[2 * i + 1] * sizeY; }
    this.grid = [new Map(), new Map()]; const use = [new Map(), new Map()], all = new Map(), K = (a, b) => a < b ? a * 65536 + b : b * 65536 + a;
    for (let f = 0; f < ix.length; f += 3) { const t = [ix[f], ix[f + 1], ix[f + 2]], s = uv[2 * t[0]] + uv[2 * t[1]] + uv[2 * t[2]] > 1.5 ? 1 : 0, xs = t.map(i => q[2 * i]), ys = t.map(i => q[2 * i + 1]);
      for (let x = Math.floor(Math.min(...xs) / cell); x <= Math.floor(Math.max(...xs) / cell); x++) for (let y = Math.floor(Math.min(...ys) / cell); y <= Math.floor(Math.max(...ys) / cell); y++) { const k = x * 4096 + y; let l = this.grid[s].get(k); if (!l) this.grid[s].set(k, l = []); l.push(f); }
      for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], k = K(a, b), w = K(weld[a], weld[b]); if (use[s].has(k)) use[s].set(k, null); else use[s].set(k, [a, b, w]); all.set(w, (all.get(w) || 0) + 1); } }
    this.edge = use.map(m => [...m.values()].filter(Boolean).map(([a, b, w]) => [a, b, all.get(w) > 1]));   // true = sewn to the other side
  }
  fromUV([x, y]) { const back = x > 0.5; return { s: back ? 1 : 0, x: back ? this.sizeX * 0.75 - x * this.sizeX : x * this.sizeX - this.sizeX * 0.25, y: -y * this.sizeY }; }
  find(s, x, y, P, N) { const l = this.grid[s].get(Math.floor(x / this.cell) * 4096 + Math.floor(y / this.cell)); if (!l) return false; const { index: ix, pos, nor } = this.cloth, q = this.q;
    for (const f of l) { const a = ix[f], b = ix[f + 1], c = ix[f + 2], ax = q[2 * a], ay = q[2 * a + 1], bx = q[2 * b] - ax, by = q[2 * b + 1] - ay, cx = q[2 * c] - ax, cy = q[2 * c + 1] - ay, D = bx * cy - by * cx, u = ((x - ax) * cy - (y - ay) * cx) / D, v = (bx * (y - ay) - by * (x - ax)) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const w = 1 - u - v; P.set(0, 0, 0).addScaledVector(A.fromArray(pos, a * 3), w).addScaledVector(A.fromArray(pos, b * 3), u).addScaledVector(A.fromArray(pos, c * 3), v); N.set(0, 0, 0).addScaledVector(A.fromArray(nor, a * 3), w).addScaledVector(A.fromArray(nor, b * 3), u).addScaledVector(A.fromArray(nor, c * 3), v).normalize(); return true; }
    return false; }
  // edges close enough to matter for a sticker of this size
  near(x, y, R) { const q = this.q; this.list = this.edge.map(l => l.filter(([a, b]) => Math.hypot((q[2 * a] + q[2 * b]) / 2 - x, (q[2 * a + 1] + q[2 * b + 1]) / 2 - y) < R)); }
  // go straight from (x0,y0) to (x,y); fold over at every sewn edge on the way. 0 on the cloth, 1 hanging past an open edge
  at(s, x0, y0, x, y, P, N) { const q = this.q; let skip = -1;
    for (let k = 0; k < 4; k++) { let bt = 2, be = null; const dx = x - x0, dy = y - y0;
      for (const e of this.list[s]) { const ax = q[2 * e[0]], ay = q[2 * e[0] + 1], ex = q[2 * e[1]] - ax, ey = q[2 * e[1] + 1] - ay, D = dx * ey - dy * ex; if (Math.abs(D) < 1e-12) continue; const t = ((ax - x0) * ey - (ay - y0) * ex) / D, w = ((ax - x0) * dy - (ay - y0) * dx) / D; if (t > (k ? 1e-4 : 0) && t <= 1 && w >= -1e-3 && w <= 1.001 && t < bt) { bt = t; be = e; } }
      if (!be) { if (this.find(s, x, y, P, N)) return 0; const l = Math.hypot(dx, dy) || 1; return this.find(s, x - dx / l * 0.02, y - dy / l * 0.02, P, N) ? 0 : 2; }
      const cx = x0 + dx * bt, cy = y0 + dy * bt;
      if (be[2]) { const ex = q[2 * be[1]] - q[2 * be[0]], ey = q[2 * be[1] + 1] - q[2 * be[0] + 1], l = Math.hypot(ex, ey), rx = x - cx, ry = y - cy, a = (rx * ex + ry * ey) / l / l; x = cx + 2 * a * ex - rx; y = cy + 2 * a * ey - ry; const m = Math.hypot(x - cx, y - cy) || 1; x0 = cx + (x - cx) / m * 1e-4; y0 = cy + (y - cy) / m * 1e-4; s = 1 - s; continue; }
      const l = Math.hypot(dx, dy) || 1, ox = dx / l, oy = dy / l, i1 = 0.012, i2 = 0.16; if (!this.find(s, cx - ox * i1, cy - oy * i1, P, N)) return 2; nB.copy(P); if (!this.find(s, cx - ox * i2, cy - oy * i2, nC, nA)) return 2; P.sub(nC).normalize(); P.multiplyScalar(l * (1 - bt) + i1).add(nB); return 1; }
    return 2; }
  wrap(uv, u, w, h, nx, ny, gap, cx = 0, cy = 0) {
    const c = this.fromUV(uv), P = V(), N = V(), X = V(), Y = V(), t = V(), dl = 0.3, count = (nx + 1) * (ny + 1), Q = new Float32Array(count * 3), M = new Float32Array(count * 3), off = new Uint8Array(count);
    this.near(c.x, c.y, Math.hypot(w, h) * 1.7 + 0.4); const g = (dx, dy, out) => { this.at(c.s, c.x, c.y, c.x + dx, c.y + dy, out, N); }; g(dl, 0, X); g(-dl, 0, t); X.sub(t).normalize(); g(0, dl, Y); g(0, -dl, t); Y.sub(t).normalize();
    let ux = u.dot(X), uy = u.dot(Y); const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; const m = c.s ? -1 : 1, vx = -uy * m, vy = ux * m;
    for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const a = (i / nx - 0.5) * w - cx, b = (0.5 - j / ny) * h - cy; off[k] = this.at(c.s, c.x, c.y, c.x + a * ux + b * vx, c.y + a * uy + b * vy, P, N); if (off[k] === 2 && k) { P.fromArray(Q, k * 3 - 3).addScaledVector(N.fromArray(M, k * 3 - 3), -gap); } P.addScaledVector(N, gap).toArray(Q, k * 3); N.toArray(M, k * 3); }
    // corners such as the armpit: let the paper bridge the gap instead of tearing
    const W1 = nx + 1, dx = w / nx, dy = h / ny, dd = Math.hypot(dx, dy), E = [], D3 = (a, b) => Math.hypot(Q[b * 3] - Q[a * 3], Q[b * 3 + 1] - Q[a * 3 + 1], Q[b * 3 + 2] - Q[a * 3 + 2]); let mv = new Uint8Array(count), bad = false;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * W1 + i; if (i < nx) E.push([k, k + 1, dx]); if (j < ny) E.push([k, k + W1, dy]); if (i < nx && j < ny) E.push([k, k + W1 + 1, dd], [k + 1, k + W1, dd]); }
    for (const [a, b, L] of E) if (D3(a, b) > L * 1.7) { mv[a] = mv[b] = 1; bad = true; }
    if (bad) { for (let r = 0; r < 6; r++) { const m2 = mv.slice(); for (const [a, b] of E) if (mv[a] || mv[b]) m2[a] = m2[b] = 1; mv = m2; } const act = E.filter(([a, b]) => mv[a] || mv[b]);
      for (let it = 0; it < 160; it++) for (const [a, b, L] of act) { const A3 = a * 3, B3 = b * 3, x = Q[B3] - Q[A3], y = Q[B3 + 1] - Q[A3 + 1], z = Q[B3 + 2] - Q[A3 + 2], l = Math.hypot(x, y, z) || 1e-6, f = (l - L) / l / (mv[a] + mv[b]) * (l < L ? 0.35 : 1); if (mv[a]) { Q[A3] += x * f; Q[A3 + 1] += y * f; Q[A3 + 2] += z * f; } if (mv[b]) { Q[B3] -= x * f; Q[B3 + 1] -= y * f; Q[B3 + 2] -= z * f; } } }
    return { Q, N: M, off };
  }
}
// 0 -> 1 with a springy overshoot
export const slap = x => x <= 0 ? 0 : 1 - Math.exp(-15 * x) * (Math.cos(25 * x) + 0.6 * Math.sin(25 * x));
