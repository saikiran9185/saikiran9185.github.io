/* Lota Spray in 3D. The scrolling itself is in scroll3d.js. The model is the one that was 3D printed: a mesh per part, 1 unit = 100 mm.
   Five parts: the bottle alone and large between the two words of its title, the neck, a ride down the body, the spray, then the head bursting open with a label on every piece.
   On the ride a ring goes down the bottle and reads its real width at every height, while the bottle moves up. Then it leaves at the top, the page turns black, and the bottle comes back in from the left for the spray.
   The words stand beside the bottle, so it moves from the middle to the right, to the left and to the right again.
   Nothing waits here: the picture follows the scroll all the way (`free`). Only the mist runs by itself, once, when the spray comes into view. */
import {
  Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, BufferGeometry, BufferAttribute, Box3, Vector3, GLTFLoader,
} from './vendor/three.bundle.js';
import { shinyGold } from './gold.js?v=1231m';
import { run, clamp, ease, span, mix, move, part01, over, softDisc } from './scroll3d.js?v=1231m';

const NECK = 1.05, RIDE = 1.35, FOOT = 2.95, SWAP = 3.05, PRESS = 3.95, BURST = 4.4, DONE = 5.5, MIST = 1700;      // where things happen on the scroll; how long the mist takes (ms)
const plan = {
  free: true, full: true, beside: true,
  rest: [0, RIDE, FOOT, PRESS + .2, DONE + .3],
  edge: [.55, (RIDE + FOOT) / 2, PRESS - .06, BURST],
  cuts: [[.5, NECK - .1], [RIDE + .5, RIDE + .9], [SWAP, PRESS], [BURST - .05, BURST + .3]],
  swap: [SWAP, PRESS],            // here the bottle leaves at the top and comes back in from the left
  bounce: '#b3a084', ground: .14, light: [1.12, 1.15], build,
};
export const start = (el, cfg, reduced, root) => run(el, cfg, reduced, root, plan);

// A shape turned around the middle, from [radius, height] points. The points are joined by a smooth line.
function lathe(points, round = 96, fine = 6) {
  const line = [];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < fine; k++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]], t = k / fine;
    line.push([0, 1].map((n) => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)));
  }
  line.push(points[points.length - 1]);
  const pos = [], idx = [], n = line.length;
  for (let j = 0; j < round; j++) for (const [r, y] of line) { const a = j / round * Math.PI * 2; pos.push(Math.max(0, r) * Math.cos(a), y, -Math.max(0, r) * Math.sin(a)); }
  for (let j = 0; j < round; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = ((j + 1) % round) * n + i; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Matte plastic: a fine even grain, about as big as the grain of a moulded bottle. It fades out when a grain gets smaller than a pixel.
function grain(m, much) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position * 190.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGrain;
      vec3 bit(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453) - .5; }
      vec3 bits(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(bit(i), bit(i + vec3(1, 0, 0)), f.x), mix(bit(i + vec3(0, 1, 0)), bit(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(bit(i + vec3(0, 0, 1)), bit(i + vec3(1, 0, 1)), f.x), mix(bit(i + vec3(0, 1, 1)), bit(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + bits(vGrain) * ${much.toFixed(3)} * (1. - smoothstep(.3, .95, length(fwidth(vGrain)))));`);
  };
  return m;
}
// The page colours: the grey from site.json (`tone.tile`), then black from the spray on, so the mist and the white parts can be seen.
const INK = [11, 11, 12];

async function build({ cfg, scene, renderer, wake }) {
  const paper = [1, 3, 5].map((i) => parseInt(cfg.tone.tile.slice(i, i + 2), 16)), sky = (k) => `rgb(${paper.map((v, i) => Math.round(mix(v, INK[i], k))).join(' ')})`;
  const S = 2.86;                 // the bottle stands about as tall in the studio as the Salt & Pepper pack
  const gltf = await new GLTFLoader().loadAsync(cfg.model), own = {}, box = {};
  gltf.scene.updateMatrixWorld(true);
  const all = new Group(), white = grain(new MeshStandardMaterial({ color: '#f7f6f4', roughness: .6 }), .03), gold = shinyGold(renderer);
  gltf.scene.traverse((o) => { if (o.isMesh) own[o.name] = o; });
  for (const [id, m] of Object.entries(own)) { m.material = id === 'shell' || id === 'button' ? gold : white; m.castShadow = true; m.receiveShadow = id !== 'bottle'; box[id] = new Box3().setFromObject(m); all.add(m); }
  const base = -box.bottle.min.y, Y = (y) => (y + base) * S;           // model height → studio height, with the bottle standing on the floor
  all.scale.setScalar(S); all.position.y = base * S; scene.add(all);

  const under = softDisc('#2b2620', (r) => .42 * (1 - r) ** 2); under.scale.setScalar(3.1); under.rotation.x = -Math.PI / 2; under.position.y = .001; scene.add(under);      // the soft shadow under the bottle

  // Two rings on the neck: how wide it is, and how wide the bottle of today is.
  const GRIP = -.275, SOLE = -1.5;      // where the ring starts and ends (model height)
  const ring = (mm) => { const r = mm / 200, m = new Mesh(lathe([[r + .004, -.006], [r + .012, -.006], [r + .012, .006], [r + .004, .006], [r + .004, -.006]], 128, 1), new MeshBasicMaterial({ color: '#121315', transparent: true })); m.position.y = GRIP; all.add(m); return m; };
  const rings = cfg.marks.map((x) => ring(x.mm)), neckY = Y(GRIP), [mine, today] = rings, R0 = cfg.marks[0].mm / 200;
  // The first ring fits the bottle at every height: move each of its points in or out, so the line stays as thin as it was.
  const at0 = mine.geometry.attributes.position, start0 = at0.array.slice();
  const fitRing = (r) => { for (let i = 0; i < start0.length; i += 3) { const x = start0[i], z = start0[i + 2], q = Math.hypot(x, z), k = (q + r - R0) / q; at0.array[i] = x * k; at0.array[i + 2] = z * k; } at0.needsUpdate = true; };
  // How wide the bottle is at a height: the outermost points of the model itself.
  const wall = (() => {
    const p = own.bottle.geometry.attributes.position, n = 90, lo = box.bottle.min.y, hi = box.bottle.max.y, best = [], w = new Vector3();
    for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i).applyMatrix4(own.bottle.matrix); const r = Math.hypot(w.x, w.z), b = Math.min(n - 1, Math.floor((w.y - lo) / (hi - lo) * n)); if (!best[b] || r > best[b][1]) best[b] = [w.y, r]; }
    const line = best.filter(Boolean).sort((a, b) => a[0] - b[0]);
    return line.filter(([y, r], i) => { const a = line[i - 1], b = line[i + 1]; return !a || !b || r > mix(a[1], b[1], (y - a[0]) / (b[0] - a[0])) - .006; });      // a point of the inside wall does not count
  })();
  const wide = (y) => { const i = Math.max(1, wall.findIndex((x) => x[0] >= y)), a = wall[i - 1], b = wall[i]; return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]))); };

  // The pieces of the head from top to bottom, and how high each one stands when all of them are out, with the same gap between them.
  const order = cfg.parts.map((p) => p.id).filter((id) => id !== 'bottle'), GAP = .12, lift = {};
  for (let i = order.length - 1, y = 0; i >= 0; i--) { const b = box[order[i]]; lift[order[i]] = y + GAP - b.min.y; y += GAP + b.max.y - b.min.y; }
  // The burst: every piece moves at the same time, the top ones a little ahead, so they never touch.
  const LEAD = .05, gone = (i, e) => ease(clamp((e - i * LEAD) / (1 - (order.length - 1) * LEAD)));

  // The mist: soft white dots that fly out of the nozzle, spread and fade.
  const chance = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
  const mist = Array.from({ length: 110 }, (_, i) => {
    const m = softDisc('#ffffff', (r) => (1 - r * r) ** 2, 14, 5); m.visible = false; scene.add(m);
    return { m, wait: chance(i, 1) * .34, up: (chance(i, 2) + chance(i, 6) - 1) * .36, out: (chance(i, 3) - .5) * .5, far: .5 + chance(i, 4) * 1.7, big: .03 + chance(i, 5) ** 3 * .22 };
  });

  let puff = null;
  return {
    sky,
    enter(p) { if (p === 3) { puff = move(0, 1, MIST, 260); wake(); } },
    step: () => 0,
    moving: () => !!puff,
    hurry() { if (puff) puff.t0 = -1e6; },
    frame(t, turn, narrow) {
      const alone = span(t, .45, NECK), neck = alone * (1 - span(t, SWAP, PRESS));      // between SWAP and PRESS scroll3d.js draws both ends of the change at once
      const spray = span(t, SWAP, PRESS) * (1 - span(t, BURST - .05, BURST + .35));
      const head = span(t, BURST - .05, BURST + .45), e = clamp((t - BURST) / (DONE - BURST));

      const p = puff ? part01(puff) : 0, down = puff ? span(p, 0, .1) * (1 - span(p, .32, .5)) : 0;      // the button goes down 2.5 mm and springs back
      order.forEach((id, i) => { own[id].position.y = lift[id] * gone(i, e) - (id === 'button' || id === 'stem' ? .025 * down : 0); });
      own.shell.rotation.y = gone(1, e) * Math.PI * 2;                                                   // the cap twists off
      own.ring.rotation.y = -gone(2, e) * .7;
      const top = Y(box.button.max.y + own.button.position.y);

      const face = .5 + alone * Math.PI * 2 + (Math.PI - .5) * spray + turn;      // one full turn while the title leaves; for the spray the nozzle looks left, away from the words
      all.rotation.y = face;
      // The ride: the ring goes down the body, the camera goes with it and stops when the foot of the bottle is in view.
      const u = clamp((t - RIDE) / (FOOT - RIDE)), run1 = (x) => mix(x, ease(x), .5), ry = mix(GRIP, SOLE, run1(u)), down1 = run1(clamp(u / .84)), away = span(u, 0, .14);
      const r = Math.max(R0, wide(ry)), show = span(t, NECK - .15, NECK + .1) * (1 - span(t, FOOT + .01, SWAP - .01));
      fitRing(mix(R0, r, span(u, 0, .03))); mine.position.y = ry; mine.material.opacity = show; mine.visible = show > .01;
      today.material.opacity = show * (1 - away); today.visible = today.material.opacity > .01;
      const said = [...(cfg.marks[0].along || [])].reverse().find((x) => u >= x.from) || cfg.marks[0], edge = (r + .012) * S, clear = mix(Math.max(r, cfg.marks[1].mm / 200) + .012, r + .012, away) * S + .17;

      if (puff && over(puff)) puff = null;
      const c = Math.cos(face), s = Math.sin(face), nose = Y(.165 - .025 * down);
      for (const d of mist) {
        const q = puff ? clamp((p - .06 - d.wait * .6) / .7) : 0; d.m.visible = q > 0 && q < 1;
        if (!d.m.visible) continue;
        const far = .19 * S + d.far * (1 - (1 - q) ** 3), side = d.out * far;
        d.m.position.set(c * far + s * side, nose + d.up * far * .8 + .12 * far - .25 * q * q, -s * far + c * side);
        d.m.scale.setScalar(d.big * (.7 + 1.6 * q)); d.m.material.opacity = spray * (d.big > .12 ? .4 : .85) * Math.min(1, q * 8) * (1 - q) ** 1.2;
      }

      // Where the camera looks: h and w = the studio space to show, y = the height in the middle.
      let hi = narrow ? 6.8 : 5.95, wi = 2.6, look = narrow ? Y(-.86) : Y(-.75), tilt = .16;
      const to = (h, w, y, a, m) => { hi = mix(hi, h, m); wi = mix(wi, w, m); look = mix(look, y, m); tilt = mix(tilt, a, m); };
      const low = Y(-.34), tall = top - low;
      const grip = Y(-.33), foot = narrow ? Y(-.76) : Y(-1.16), eye = mix(grip, foot, down1);
      to(narrow ? 3.8 : 3.3, narrow ? 4.2 : 6.4, eye, .2, neck);
      to(narrow ? 2.7 : 3, narrow ? 3 : 5.4, Y(-.1), .2, spray);
      to(Math.max(2.7, tall * 1.06), narrow ? 2.4 : 3.2, low + tall / 2, .2, head);
      const out = top + .16 - (look + hi / 2); if (head > 0 && out > 0) { hi += out; look += out / 2; }      // the top piece never leaves the picture

      const night = t > SWAP ? 1 : 0, gap = narrow ? 0 : 1;
      const at = [1 - span(t, .3, .65), span(t, NECK - .3, NECK) * (1 - (gap ? span(down1, .3, .5) : span(u, .3, .42))), (gap ? span(down1, .3, .55) : span(u, .44, .56)) * (t > SWAP ? 0 : 1), (t > SWAP ? 1 : 0) * (1 - span(t, BURST - .1, BURST + .06)), span(t, BURST + .42, BURST + .65)];
      const mid = (id) => Y((box[id].min.y + box[id].max.y) / 2 + own[id].position.y);
      return {
        at, lift: [0, gap * (grip - eye), gap * (foot - eye), 0, 0],      // on the ride the words go up with the bottle, each at its own height
        hi, wi, look, tilt, open: 1 - alone, wide: 1, talk: 0, sky: sky(night), night: night > .5,
        push: narrow ? .27 * head - .14 * spray : .17 * spray - .2 * neck - .08 * head,      // plus = the bottle stands more to the left
        tags: [
          // Every piece carries its own name: a dot on the piece, a line, then what it is for.
          ...cfg.parts.map((x) => { const i = order.indexOf(x.id); return [.37 * S, i < 0 ? Y(-.2) : mid(x.id), i < 0 ? span(e, .7, .9) : span(gone(i, e), .4, .75), (i < 0 ? .19 : box[x.id].max.x * (x.id === 'stem' || x.id === 'insert' ? .28 : .88)) * S]; }),
          [clear, Y(ry), show, edge, [`${Math.round(r * 200)} mm`, said.sub]],
          [-(cfg.marks[1].mm / 200 + .012) * S - .11, neckY, today.material.opacity, -(cfg.marks[1].mm / 200 + .012) * S],
        ],
      };
    },
  };
}
