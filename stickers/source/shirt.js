// The T-shirt: real simulated cloth hanging on a wooden hanger, with the Synesthesia print.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Pattern } from './core.js';
import { makeCloth, SC, HOOK } from './cloth.js';
import d, { shape } from './files.js';
export const YO = 0.33 * SC;   // lift so everything sits in the middle
const BA = (a, n) => new THREE.BufferAttribute(a, n);
export function decode() {
  const { pos: q, nor: n8, uv: u16 } = shape;
  const pos = Float32Array.from(q, (v, i) => (v / 32000 - (i % 3 === 1 ? HOOK : 0)) * SC), nor = Float32Array.from(n8, v => v / 127), uv = Float32Array.from(u16, v => v / 65535);
  return { pos, nor, uv, ao: shape.ao, idx: shape.idx, weld: shape.weld };
}
export function makeShirt(env, tint) {
  const m = decode(), g = new THREE.BufferGeometry(); g.setAttribute('position', BA(m.pos, 3)); g.setAttribute('normal', BA(m.nor, 3)); g.setAttribute('uv', BA(m.uv, 2)); const aoOut = new Uint8Array(m.ao.length / 2), aoIn = new Uint8Array(aoOut.length); for (let i = 0; i < aoOut.length; i++) { aoOut[i] = m.ao[2 * i]; aoIn[i] = m.ao[2 * i + 1]; }
  g.setAttribute('ao', new THREE.BufferAttribute(aoOut, 1, true)); g.setIndex(BA(m.idx, 1));
  // what the pointer and the stickers need; made when it is first asked for. The tree sorts the triangles, so it always comes before the pattern
  let bvh = null, pattern = null; const cloth = { get bvh() { return bvh ??= new MeshBVH(g); }, get pattern() { if (!pattern) { cloth.bvh; pattern = new Pattern(cloth, m.weld, 1.72 * SC, 0.754 * SC); } return pattern; }, index: g.index.array, pos: m.pos, nor: m.nor, uv: m.uv };
  // inside of the cloth, plus the cut edge at the hems and collar, so it has a real thickness
  const TH = 0.0017 * SC, N = aoOut.length, ix = g.index.array, seen = new Map();
  for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.weld[ix[t + k]], b = m.weld[ix[t + (k + 1) % 3]], K = a < b ? a * 65536 + b : b * 65536 + a, s = seen.get(K); if (s) s[2]++; else seen.set(K, [ix[t + k], ix[t + (k + 1) % 3], 1]); }
  const rim = [...seen.values()].filter(e => e[2] === 1), ip = [], inn = [], iu = [], ia = [], ii = []; const P = (i, s) => [0, 1, 2].map(k => m.pos[3 * i + k] - s * TH * m.nor[3 * i + k]);
  for (let i = 0; i < N; i++) { ip.push(...P(i, 1)); inn.push(-m.nor[3 * i], -m.nor[3 * i + 1], -m.nor[3 * i + 2]); iu.push(m.uv[2 * i], m.uv[2 * i + 1]); ia.push(aoIn[i]); }
  for (let t = 0; t < ix.length; t += 3) ii.push(ix[t], ix[t + 2], ix[t + 1]);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (const [a, b] of rim) { A.fromArray(m.pos, 3 * a); B.fromArray(m.pos, 3 * b).sub(A); C.fromArray(m.nor, 3 * a); B.cross(C).normalize(); const s = ip.length / 3; for (const [v, k] of [[a, 0], [b, 0], [b, 1], [a, 1]]) { ip.push(...P(v, k)); inn.push(B.x, B.y, B.z); iu.push(m.uv[2 * v], m.uv[2 * v + 1]); ia.push(aoOut[v] * .85); } ii.push(s, s + 2, s + 1, s, s + 3, s + 2); }
  const gi = new THREE.BufferGeometry(); gi.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); gi.setAttribute('normal', new THREE.Float32BufferAttribute(inn, 3)); gi.setAttribute('uv', new THREE.Float32BufferAttribute(iu, 2)); gi.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(ia), 1, true)); gi.setIndex(ii);

  const C0 = makeCloth(env, ''), { uni, waits } = C0; const mat = on => C0.material(tint, on, uni);
  const out = mat(1), ins = mat(0), body = new THREE.Mesh(g, out), inside = new THREE.Mesh(gi, ins); out.side = ins.side = THREE.FrontSide; for (const b of [body, inside]) b.castShadow = b.receiveShadow = true;

  // wooden hanger (turns with the shirt), steel hook and its peg on the rail (do not turn)
  const { wood, hook, steel } = C0.hanger();
  const peg = new THREE.Group(), rod = new THREE.Mesh(new THREE.CylinderGeometry(.0036 * SC, .0036 * SC, 1, 24), steel), cap = new THREE.Mesh(new THREE.CylinderGeometry(.0056 * SC, .0060 * SC, .003 * SC, 32), steel); rod.rotation.x = cap.rotation.x = Math.PI / 2; rod.castShadow = cap.castShadow = true; peg.add(rod, cap);
  const shirt = new THREE.Group(); shirt.add(body, inside, wood); const carry = new THREE.Group(); carry.add(shirt, hook, peg); carry.position.y = HOOK * SC + YO;
  { const y = -(.0017 + .0036) * SC, f = .006 * SC; rod.scale.y = .02 * SC; rod.position.set(0, y, f - .01 * SC); cap.position.set(0, y, f); }
  const all = [{ carry, turn: shirt, hook, uni, mats: [out, ins] }], setColour = c => all.forEach(s => C0.colour(s.mats, s.uni, c));
  // the shirts beside it: the same cloth, with a print of their own
  const twin = () => { const u = C0.fresh(), mats = [C0.material(tint, 1, u), C0.material(tint, 0, u)], t = new THREE.Group(), c = new THREE.Group(), h = hook.clone(); mats.forEach(m => { m.side = THREE.FrontSide; }); [g, gi].forEach((q, i) => { const b = new THREE.Mesh(q, mats[i]); b.castShadow = !i; b.receiveShadow = true; t.add(b); }); t.add(wood.clone()); c.add(t, h, peg.clone()); c.position.y = carry.position.y; const s = { carry: c, turn: t, hook: h, uni: u, mats }; all.push(s); return s; };
  // the rail they slide along: z(x) is how far back it runs
  const rail = (z, far) => { const P = []; for (let i = 0; i <= 48; i++) { const x = (i / 24 - 1) * far; P.push(new THREE.Vector3(x, -(.0017 + .0036) * SC, z(x) - .016 * SC)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 160, .0042 * SC, 14), steel); m.position.y = carry.position.y; m.castShadow = m.receiveShadow = true; return m; };
  return { main: all[0], shirt, cloth, setColour, role: C0.role, twin, rail, ready: Promise.all(waits) };
}
