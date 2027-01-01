/* The scroll engine behind every project page that opens in 3D (`show` in content/site.json).
   It owns the light studio, the tile, the words, the notes and the scrolling. A scene file (packs.js, bottle.js) only says what stands in it.
   Scrolling ON THE PICTURE goes one small step at a time and waits at every one.
   Scrolling on the words or the page colour goes to the next part. After the last part the page scrolls on as normal.
   A scene with `free: true` never waits: its picture simply follows the scroll (Lota Spray).
   A scene with `beside: true` has its words beside the object, so the object gets the whole height of the screen (Lota Spray).
   A scene with `full: true` has no tile: the object fills the whole screen under centred words, and the page colour changes with it (`sky` from frame; `night` = it is dark now).

   A scene with `swap: [a, b]` changes objects: between a and b on the timeline the old one leaves upwards with its words and the new one comes in from the left. The page only changes colour (`sky(k)`).

   A scene gives a plan: { rest: where each part rests on the timeline, edge: where the next part begins, cuts: when the tile moves to the
   next words (phones), build(kit) } and build returns:
     frame(t, turn, narrow)  puts everything in place, returns how to look at it (`open` = 1 while it stands between the words of the title)
     enter(part, from)       a part begins
     step(part, dir)         one small step on the picture: how long it takes in ms, or 0 when there is none left
     moving(), hurry()       is something still moving; jump to the end of it
   In `tags`, [x, y, how visible, edge, [name, words]]: with an edge, the label is tied to its piece by a dot at that place and a line. The last one changes what it says.
   `lift` = how far up each part's words stand, in studio units. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, Mesh, MeshBasicMaterial, ShadowMaterial, PlaneGeometry, BoxGeometry, BufferGeometry, BufferAttribute,
  Color, Vector3, PMREMGenerator, DirectionalLight, NeutralToneMapping, SRGBColorSpace, BackSide, PCFSoftShadowMap,
} from './vendor/three.bundle.js?v=c7e0357c';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t) => t * t * (3 - 2 * t);
export const span = (t, a, b) => ease(clamp((t - a) / (b - a)));
export const mix = (a, b, k) => a + (b - a) * k;
// A move in time: { a, b, t0, ms }.
export const move = (a, b, ms, wait = 0) => ({ a, b, t0: performance.now() + wait, ms });
export const part01 = (m) => clamp((performance.now() - m.t0) / m.ms);
export const value = (m) => mix(m.a, m.b, ease(part01(m)));
export const over = (m) => performance.now() - m.t0 >= m.ms;

// A round soft shadow or puff, 1 wide, lying flat to the viewer. The fade is in the corners of the mesh, not in a picture: `fade` goes from the middle (0) to the edge (1).
export function softDisc(color, fade, round = 32, rings = 14) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j < round; j++) { const r = i / rings, a = j / round * Math.PI * 2; pos.push(Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0); col.push(1, 1, 1, fade(r)); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < round; j++) { const a = i * round + j, b = i * round + (j + 1) % round; idx.push(a, a + round, b, b, a + round, b + round); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4)); g.setIndex(idx);
  return new Mesh(g, new MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
}

const GO = 950, HOLD = 450;      // how long a move to the next part takes, and the extra wait while the same scroll keeps going (ms)

export async function run(el, cfg, reduced, root, plan) {
  if (reduced) { el.classList.add('flat'); return; }              // no moving scene: the words and one picture instead
  const canvas = el.querySelector('canvas'), pin = el.querySelector('.pk-pin'), stage = el.querySelector('.pk-stage');
  const steps = [...el.querySelectorAll('.pk-step')], tags = [...el.querySelectorAll('.pk-tag')], END = plan.rest.length - 1, LENGTH = plan.rest[END];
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
  if (plan.bounce) box(plan.bounce, .45, 19, .2, 19, 0, -6.6, 0);      // a coloured ground shines back up a little
  scene.environment = new PMREMGenerator(renderer).fromScene(room, .03).texture;
  const [soft, hard] = plan.light || [.82, 1.5];
  scene.environmentIntensity = soft;
  const key = new DirectionalLight('#ffffff', hard);
  key.position.set(6, 24, 12); key.target.position.set(0, 2, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 10; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 12, bottom: -10, near: 1, far: 60 });
  scene.add(key, key.target);
  const ground = plan.ground || .1, floor = new Mesh(new PlaneGeometry(80, 80), new ShadowMaterial({ opacity: ground }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.01; floor.receiveShadow = true; scene.add(floor);

  const small = Math.min(innerWidth, screen.width || innerWidth) < 760;      // phones: lighter textures
  const act = await plan.build({ el, cfg, scene, camera, renderer, small, wake: () => wake() });

  let W = 1, H = 1, P = 1, narrow = false, gap = 0, tops = [], want = 0, now = 0, turn = 0, vel = 0, drag = null, running = false, seen = true;
  let part = 0, tile = { l: 0, t: 0, r: 0, b: 0 }, said = '', glide = null;
  const v = new Vector3(), fit = (h) => h / (2 * Math.tan(camera.fov * Math.PI / 360));
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    narrow = W < 760; P = plan.full ? W : Math.min(W, el.parentElement.clientWidth);        // P = the page width, the same for every block
    tops = steps.map((x, i) => (plan.beside && (!narrow || !i) ? 14 : narrow || plan.full ? x.offsetTop + x.offsetHeight + 18 : 14));   // on phones, and on a full screen, the picture starts under the words
    // The title's two words leave a gap for the object (`beside`). How far that gap is from the middle of the screen: the object opens there.
    const words = plan.beside && !narrow ? [...steps[0].querySelectorAll('h1 span')].map((x) => x.getBoundingClientRect()) : [], c = canvas.getBoundingClientRect();
    gap = words.length === 2 ? (words[0].right + words[1].left) / 2 - (c.left + c.width / 2) : 0;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  const read = () => { const r = el.getBoundingClientRect(), p = pin.getBoundingClientRect(); want = clamp((p.top - r.top) / Math.max(1, r.height - p.height)) * LENGTH; };
  const place = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };

  // The bar at the top turns black together with the page, until the 3D has scrolled away under it.
  let dark = false;
  const bar = () => root.parentElement.classList.toggle('night', dark && pin.getBoundingClientRect().bottom > stick() + 20);

  function draw() {
    const [a, b] = plan.swap || [], k = plan.swap ? (now - a) / (b - a) : 0;
    if (k <= 0 || k >= 1) { paint(now, 0, 0); return; }
    // Two bottles at once: the old one leaves upwards with its words, the page changes colour, and the new one comes in from the left.
    const up = ease(clamp(k / .74)) * H * 1.02, night = span(k, .3, .62), come = 1 - (1 - clamp((k - .36) / .64)) ** 2.2;
    renderer.autoClear = false; renderer.clear();
    const old = paint(a, 0, up); renderer.clearDepth();
    const next = paint(b, (come - 1) * W * (narrow ? .95 : .62), 0);      // far enough to start outside the picture
    renderer.autoClear = true;
    steps.forEach((x, i) => {
      const o = Math.max(old.at[i], next.at[i] * span(k, .66, .96)), going = old.at[i] > .02;
      x.style.opacity = o; x.style.visibility = o < .02 ? 'hidden' : 'visible'; x.style.setProperty('--in', going ? 0 : 1 - o); x.style.setProperty('--lift', going ? `${(-up).toFixed(1)}px` : '0px');
    });
    stage.style.background = act.sky(night); dark = night > .5; bar();
  }
  // Draw one part, moved by `dx` to the right and `up` upwards.
  function paint(t, dx, up) {
    // What the scene says: at = how visible each part's words are, hi/wi = the space to show, look/tilt = where the camera aims, talk = the note is on.
    const s = act.frame(t, turn, narrow);

    // The light tile. It sits beside the words (under them on a phone) and opens to the full page width at the end.
    const wide = plan.full ? 1 : narrow ? 0 : s.wide, x0 = (W - P) / 2;
    const left = x0 + (narrow ? 0 : P * .46 * (1 - wide)), top = plan.cuts.reduce((y, [a, b], i) => mix(y, tops[i + 1], span(t, a, b)), tops[0]), foot = narrow ? 14 : 20;
    const tw = x0 + P - left, th = H - top - foot, clear = (narrow ? 34 : 46) * s.talk;      // room for the note under the object
    tile = { l: left, t: top, r: x0 + P, b: H - foot };
    for (const [n, x] of [['l', left], ['t', top], ['r', x0], ['b', foot]]) stage.style.setProperty(`--${n}`, `${x.toFixed(1)}px`);

    // Frame the object inside that tile: tall enough for the height AND wide enough for the width.
    const view = Math.max(s.hi * H / (th - clear), s.wi * H / tw), dist = fit(view);
    camera.position.set(0, s.look + dist * Math.sin(s.tilt), dist * Math.cos(s.tilt));
    camera.lookAt(0, s.look, 0);
    camera.setViewOffset(W, H, W / 2 - (left + tw / 2) + (s.push || 0) * tw - gap * (s.open || 0) - dx, H / 2 - (top + (th - clear) / 2) + up, W, H);
    floor.material.opacity = ground * (s.floor ?? 1);
    if (s.sky) { stage.style.background = s.sky; dark = s.night; bar(); }
    renderer.render(scene, camera);

    steps.forEach((x, i) => { x.style.opacity = s.at[i]; x.style.visibility = s.at[i] < .02 ? 'hidden' : 'visible'; x.style.setProperty('--in', s.lift?.[i] ? 0 : 1 - s.at[i]); if (s.lift) { x.style.setProperty('--lift', `${(-s.lift[i] * H / view).toFixed(1)}px`); } });
    // The two notes: what scrolling does on the picture, and what it does beside it.
    if (s.note) {
      const text = `${touchy ? 'Swipe' : 'Scroll'} here to ${s.note[0]}`, n = `${s.note[1]} of ${s.note[2]}`;
      if (said !== text + n) { said = text + n; note.innerHTML = ''; const a = document.createElement('span'), b = document.createElement('b'); a.textContent = text; b.textContent = n; note.append(a, b); }
    }
    note.style.opacity = s.talk; noteOut.style.opacity = narrow || plan.free ? 0 : Math.max(...s.at.slice(0, -1));
    const below = {};                                                    // labels in one column never sit on each other
    s.tags.forEach(([x, y, o, edge, text], i) => {
      if (text && tags[i].dataset.say !== text.join()) { tags[i].dataset.say = text.join(); tags[i].firstElementChild.textContent = text[0]; tags[i].lastElementChild.textContent = text[1]; }
      const [px] = place(x, s.look, 0), py = Math.max(place(0, y, 0)[1], below[x] ?? -1e4);
      if (o > .02) below[x] = py + tags[i].offsetHeight + 2;
      tags[i].style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(${tags[i].classList.contains('l') ? '-100%' : '0'}, -50%)`;
      if (edge !== undefined) { if (!tags[i].classList.contains('side')) tags[i].classList.add('tied'); tags[i].style.setProperty('--reach', `${Math.abs(px - place(edge, s.look, 0)[0]).toFixed(1)}px`); }
      tags[i].style.opacity = o; tags[i].style.visibility = o < .02 ? 'hidden' : 'visible';
    });
    return s;
  }
  function tick() {
    if (!el.isConnected) { stop(); return; }
    const d = want - now;
    if (glide) { now = value(glide); if (over(glide)) { glide = null; now = want; } }
    else { now += d * .13; if (Math.abs(want - now) < .002) now = want; }
    if (!drag) { turn += vel; vel *= .94; if (Math.abs(d) > .01 || act.moving()) turn *= .92; }      // scrolling on brings the object back to its pose
    draw();
    if (seen && (now !== want || drag || glide || act.moving() || Math.abs(vel) > .0004)) requestAnimationFrame(tick); else running = false;
  }
  function wake() {
    if (document.hidden) { glide = null; act.hurry(); now = want; draw(); return; }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  function onPart() {
    const p = plan.edge.filter((x) => want >= x).length, from = part;
    if (p !== from) { part = p; act.enter(p, from); }
  }
  const onScroll = () => { if (!el.isConnected) { stop(); return; } read(); if (glide && Math.abs(want - glide.b) > .02) glide = null; onPart(); if (dark) bar(); if (seen) wake(); };

  /* One small step on the picture, one part beside it. The scroll position jumps to the new part at once and the drawing glides after it. */
  const stick = () => root.getBoundingClientRect().top + (parseFloat(getComputedStyle(pin).top) || 0);
  function goPart(p) {
    const r = el.getBoundingClientRect(), top = root.scrollTop + r.top - stick();
    glide = move(now, plan.rest[p], GO);
    root.scrollTo({ top: Math.round(top + plan.rest[p] / LENGTH * (r.height - pin.clientHeight)), behavior: 'instant' });
    onScroll();
  }
  const onTile = (x, y) => { const r = canvas.getBoundingClientRect(); x -= r.left; y -= r.top; return x > tile.l && x < tile.r && y > tile.t && y < tile.b; };
  const held = () => Math.abs(pin.getBoundingClientRect().top - stick()) < 2;       // false once the page has scrolled past the 3D
  const canGo = (dir) => held() && (dir > 0 ? part < END : part > 0);
  function step(dir, inside) {                                                       // returns how long to wait
    const ms = inside ? act.step(part, dir) : 0;
    if (ms) { wake(); return ms; }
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
    const more = canGo(dir), t = performance.now();                                  // `n` is when the hand moved, `t` is now: on a busy computer they drift apart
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
  if (!plan.free) {
    pin.addEventListener('wheel', onWheel, { passive: false });
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((k) => pin.addEventListener(k, onTouch, { passive: false }));
  }

  const onShow = () => { running = false; if (el.isConnected) { read(); wake(); } };
  const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) onScroll(); });
  const ro = new ResizeObserver(() => { if (!el.isConnected) { stop(); return; } size(); read(); now = want; draw(); });
  function stop() { running = false; root.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onShow); io.disconnect(); ro.disconnect(); renderer.dispose(); }
  root.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onShow);

  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX }; vel = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .009; drag.x = e.clientX; turn += d; vel = d * .6; });
  const drop = () => { drag = null; wake(); };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopPropagation();        // arrows change project elsewhere on the page
    vel = (e.key === 'ArrowLeft' ? -1 : 1) * .05; wake();
  });

  size(); read(); now = want; onPart(); draw();
  document.fonts?.ready.then(() => { if (el.isConnected) { size(); draw(); } });
  io.observe(el); ro.observe(canvas);
  el.classList.add('ready');
  await act.more?.(draw);
}
