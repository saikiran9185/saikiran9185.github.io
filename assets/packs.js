/* The scroll-driven 3D packs at the top of a project page. Used when a project has `show` in content/site.json.
   One .glb pack (a mesh per part) is shown twice: pack A changes its print through every character, pack B is the other flavour.
   Scroll moves through: hero, all the characters, one slow turn, both packs, then pack A comes apart. Dragging sideways turns it. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, MeshBasicMaterial, ShadowMaterial, PlaneGeometry, BoxGeometry, CanvasTexture, TextureLoader,
  Color, Vector3, Box3, PMREMGenerator, DirectionalLight, NeutralToneMapping, SRGBColorSpace, BackSide, PCFSoftShadowMap, GLTFLoader,
} from './vendor/three.bundle.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const span = (t, a, b) => ease(clamp((t - a) / (b - a)));
const mix = (a, b, k) => a + (b - a) * k;

// The timeline, in screens of scrolling.
const EACH = .38, SIX = 1.1, TURN = SIX + 6 * EACH + .1, BOTH = TURN + 1.4, APART = BOTH + .75;
export const LENGTH = APART + 1;

export async function start(el, cfg, reduced, root) {
  if (reduced) { el.classList.add('flat'); return; }              // no moving scene: the words and one picture instead
  const canvas = el.querySelector('canvas'), pin = el.querySelector('.pk-pin'), stage = el.querySelector('.pk-stage');
  const steps = [...el.querySelectorAll('.pk-step')], tags = [...el.querySelectorAll('.pk-tag')];
  const faces = [...el.querySelectorAll('[data-face]')], label = el.querySelector('.pk-now');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  // A small photo studio, like the product shots: soft box left, light from above, a darker side for shape.
  const scene = new Scene(), camera = new PerspectiveCamera(20, 1, 1, 300), room = new Scene();
  const box = (c, k, w, h, d, x, y, z) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); };
  room.add(new Mesh(new BoxGeometry(20, 14, 20), new MeshBasicMaterial({ color: '#b4b4b2', side: BackSide })));
  box('#ffffff', 4.5, .2, 9, 8, 9, 2, 3);
  box('#ffffff', 3, 9, .2, 7, 0, 6.6, 1);
  box('#4a4a4a', 1, .2, 10, 8, -9.4, 0, 0);
  scene.environment = new PMREMGenerator(renderer).fromScene(room, .03).texture;
  scene.environmentIntensity = .82;
  const key = new DirectionalLight('#ffffff', 1.5);
  key.position.set(6, 24, 12); key.target.position.set(0, 2, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 10; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 12, bottom: -10, near: 1, far: 60 });
  scene.add(key, key.target);
  const floor = new Mesh(new PlaneGeometry(80, 80), new ShadowMaterial({ opacity: .1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.01; floor.receiveShadow = true; scene.add(floor);

  // Phones get the prints at half size, to save memory.
  const small = Math.min(innerWidth, screen.width || innerWidth) < 760, [cx, cy, cw, ch] = cfg.crop;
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
  const soft = document.createElement('canvas'); soft.width = soft.height = 128;
  { const g = soft.getContext('2d'), r = g.createRadialGradient(64, 64, 14, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(.5, 'rgba(0,0,0,.16)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const softMap = new CanvasTexture(soft);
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
    const touch = new Mesh(new PlaneGeometry(4.2, 4.2), new MeshBasicMaterial({ map: softMap, transparent: true, depthWrite: false }));
    touch.rotation.x = -Math.PI / 2; touch.position.y = .001; g.add(touch); scene.add(g);
    return { g, own, touch, wear(m) { if (m && print[0].map !== m) print.forEach((p) => { p.map = m; }); } };
  };
  const A = make(first), B = make(other);
  const shut = Math.max(...lifts.map((p) => p.box.max.y)), open = Math.max(...lifts.map((p) => p.box.max.y + p.lift));

  let W = 1, H = 1, P = 1, narrow = false, tops = [], want = 0, now = 0, turn = 0, vel = 0, drag = null, running = false, seen = true, shown = -1;
  const v = new Vector3(), fit = (h) => h / (2 * Math.tan(camera.fov * Math.PI / 360));
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    narrow = W < 760; P = Math.min(W, el.parentElement.clientWidth);        // P = the page width, the same for every block
    tops = steps.map((x) => (narrow ? x.offsetTop + x.offsetHeight + 18 : 14));   // on phones the light tile starts under the words
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  const read = () => { const r = el.getBoundingClientRect(), p = pin.getBoundingClientRect(); want = clamp((p.top - r.top) / Math.max(1, r.height - p.height)) * LENGTH; };

  function draw() {
    const t = now;
    const six = span(t, .7, SIX - .05) * (1 - span(t, TURN - .1, TURN + .1));
    const read4 = span(t, TURN - .1, TURN + .12) * (1 - span(t, BOTH - .1, BOTH + .2));
    const both = span(t, BOTH - .1, BOTH + .25) * (1 - span(t, APART - .15, APART + .15));
    const apart = span(t, APART + .05, APART + .6), away = span(t, .5, 1) * (1 - both);

    // Six characters: a full turn between each, with the print swapped while the front is turned away.
    const s = clamp((t - SIX) / EACH, 0, 5.999), k = Math.floor(s), spin = k < 5 ? span(s - k, .5, 1) : 0;
    let who = t < SIX ? 0 : k + (spin >= .5 ? 1 : 0);
    // One slow turn with a stop at each of the four sides.
    const q = clamp((t - TURN - .12) / (BOTH - TURN - .2)) * 4, side4 = Math.min(4, Math.floor(q) + span(q - Math.floor(q), .55, 1));
    if (q > 3.72) who = 0;
    A.wear(maps[who] || maps[0]);

    const pose = mix(.46, .1, Math.max(six * .55, read4));
    A.g.rotation.y = pose + (k + spin) * Math.PI * 2 - side4 * Math.PI / 2 + turn;
    B.g.rotation.y = .34 + away * 3.4 + turn;
    const gap = 1.42;
    A.g.position.x = -gap * (1 - away) ; B.g.position.x = gap + away * 11;
    A.g.position.z = .35 * (1 - away); B.g.visible = away < .985;
    const gone = apart;                                         // the second pack leaves before the first one opens
    for (const p of lifts) A.own[p.id].position.y = p.y + p.lift * apart;
    if (gone > 0) { A.g.position.x = mix(A.g.position.x, 0, gone); }

    const at = [1 - span(t, .35, .7), span(t, SIX - .3, SIX) * (1 - span(t, TURN - .22, TURN - .05)), span(t, TURN + .02, TURN + .2) * (1 - span(t, BOTH - .25, BOTH - .08)), span(t, BOTH + .1, BOTH + .3) * (1 - span(t, APART - .15, APART)), span(t, APART + .28, APART + .55)];

    // The light tile. It sits beside the words (under them on a phone) and opens to the full page width when the pack comes apart.
    const wide = narrow ? 0 : span(t, APART - .06, APART + .32), x0 = (W - P) / 2;
    const cuts = [span(t, .5, SIX - .1), span(t, TURN - .1, TURN + .1), span(t, BOTH - .1, BOTH + .15), span(t, APART - .05, APART + .3)];
    const left = x0 + (narrow ? 0 : P * .46 * (1 - wide)), top = cuts.reduce((y, c, i) => mix(y, tops[i + 1], c), tops[0]), foot = narrow ? 14 : 20;
    const tw = x0 + P - left, th = H - top - foot;
    for (const [n, x] of [['l', left], ['t', top], ['r', x0], ['b', foot]]) stage.style.setProperty(`--${n}`, `${x.toFixed(1)}px`);

    // Frame the packs inside that tile: tall enough for the height AND wide enough for the width.
    let hi = narrow ? 7.7 : 8, wi = narrow ? 7 : 7.3, look = shut / 2, tilt = .3;
    const to = (h, w, y, a, m) => { hi = mix(hi, h, m); wi = mix(wi, w, m); look = mix(look, y, m); tilt = mix(tilt, a, m); };
    to(7.3, 4.8, shut / 2, .24, six);
    to(6.6, 4, shut / 2, .09, read4);
    to(open * (narrow ? 1.1 : 1.15), 5.5, open / 2, .2, apart);
    const view = Math.max(hi * H / th, wi * H / tw), dist = fit(view);
    camera.position.set(0, look + dist * Math.sin(tilt), dist * Math.cos(tilt));
    camera.lookAt(0, look, 0);
    camera.setViewOffset(W, H, W / 2 - (left + tw / 2) + (narrow ? tw * .2 : 0) * apart, H / 2 - (top + th / 2), W, H);
    A.touch.material.opacity = 1; floor.material.opacity = .1 * (1 - apart * .4);
    renderer.render(scene, camera);

    steps.forEach((x, i) => { x.style.opacity = at[i]; x.style.visibility = at[i] < .02 ? 'hidden' : 'visible'; x.style.setProperty('--in', 1 - at[i]); });
    if (who !== shown) {
      shown = who; const p = cfg.prints[who];
      faces.forEach((b, i) => b.setAttribute('aria-pressed', String(i === who)));
      label.innerHTML = ''; const b = document.createElement('b'), i = document.createElement('span'); b.textContent = p.label; i.textContent = p.line; label.append(b, i);
    }
    const lab = span(t, APART + .45, APART + .65);
    tags.forEach((x, i) => {
      const p = lifts[i], below = lifts[i + 1], top = p.box.max.y + p.lift, from = Math.max(p.box.min.y + p.lift, below ? below.box.max.y + below.lift : -9);
      v.set(0, (top + Math.min(from, top)) / 2, 0).project(camera); const y = (1 - v.y) / 2 * H;
      v.set(1.55, open / 2, 0).project(camera);
      x.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`;
      x.style.opacity = lab; x.style.visibility = lab < .02 ? 'hidden' : 'visible';
    });
  }
  function tick() {
    if (!el.isConnected) { stop(); return; }
    const d = want - now;
    now += d * .13;
    if (Math.abs(want - now) < .002) now = want;
    if (!drag) { turn += vel; vel *= .94; if (Math.abs(d) > .01) turn *= .92; }      // scrolling on brings the pack back to its pose
    draw();
    if (seen && (now !== want || drag || Math.abs(vel) > .0004)) requestAnimationFrame(tick); else running = false;
  }
  function wake() {
    if (document.hidden || reduced) { now = want; draw(); return; }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  const onScroll = () => { if (!el.isConnected) { stop(); return; } read(); if (seen) wake(); };
  const onShow = () => { running = false; if (el.isConnected) { read(); wake(); } };
  const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) onScroll(); });
  const ro = new ResizeObserver(() => { if (!el.isConnected) { stop(); return; } size(); read(); now = want; draw(); });
  function stop() { running = false; root.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onShow); io.disconnect(); ro.disconnect(); renderer.dispose(); }
  root.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onShow);

  faces.forEach((b, i) => b.addEventListener('click', () => {
    const r = el.getBoundingClientRect(), top = root.scrollTop + r.top - root.getBoundingClientRect().top - (parseFloat(getComputedStyle(pin).top) || 0);
    root.scrollTo({ top: top + (SIX + (i + .22) * EACH) / LENGTH * (r.height - pin.clientHeight), behavior: reduced ? 'auto' : 'smooth' });
  }));
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX }; vel = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .009; drag.x = e.clientX; turn += d; vel = d * .6; if (reduced) draw(); });
  const drop = () => { drag = null; if (reduced) vel = 0; wake(); };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopPropagation();        // arrows change project elsewhere on the page
    const d = e.key === 'ArrowLeft' ? -1 : 1;
    if (reduced) { turn += d * .4; draw(); } else { vel = d * .05; wake(); }
  });

  size(); read(); now = want; draw();
  document.fonts?.ready.then(() => { if (el.isConnected) { size(); draw(); } });
  io.observe(el); ro.observe(canvas);
  el.classList.add('ready');
  for (let i = 1; i < cfg.prints.length && el.isConnected; i++) { maps[i] = await load(cfg.prints[i].src); renderer.initTexture(maps[i]); draw(); }
}
