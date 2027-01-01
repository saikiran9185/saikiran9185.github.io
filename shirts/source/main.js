// The rack: one Synesthesia T-shirt for every role, hung on a rail. Flick through them, pick one, turn it round.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeCloth, roles, SC, HOOK } from '../../stickers/source/cloth.js';
import shapeList from './shape.json';

const $ = q => document.querySelector(q), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (k, dt) => 1 - Math.exp(-dt * k);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, EMBED = document.documentElement.classList.contains('embed'), tell = m => { if (EMBED && parent !== window) parent.postMessage(m, location.origin); };
const canvas = $('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: location.hash.includes('test') });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 1, 90), env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.AmbientLight(0xffffff, Math.PI * 0.5));
const key = new THREE.DirectionalLight(0xffffff, Math.PI * 0.72); key.position.set(-1.6, 7.5, 14); key.target.position.set(0, -4, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 7.5, bottom: -7.5, near: 1, far: 40 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; key.shadow.radius = 5; scene.add(key, key.target);
for (const [x, y, z, i] of [[7, 3, -5, 3], [-7, 2, -5, 3], [0, 8, -3, 1.6]]) { const l = new THREE.DirectionalLight(0xffffff, i); l.position.set(x, y, z); scene.add(l); }

// ---- the cloth, once for all shirts
const file = await fetch('shirt.bin.gz'); if (!file.ok) throw new Error('shirt.bin.gz');
const raw = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), TYPE = { int16: Int16Array, int8: Int8Array, uint16: Uint16Array, uint8: Uint8Array }, q = {}; let at = 0;
for (const [name, type, wide, n] of shapeList) { const a = q[name] = new TYPE[type](n), rows = n / wide, two = a.BYTES_PER_ELEMENT === 2; for (let c = 0; c < wide; c++) { let v = 0; for (let r = 0; r < rows; r++) { v += two ? raw[at + r] | raw[at + rows + r] << 8 : raw[at + r]; a[r * wide + c] = v; } at += rows * a.BYTES_PER_ELEMENT; } }
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(q.pos, (v, i) => (v / 32000 - (i % 3 === 1 ? HOOK : 0)) * SC), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(q.nor, v => v / 127), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(q.uv, v => v / 65535), 2)); geo.setAttribute('ao', new THREE.BufferAttribute(q.ao, 2, true)); geo.setIndex(new THREE.BufferAttribute(q.idx, 1));
const C = makeCloth(env, '../stickers/'), part = C.hanger(true);

// ---- the rack, in metres times SC. The top of the rail is where the hooks rest: y = 0
const N = roles.list.length, GAP = .09 * SC, OPEN = .52 * SC, LONG = (N - 1) * GAP + OPEN, RR = .0135 * SC, RY = -.0017 * SC - RR, END = LONG / 2 + .15 * SC, FLOOR = -1.075 * SC, CLOSED = 1.13;
const steel = new THREE.MeshStandardMaterial({ color: 0xa3a6ad, metalness: 1, roughness: .3, envMap: env, envMapIntensity: .85 }), rack = new THREE.Group(); scene.add(rack);
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), line = (a, b) => new THREE.LineCurve3(a, b), pipe = (c, r, seg) => { const m = new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, 16), steel); m.castShadow = m.receiveShadow = true; rack.add(m); };
{ const b = .075 * SC, k = b * .448, path = new THREE.CurvePath(), bend = s => [V(s * END, RY - b), V(s * END, RY - k), V(s * (END - k), RY), V(s * (END - b), RY)];   // one bent pipe: up, along, down
  path.add(line(V(-END, FLOOR + RR), V(-END, RY - b))); path.add(new THREE.CubicBezierCurve3(...bend(-1))); path.add(line(V(-END + b, RY), V(END - b, RY))); path.add(new THREE.CubicBezierCurve3(...bend(1).reverse())); path.add(line(V(END, RY - b), V(END, FLOOR + RR))); pipe(path, RR, 260);
  pipe(line(V(-END, FLOOR + .075 * SC), V(END, FLOOR + .075 * SC)), RR * .8, 2);
  for (const s of [-1, 1]) { pipe(line(V(s * END, FLOOR + RR, -.2 * SC), V(s * END, FLOOR + RR, .2 * SC)), RR, 2); for (const z of [-.2, .2]) { const m = new THREE.Mesh(new THREE.SphereGeometry(RR, 20, 14), steel); m.position.set(s * END, FLOOR + RR, z * SC); m.castShadow = true; rack.add(m); } } }
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ opacity: .34 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 0); floor.receiveShadow = true; scene.add(floor);

// ---- the shirts
const BLACK = '#201e21', WHITE = '#f2f1ee', START = roles.list.findIndex(r => r.name === 'Team Head');
const shirts = roles.list.map((r, i) => {
  const uni = C.fresh(), black = i % 2 === START % 2, mat = C.material(black ? BLACK : WHITE, 1, uni, true), body = new THREE.Mesh(geo, mat), turn = new THREE.Group(), hang = new THREE.Group(), hook = part.hook.clone(); C.role(uni, r.name); C.colour([mat], uni, black ? BLACK : WHITE);
  body.customDepthMaterial = C.depth(uni); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; const wood = part.wood.clone(); turn.add(body, wood); hook.rotation.y = Math.PI / 2; hang.add(turn, hook); scene.add(hang);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(.5 * SC, .78 * SC, .07 * SC)); pick.position.y = -.49 * SC; pick.visible = false; turn.add(pick);
  return { r, i, uni, mat, hang, turn, wood, pick, black, tint: new THREE.Color(black ? BLACK : WHITE), face: 1, a: 0, va: 0, x: 0, vx: 0, s: 0, vs: 0, lean: 0, open: 0 };
});

// ---- state: f runs along the rail, `to` is where it is going
let f = START, to = START, vf = 0, over = -1, seen = true, going = false, last = 0, now_ = START, first = true;
const place = (s, f) => { const d = s.i - f, o = Math.max(0, 1 - Math.abs(d)); let x = -LONG / 2 + OPEN / 2 + s.i * GAP; x += OPEN / 2 * clamp(d, -1, 1); return [x, -CLOSED * Math.sin(clamp(d, -1, 1) * Math.PI / 2), o]; };   // the open shirt pushes the others aside
function label() { const s = shirts[now_]; $('#who').textContent = s.r.name; $('#who').style.color = s.r.color; $('#n').textContent = `${now_ + 1} / ${N}`; document.querySelectorAll('.sw').forEach((b, k) => { b.ariaPressed = s.black === !k; }); }
function go(i, say = true) { to = clamp(i, 0, N - 1); const n = Math.round(to); if (n !== now_) { now_ = n; label(); if (say) $('#live').textContent = `${shirts[n].r.name} T-shirt`; } wake(); }
function step(dt) {
  const w = 150; vf += ((to - f) * w - vf * 2 * Math.sqrt(w) * (calm ? 1.2 : .92)) * dt; f += vf * dt; let busy = Math.abs(vf) + Math.abs(to - f) > .002;
  for (const s of shirts) {
    let [x, a, o] = place(s, f); s.lean += ((s.i === over && o < .5 ? 1 : 0) - s.lean) * ease(12, dt); a *= 1 - .26 * s.lean; a += s.face * Math.PI;
    const ax = (x - s.x) * 260 - s.vx * 30; if (first) { s.x = x; s.a = a; } else { s.vx += ax * dt; s.x += s.vx * dt; s.va += ((a - s.a) * 95 - s.va * (calm ? 20 : 11.5)) * dt; s.a += s.va * dt; s.vs += (-s.s * 60 - s.vs * (calm ? 14 : 5) - clamp(s.vx, -14, 14) * 3.2) * dt; s.s += s.vs * dt; }
    s.open += (o - s.open) * ease(14, dt); s.hang.position.x = s.x; s.turn.rotation.y = s.a; s.hang.rotation.z = calm ? 0 : clamp(s.s * .035, -.12, .12);
    const u = s.uni; u.uFlat.value = 1 - s.open; s.wood.scale.z = .5 + .5 * s.open; u.uTwist.value = calm ? 0 : clamp(-s.va * .07, -.5, .5); u.uSwing.value = 0; u.uShade.value = .74 + .26 * Math.max(s.open, s.lean * .8);
    if (!s.mat.color.equals(s.tint)) { s.mat.color.lerp(s.tint, ease(14, dt)); if (Math.abs(s.mat.color.r - s.tint.r) < .004) s.mat.color.copy(s.tint); C.colour([s.mat], u, s.mat.color); busy = true; }
    if (Math.abs(s.va) + Math.abs(s.vx) * .2 + Math.abs(s.vs) * .1 + Math.abs(a - s.a) + Math.abs(s.s) * .1 > .012 || Math.abs(o - s.open) > .004 || (s.lean > .004 && s.lean < .996)) busy = true;
  }
  first = false; if (phone) { const x = clamp(shirts[now_].x, -END, END) * .97; camX += (x - camX) * ease(7, dt); if (Math.abs(x - camX) > .004) busy = true; aimCam(); }
  return busy;
}

// ---- view
let phone = false, camX = 0, dist = 1;
function aimCam() { const mid = phone ? -.53 * SC : -.52 * SC; cam.position.set(camX, mid + dist * .075, dist); cam.lookAt(camX, mid, 0); }
function size() {
  const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(w, h, false); cam.aspect = w / h; phone = cam.aspect < 1.15;
  const low = phone ? 128 : 74, top = phone ? 40 : EMBED ? 30 : 84, free = (h - low - top) / h, tall = (phone ? 1.0 : 1.14) * SC / free, wide = (phone ? .74 * SC : END * 2 + .34 * SC) / cam.aspect, H = Math.max(tall, wide); dist = H / 2 / Math.tan(cam.fov * Math.PI / 360);
  cam.setViewOffset(w, h, 0, (low - top) / 2, w, h); cam.updateProjectionMatrix(); camX = phone ? shirts[now_].x * .97 : 0; aimCam(); wake();
}

// ---- pointer: press and slide to flick through, click to pick
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
const unit = () => 2 * Math.tan(cam.fov * Math.PI / 360) * dist / innerHeight;   // size of one pixel at the rail
function hit(e) { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); scene.updateMatrixWorld(); ray.setFromCamera(ptr, cam); const h = ray.intersectObjects(shirts.map(s => s.pick), false)[0]; return h ? shirts.findIndex(s => s.pick === h.object) : -1; }
canvas.addEventListener('pointerdown', e => { if (e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch {} down = { x: e.clientX, y: e.clientY, f: to, far: 0, i: hit(e) }; over = -1; canvas.style.cursor = 'grabbing'; });
canvas.addEventListener('pointermove', e => {
  if (down) { const dx = e.clientX - down.x; down.far = Math.max(down.far, Math.abs(dx)); if (down.far > 6) { $('#hint').classList.add('used'); go(down.f + (phone ? -dx / 90 : dx * unit() / GAP)); } return; }
  if (e.pointerType === 'touch') return; const i = hit(e); if (i !== over) { over = i; wake(); } canvas.style.cursor = i < 0 ? 'default' : 'pointer';
});
const up = (e, lost) => { if (!down) return; const d = down; down = null; canvas.style.cursor = 'default'; if (d.far > 6) go(Math.round(clamp(to + vf * .03, 0, N - 1))); else if (!lost && d.i >= 0) { $('#hint').classList.add('used'); if (d.i === now_) turn(); else go(d.i); } };
canvas.addEventListener('pointerup', e => up(e)); canvas.addEventListener('pointercancel', e => up(e, true)); canvas.addEventListener('pointerleave', () => { if (!down && over >= 0) { over = -1; wake(); } });
let wheel = 0, rest = 0; canvas.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); wheel += e.deltaX; if (Math.abs(wheel) > 46) { go(Math.round(to) + Math.sign(wheel)); wheel = 0; } clearTimeout(rest); rest = setTimeout(() => { wheel = 0; }, 160); }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'Escape') tell('play-esc'); else if (e.key === 'ArrowLeft') go(now_ - 1); else if (e.key === 'ArrowRight') go(now_ + 1); });
function turn() { const s = shirts[now_]; s.face = 1 - s.face; $('#live').textContent = `${s.r.name} T-shirt, ${s.face ? 'back' : 'front'}`; wake(); }

// ---- buttons
[['Black', BLACK], ['White', WHITE]].forEach(([n, c], k) => { const b = document.createElement('button'); b.className = 'sw'; b.style.setProperty('--c', c); b.title = b.ariaLabel = `${n} T-shirt`; b.onclick = () => { const s = shirts[now_]; s.black = !k; s.tint.set(c); label(); wake(); }; $('#cols').append(b); });
$('#prev').onclick = () => go((now_ + N - 1) % N); $('#next').onclick = () => go((now_ + 1) % N); $('#turn').onclick = turn;

// ---- run only while something moves and the rack is on screen
function loop(t) { const dt = clamp((t - last) / 1000, .001, .033); last = t; let busy = false; for (let k = 0; k < 2; k++) busy = step(dt / 2) || busy; R.render(scene, cam); going = (busy || !!down) && seen && !window.__hold; if (going) requestAnimationFrame(loop); }
function wake() { if (!going && seen && ready && !window.__hold) { going = true; last = performance.now(); requestAnimationFrame(loop); } }
let ready = false; label(); size(); addEventListener('resize', size);
await Promise.all(C.waits); ready = true; document.body.classList.add('on'); wake(); tell('play-ready');
let met = false; new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) { if (!met && !calm && es[es.length - 1].intersectionRatio > .5) { met = true; for (const s of shirts) { s.va += s.i === now_ ? 1.5 : 1.3 * Math.sign(now_ - s.i); s.vs += 9; } } wake(); } }, { threshold: [0, .55] }).observe(canvas);   // the first time it is seen, the shirts sway a little
window.__app = { shirts, scene, cam, R, go, turn, loop, step, get state() { return { f, to, now: now_, going, phone, dist }; } };
