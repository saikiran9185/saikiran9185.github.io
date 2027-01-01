// What every Synesthesia T-shirt on the site is made of: the cotton with its print, the role on the back, the wooden hanger and its hook.
import * as THREE from 'three';
import d from './list.json';
import roles from './roles.json';
export { roles };
export const SC = 7.8, HOOK = 0.109;   // scale, height of the hook (metres)
function topY(x) { const X = [0, .02, .05, .08, .12, .16, .195, .215], Y = [.040, .037, .023, .007, -.010, -.027, -.0435, -.060]; x = Math.abs(x) * .215 / d.HW; for (let i = 0; i < 7; i++) if (x <= X[i + 1]) return Y[i] + (x - X[i]) / (X[i + 1] - X[i]) * (Y[i + 1] - Y[i]); return Y[7]; }
// small moves of the cloth, worked out on the graphics card: pressed flat between its neighbours, twisting late, swinging at the hem
const move = v => v.replace('#include <common>', '#include <common>\nuniform float uFlat,uTwist,uSwing; float low_(){ return clamp((-position.y-.9)/5.9,0.,1.); }')
  .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float k=1.-uFlat*.5, l=low_(), a=uTwist*l*l, c=cos(a), s=sin(a); objectNormal.z/=k; objectNormal=normalize(objectNormal); objectNormal.xz=vec2(c*objectNormal.x+s*objectNormal.z,c*objectNormal.z-s*objectNormal.x); }')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float k=1.-uFlat*.5, l=low_(), a=uTwist*l*l, c=cos(a), s=sin(a); transformed.z*=k; transformed.xz=vec2(c*transformed.x+s*transformed.z,c*transformed.z-s*transformed.x); transformed.x+=uSwing*l*l; }');
export function makeCloth(env, base) {
  const waits = [], tex = (src, srgb, rep) => { const im = new Image(), t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; waits.push(new Promise(ok => { im.onload = () => { t.needsUpdate = true; ok(); }; })); im.src = base + src; return t; };
  const shared = { uPrint: { value: tex('print.webp', true) }, uKnit: { value: tex('knit.jpg', false, true) }, uRoles: { value: tex('roles.webp', true) }, uBox: { value: new THREE.Vector4(...roles.box) }, uGrid: { value: new THREE.Vector2(...roles.grid) } }, seams = tex('seams.webp');
  const fresh = () => ({ ...shared, uInk: { value: 0 }, uLum: { value: 0 }, uCell: { value: new THREE.Vector2() }, uName: { value: null }, uNBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uFlat: { value: 0 }, uTwist: { value: 0 }, uSwing: { value: 0 }, uShade: { value: 1 } }), uni = fresh();
  const role = (u, name) => { const i = roles.list.findIndex(r => r.name === name); u.uCell.value.set(i % roles.grid[0], Math.floor(i / roles.grid[0])); u.uNBox.value.set(...roles.list[i].at); };
  const material = (tint, on, uni, two) => { const c = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.93, metalness: 0, normalMap: seams, normalScale: new THREE.Vector2(1, -1), envMap: env, envMapIntensity: 0.05, side: THREE.DoubleSide }); if (two) c.defines.TWO = 1;
    c.onBeforeCompile = s => { Object.assign(s.uniforms, uni, { uOn: { value: on } });
      s.vertexShader = move(s.vertexShader).replace('#include <common>', '#include <common>\n#ifdef TWO\nattribute vec2 ao; varying vec2 vAo2;\n#else\nattribute float ao; varying float vAo;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef TWO\nvAo2=ao;\n#else\nvAo=ao;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPrint,uKnit,uRoles,uName; uniform vec4 uBox,uNBox; uniform vec2 uCell,uGrid; uniform float uInk,uOn,uLum,uShade;\n#ifdef TWO\nvarying vec2 vAo2;\n#else\nvarying float vAo;\n#endif')
        .replace('#include <map_fragment>', `#include <map_fragment>
          
          #ifdef TWO
          float vAo=gl_FrontFacing?vAo2.x:vAo2.y; float on_=gl_FrontFacing?uOn:0.;
          #else
          float on_=uOn;
          #endif
          vec3 kn=texture2D(uKnit,vNormalMapUv*vec2(30.,13.15)).xyz; float pa=0.;
          vec2 rq=(vNormalMapUv-uBox.xy)/uBox.zw; vec4 ro=texture2D(uRoles,(clamp(rq,.002,.998)+uCell)/uGrid); // the role on the back
          vec2 nq=(vNormalMapUv-uNBox.xy)/uNBox.zw; vec4 nm=texture2D(uName,clamp(nq,0.,1.)); if(nq.x<0.||nq.x>1.||nq.y<0.||nq.y>1.) nm=vec4(0.); nm.rgb=pow(nm.rgb/max(nm.a,.004),vec3(2.2)); // the name under it
          diffuseColor.rgb*=1.+(kn.z-.5)*mix(.9,.22,uLum);
          if(on_>.5){ vec4 pr=texture2D(uPrint,vNormalMapUv); if(rq.x>0.&&rq.x<1.&&rq.y>0.&&rq.y<1.&&ro.a>pr.a) pr=ro; float na=nm.a+pr.a*(1.-nm.a); pr=vec4((nm.rgb*nm.a+pr.rgb*pr.a*(1.-nm.a))/max(na,.004),na); float wh=smoothstep(.62,.85,min(pr.r,min(pr.g,pr.b))); pr.rgb=mix(pr.rgb,vec3(.0168,.0137,.0144),wh*uInk); pa=pr.a; diffuseColor.rgb=mix(diffuseColor.rgb,pr.rgb*(1.+(kn.z-.5)*.22),pa); }`)
        .replace('#include <normal_fragment_maps>', `vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; mapN.xy=mapN.xy*1.15+(kn.xy*2.-1.)*mix(.42,.2,pa); mapN.xy*=normalScale; normal=normalize(tbn*mapN);`)
        .replace('#include <aomap_fragment>', `float open_=vAo*vAo; vec3 vw_=normalize(vViewPosition);
          reflectedLight.indirectDiffuse*=mix(.36,.66,uLum)*mix(.05,1.,open_); reflectedLight.directDiffuse*=mix(.50,.62,uLum)*mix(.30,1.,vAo); reflectedLight.directSpecular*=vAo*.35; reflectedLight.indirectSpecular*=open_;
          float rk=max(0.,dot(normal,normalize(vec3(-.90,.24,.36))));
          #ifdef TWO
          rk=max(rk,.85*max(0.,dot(normal,normalize(vec3(.90,.24,.36))))); // on the rack, half of the shirts face the other way
          #endif
          rk*=open_;
          reflectedLight.directDiffuse+=diffuseColor.rgb*rk*mix(mix(2.05,.46,uLum),mix(1.15,.46,uLum),pa);
          float fz=pow(1.-clamp(dot(normal,vw_),0.,1.),2.5); // cotton fuzz: a dark tee is never flat black
          reflectedLight.directDiffuse+=(diffuseColor.rgb*.5+.020)*(1.-pa)*(1.-uLum)*(rk*1.05+fz*.30*open_);
          reflectedLight.directDiffuse*=uShade; reflectedLight.indirectDiffuse*=uShade;`); };
    return c; };
  const depth = uni => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uFlat: uni.uFlat, uTwist: uni.uTwist, uSwing: uni.uSwing }); s.vertexShader = move(s.vertexShader); }; return m; };
  const colour = (mats, uni, c) => { for (const m of mats) m.color.set(c); const q = mats[0].color, L = q.r * .21 + q.g * .72 + q.b * .07; uni.uInk.value = THREE.MathUtils.smoothstep(L, .25, .6); uni.uLum.value = Math.min(1, Math.sqrt(L) * 1.05); };
  function hanger(light) {   // `light` for the rack, where eleven of them hang
  const wp = [], wu = [], wi = [], NX = light ? 40 : 72, NR = light ? 14 : 24, sg = Math.sign;
  for (let i = 0; i <= NX; i++) { const t = i / NX * 2 - 1, x = d.HW * Math.sin(t * Math.PI / 2 * .97) / Math.sin(Math.PI / 2 * .97), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 26))), hh = (.046 - .021 * Math.pow(Math.abs(x) / d.HW, .7)) / 2, zc = .020 * (x / d.HW) ** 2 - .006, top = topY(x) - .0008;
    for (let r = 0; r <= NR; r++) { const a = r / NR * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = .62; wp.push(x * SC, (top - hh + hh * e * sg(s) * Math.abs(s) ** k - HOOK) * SC, (zc + .0074 * e * sg(c) * Math.abs(c) ** k) * SC); wu.push((x / d.HW + 1) / 2 * 1.6, r / NR); } }
  for (let i = 0; i < NX; i++) for (let r = 0; r < NR; r++) { const a = i * (NR + 1) + r, b = a + NR + 1; wi.push(a, b, a + 1, b, b + 1, a + 1); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
  const nrm = wg.attributes.normal, vA = new THREE.Vector3(), vB = new THREE.Vector3(); for (let i = 0; i <= NX; i++) { const a = i * (NR + 1), b = a + NR; vA.fromBufferAttribute(nrm, a).add(vB.fromBufferAttribute(nrm, b)).normalize(); nrm.setXYZ(a, vA.x, vA.y, vA.z); nrm.setXYZ(b, vA.x, vA.y, vA.z); }
  const wt = tex('wood.webp', true, true); wt.wrapS = THREE.MirroredRepeatWrapping; const wood = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: wt, roughness: .48, envMap: env, envMapIntensity: .35, side: THREE.DoubleSide })); wood.castShadow = wood.receiveShadow = true;
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b8e95, metalness: 1, roughness: .34, envMap: env, envMapIntensity: .75 }), pts = [[0, .030], [0, .036], [0, .042], [.004, .049], [.0125, .0555]]; for (let a = -45; a <= 212; a += 12) pts.push([.0272 * Math.cos(a * Math.PI / 180), .0818 + .0272 * Math.sin(a * Math.PI / 180)]);
  const hook = new THREE.Group(), curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x * SC, (y - HOOK) * SC, -.006 * SC))), tube = new THREE.Mesh(new THREE.TubeGeometry(curve, light ? 54 : 140, .0017 * SC, light ? 7 : 14), steel), tip = new THREE.Mesh(new THREE.SphereGeometry(.0027 * SC, light ? 8 : 20, light ? 6 : 14), steel); tip.position.copy(curve.getPoint(1)); hook.add(tube, tip); hook.children.forEach(o => { o.castShadow = !light; o.receiveShadow = true; });
    return { wood, hook, steel };
  }
  return { uni, fresh, waits, role, material, depth, colour, hanger, tex };
}
