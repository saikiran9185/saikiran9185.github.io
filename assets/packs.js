/* The scroll-driven 3D packs at the top of a project page. Used when a project has `show` in content/site.json.
   One .glb pack (a mesh per part) is shown twice: pack A changes its print through every character, pack B is the other flavour.
   Five parts: hero, all the characters, the comic sides, both packs, then pack A comes apart. Dragging sideways turns it.
   Scrolling ON THE PICTURE goes one small step at a time (each face, then each side) and waits at every one.
   Scrolling on the words or the black goes to the next part. After the last part the page scrolls on as normal. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, MeshBasicMaterial, ShadowMaterial, PlaneGeometry, BoxGeometry, CanvasTexture, TextureLoader,
  Color, Vector3, Box3, PMREMGenerator, DirectionalLight, NeutralToneMapping, SRGBColorSpace, BackSide, PCFSoftShadowMap, GLTFLoader,
} from './vendor/three.bundle.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const span = (t, a, b) => ease(clamp((t - a) / (b - a)));
const mix = (a, b, k) => a + (b - a) * k;

// The timeline, in screens of scrolling, and where each of the five parts rests.
const SIX = 1.1, TURN = SIX + .9, BOTH = TURN + .9, APART = BOTH + .75, LENGTH = APART + 1;
const REST = [0, SIX + .3, TURN + .4, BOTH + .45, LENGTH];
const partAt = (t) => (t < .55 ? 0 : t < TURN - .1 ? 1 : t < BOTH - .1 ? 2 : t < APART - .05 ? 3 : 4);
const FACE = 800, SIDE = 700, GO = 950, HOLD = 450;      // how long each move takes, and the extra wait while the same scroll keeps going (ms)

export async function start(el, cfg, reduced, root) {
  if (reduced) { el.classList.add('flat'); return; }              // no moving scene: the words and one picture instead
  const canvas = el.querySelector('canvas'), pin = el.querySelector('.pk-pin'), stage = el.querySelector('.pk-stage');
  const steps = [...el.querySelectorAll('.pk-step')], tags = [...el.querySelectorAll('.pk-tag')];
  const faces = [...el.querySelectorAll('[data-face]')], label = el.querySelector('.pk-now');
  const note = el.querySelector('.pk-note'), noteOut = el.querySelector('.pk-out'), touchy = matchMedia('(pointer: coarse)').matches;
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
  let part = 0, face = 0, worn = 0, side = 0, tile = { l: 0, t: 0, r: 0, b: 0 }, said = '';
  let spin = null, swing = null, glide = null;               // moves in progress: { a, b, t0, ms }
  const at01 = (m) => ease(clamp((performance.now() - m.t0) / m.ms)), over = (m) => performance.now() - m.t0 >= m.ms;
  let spun = 0, sideAt = 0;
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

    // A new character: one full turn, with the print swapped while the front is turned away.
    if (spin) { spun = mix(spin.a, spin.b, at01(spin)); if (Math.abs(spin.b - spun) < Math.PI) worn = face; if (over(spin)) { spin = null; spun = 0; worn = face; } }
    if (swing) { sideAt = mix(swing.a, swing.b, at01(swing)); if (over(swing)) { sideAt = side = swing.b % 4; swing = null; } }
    A.wear(maps[worn] || maps[0]);

    const pose = mix(.46, .1, Math.max(six * .55, read4));
    A.g.rotation.y = pose + spun - sideAt * Math.PI / 2 + turn;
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
    const tw = x0 + P - left, th = H - top - foot, talk = Math.max(six, read4), clear = (narrow ? 34 : 46) * talk;      // room for the note under the pack
    tile = { l: left, t: top, r: x0 + P, b: H - foot };
    for (const [n, x] of [['l', left], ['t', top], ['r', x0], ['b', foot]]) stage.style.setProperty(`--${n}`, `${x.toFixed(1)}px`);

    // Frame the packs inside that tile: tall enough for the height AND wide enough for the width.
    let hi = narrow ? 7.7 : 8, wi = narrow ? 7 : 7.3, look = shut / 2, tilt = .3;
    const to = (h, w, y, a, m) => { hi = mix(hi, h, m); wi = mix(wi, w, m); look = mix(look, y, m); tilt = mix(tilt, a, m); };
    to(7.3, 4.8, shut / 2, .24, six);
    to(6.6, 4, shut / 2, .09, read4);
    to(open * (narrow ? 1.1 : 1.15), 5.5, open / 2, .2, apart);
    const view = Math.max(hi * H / (th - clear), wi * H / tw), dist = fit(view);
    camera.position.set(0, look + dist * Math.sin(tilt), dist * Math.cos(tilt));
    camera.lookAt(0, look, 0);
    camera.setViewOffset(W, H, W / 2 - (left + tw / 2) + (narrow ? tw * .2 : 0) * apart, H / 2 - (top + (th - clear) / 2), W, H);
    A.touch.material.opacity = 1; floor.material.opacity = .1 * (1 - apart * .4);
    renderer.render(scene, camera);

    steps.forEach((x, i) => { x.style.opacity = at[i]; x.style.visibility = at[i] < .02 ? 'hidden' : 'visible'; x.style.setProperty('--in', 1 - at[i]); });
    if (face !== shown) {
      shown = face; const p = cfg.prints[face];
      faces.forEach((b, i) => b.setAttribute('aria-pressed', String(i === face)));
      label.innerHTML = ''; const b = document.createElement('b'), i = document.createElement('span'); b.textContent = p.label; i.textContent = p.line; label.append(b, i);
    }
    // The two notes: what scrolling does on the picture, and what it does beside it.
    const sides = now > TURN - .05, act = touchy ? 'Swipe' : 'Scroll', on = sides ? `${act} here to turn the pack` : `${act} here to change the face`, n = sides ? `${clamp(side, 1, 3)} of 3` : `${face + 1} of ${cfg.prints.length}`;
    if (said !== on + n) { said = on + n; note.innerHTML = ''; const a = document.createElement('span'), b = document.createElement('b'); a.textContent = on; b.textContent = n; note.append(a, b); }
    note.style.opacity = Math.max(at[1], at[2]); noteOut.style.opacity = narrow ? 0 : Math.max(at[0], at[1], at[2], at[3]);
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
    if (glide) { now = mix(glide.a, glide.b, at01(glide)); if (over(glide)) { glide = null; now = want; } }
    else { now += d * .13; if (Math.abs(want - now) < .002) now = want; }
    if (!drag) { turn += vel; vel *= .94; if (Math.abs(d) > .01 || spin || swing) turn *= .92; }      // scrolling on brings the pack back to its pose
    draw();
    if (seen && (now !== want || drag || glide || spin || swing || Math.abs(vel) > .0004)) requestAnimationFrame(tick); else running = false;
  }
  function wake() {
    if (document.hidden) { glide = null; for (const m of [spin, swing]) if (m) m.t0 = -1e6; now = want; draw(); return; }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  function toFace(k) {
    if (k === face) return;
    const dir = k > face ? 1 : -1; face = k;
    // Picked again before the print has changed: the same turn brings the newer face.
    if (!spin || Math.abs(spin.b - spun) < Math.PI) spin = { a: spun, b: (spin ? spin.b : 0) + dir * Math.PI * 2, t0: performance.now(), ms: FACE };
    wake();
  }
  function toSide(k) { if (k !== side) { side = k; swing = { a: sideAt, b: k, t0: performance.now(), ms: SIDE }; wake(); } }
  function onPart() {
    const p = partAt(want), from = part;
    if (p === from) return;
    part = p;
    if (p === 0) toFace(0);
    if (p === 2) { if (sideAt >= 3.5) sideAt -= 4; toSide(from > 2 ? 3 : 1); } else if (from === 2) toSide(side >= 2 ? 4 : 0);
  }
  const onScroll = () => { if (!el.isConnected) { stop(); return; } read(); if (glide && Math.abs(want - glide.b) > .02) glide = null; onPart(); if (seen) wake(); };

  /* One small step on the picture, one part beside it. The scroll position jumps to the new part at once and the drawing glides after it. */
  const stick = () => root.getBoundingClientRect().top + (parseFloat(getComputedStyle(pin).top) || 0);
  function goPart(p) {
    const r = el.getBoundingClientRect(), top = root.scrollTop + r.top - stick();
    glide = { a: now, b: REST[p], t0: performance.now(), ms: GO };
    root.scrollTo({ top: Math.round(top + REST[p] / LENGTH * (r.height - pin.clientHeight)), behavior: 'instant' });
    onScroll();
  }
  const onTile = (x, y) => { const r = canvas.getBoundingClientRect(); x -= r.left; y -= r.top; return x > tile.l && x < tile.r && y > tile.t && y < tile.b; };
  const held = () => Math.abs(pin.getBoundingClientRect().top - stick()) < 2;       // false once the page has scrolled past the packs
  const canGo = (dir) => held() && (dir > 0 ? part < 4 : part > 0);
  function step(dir, inside) {                                                       // returns how long to wait
    if (inside && part === 1 && cfg.prints[face + dir]) { toFace(face + dir); return FACE; }
    if (inside && part === 2 && side + dir >= 1 && side + dir <= 3) { toSide(side + dir); return SIDE; }
    goPart(part + dir); return GO;
  }

  // A flick keeps sending scroll for a second or more, slower and slower. That tail never counts as a new step; a scroll that keeps pushing does, after a wait.
  let last = 0, size0 = 0, sum = 0, used = false, through = false, free = 0, busy = 0, recent = [], way = 0;
  function onWheel(e) {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1), dir = Math.sign(d), n = e.timeStamp, big = Math.abs(d);
    const pause = n - last, tail = pause < 600 && big <= size0;                      // a slow computer can pause a flick; weaker scroll after a short pause is still the same flick
    if (dir !== way || pause > 140 && !tail) { sum = 0; used = through = false; recent = []; }
    last = n; way = dir; size0 = big; sum += big;
    const mean = recent.reduce((a, b) => a + b, 0) / (recent.length || 1), push = big > 6 && big > mean * 1.04 || big >= 40 && big >= mean * .995;
    recent.push(big); if (recent.length > 5) recent.shift();
    if (e.defaultPrevented) { used = true; return; }                                 // the tail of the scroll that opened this project
    if (through || !e.cancelable) return;
    const more = canGo(dir), t = performance.now();                                   // `n` is when the hand moved, `t` is now: on a busy computer they drift apart
    const ok = t > busy && (used ? n > free + HOLD && push : n > free && sum >= 10);
    if (!more && (!used || ok)) { through = true; return; }                          // the last part is done: the page scrolls on
    e.preventDefault();
    if (!more || !ok) return;
    const ms = step(dir, onTile(e.clientX, e.clientY));
    used = true; free = n + ms; busy = t + ms;
  }
  let swipe = null;
  function onTouch(e) {
    if (e.type === 'touchstart') { const p = e.touches[0]; swipe = e.touches.length === 1 ? { x: p.clientX, y: p.clientY, inside: onTile(p.clientX, p.clientY), mine: null, done: false } : null; return; }
    if (!swipe || e.type !== 'touchmove') { swipe = null; return; }
    const p = e.touches[0], dx = p.clientX - swipe.x, dy = p.clientY - swipe.y, dir = dy < 0 ? 1 : -1;
    if (swipe.mine === null && (dx || dy)) swipe.mine = Math.abs(dy) > Math.abs(dx) && canGo(dir);
    if (!swipe.mine || !e.cancelable) return;
    e.preventDefault(); drag = null; vel = 0;
    if (!swipe.done && Math.abs(dy) > 28 && performance.now() > busy && canGo(dir)) { swipe.done = true; busy = performance.now() + step(dir, swipe.inside); }
  }
  const TOUCH = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
  pin.addEventListener('wheel', onWheel, { passive: false });
  TOUCH.forEach((k) => pin.addEventListener(k, onTouch, { passive: false }));

  const onShow = () => { running = false; if (el.isConnected) { read(); wake(); } };
  const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) onScroll(); });
  const ro = new ResizeObserver(() => { if (!el.isConnected) { stop(); return; } size(); read(); now = want; draw(); });
  function stop() { running = false; root.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onShow); io.disconnect(); ro.disconnect(); renderer.dispose(); }
  root.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onShow);

  faces.forEach((b, i) => b.addEventListener('click', () => toFace(i)));
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX }; vel = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .009; drag.x = e.clientX; turn += d; vel = d * .6; });
  const drop = () => { drag = null; wake(); };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopPropagation();        // arrows change project elsewhere on the page
    const d = e.key === 'ArrowLeft' ? -1 : 1;
    vel = d * .05; wake();
  });

  size(); read(); now = want; onPart(); draw();
  document.fonts?.ready.then(() => { if (el.isConnected) { size(); draw(); } });
  io.observe(el); ro.observe(canvas);
  el.classList.add('ready');
  for (let i = 1; i < cfg.prints.length && el.isConnected; i++) { maps[i] = await load(cfg.prints[i].src); renderer.initTexture(maps[i]); draw(); }
}
