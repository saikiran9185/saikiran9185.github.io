/* The 3D magazine. Pages are pictures in media/magazines/<project>/01, 02, 03...
   Which project: magazine/?p=<project id>. How many pages: `issues` in content/site.json.
   Every sheet of paper is a real bending surface, so any page can be picked up, dragged over and let go.
   `fold` in `issues` adds a fold-out: a flap on the outer edge of both pages of one spread. The flaps lie closed over
   their pages while the sheets turn, and open by themselves when the spread is reached. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, ShadowMaterial, PlaneGeometry,
  BufferGeometry, BufferAttribute, CanvasTexture, Texture, Color, Vector3, DirectionalLight, AmbientLight, NoToneMapping,
  SRGBColorSpace, PCFShadowMap, FrontSide, BackSide, DoubleSide,
} from '../assets/vendor/three.bundle.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); };
const embed = new URLSearchParams(location.search).has('embed');   // shown inside another website
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let W = 2.25; const H = 2.97;      // 225 x 297 mm; `size` in `issues` ([width, height] in mm) sets another shape
const NX = 34, NY = 8;             // how finely a sheet can bend

const canvas = $('#view');

boot().catch((err) => { console.error(err); });

async function boot() {
  const data = await fetch('../content/site.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('site.json'); return r.json(); });
  const list = data.issues.filter((x) => x.pages && data.projects.some((p) => p.id === x.id));
  const want = new URLSearchParams(location.search).get('p');
  const issue = list.find((x) => x.id === want) || list[0];
  const project = data.projects.find((p) => p.id === issue.id);
  const count = issue.pages;
  if (issue.size) W = H * issue.size[0] / issue.size[1];
  const src = (n) => `../media/magazines/${issue.id}/${String(n).padStart(2, '0')}.${issue.ext || 'jpg'}${issue.v ? `?v=${issue.v}` : ''}`;

  document.title = `${project.title} magazine · Saikiran Chepuri`;
  $('#name').textContent = project.title;
  $('#project').href = `../#${issue.id}`;
  canvas.setAttribute('aria-label', `${project.title}, a magazine of ${count} pages. Use the left and right arrow keys to turn the pages.`);
  const after = list[(list.indexOf(issue) + 1) % list.length];
  $('#more').textContent = `Next: ${data.projects.find((p) => p.id === after.id).title}`;
  $('#more').href = `?p=${after.id}`;
  if (embed) {
    document.body.classList.add('embed');
    $('#more').textContent = 'Open full size'; $('#more').href = `?p=${issue.id}`; $('#more').target = '_blank'; $('#more').rel = 'noopener';
  }
  share(issue, project);

  // The whole magazine as one file: media/magazines/<project>/<project>.pdf. `pdf` in `issues` is its size in MB.
  const file = issue.pdf && { href: src(1).replace(/\/01\.[a-z]+/, `/${issue.id}.pdf`), name: `${project.title} - Saikiran Chepuri.pdf`, size: issue.pdf < 1 ? 'less than 1 MB' : `${Math.round(issue.pdf)} MB` };
  const pdf = $('#pdf'); pdf.hidden = !file;
  if (file) { pdf.href = file.href; pdf.download = file.name; pdf.title = `The whole magazine, ${file.size}`; pdf.setAttribute('aria-label', `Download the magazine as a PDF, ${file.size}`); }

  // The fold-out: `at` is its left page, `flap` the width of a flap in mm, `back` the colour of the outside of the flaps.
  const fold = issue.fold && { at: issue.fold.at, w: H * issue.fold.flap / issue.size[1], back: issue.fold.back || '#ffffff', src: (side) => src(1).replace('/01.', side < 0 ? '/fold-left.' : '/fold-right.') };

  try { read({ count, src, fold, back: issue.spine }); } catch (err) {
    console.error(err);
    document.body.classList.add('plain');
    $('#flat').hidden = false;
    const flat = (url, alt, w) => `<img src="${url}" alt="${alt}" loading="lazy" width="1200" height="${Math.round(1200 * H / w)}">`;
    $('#flat').innerHTML = (file ? '<p><a id="flat-pdf">Download the PDF</a></p>' : '') + Array.from({ length: count }, (_, i) => (fold?.at === i + 1 ? flat(fold.src(-1), 'Fold-out, left flap', fold.w) : '')
      + flat(src(i + 1), `Page ${i + 1}`, W) + (fold?.at === i ? flat(fold.src(1), 'Fold-out, right flap', fold.w) : '')).join('');
    if (file) Object.assign($('#flat-pdf'), { href: file.href, download: file.name });
  }
}

// The window with the code that puts this magazine on another website.
function share(issue, project) {
  const box = $('#embed'), code = $('#code'), from = $('#from'), here = () => Number(location.hash.slice(1)) || 1;
  const write = () => {
    const url = new URL(`?p=${issue.id}&embed=1${from.checked && here() > 1 ? `#${here()}` : ''}`, (/^(localhost|127\.)/.test(location.hostname) ? 'https://saikiran9185.github.io' : location.origin) + location.pathname);   // a preview still gives the public address
    const name = `${project.title}, 3D magazine`.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    code.value = `<iframe src="${url.href.replace(/&/g, '&amp;')}" title="${name}" width="100%" height="600" style="border:0" allowfullscreen loading="lazy"></iframe>`;
    $('#copied').textContent = '';
  };
  $('#share').onclick = () => { $('#from-page').textContent = here(); from.closest('label').hidden = here() < 2; write(); box.showModal(); code.select(); };
  from.onchange = write;
  $('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText(code.value); $('#copied').textContent = 'Copied'; }
    catch { code.focus(); code.select(); $('#copied').textContent = 'Press Ctrl or Cmd + C to copy'; }
  };
  $('#shut').onclick = () => box.close();
  box.onclick = (e) => { if (e.target === box) box.close(); };
}

function read({ count, src, fold, back }) {
  const L = Math.ceil(count / 2);                       // sheets; sheet k carries pages 2k+1 (front) and 2k+2 (back)
  const TH = clamp(.1 / L, .0035, .014);                // distance between sheets in the pile

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NoToneMapping;                 // printed colours stay as they were designed
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, .5, 60);

  // A page lying flat gets a total light of 1, so white paper is white and colours are true.
  scene.add(new AmbientLight('#ffffff', Math.PI * .7));
  const sun = new DirectionalLight('#ffffff', Math.PI * .345);
  sun.position.set(-2.6, 3.4, 7.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const span = fold ? 4.6 : 3.6;                        // an open fold-out is wider than a spread
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: 3.4, bottom: -3.4, near: 1, far: 16 });
  sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .012;
  scene.add(sun);
  const behind = new DirectionalLight('#ffffff', Math.PI * .345);   // for the back cover
  behind.position.set(2.6, 3.4, -7.2);
  scene.add(behind);

  const ground = new Mesh(new PlaneGeometry(14, 10), new ShadowMaterial({ opacity: .13 }));
  ground.position.z = -.012; ground.receiveShadow = true;
  scene.add(ground);

  // Soft contact shadow under each half.
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 338;
  const sg = sc.getContext('2d'); sg.filter = 'none';
  sg.shadowColor = 'rgba(20,20,16,.62)'; sg.shadowBlur = 26; sg.shadowOffsetX = 1000;
  sg.fillStyle = '#000'; sg.fillRect(-1000 + 34, 34, 188, 270);
  const soft = new CanvasTexture(sc);
  const pool = [1, -1].map((side) => {
    const m = new Mesh(new PlaneGeometry(W * 256 / 188, H * 338 / 270), new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }));
    m.position.set(side * W / 2 + .03, -.05, -.02); scene.add(m); return m;
  });

  /* ---------- the sheets ---------- */

  const blank = document.createElement('canvas'); blank.width = blank.height = 4;
  const bg = blank.getContext('2d'); bg.fillStyle = '#fff'; bg.fillRect(0, 0, 4, 4);
  const paper = new CanvasTexture(blank); paper.colorSpace = SRGBColorSpace;

  const idx = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const n1 = (NX + 1) * (NY + 1);
  const uvA = new Float32Array(n1 * 2), uvB = new Float32Array(n1 * 2);
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const q = (j * (NX + 1) + i) * 2; uvA[q] = i / NX; uvB[q] = 1 - i / NX; uvA[q + 1] = uvB[q + 1] = j / NY; }

  const book = new Group(); scene.add(book);
  const sheets = Array.from({ length: L }, (_, k) => {
    const pos = new BufferAttribute(new Float32Array(n1 * 3), 3), nor = new BufferAttribute(new Float32Array(n1 * 3), 3);
    const make = (uv, side) => {
      const g = new BufferGeometry();
      g.setIndex(idx); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', new BufferAttribute(uv, 2));
      const m = new Mesh(g, new MeshPhysicalMaterial({ map: paper, roughness: .7, specularIntensity: .22, side, shadowSide: DoubleSide }));
      m.frustumCulled = false; m.receiveShadow = true; book.add(m); return m;
    };
    const front = make(uvA, FrontSide), back = make(uvB, BackSide);
    front.castShadow = true;
    return { k, pos, nor, front, back, a: 0, v: 0, to: 0, tw: 0, hinge: 0 };
  });

  const SP = 10;   // the spine: a strip that wraps from cover to back cover
  const spine = new Mesh(new PlaneGeometry(1, H, SP, 1), new MeshStandardMaterial({ color: '#ddd', roughness: .6, side: DoubleSide }));
  spine.frustumCulled = false; book.add(spine);

  const openness = () => { let p = 0; for (const s of sheets) p += s.a; return p; };

  function bend(s, open) {
    const { k } = s;
    const right = (L - 1 - k) * TH, left = k * TH;                       // height in the right and left pile
    const sink = 1 - .88 * open;                                         // open pages dive into the fold together
    const hR = right * sink, hL = left * sink;
    const hz = s.hinge = mix(hR, hL, s.a);
    const top = Math.max(TH, (L - 1) * TH);
    const roll = (h) => open * (.028 + .03 * h / top);                   // the soft roll of paper beside the fold
    const rR = roll(right), rL = roll(left), p = s.pos.array, n = s.nor.array;
    for (let j = 0; j <= NY; j++) {
      const v = j / NY;
      const a = clamp(s.a + .05 * Math.sin(Math.PI * s.a) * (v - .5) * 2 * s.tw);
      const curl = .86 * Math.sin(2 * Math.PI * a), sag = .3 * clamp(s.v * .35, -1, 1) * Math.sin(Math.PI * a);
      let x = 0, z = 0; const ds = W / NX;
      for (let i = 0; i <= NX; i++) {
        const u = i / NX;
        if (i) { const um = u - .5 / NX, th = Math.PI * a + curl * (um - .5) - sag * um * um; x += Math.cos(th) * ds; z += Math.sin(th) * ds; }
        const th = Math.PI * a + curl * (u - .5) - sag * u * u;
        const e = smooth(u / .24), g = (u / .1) * Math.exp(1 - u / .1);
        const off = mix((right - hR) * e + rR * g, -((left - hL) * e + rL * g), a);
        const q = (j * (NX + 1) + i) * 3;
        p[q] = x - Math.sin(th) * off; p[q + 1] = (v - .5) * H; p[q + 2] = hz + z + Math.cos(th) * off;
      }
      for (let i = 0; i <= NX; i++) {
        const row = j * (NX + 1), A = (row + Math.max(0, i - 1)) * 3, B = (row + Math.min(NX, i + 1)) * 3, q = (row + i) * 3;
        const dx = p[B] - p[A], dz = p[B + 2] - p[A + 2], l = Math.hypot(dx, dz) || 1;
        n[q] = -dz / l; n[q + 1] = 0; n[q + 2] = dx / l;
      }
    }
    s.pos.needsUpdate = s.nor.needsUpdate = true;
  }

  function wrapSpine(P) {
    const a = sheets[L - 1].hinge, b = sheets[0].hinge, r = Math.abs(b - a) / 2 + .004, dir = 1 - 2 * P / L;
    const g = spine.geometry.attributes.position;
    for (let i = 0; i <= SP; i++) {
      const t = i / SP, z = mix(a - .002, b + .0015, t), x = -dir * r * Math.sin(Math.PI * t) * .8 + dir * .004;
      g.setXYZ(i, x, H / 2, z); g.setXYZ(i + SP + 1, x, -H / 2, z);
    }
    g.needsUpdate = true; spine.geometry.computeVertexNormals();
  }

  /* ---------- the fold-out ---------- */

  const NF = 18, GAP = TH * .3;                         // a closed flap lies this far above its page
  const foldM = fold ? fold.at / 2 : -1;                // sheets turned when the fold-out shows
  const flaps = !fold ? [] : [-1, 1].map((side) => {
    const n = (NF + 1) * (NY + 1), pos = new BufferAttribute(new Float32Array(n * 3), 3), nor = new BufferAttribute(new Float32Array(n * 3), 3);
    const ix = [], uv = new Float32Array(n * 2);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NF; i++) { const a = j * (NF + 1) + i, b = a + 1, c = a + NF + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NF; i++) { const q = (j * (NF + 1) + i) * 2; uv[q] = side > 0 ? i / NF : 1 - i / NF; uv[q + 1] = j / NY; }
    const make = (face, mat) => {
      const g = new BufferGeometry();
      g.setIndex(ix); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', new BufferAttribute(uv, 2));
      const m = new Mesh(g, new MeshPhysicalMaterial({ ...mat, side: face, shadowSide: DoubleSide }));
      m.frustumCulled = false; m.receiveShadow = true; book.add(m); return m;
    };
    // The printed side carries on from the page it hangs on: the back of the left sheet, the front of the right one.
    const art = make(side > 0 ? FrontSide : BackSide, { map: paper, roughness: .7, specularIntensity: .22 });
    const back = make(side > 0 ? BackSide : FrontSide, { color: new Color(fold.back), roughness: .46, specularIntensity: .5 });
    back.castShadow = true;
    const shade = new Mesh(new PlaneGeometry(fold.w * 256 / 188, H * 338 / 270), new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0 }));
    shade.position.set(side * (W + fold.w / 2), -.05, -.021); scene.add(shade);
    return { side, sheet: sheets[side < 0 ? foldM - 1 : foldM], pos, nor, art, back, shade, o: 0, v: 0, to: 0 };   // o: 0 closed, 1 open
  });
  let beat = 0;                                         // the short wait before the flaps open by themselves
  const atFold = () => !!fold && goal() === foldM;
  const shutFlaps = () => flaps.every((f) => f.o < .03 && !f.to);
  const flapTo = (o, now) => { for (const f of flaps) { f.to = o; if (now) { f.o = o; f.v = 0; } } };

  function hang(f) {
    const { side, sheet, o } = f, S = sheet.pos.array, N = sheet.nor.array, p = f.pos.array, n = f.nor.array, row = NX + 1;
    const w = smooth((.14 - o) / .14), ds = fold.w / NF, lag = clamp(f.v * .16, -.7, .7) * Math.sin(Math.PI * o), arc = .34 * Math.sin(Math.PI * o);
    for (let j = 0; j <= NY; j++) {
      const e = (j * row + NX) * 3; let th = Math.atan2(S[e + 2] - S[e - 1], S[e] - S[e - 3]); if (th < -Math.PI / 2) th += 2 * Math.PI;
      let x = S[e], z = S[e + 2];
      for (let i = 0; i <= NF; i++) {
        const t = i / NF, q = (j * (NF + 1) + i) * 3;
        if (i) { const a = th + side * ((1 - o) * Math.PI + .05 * o + (lag - arc) * (t - .5 / NF - .5)); x += Math.cos(a) * ds; z += Math.sin(a) * ds; }
        let X = x, Z = mix(z, TH * .5, o * o * smooth(t));                      // an open flap comes down to the table
        if (w > 0) {                                                            // a closed flap follows the page under it
          const u = NX * (1 - t * fold.w / W), i0 = Math.min(NX - 1, Math.floor(u)), k = u - i0, A = (j * row + i0) * 3, B = A + 3;
          X = mix(X, mix(S[A], S[B], k) + side * GAP * mix(N[A], N[B], k), w); Z = mix(Z, mix(S[A + 2], S[B + 2], k) + side * GAP * mix(N[A + 2], N[B + 2], k), w);
        }
        p[q] = X; p[q + 1] = S[e + 1]; p[q + 2] = Z;
      }
      for (let i = 0; i <= NF; i++) {
        const r = j * (NF + 1), A = (r + Math.max(0, i - 1)) * 3, B = (r + Math.min(NF, i + 1)) * 3, q = (r + i) * 3;
        const dx = p[B] - p[A], dz = p[B + 2] - p[A + 2], l = Math.hypot(dx, dz) || 1;
        n[q] = -dz / l; n[q + 1] = 0; n[q + 2] = dx / l;
      }
    }
    f.pos.needsUpdate = f.nor.needsUpdate = true;
    f.shade.material.opacity = smooth(o * 1.6 - .6);
  }

  /* ---------- pictures ---------- */

  const tex = new Map(); const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const target = (n) => { const s = sheets[(n - 1) >> 1]; return n % 2 ? s.front : s.back; };
  function fetchPage(n) {
    if (n < 1 || n > count || tex.has(n)) return tex.get(n)?.done;
    const im = new Image(); im.src = src(n);
    const rec = { im, t: null };
    tex.set(n, rec);
    rec.done = im.decode().then(() => {
      if (tex.get(n) !== rec) return;
      const t = new Texture(im); t.colorSpace = SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true;
      renderer.initTexture(t);
      rec.t = t; target(n).material.map = t; wake();
      if (n === 1) tintSpine(im);
    }).catch(() => { tex.delete(n); });
    return rec.done;
  }
  function fetchFlap(f) {
    if (f.im) return;
    const im = f.im = new Image(); im.src = fold.src(f.side);
    im.decode().then(() => {
      const t = new Texture(im); t.colorSpace = SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true;
      renderer.initTexture(t); f.art.material.map = t; wake();
    }).catch(() => { f.im = null; });
  }
  // Only the pages near the open one are kept in memory.
  function keepNear() {
    const at = Math.round(goal()) * 2, reach = narrow() ? 6 : 8;
    if (fold && Math.abs(at - fold.at) <= reach) flaps.forEach(fetchFlap);
    for (let d = 0; d <= reach; d++) { fetchPage(at + 1 + d); fetchPage(at - d); }
    for (const [n, r] of tex) if (Math.abs(n - at) > reach + 6) { target(n).material.map = paper; r.t?.dispose(); tex.delete(n); }
  }
  function tintSpine(im) {                             // the colour of the left edge of the cover, or `spine` in `issues`
    if (back) { spine.material.color = new Color(back); return; }
    const c = document.createElement('canvas'); c.width = 1; c.height = 1;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, im.naturalHeight * .4, im.naturalWidth * .02, im.naturalHeight * .5, 0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data; spine.material.color = new Color(`rgb(${d[0]},${d[1]},${d[2]})`);
  }

  /* ---------- where we are ---------- */

  const narrow = () => canvas.clientWidth < canvas.clientHeight * .95;   // one page at a time on upright screens
  let page = 1;                                         // the page being read
  const goal = () => sheets.reduce((n, s) => n + s.to, 0);
  const leafOf = (n) => Math.floor(n / 2);              // how many sheets are turned when page n shows

  const single = () => narrow() && !atFold();           // the fold-out always shows both its pages
  function show(n, quick) {
    const was = page;
    page = clamp(Math.round(n), 1, count);
    if (fold && narrow() && page === fold.at + 1) page = was === fold.at ? Math.min(count, page + 1) : fold.at;
    const m = leafOf(page), now = quick || calm, stay = atFold() && m === foldM && !quick;
    for (const s of sheets) { s.to = s.k < m ? 1 : 0; if (now) { s.a = s.to; s.v = 0; } }
    if (fold && !stay) {
      beat = m === foldM && !now ? .7 : 0;
      flapTo(m === foldM && now ? 1 : 0, now);
      if (m === foldM) tell(narrow() ? 'Drag sideways to go on.' : 'Click a flap to fold it in or out.', 'Swipe to go on. Pinch to zoom.');
      else if (leafOf(was) === foldM) quiet();
    }
    label(); keepNear(); wake();
  }
  function step(d) {
    if (narrow()) return show(page + (d > 0 && fold?.at === page ? 2 : d));
    const m = clamp(leafOf(page) + d, 0, L);
    show(m === 0 ? 1 : Math.min(count, m * 2));
  }
  function label() {
    const m = leafOf(page), one = single();
    const text = one || m === 0 || m * 2 >= count ? `${page} of ${count}` : `${m * 2}\u2013${m * 2 + 1} of ${count}`;
    $('#where').textContent = text;
    $('#prev').disabled = page === 1; $('#next').disabled = one ? page === count : m === L;
    document.body.classList.toggle('end', page === count);
    const r = $('#slide'); r.max = narrow() ? count - 1 : L; r.value = narrow() ? page - 1 : m; r.setAttribute('aria-valuetext', `Page ${text}`);
    history.replaceState(null, '', page > 1 ? `#${page}` : location.pathname + location.search);
  }

  /* ---------- camera ---------- */

  const cam = { yaw: calm ? -.34 : -1.5, pitch: .3, x: W / 2, y: 0, zoom: 1, d: 12 };
  const look = { yaw: null, pitch: null };              // set while the visitor turns the magazine in the hand
  let zoomed = 1, panX = 0, panY = 0, spinV = 0;
  const tanV = Math.tan(camera.fov * Math.PI / 360);
  let free = 1;                                         // share of the window height between the two lines of controls

  function aim(dt) {
    const P = openness(), one = single();
    const shutF = 1 - clamp(P), shutB = clamp(P - (L - 1)), shut = Math.max(shutF, shutB);
    const f = clamp((zoomed - 1) * 1.4);
    const [fl, fr] = flaps.map((f) => fold.w * Math.max(f.o, f.to));      // the camera makes room before a flap opens
    const cx = one && shut < .5 ? (page % 2 ? W / 2 : -W / 2) : mix(0, W / 2, shutF) - W / 2 * shutB + ((fr || 0) - (fl || 0)) / 2;
    const wide = (one ? W : mix(W * 2, W, shut)) + (fr || 0) + (fl || 0);
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const base = Math.max(H * (one ? 1.06 : mix(1.04, 1.14, shut)) / (2 * tanV * free), wide * (one ? 1.08 : 1.12) / (2 * tanV * aspect)) + .3;
    const yaw = look.yaw ?? mix(0, shutB > shutF ? .3 : -.34, smooth(shut * 1.2 - .1));
    const pitch = look.pitch ?? mix(.4, .24, shut);
    const t = calm ? 1 : 1 - Math.exp(-dt * 5.2);
    cam.yaw += (yaw * (1 - f) - cam.yaw) * t; cam.pitch += (pitch * (1 - f) - cam.pitch) * t;
    cam.x += (cx + panX - cam.x) * t; cam.y += (panY - cam.y) * t;
    cam.d += (base / zoomed - cam.d) * t;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.x + Math.sin(cam.yaw) * cp * cam.d, cam.y - Math.sin(cam.pitch) * cam.d, Math.cos(cam.yaw) * cp * cam.d);
    camera.lookAt(cam.x, cam.y, 0);
    camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, 0, canvas.clientHeight * (1 - free) * .22 * (1 - f), canvas.clientWidth, canvas.clientHeight);
    return Math.abs(base / zoomed - cam.d) + Math.abs(cx + panX - cam.x) + Math.abs(panY - cam.y) + Math.abs(yaw * (1 - f) - cam.yaw) + Math.abs(pitch * (1 - f) - cam.pitch) > .002;
  }

  /* ---------- drawing ---------- */

  let last = 0, going = false, held = null;
  function move(dt) {
    let busy = false;
    const gap = .16;
    const waiting = sheets.filter((s) => s.a !== s.to).length;
    const k = 30 + Math.min(80, waiting * 9), c = 2 * Math.sqrt(k) * .92;
    if (beat && !waiting && !held) { beat = Math.max(0, beat - dt); busy = true; if (!beat) flapTo(1); }
    for (const f of flaps) {
      if (held?.flap === f) { busy = true; continue; }
      if (f.o === f.to && !f.v) continue;
      const kf = waiting ? 90 : 15;                     // quick when a page is waiting to turn
      f.v += ((f.to - f.o) * kf - f.v * 2 * Math.sqrt(kf) * .95) * dt; f.o = clamp(f.o + f.v * dt);
      if (Math.abs(f.to - f.o) < .0015 && Math.abs(f.v) < .05) { f.o = f.to; f.v = 0; } else busy = true;
    }
    if (waiting && !shutFlaps()) return true;           // no sheet turns before the flaps are in
    for (const s of sheets) {
      if (held?.sheet === s) { busy = true; continue; }
      if (s.a === s.to && !s.v) continue;
      s.v += ((s.to - s.a) * k - s.v * c) * dt;
      s.a = clamp(s.a + s.v * dt);
      if (Math.abs(s.to - s.a) < .0015 && Math.abs(s.v) < .06) { s.a = s.to; s.v = 0; s.tw = 0; } else busy = true;
    }
    // Paper cannot pass through paper: each sheet stays behind the one before it.
    for (let i = 1; i < L; i++) { const b = sheets[i - 1], s = sheets[i]; if (b.a < 1 && s.a > 0 && s.to === 1) s.a = Math.min(s.a, Math.max(0, b.a - gap * Math.min(1, (1 - b.a) * 6))); }
    for (let i = L - 2; i >= 0; i--) { const b = sheets[i + 1], s = sheets[i]; if (b.a > 0 && s.a < 1 && s.to === 0) s.a = Math.max(s.a, Math.min(1, b.a + gap * Math.min(1, b.a * 6))); }
    return busy;
  }
  function draw(dt) {
    const P = openness(), open = smooth(clamp(Math.min(P, L - P)));
    for (const s of sheets) bend(s, open);
    for (const f of flaps) hang(f);
    wrapSpine(P);
    pool[0].material.opacity = clamp(L - P); pool[1].material.opacity = clamp(P);
    const moving = aim(dt);
    renderer.render(scene, camera);
    return moving;
  }
  function frame(now) {
    const dt = Math.min(.034, (now - last) / 1000 || .016); last = now;
    if (Math.abs(spinV) > .0005 && !held) { look.yaw += spinV; spinV *= .93; }
    const a = move(dt / 2), b = move(dt / 2), d = draw(dt);
    if (a || b || d || held || Math.abs(spinV) > .0005) requestAnimationFrame(frame); else going = false;
  }
  function wake() {
    if (document.hidden) { if (beat) { beat = 0; flapTo(1); } for (const s of [...sheets, ...flaps]) if (held?.sheet !== s && held?.flap !== s) { if ('o' in s) s.o = s.to; else s.a = s.to; s.v = 0; } draw(10); return; }   // hidden tabs get no frames
    if (!going) { going = true; last = performance.now(); requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', () => { going = false; wake(); });

  /* ---------- hands ---------- */

  const coarse = matchMedia('(pointer: coarse)').matches;
  function tell(mouse, touch) { const h = $('#hint'); h.textContent = coarse ? touch : mouse; h.classList.remove('gone'); }

  const ray = new Vector3(), dirv = new Vector3();
  function spot(e) {                                    // where the pointer touches the table, in magazine units
    const r = canvas.getBoundingClientRect();
    ray.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, .5).unproject(camera);
    dirv.copy(ray).sub(camera.position);
    const t = -camera.position.z / dirv.z;
    if (!(t > 0)) return null;
    return { x: camera.position.x + dirv.x * t, y: camera.position.y + dirv.y * t };
  }
  const flapAt = (side) => (atFold() ? flaps.find((f) => f.side === side) : null);
  // The flap under the pointer: beyond the page when it is open, on the page when it is closed.
  function overFlap(q, side) {
    const f = flapAt(side); if (!f || beat) return null;
    const x = Math.abs(q.x); return (f.o > .5 ? x > W : x > W - fold.w) ? f : null;
  }
  function pageAt(q) {                                  // 1 = the right page, -1 = the left page, 0 = off the paper
    if (!q || Math.abs(q.y) > H / 2 || Math.abs(q.x) > W + (flapAt(Math.sign(q.x))?.o > .5 ? fold.w : 0)) return 0;
    const m = goal();
    if (q.x >= 0) return m < L ? 1 : 0;
    return m > 0 ? -1 : 0;
  }
  const fingers = new Map(); let pinch = null;
  function zoomTo(z, q) {
    const was = zoomed; zoomed = clamp(z, 1, 3.2);
    if (zoomed < 1.04) { zoomed = 1; panX = panY = 0; } else if (q && was === 1) { const cx = cam.x; panX = clamp(q.x - cx, -W, W) * .7; panY = clamp(q.y, -H / 2, H / 2) * .7; }
    limit(); if (zoomed > 1) quiet(); document.body.classList.toggle('close', zoomed > 1); $('#zoom').textContent = zoomed > 1 ? 'Zoom out' : 'Zoom in'; $('#zoom').setAttribute('aria-pressed', String(zoomed > 1)); wake();
  }
  const limit = () => { const w = single() ? W / 2 : W + (atFold() ? fold.w : 0); panX = clamp(panX, -w, w); panY = clamp(panY, -H / 2, H / 2); };
  const quiet = () => $('#hint').classList.add('gone');

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); spinV = 0;
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; if (held?.sheet) letGo(0); if (held?.flap) held.flap.to = Number(held.flap.o > .5); held = null; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoomed }; return; }
    const q = spot(e), side = pageAt(q);
    held = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, side, q, moved: 0, sheet: null, dx: 0, t: e.timeStamp };
    canvas.classList.add('held'); wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
    if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; zoomTo(pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, spot(a)); return; }
    if (!held) { if (e.pointerType === 'mouse') canvas.classList.toggle('page', zoomed === 1 && !!pageAt(spot(e))); return; }
    const dx = e.clientX - held.lx, dy = e.clientY - held.ly; held.lx = e.clientX; held.ly = e.clientY;
    held.moved = Math.max(held.moved, Math.hypot(e.clientX - held.x, e.clientY - held.y));
    held.dx = held.dx * .6 + dx * .4;
    if (held.moved < 5 || held.done) return;
    if (zoomed > 1) { const u = 2 * cam.d * tanV / canvas.clientHeight; panX -= dx * u; panY += dy * u; limit(); return wake(); }
    if (!held.side) { look.yaw = (look.yaw ?? cam.yaw) - dx * .008; look.pitch = clamp((look.pitch ?? cam.pitch) + dy * .006, -.5, 1.15); return wake(); }
    if (narrow() && !held.sheet && (e.clientX - held.x) * held.side > 0) {      // a swipe away from the fold: the other page of the spread
      if (held.moved > 36) { held.done = true; quiet(); step(e.clientX < held.x ? 1 : -1); }
      return;
    }
    if (held.flap) {
      const q = spot(e); if (!q) return;
      const f = held.flap, was = f.o;
      f.o = clamp(1 - Math.acos(clamp((q.x * f.side - W) / held.grab, -1, 1)) / Math.PI, .004, .996); f.v = (f.o - was) * 20;
      quiet(); return wake();
    }
    if (!held.sheet && atFold()) {
      const out = (e.clientX - held.x) * held.side > 0, f = narrow() ? null : overFlap(held.q, held.side);
      if (f && (f.o > .5) !== out) { held.flap = f; held.grab = Math.max(fold.w * .35, Math.abs(Math.abs(held.q.x) - W)); f.v = 0; return wake(); }
      if (!shutFlaps() || beat) {                       // the flaps go in first, then the page turns by itself
        if (held.moved > 36) { held.done = true; quiet(); step(e.clientX < held.x ? 1 : -1); }
        return;
      }
      if (out) return;
    }
    if (!held.sheet) {
      const m = goal(), s = sheets[held.side > 0 ? m : m - 1];
      if (!s) return;
      held.sheet = s; held.grab = Math.max(W * .3, Math.abs(held.q.x)); s.tw = clamp(-held.q.y / (H / 2), -1, 1); s.v = 0;
    }
    const q = spot(e); if (!q) return;
    const s = held.sheet, was = s.a;
    s.a = clamp(Math.acos(clamp(q.x / held.grab, -1, 1)) / Math.PI, .004, .996); s.v = (s.a - was) * 20;
    const lo = sheets[s.k + 1]?.a ?? 0, hi = sheets[s.k - 1]?.a ?? 1; s.a = clamp(s.a, lo > 0 ? lo + .1 : 0, hi < 1 ? hi - .1 : 1);
    quiet(); wake();
  });
  function letGo(dx) {
    const s = held.sheet, over = Math.abs(dx) > 3 ? dx < 0 : s.a > .5;
    held = null;
    const m = over ? s.k + 1 : s.k;
    show(narrow() ? (over ? s.k * 2 + 2 : s.k * 2 + 1) : m === 0 ? 1 : Math.min(count, m * 2));
  }
  const up = (e) => {
    fingers.delete(e.pointerId); canvas.classList.remove('held');
    if (pinch) { if (!fingers.size) pinch = null; return; }
    if (!held) return;
    const h = held;
    if (h.sheet) return letGo(e.type === 'pointercancel' ? 0 : h.dx);
    held = null;
    if (h.flap) { const dx = h.dx * h.flap.side; h.flap.to = Math.abs(dx) > 3 ? Number(dx > 0) : Number(h.flap.o > .5); return wake(); }
    if (h.done) return;
    if (e.type === 'pointercancel') return;
    if (h.moved < 5) {
      if (zoomed > 1) return zoomTo(1);
      const f = h.side && !narrow() && overFlap(h.q, h.side);
      if (f) { quiet(); f.to = f.o > .5 ? 0 : 1; return wake(); }
      if (h.side) { quiet(); step(h.side); }
    } else if (zoomed === 1 && !h.side) { spinV = calm ? 0 : -h.dx * .008; quiet(); wake(); }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  const wh = { last: -1e9, done: -1e9, low: 1e9, top: 0, sum: 0 };      // one push turns one page; what a trackpad rolls on by itself does not count
  canvas.addEventListener('wheel', (e) => {
    if (embed && zoomed === 1 && !e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) return;   // the website around it keeps scrolling
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) return zoomTo(zoomed * Math.exp(-e.deltaY * .01), spot(e));
    if (zoomed > 1) { const u = 2 * cam.d * tanV / canvas.clientHeight; panX += e.deltaX * u; panY -= e.deltaY * u; limit(); return wake(); }
    const now = e.timeStamp, by = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1), d = Math.abs(by), wait = now - wh.done;
    if (now - wh.last > 170) Object.assign(wh, { done: -1e9, low: 1e9, top: 0, sum: 0 });
    wh.last = now; wh.low = wait < 300 ? d : Math.min(wh.low, d); wh.top = Math.max(wh.top, d);
    if (now - wh.done < 300 || (wh.done > 0 && !(d > wh.low * 1.6 + 6) && !(wait > 620 && d > wh.top * .7))) { wh.sum = 0; return; }
    wh.sum += by;
    if (Math.abs(wh.sum) > 30) { step(Math.sign(wh.sum)); quiet(); Object.assign(wh, { done: now, low: d, top: d, sum: 0 }); }
  }, { passive: false });

  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  $('#slide').oninput = (e) => { const v = Number(e.target.value); show(narrow() ? v + 1 : v === 0 ? 1 : Math.min(count, v * 2)); };
  $('#zoom').onclick = () => zoomTo(zoomed > 1 ? 1 : narrow() ? (atFold() ? 3.2 : 2.1) : 1.9);
  addEventListener('keydown', (e) => {
    if ($('#embed').open || e.target.id === 'slide' || e.metaKey || e.ctrlKey || e.altKey) return;
    const f = { ArrowRight: () => step(1), ArrowLeft: () => step(-1), Home: () => show(1), End: () => show(count), '+': () => zoomTo(zoomed * 1.4), '=': () => zoomTo(zoomed * 1.4), '-': () => zoomTo(zoomed / 1.4), Escape: () => { look.yaw = look.pitch = null; zoomTo(1); } }[e.key];
    if (f) { e.preventDefault(); quiet(); f(); }
  });

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    free = $('main').clientHeight / h;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); label(); wake();
  }
  $('#foot').hidden = false;
  tell($('#hint').textContent, 'Swipe a page to turn it. Pinch to zoom.');
  show(Number(location.hash.slice(1)) || 1, true);
  new ResizeObserver(size).observe(canvas);
  size();
  Promise.race([fetchPage(page) || Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]).then(() => { document.body.classList.add('on'); wake(); });
}
