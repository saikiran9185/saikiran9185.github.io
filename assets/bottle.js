/* Lota Spray in 3D. The scrolling itself is in scroll3d.js. The model is the one that was 3D printed: a mesh per part, 1 unit = 100 mm.
   Five parts: the bottle beside a brass lota, the neck, the spray, the head opening piece by piece, then everything apart.
   Scrolling on the picture presses the button, and later takes out one piece at a time. */
import {
  Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BufferGeometry, BufferAttribute, Box3, DoubleSide, GLTFLoader,
} from './vendor/three.bundle.js';
import { run, clamp, ease, span, mix, move, part01, value, over, softDisc } from './scroll3d.js?v=1228d';

const NECK = 1.05, PRESS = NECK + .9, OPEN = PRESS + .9, ALL = OPEN + .85;
const SPRAY = 1000, TAKE = 800, MIST = 1700, PRESSES = 3;      // how long one press, one piece and the mist take (ms)
const plan = {
  rest: [0, NECK + .3, PRESS + .4, OPEN + .4, ALL + 1],
  edge: [.55, PRESS - .1, OPEN - .1, ALL - .1],
  cuts: [[.5, NECK - .1], [PRESS - .1, PRESS + .1], [OPEN - .1, OPEN + .1], [ALL - .05, ALL + .3]],
  bounce: '#d69a45', ground: .2, build,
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
// The lota: up the outside, over the lip and down the inside.
const LOTA = [[0, 0], [.17, 0], [.2, .012], [.283, .063], [.357, .13], [.438, .23], [.495, .331], [.524, .431], [.522, .532], [.487, .632], [.419, .732], [.392, .8], [.422, .866], [.49, .925], [.53, .962], [.535, .985], [.52, .99], [.47, .945], [.4, .87], [.37, .8], [.395, .735], [.46, .63], [.5, .5], [.46, .3], [.3, .1], [0, .04]];

async function build({ el, cfg, scene, wake }) {
  const label = el.querySelector('.pk-now'), S = 2.86;                 // the bottle stands about as tall in the studio as the Salt & Pepper pack
  const gltf = await new GLTFLoader().loadAsync(cfg.model), own = {}, box = {};
  gltf.scene.updateMatrixWorld(true);
  const all = new Group(), white = new MeshPhysicalMaterial({ color: '#f7f6f3', roughness: .4, clearcoat: .3, clearcoatRoughness: .35 });
  gltf.scene.traverse((o) => { if (o.isMesh) own[o.name] = o; });
  for (const [id, m] of Object.entries(own)) { m.material = white; m.castShadow = m.receiveShadow = true; box[id] = new Box3().setFromObject(m); all.add(m); }
  const base = -box.bottle.min.y, Y = (y) => (y + base) * S;           // model height → studio height, with the bottle standing on the floor
  all.scale.setScalar(S); all.position.y = base * S; scene.add(all);

  const shade = (w) => { const m = softDisc('#281400', (r) => .6 * (1 - r) ** 2); m.scale.setScalar(w); m.rotation.x = -Math.PI / 2; m.position.y = .001; scene.add(m); return m; };
  const under = shade(3.1), underLota = shade(2.7);
  const brass = new Mesh(lathe(LOTA), new MeshStandardMaterial({ color: '#c79a56', metalness: 1, roughness: .22, side: DoubleSide }));
  brass.scale.setScalar(2.7); brass.castShadow = brass.receiveShadow = true; scene.add(brass);

  // Two rings on the neck: how wide it is, and how wide the bottle of today is.
  const ink = new MeshBasicMaterial({ color: '#121315', transparent: true });
  const ring = (mm) => { const r = mm / 200, m = new Mesh(lathe([[r + .004, -.006], [r + .012, -.006], [r + .012, .006], [r + .004, .006], [r + .004, -.006]], 128, 1), ink); m.position.y = -.275; all.add(m); return m; };
  const rings = cfg.marks.map((x) => ring(x.mm)), neckY = Y(-.275);

  // The pieces of the head from top to bottom. Layout k = the first k pieces are out and stand above the rest, with the same gap between them.
  const order = cfg.parts.map((p) => p.id).filter((id) => id !== 'bottle'), GAP = .09;
  const layouts = [], tops = [];
  for (let k = 0; k <= order.length; k++) {
    const lift = {}; let y = Math.max(0, ...order.slice(k).map((id) => box[id].max.y));
    for (let i = k - 1; i >= 0; i--) { const b = box[order[i]]; lift[order[i]] = y + GAP - b.min.y; y += GAP + b.max.y - b.min.y; }
    layouts.push(lift); tops.push(y);
  }

  // The mist: soft white dots that fly out of the nozzle, spread and fade.
  const chance = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
  const mist = Array.from({ length: 110 }, (_, i) => {
    const m = softDisc('#ffffff', (r) => (1 - r * r) ** 2, 14, 5); m.visible = false; scene.add(m);
    return { m, wait: chance(i, 1) * .34, up: (chance(i, 2) + chance(i, 6) - 1) * .36, out: (chance(i, 3) - .5) * .5, far: .5 + chance(i, 4) * 1.7, big: .03 + chance(i, 5) ** 3 * .22 };
  });

  let count = 1, out = 0, outNow = 0, taking = null, puff = null, shown = '';
  const press = (wait = 0) => { puff = move(0, 1, MIST, wait); wake(); };
  function take(k, ms = TAKE) { if (k !== out) { out = k; taking = move(outNow, k, ms); wake(); } }

  return {
    enter(p, from) {
      if (p === 2) { count = from > 2 ? PRESSES : 1; if (from < 2) press(700); }
      take(p < 3 ? 0 : p === 4 ? order.length : from > 3 ? order.length : 1, p === 3 && from < 3 ? TAKE + 300 : 1300);
    },
    step(p, dir) {
      if (p === 2 && count + dir >= 1 && count + dir <= PRESSES) { count += dir; press(); return SPRAY; }
      if (p === 3 && out + dir >= 1 && out + dir <= order.length) { take(out + dir); return TAKE; }
      return 0;
    },
    moving: () => !!(taking || puff),
    hurry() { for (const m of [taking, puff]) if (m) m.t0 = -1e6; },
    frame(t, turn, narrow) {
      const alone = span(t, .45, NECK), neck = alone * (1 - span(t, PRESS - .15, PRESS + .2));
      const spray = span(t, PRESS - .15, PRESS + .2) * (1 - span(t, OPEN - .15, OPEN + .2));
      const head = span(t, OPEN - .15, OPEN + .2) * (1 - span(t, ALL - .1, ALL + .35)), apart = span(t, ALL - .1, ALL + .35);

      if (taking) { outNow = value(taking); if (over(taking)) { outNow = out; taking = null; } }
      const p = puff ? part01(puff) : 0, down = puff ? span(p, 0, .1) * (1 - span(p, .32, .5)) : 0;      // the button goes down 2.5 mm and springs back
      const k = Math.min(order.length - 1, Math.floor(outNow)), f = ease(clamp(outNow - k));
      for (const id of order) own[id].position.y = mix(layouts[k][id] || 0, layouts[k + 1][id] || 0, f) - (id === 'button' || id === 'stem' ? .025 * down : 0);
      own.shell.rotation.y = ease(clamp(outNow - 1)) * Math.PI * 2;                                       // the cap twists off
      const top = Y(mix(tops[k], tops[k + 1], f));

      const face = mix(.5, .12, spray) + alone * Math.PI * 2 + turn;                          // one full turn while the lota leaves
      all.rotation.y = face;
      all.position.x = 1.35 * (1 - alone); under.position.x = all.position.x;
      brass.position.x = -1.42 - alone * 9; underLota.position.x = brass.position.x; brass.rotation.y = -alone * 4; brass.visible = underLota.visible = alone < .985;
      const show = span(t, NECK - .15, NECK + .1) * (1 - span(t, PRESS - .3, PRESS - .1));
      ink.opacity = show; rings.forEach((r) => { r.visible = show > .01; });

      if (puff && over(puff)) puff = null;
      const c = Math.cos(face), s = Math.sin(face), nose = Y(.165 - .025 * down);
      for (const d of mist) {
        const q = puff ? clamp((p - .06 - d.wait * .6) / .7) : 0; d.m.visible = q > 0 && q < 1;
        if (!d.m.visible) continue;
        const far = .19 * S + d.far * (1 - (1 - q) ** 3), side = d.out * far;
        d.m.position.set(all.position.x + c * far + s * side, nose + d.up * far * .8 + .12 * far - .25 * q * q, -s * far + c * side);
        d.m.scale.setScalar(d.big * (.7 + 1.6 * q)); d.m.material.opacity = (d.big > .12 ? .4 : .85) * Math.min(1, q * 8) * (1 - q) ** 1.2;
      }

      const now = cfg.parts.find((x) => x.id === order[Math.max(0, out - 1)]);
      if (now.id !== shown) { shown = now.id; label.innerHTML = ''; const b = document.createElement('b'), i = document.createElement('span'); b.textContent = now.label; i.textContent = now.sub; label.append(b, i); }

      // Where the camera looks: h and w = the studio space to show, y = the height in the middle.
      let hi = narrow ? 7.2 : 7.4, wi = narrow ? 6.6 : 7, look = Y(-.63), tilt = .26;
      const to = (h, w, y, a, m) => { hi = mix(hi, h, m); wi = mix(wi, w, m); look = mix(look, y, m); tilt = mix(tilt, a, m); };
      const low = Y(-.3), tall = top - low;
      to(narrow ? 3.7 : 3.5, narrow ? 4.6 : 4.2, Y(-.38), .24, neck);
      to(2.7, narrow ? 3 : 3.2, Y(-.06), .2, spray);
      to(Math.max(2.6, tall * 1.16), 2.6, low + tall / 2, .2, head);
      to(top * 1.1, narrow ? 4.6 : 5.5, top / 2, .16, apart);

      const at = [1 - span(t, .3, .65), span(t, NECK - .3, NECK) * (1 - span(t, PRESS - .25, PRESS - .08)), span(t, PRESS + .02, PRESS + .2) * (1 - span(t, OPEN - .25, OPEN - .08)), span(t, OPEN + .02, OPEN + .2) * (1 - span(t, ALL - .2, ALL - .05)), span(t, ALL + .28, ALL + .55)];
      const lab = span(t, ALL + .45, ALL + .65), mid = (id) => Y((box[id].min.y + box[id].max.y) / 2 + own[id].position.y);
      return {
        at, hi, wi, look, tilt, wide: span(t, ALL - .06, ALL + .32), push: spray * .14 + (narrow ? .2 * apart : 0),
        talk: Math.max(at[2], at[3]), note: t > OPEN - .05 ? ['take it apart', clamp(out, 1, order.length), order.length] : ['press it', count, PRESSES],
        tags: [
          ...cfg.parts.map((x) => (x.id === 'bottle' ? [.24 * S, neckY, lab] : [.24 * S, mid(x.id), lab])),
          ...cfg.marks.map((x) => [(x.side === 'l' ? -1 : 1) * (x.mm / 200 + .012) * S, neckY, show]),
        ],
      };
    },
  };
}
