/* A pack that slides apart: each layer rises out of the one below it. Used by the `anatomy` block in content/site.json.
   The model is a .glb with one mesh per part, standing on 0. `lift` in the block says how far each part rises.
   Meshes whose material is called "print" get the chosen artwork, so one model can show several designs. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, MeshBasicMaterial, PlaneGeometry, BoxGeometry, CanvasTexture, TextureLoader,
  Color, Vector3, Box3, PMREMGenerator, DirectionalLight, NeutralToneMapping, SRGBColorSpace, BackSide, PCFSoftShadowMap, GLTFLoader,
} from './vendor/three.bundle.js?v=7a8730b6';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);

export async function start(el, cfg, reduced) {
  const canvas = el.querySelector('canvas');
  const range = el.querySelector('input[type="range"]');
  const tags = [...el.querySelectorAll('.an-tag')];
  const inks = [...el.querySelectorAll('[data-print]')];
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(20, 1, 1, 200);
  const room = new Scene();
  const box = (c, k, w, h, d, x, y, z) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); };
  room.add(new Mesh(new BoxGeometry(20, 14, 20), new MeshBasicMaterial({ color: '#b4b4b2', side: BackSide })));
  box('#ffffff', 4.5, .2, 9, 8, 9, 2, 3);
  box('#ffffff', 3, 9, .2, 7, 0, 6.6, 1);
  box('#4a4a4a', 1, .2, 10, 8, -9.4, 0, 0);
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .03).texture;
  scene.environmentIntensity = .8;
  const key = new DirectionalLight('#ffffff', 1.5);
  key.position.set(9, 19, 12); key.target.position.set(0, 5, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 9, bottom: -9, near: 1, far: 50 });
  scene.add(key, key.target);

  const tl = new TextureLoader();
  const load = (src) => tl.loadAsync(src).then((t) => { t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; });
  const [gltf, ...maps] = await Promise.all([new GLTFLoader().loadAsync(cfg.model), ...cfg.prints.map((p) => load(p.src))]);

  const spin = new Group();
  scene.add(spin, gltf.scene);
  gltf.scene.updateMatrixWorld(true);
  const prints = new Set();
  const parts = cfg.parts.map((c) => {
    const o = gltf.scene.getObjectByName(c.id);
    if (!o) return null;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (m.material.name === 'black') m.material.color.set('#2c2c2c'); if (m.material.name === 'print') { m.material.color.set('#ffffff'); prints.add(m.material); } } });
    return { o, lift: c.lift, y: o.position.y, box: new Box3().setFromObject(o) };
  });
  parts.forEach((p) => p && spin.add(p.o));
  const ink = (k) => {
    prints.forEach((m) => { m.map = maps[k]; m.needsUpdate = true; });
    inks.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k)));
    wake();
  };

  const c2 = document.createElement('canvas'); c2.width = c2.height = 128;
  const g2 = c2.getContext('2d'), gr = g2.createRadialGradient(64, 64, 10, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(.5, 'rgba(0,0,0,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
  const ground = new Mesh(new PlaneGeometry(5.4, 5.4), new MeshBasicMaterial({ map: new CanvasTexture(c2), transparent: true, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.02;
  scene.add(ground);

  const real = parts.filter(Boolean);
  const shut = Math.max(...real.map((p) => p.box.max.y)), wide = Math.max(...real.map((p) => p.box.max.y + p.lift));
  let W = 1, H = 1, narrow = false, want = 0, now = 0, turn = 0, vel = 0, drag = null, running = false, seen = false, touched = false;
  const v = new Vector3();

  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    narrow = W < 760;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  function draw() {
    const e = ease(now);
    parts.forEach((p) => { if (p) p.o.position.y = p.y + p.lift * e; });
    spin.rotation.y = .5 + turn;   // front panel, with the back panel's jokes just round the corner
    const tall = shut + (wide - shut) * e;
    const dist = Math.max(tall, 6.4) * 1.2 / (2 * Math.tan(camera.fov * Math.PI / 360));
    camera.position.set(0, tall * .5 + dist * .3, dist * .954);
    camera.lookAt(0, tall * .5, 0);
    renderer.render(scene, camera);
    const show = clamp((now - .7) / .3);
    tags.forEach((t, i) => {
      const p = parts[i]; if (!p) return;
      const left = t.classList.contains('l');
      // Point at the bit of each layer that shows above the one below it.
      const top = p.box.max.y + p.lift, under = i + 1 < parts.length ? parts[i + 1] : null;
      const from = Math.max(p.box.min.y + p.lift, under ? under.box.max.y + under.lift : -9);
      v.set(0, (Math.min(top, top) + Math.min(from, top)) / 2, 0).project(camera);
      const y = (1 - v.y) / 2 * H;
      v.set(1.5, 0, 0).applyQuaternion(camera.quaternion).add(new Vector3(0, tall * .5, 0)).project(camera);
      const half = v.x / 2 * W;
      t.style.transform = `translate(${(W / 2 + (left ? -half : half)).toFixed(1)}px, ${y.toFixed(1)}px) translate(${left ? '-100%' : '0'}, -50%)`;
      t.style.opacity = show; t.style.visibility = show < .02 ? 'hidden' : 'visible';
    });
  }
  function tick() {
    if (!el.isConnected) { renderer.dispose(); return; }
    now += (want - now) * .07;
    if (Math.abs(want - now) < .0008) now = want;
    if (!drag) { turn += vel; vel *= .94; }
    draw();
    if (seen && (now !== want || drag || Math.abs(vel) > .0004)) requestAnimationFrame(tick); else running = false;
  }
  function wake() {
    if (document.hidden || reduced) { now = want; draw(); return; }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  const io = new IntersectionObserver((es) => {
    const e = es[es.length - 1];
    if (!el.isConnected) { io.disconnect(); renderer.dispose(); return; }
    seen = e.isIntersecting;
    if (e.intersectionRatio > .55 && !touched) { touched = true; want = 1; range.value = 100; }   // opens by itself once
    if (seen) wake();
  }, { threshold: [0, .56] });
  const ro = new ResizeObserver(() => { size(); draw(); });
  document.addEventListener('visibilitychange', () => { running = false; if (el.isConnected) wake(); });

  range.addEventListener('input', () => { touched = true; want = range.value / 100; wake(); });
  inks.forEach((b, k) => b.addEventListener('click', () => ink(k)));
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX }; vel = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .009; drag.x = e.clientX; turn += d; vel = d * .6; if (reduced) draw(); });
  const drop = () => { drag = null; if (reduced) vel = 0; wake(); };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopPropagation();   // arrows change project elsewhere on the page
    const d = e.key === 'ArrowLeft' ? -1 : 1;
    if (reduced) { turn += d * .4; draw(); } else { vel = d * .05; wake(); }
  });

  size(); ink(0); draw();
  ro.observe(canvas); io.observe(el);
  el.classList.add('ready');
}
