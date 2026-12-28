/* Salt & Pepper in 3D. The scrolling itself is in scroll3d.js.
   One .glb pack (a mesh per part) is shown twice: pack A changes its print through every character, pack B is the other flavour.
   Five parts: hero, all the characters, the comic sides, both packs, then pack A comes apart. */
import { Group, CanvasTexture, TextureLoader, Box3, SRGBColorSpace, GLTFLoader } from './vendor/three.bundle.js?v=7b35949b';
import { run, clamp, span, mix, move, value, over, softDisc } from './scroll3d.js?v=1232e';

const SIX = 1.1, TURN = SIX + .9, BOTH = TURN + .9, APART = BOTH + .75;
const FACE = 800, SIDE = 700;      // how long a new face and a new side take (ms)
const plan = {
  rest: [0, SIX + .3, TURN + .4, BOTH + .45, APART + 1],
  edge: [.55, TURN - .1, BOTH - .1, APART - .05],
  cuts: [[.5, SIX - .1], [TURN - .1, TURN + .1], [BOTH - .1, BOTH + .15], [APART - .05, APART + .3]],
  build,
};
export const start = (el, cfg, reduced, root) => run(el, cfg, reduced, root, plan);

async function build({ el, cfg, scene, renderer, small, wake }) {
  const faces = [...el.querySelectorAll('[data-face]')], label = el.querySelector('.pk-now'), [cx, cy, cw, ch] = cfg.crop;
  // Phones get the prints at half size, to save memory.
  const load = async (src) => {
    let t = await new TextureLoader().loadAsync(src);
    if (small) { const c = document.createElement('canvas'); c.width = t.image.width >> 1; c.height = t.image.height >> 1; c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t = new CanvasTexture(c); }
    t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    t.repeat.set(1 / cw, 1 / ch); t.offset.set(-cx / cw, -cy / ch);      // the picture holds only the used part of the flat print
    return t;
  };
  const maps = [];
  const [gltf, first, other] = await Promise.all([new GLTFLoader().loadAsync(cfg.model), load(cfg.prints[0].src), load(cfg.other.src)]);
  maps[0] = first;

  gltf.scene.updateMatrixWorld(true);
  const lifts = cfg.parts.map((p) => { const o = gltf.scene.getObjectByName(p.id); return { id: p.id, lift: p.lift, y: o.position.y, box: new Box3().setFromObject(o) }; });
  const make = (map) => {
    const g = new Group(), print = [], own = {};
    for (const { id } of lifts) {
      const o = gltf.scene.getObjectByName(id).clone(true); own[id] = o; g.add(o);
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = true;
        m.material = m.material.clone();
        if (m.material.name === 'black') m.material.color.set('#2c2c2c');
        if (m.material.name === 'print') { m.material.color.set('#ffffff'); m.material.map = map; print.push(m.material); }
      });
    }
    const touch = softDisc('#000000', (r) => .5 * (1 - r) ** 2); touch.scale.setScalar(4.2);
    touch.rotation.x = -Math.PI / 2; touch.position.y = .001; g.add(touch); scene.add(g);
    return { g, own, wear(m) { if (m && print[0].map !== m) print.forEach((p) => { p.map = m; }); } };
  };
  const A = make(first), B = make(other);
  const shut = Math.max(...lifts.map((p) => p.box.max.y)), open = Math.max(...lifts.map((p) => p.box.max.y + p.lift));

  let face = 0, worn = 0, shown = -1, side = 0, spin = null, swing = null, spun = 0, sideAt = 0;
  function toFace(k) {
    if (k === face) return;
    const dir = k > face ? 1 : -1; face = k;
    // Picked again before the print has changed: the same turn brings the newer face.
    if (!spin || Math.abs(spin.b - spun) < Math.PI) spin = move(spun, (spin ? spin.b : 0) + dir * Math.PI * 2, FACE);
    wake();
  }
  function toSide(k) { if (k !== side) { side = k; swing = move(sideAt, k, SIDE); wake(); } }
  faces.forEach((b, i) => b.addEventListener('click', () => toFace(i)));

  return {
    enter(p, from) {
      if (p === 0) toFace(0);
      if (p === 2) { if (sideAt >= 3.5) sideAt -= 4; toSide(from > 2 ? 3 : 1); } else if (from === 2) toSide(side >= 2 ? 4 : 0);
    },
    step(p, dir) {
      if (p === 1 && cfg.prints[face + dir]) { toFace(face + dir); return FACE; }
      if (p === 2 && side + dir >= 1 && side + dir <= 3) { toSide(side + dir); return SIDE; }
      return 0;
    },
    moving: () => !!(spin || swing),
    hurry() { for (const m of [spin, swing]) if (m) m.t0 = -1e6; },
    frame(t, turn, narrow) {
      const six = span(t, .7, SIX - .05) * (1 - span(t, TURN - .1, TURN + .1));
      const read4 = span(t, TURN - .1, TURN + .12) * (1 - span(t, BOTH - .1, BOTH + .2));
      const both = span(t, BOTH - .1, BOTH + .25) * (1 - span(t, APART - .15, APART + .15));
      const apart = span(t, APART + .05, APART + .6), away = span(t, .5, 1) * (1 - both);

      // A new character: one full turn, with the print swapped while the front is turned away.
      if (spin) { spun = value(spin); if (Math.abs(spin.b - spun) < Math.PI) worn = face; if (over(spin)) { spin = null; spun = 0; worn = face; } }
      if (swing) { sideAt = value(swing); if (over(swing)) { sideAt = side = swing.b % 4; swing = null; } }
      A.wear(maps[worn] || maps[0]);

      const gap = 1.42;
      A.g.rotation.y = mix(.46, .1, Math.max(six * .55, read4)) + spun - sideAt * Math.PI / 2 + turn;
      B.g.rotation.y = .34 + away * 3.4 + turn;
      A.g.position.x = mix(-gap * (1 - away), 0, apart); B.g.position.x = gap + away * 11;      // the second pack leaves before the first one opens
      A.g.position.z = .35 * (1 - away); B.g.visible = away < .985;
      for (const p of lifts) A.own[p.id].position.y = p.y + p.lift * apart;

      if (face !== shown) {
        shown = face; const p = cfg.prints[face];
        faces.forEach((b, i) => b.setAttribute('aria-pressed', String(i === face)));
        label.innerHTML = ''; const b = document.createElement('b'), i = document.createElement('span'); b.textContent = p.label; i.textContent = p.line; label.append(b, i);
      }

      let hi = narrow ? 7.7 : 8, wi = narrow ? 7 : 7.3, look = shut / 2, tilt = .3;
      const to = (h, w, y, a, m) => { hi = mix(hi, h, m); wi = mix(wi, w, m); look = mix(look, y, m); tilt = mix(tilt, a, m); };
      to(7.3, 4.8, shut / 2, .24, six);
      to(6.6, 4, shut / 2, .09, read4);
      to(open * (narrow ? 1.1 : 1.15), 5.5, open / 2, .2, apart);

      const at = [1 - span(t, .35, .7), span(t, SIX - .3, SIX) * (1 - span(t, TURN - .22, TURN - .05)), span(t, TURN + .02, TURN + .2) * (1 - span(t, BOTH - .25, BOTH - .08)), span(t, BOTH + .1, BOTH + .3) * (1 - span(t, APART - .15, APART)), span(t, APART + .28, APART + .55)];
      const lab = span(t, APART + .45, APART + .65);
      return {
        at, hi, wi, look, tilt, wide: span(t, APART - .06, APART + .32), push: narrow ? .2 * apart : 0, floor: 1 - apart * .4,
        talk: Math.max(at[1], at[2]), note: t > TURN - .05 ? ['turn the pack', clamp(side, 1, 3), 3] : ['change the face', face + 1, cfg.prints.length],
        tags: lifts.map((p, i) => {
          const below = lifts[i + 1], top = p.box.max.y + p.lift, from = Math.max(p.box.min.y + p.lift, below ? below.box.max.y + below.lift : -9);
          return [1.55, (top + Math.min(from, top)) / 2, lab];
        }),
      };
    },
    async more(draw) { for (let i = 1; i < cfg.prints.length && el.isConnected; i++) { maps[i] = await load(cfg.prints[i].src); renderer.initTexture(maps[i]); draw(); } },
  };
}
