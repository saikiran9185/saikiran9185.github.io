/* The turning 3D object on the front page. Scroll moves it through the steps; dragging sideways turns it.
   Text and model path come from `stage` in content/site.json. The model is a .glb with one mesh per part. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, MeshPhysicalMaterial, MeshBasicMaterial, PlaneGeometry, CanvasTexture,
  Color, Vector3, Box3, PMREMGenerator, DirectionalLight, NeutralToneMapping, SRGBColorSpace, BackSide, BoxGeometry, GLTFLoader,
} from './vendor/three.bundle.js';
import { shinyGold } from './gold.js?v=1231m';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const span = (p, a, b) => ease(clamp((p - a) / (b - a)));

export async function start(el, cfg) {
  const canvas = el.querySelector('canvas');
  const steps = [...el.querySelectorAll('.st-step')];
  const tags = [...el.querySelectorAll('.st-tag')], openLink = el.querySelector('.st-open');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, .1, 60);

  // A small photo studio: two soft boxes, a dark side for shape, and the ground colour bouncing back up.
  const room = new Scene();
  const box = (c, k, w, h, d, x, y, z) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); };
  const shell = new Mesh(new BoxGeometry(20, 14, 20), new MeshBasicMaterial({ color: new Color('#a9a9aa'), side: BackSide }));
  room.add(shell);
  box('#ffffff', 5.5, .2, 9, 7, -9, 2, 2);
  box('#ffffff', 3.2, 9, .2, 7, 0, 6.6, 1);
  box('#ffffff', 1.6, 4, 7, .2, 6, 1, 9);
  box('#3a3a3c', 1, .2, 10, 8, 9.4, 0, -2);
  box(cfg.bg, .75, 19, .2, 19, 0, -6.6, 0);
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .03).texture;
  scene.environmentIntensity = .92;
  const key = new DirectionalLight('#ffffff', 1.1);
  key.position.set(-3, 4, 4);
  scene.add(key);

  const gltf = await new GLTFLoader().loadAsync(cfg.model);
  const white = new MeshPhysicalMaterial({ color: '#fbfbfa', roughness: .36, clearcoat: .35, clearcoatRoughness: .3 }), gold = shinyGold(renderer);
  const spin = new Group();
  scene.add(spin);
  const part = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh) part[o.name] = o; });
  for (const [id, m] of Object.entries(part)) { m.material = id === 'shell' || id === 'button' ? gold : white; spin.add(m); m.userData.box = new Box3().setFromObject(m); }

  // Where each piece goes when the head opens: one above the other, with the same gap between them.
  const order = cfg.parts.map((x) => x.id).filter((id) => part[id]);
  const gap = .1;
  let y = .12;
  [...order].reverse().forEach((id) => {
    const b = part[id].userData.box;
    part[id].userData.lift = y - b.min.y;
    y += b.max.y - b.min.y + gap;
  });
  const openTop = y - gap;
  const whole = new Box3(); Object.values(part).forEach((m) => whole.union(m.userData.box));

  const c2 = document.createElement('canvas'); c2.width = c2.height = 128;
  const g2 = c2.getContext('2d'); const gr = g2.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(40,20,0,.55)'); gr.addColorStop(.45, 'rgba(40,20,0,.28)'); gr.addColorStop(1, 'rgba(40,20,0,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
  const shadow = new Mesh(new PlaneGeometry(1.16, 1.16), new MeshBasicMaterial({ map: new CanvasTexture(c2), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = whole.min.y - .004;
  scene.add(shadow);

  const midY = (whole.min.y + whole.max.y) / 2, tall = whole.max.y - whole.min.y;
  let W = 1, H = 1, narrow = false;
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    narrow = W < 760;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  const fit = (h) => h / (2 * Math.tan(camera.fov * Math.PI / 360));   // distance at which h units fill the height

  let want = 0, now = 0, turn = 0, vel = 0, drag = null, running = false, seen = true;
  const readScroll = () => { const r = el.getBoundingClientRect(); want = clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  const v = new Vector3();

  function draw() {
    const p = now;
    const neck = span(p, .2, .34) * (1 - span(p, .46, .58));
    const open = span(p, .5, .68) * (1 - span(p, .84, .96));
    for (const id of order) part[id].position.y = part[id].userData.lift * open;
    if (part.bottle) part.bottle.position.y = -.12 * open;

    spin.rotation.y = .55 + p * Math.PI * 2 + turn;
    const wide = narrow ? 1.75 : 1.32;
    let look = midY, dist = fit(tall * wide);
    look += (-.3 - look) * neck;             dist += (fit(narrow ? 1.35 : .98) - dist) * neck;
    look += (openTop * .47 - look) * open;   dist += (fit(openTop * (narrow ? (H < 620 ? 1.72 : 1.5) : 1.22)) - dist) * open;
    // On wide screens the object steps aside for the words; on phones it sits below them.
    const side = narrow ? -.13 * open : .19 * neck - .02 * open;
    const drop = narrow ? .1 + (H < 620 ? .05 * open : 0) : .02;
    const vh = 2 * dist * Math.tan(camera.fov * Math.PI / 360), vw = vh * camera.aspect;
    camera.position.set(-side * vw, look + drop * vh + .16 * dist * (1 - neck * .4), dist * .987);
    camera.lookAt(-side * vw, look + drop * vh, 0);
    shadow.material.opacity = 1 - open;
    renderer.render(scene, camera);

    const at = [1 - span(p, .14, .22), span(p, .26, .34) * (1 - span(p, .44, .5)), span(p, .56, .64) * (1 - span(p, .8, .86)), span(p, .92, .98)];
    if (openLink) { openLink.style.opacity = 1 - at[3]; openLink.style.visibility = at[3] > .98 ? 'hidden' : 'visible'; }
    steps.forEach((s, i) => { const o = at[i] ?? 0; s.style.opacity = o; s.style.visibility = o < .02 ? 'hidden' : 'visible'; s.style.setProperty('--in', 1 - o); });
    const lab = span(p, .62, .69) * (1 - span(p, .8, .85));
    tags.forEach((t) => {
      const m = part[t.dataset.part]; if (!m) return;
      const b = m.userData.box;
      v.set(b.max.x, (b.min.y + b.max.y) / 2 + m.position.y, 0).project(camera);
      t.style.transform = `translate(${((v.x + 1) / 2 * W + (narrow ? 8 : 18)).toFixed(1)}px, ${((1 - v.y) / 2 * H).toFixed(1)}px) translateY(-50%)`;
      t.style.opacity = lab; t.style.visibility = lab < .02 ? 'hidden' : 'visible';
    });
  }
  // A picture of the whole object as it stands now, also the part outside the screen. Used when a click opens the project (assets/site.js).
  el.snap = () => {
    draw();
    const spot = (y) => (1 - v.set(0, y, 0).project(camera).y) / 2 * H, topY = Math.max(...Object.values(part).map((m) => m.userData.box.max.y + m.position.y));
    const top = spot(topY), low = spot(whole.min.y + (part.bottle?.position.y || 0)), cx = (v.x + 1) / 2 * W, y0 = Math.min(0, Math.floor(top - 30)), y1 = Math.max(H, Math.ceil(low + 40)), r = canvas.getBoundingClientRect();
    const img = document.createElement('canvas'), tall = y1 - y0;
    shadow.visible = false; camera.setViewOffset(W, H, 0, y0, W, tall); renderer.setSize(W, tall, false); renderer.render(scene, camera);
    img.width = canvas.width; img.height = canvas.height; img.getContext('2d').drawImage(canvas, 0, 0);
    shadow.visible = true; camera.clearViewOffset(); renderer.setSize(W, H, false); draw();
    return { img, x: r.left, y: r.top + y0, w: W, full: tall, cx, top: top - y0, h: low - top };
  };
  function tick() {
    now += (want - now) * .14;
    if (!drag) { turn += vel; vel *= .94; }
    if (Math.abs(want - now) < .0004) now = want;
    draw();
    if (seen && (now !== want || drag || Math.abs(vel) > .0004)) requestAnimationFrame(tick); else running = false;
  }
  function wake() {
    if (document.hidden) { now = want; draw(); return; }   // hidden tabs get no animation frames
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  addEventListener('scroll', () => { readScroll(); if (seen) wake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { running = false; readScroll(); wake(); });
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) { readScroll(); wake(); } }).observe(el);
  new ResizeObserver(() => { size(); readScroll(); now = want; draw(); }).observe(canvas);

  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, from: e.clientX, y: e.clientY, far: 0 }; vel = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .009; drag.x = e.clientX; drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.from, e.clientY - drag.y)); if (drag.far > 6) el.classList.add('held'); turn += d; vel = d * .6; });
  const drop = () => { drag = null; el.classList.remove('held'); wake(); };
  canvas.addEventListener('pointerup', (e) => { const tap = drag && drag.far <= 6 && e.button === 0; drop(); if (tap) el.dispatchEvent(new CustomEvent('pick')); });      // a click opens the project, a drag turns the object
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); vel = e.key === 'ArrowLeft' ? -.05 : .05; wake(); } });

  size(); readScroll(); now = want; draw();
  el.classList.add('ready');
}
