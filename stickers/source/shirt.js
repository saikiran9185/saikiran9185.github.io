// The T-shirt: real simulated cloth hanging on a wooden hanger, with the Synesthesia print.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Pattern } from './core.js';
import d, { shape } from './files.js';
export const SC = 7.8, HOOK = 0.109, YO = 0.33 * SC;   // scale, height of the hook (metres), lift so everything sits in the middle
const BA = (a, n) => new THREE.BufferAttribute(a, n);
export function decode() {
  const { pos: q, nor: n8, uv: u16 } = shape;
  const pos = Float32Array.from(q, (v, i) => (v / 32000 - (i % 3 === 1 ? HOOK : 0)) * SC), nor = Float32Array.from(n8, v => v / 127), uv = Float32Array.from(u16, v => v / 65535);
  return { pos, nor, uv, ao: shape.ao, idx: shape.idx, weld: shape.weld };
}
function topY(x) { const X = [0, .02, .05, .08, .12, .16, .195, .215], Y = [.040, .037, .023, .007, -.010, -.027, -.0435, -.060]; x = Math.abs(x) * .215 / d.HW; for (let i = 0; i < 7; i++) if (x <= X[i + 1]) return Y[i] + (x - X[i]) / (X[i + 1] - X[i]) * (Y[i + 1] - Y[i]); return Y[7]; }
export function makeShirt(env, tint) {
  const m = decode(), g = new THREE.BufferGeometry(); g.setAttribute('position', BA(m.pos, 3)); g.setAttribute('normal', BA(m.nor, 3)); g.setAttribute('uv', BA(m.uv, 2)); const aoOut = new Uint8Array(m.ao.length / 2), aoIn = new Uint8Array(aoOut.length); for (let i = 0; i < aoOut.length; i++) { aoOut[i] = m.ao[2 * i]; aoIn[i] = m.ao[2 * i + 1]; }
  g.setAttribute('ao', new THREE.BufferAttribute(aoOut, 1, true)); g.setIndex(BA(m.idx, 1));
  const bvh = new MeshBVH(g), cloth = { bvh, index: g.index.array, pos: m.pos, nor: m.nor, uv: m.uv }; cloth.pattern = new Pattern(cloth, m.weld, 1.72 * SC, 0.754 * SC);
  // inside of the cloth, plus the cut edge at the hems and collar, so it has a real thickness
  const TH = 0.0017 * SC, N = aoOut.length, ix = g.index.array, seen = new Map();
  for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.weld[ix[t + k]], b = m.weld[ix[t + (k + 1) % 3]], K = a < b ? a * 65536 + b : b * 65536 + a, s = seen.get(K); if (s) s[2]++; else seen.set(K, [ix[t + k], ix[t + (k + 1) % 3], 1]); }
  const rim = [...seen.values()].filter(e => e[2] === 1), ip = [], inn = [], iu = [], ia = [], ii = []; const P = (i, s) => [0, 1, 2].map(k => m.pos[3 * i + k] - s * TH * m.nor[3 * i + k]);
  for (let i = 0; i < N; i++) { ip.push(...P(i, 1)); inn.push(-m.nor[3 * i], -m.nor[3 * i + 1], -m.nor[3 * i + 2]); iu.push(m.uv[2 * i], m.uv[2 * i + 1]); ia.push(aoIn[i]); }
  for (let t = 0; t < ix.length; t += 3) ii.push(ix[t], ix[t + 2], ix[t + 1]);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (const [a, b] of rim) { A.fromArray(m.pos, 3 * a); B.fromArray(m.pos, 3 * b).sub(A); C.fromArray(m.nor, 3 * a); B.cross(C).normalize(); const s = ip.length / 3; for (const [v, k] of [[a, 0], [b, 0], [b, 1], [a, 1]]) { ip.push(...P(v, k)); inn.push(B.x, B.y, B.z); iu.push(m.uv[2 * v], m.uv[2 * v + 1]); ia.push(aoOut[v] * .85); } ii.push(s, s + 2, s + 1, s, s + 3, s + 2); }
  const gi = new THREE.BufferGeometry(); gi.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); gi.setAttribute('normal', new THREE.Float32BufferAttribute(inn, 3)); gi.setAttribute('uv', new THREE.Float32BufferAttribute(iu, 2)); gi.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(ia), 1, true)); gi.setIndex(ii);

  const waits = [], tex = (src, srgb, rep) => { const im = new Image(), t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; waits.push(new Promise(ok => { im.onload = () => { t.needsUpdate = true; ok(); }; })); im.src = src; return t; };
  const uni = { uPrint: { value: tex('print.webp', true) }, uKnit: { value: tex('knit.jpg', false, true) }, uInk: { value: 0 }, uLum: { value: 0 } }, seams = tex('seams.webp');
  const mat = on => { const c = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.93, metalness: 0, normalMap: seams, normalScale: new THREE.Vector2(1, -1), envMap: env, envMapIntensity: 0.05, side: THREE.DoubleSide });
    c.onBeforeCompile = s => { Object.assign(s.uniforms, uni, { uOn: { value: on } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPrint,uKnit; uniform float uInk,uOn,uLum; varying float vAo;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 kn=texture2D(uKnit,vNormalMapUv*vec2(30.,13.15)).xyz; float pa=0.;
          diffuseColor.rgb*=1.+(kn.z-.5)*mix(.9,.22,uLum);
          if(uOn>.5){ vec4 pr=texture2D(uPrint,vNormalMapUv); float wh=smoothstep(.62,.85,min(pr.r,min(pr.g,pr.b))); pr.rgb=mix(pr.rgb,vec3(.0168,.0137,.0144),wh*uInk); pa=pr.a; diffuseColor.rgb=mix(diffuseColor.rgb,pr.rgb*(1.+(kn.z-.5)*.22),pa); }`)
        .replace('#include <normal_fragment_maps>', `vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; mapN.xy=mapN.xy*1.15+(kn.xy*2.-1.)*mix(.42,.2,pa); mapN.xy*=normalScale; normal=normalize(tbn*mapN);`)
        .replace('#include <aomap_fragment>', `float open_=vAo*vAo; vec3 vw_=normalize(vViewPosition);
          reflectedLight.indirectDiffuse*=mix(.36,.66,uLum)*mix(.05,1.,open_); reflectedLight.directDiffuse*=mix(.50,.62,uLum)*mix(.30,1.,vAo); reflectedLight.directSpecular*=vAo*.35; reflectedLight.indirectSpecular*=open_;
          float rk=max(0.,dot(normal,normalize(vec3(-.90,.24,.36)))); rk*=open_;
          reflectedLight.directDiffuse+=diffuseColor.rgb*rk*mix(mix(2.05,.46,uLum),mix(1.15,.46,uLum),pa);
          float fz=pow(1.-clamp(dot(normal,vw_),0.,1.),2.5); // cotton fuzz: a dark tee is never flat black
          reflectedLight.directDiffuse+=(diffuseColor.rgb*.5+.020)*(1.-pa)*(1.-uLum)*(rk*1.05+fz*.30*open_);`); };
    return c; };
  const out = mat(1), ins = mat(0), body = new THREE.Mesh(g, out), inside = new THREE.Mesh(gi, ins); out.side = ins.side = THREE.FrontSide; for (const b of [body, inside]) b.castShadow = b.receiveShadow = true;

  // wooden hanger (turns with the shirt), steel hook and wall peg (stay still)
  const wp = [], wu = [], wi = [], NX = 72, NR = 24, sg = Math.sign;
  for (let i = 0; i <= NX; i++) { const t = i / NX * 2 - 1, x = d.HW * Math.sin(t * Math.PI / 2 * .97) / Math.sin(Math.PI / 2 * .97), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 26))), hh = (.046 - .021 * Math.pow(Math.abs(x) / d.HW, .7)) / 2, zc = .020 * (x / d.HW) ** 2 - .006, top = topY(x) - .0008;
    for (let r = 0; r <= NR; r++) { const a = r / NR * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = .62; wp.push(x * SC, (top - hh + hh * e * sg(s) * Math.abs(s) ** k - HOOK) * SC, (zc + .0074 * e * sg(c) * Math.abs(c) ** k) * SC); wu.push((x / d.HW + 1) / 2 * 1.6, r / NR); } }
  for (let i = 0; i < NX; i++) for (let r = 0; r < NR; r++) { const a = i * (NR + 1) + r, b = a + NR + 1; wi.push(a, b, a + 1, b, b + 1, a + 1); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
  const nrm = wg.attributes.normal, vA = new THREE.Vector3(), vB = new THREE.Vector3(); for (let i = 0; i <= NX; i++) { const a = i * (NR + 1), b = a + NR; vA.fromBufferAttribute(nrm, a).add(vB.fromBufferAttribute(nrm, b)).normalize(); nrm.setXYZ(a, vA.x, vA.y, vA.z); nrm.setXYZ(b, vA.x, vA.y, vA.z); }
  const wt = tex('wood.webp', true, true); wt.wrapS = THREE.MirroredRepeatWrapping; const wood = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: wt, roughness: .48, envMap: env, envMapIntensity: .35, side: THREE.DoubleSide })); wood.castShadow = wood.receiveShadow = true;
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b8e95, metalness: 1, roughness: .34, envMap: env, envMapIntensity: .75 }), pts = [[0, .030], [0, .036], [0, .042], [.004, .049], [.0125, .0555]]; for (let a = -45; a <= 212; a += 12) pts.push([.0272 * Math.cos(a * Math.PI / 180), .0818 + .0272 * Math.sin(a * Math.PI / 180)]);
  const hook = new THREE.Group(), curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x * SC, (y - HOOK) * SC, -.006 * SC))), tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 140, .0017 * SC, 14), steel), tip = new THREE.Mesh(new THREE.SphereGeometry(.0027 * SC, 20, 14), steel); tip.position.copy(curve.getPoint(1)); hook.add(tube, tip); hook.children.forEach(o => { o.castShadow = o.receiveShadow = true; });
  const peg = new THREE.Group(), rod = new THREE.Mesh(new THREE.CylinderGeometry(.0036 * SC, .0036 * SC, 1, 24), steel), cap = new THREE.Mesh(new THREE.CylinderGeometry(.0056 * SC, .0060 * SC, .003 * SC, 32), steel); rod.rotation.x = cap.rotation.x = Math.PI / 2; rod.castShadow = cap.castShadow = true; peg.add(rod, cap);
  const shirt = new THREE.Group(); shirt.add(body, inside, wood); shirt.position.y = hook.position.y = HOOK * SC + YO;
  const setColour = c => { out.color.set(c); ins.color.set(c); const L = out.color.r * .21 + out.color.g * .72 + out.color.b * .07; uni.uInk.value = L > .6 ? 1 : 0; uni.uLum.value = Math.min(1, Math.sqrt(L) * 1.05); };
  const placePeg = zWall => { const y = HOOK * SC + YO - (.0017 + .0036) * SC, f = .006 * SC; rod.scale.y = .02 * SC; rod.position.set(0, y, f - .01 * SC); cap.position.set(0, y, f); };
  return { shirt, hook, peg, cloth, setColour, placePeg, ready: Promise.all(waits) };
}
