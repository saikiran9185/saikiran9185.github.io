// `boxes`: a bento grid that takes the shape of its pictures. Every box is exactly as wide and high as the picture in it, so nothing is cut and nothing stays empty, and the gap is the same everywhere.
// From one grid to the next: the picture that changes turns over like a mirror, in the direction of the hand; a picture that gets another place turns with it; all others glide. A picture that is clicked is lifted and flies to the big place, above the others. A picture is always whole, and there is only one of it.
// Any work can come into any box: sideways brings another kind of work, up and down another one of the same kind. A click makes a picture big and the others make room.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const KEEP = 40, KEEP_BIG = 60, KEY = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] }, BEAT = ['x', 'y', 'big', 'x', 'y', 'x', 'big', 'y'];

export function start(root, cfg, { reduced, scroller, still = false }) {
  const stage = root.querySelector('.bx-g'), say = root.querySelector('.bx-n'), pause = root.querySelector('.bx-p'), phone = matchMedia('(max-width: 760px)'), stop = new AbortController(), on = { signal: stop.signal };
  const works = cfg.works, at = works.map(() => 0), pic = (i) => works[i.f].items[i.i], ar = (i) => pic(i).w / pic(i).h, strip = (f) => works[f].items[0].w / works[f].items[0].h > 4;
  let W = 0, H = 0, gap = 6, round = 10, grid = null, move = null, big = null, mine = false, sel = null, over = null, shown = [], playing = !reduced, seen = false, warm = false, hot = -1e9, lastUser = -1e9, beat = 0, turn = 0, raf = 0, last = 0;

  const boxes = cfg.start.map((id) => {
    const el = document.createElement('div'), f = works.findIndex((w) => w.id === id), it = { f, i: 0 }; el.className = 'bx'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.hidden = true; stage.append(el);
    return { el, it, face: it, rect: [0, 0, 0, 0], size: [0, 0], lay: [1, 1], th: 0, ax: 'x', turn: false, pics: new Map(), drag: null };      // face: the picture one sees now · rect: its place · size: how big it is when it looks straight at you · th: how far it is turned, in degrees
  });

  // ---- pictures. A box keeps its colour while its picture is on the way, so there is never a dark hole.
  const loads = new Map();
  function load(i) { const src = pic(i).src; let l = loads.get(src); if (!l) { const im = new Image(); im.decoding = 'async'; im.src = src; l = { ok: false }; l.done = im.decode().catch(() => {}).then(() => { l.ok = true; }); loads.set(src, l); } return l; }
  function image(b, i) { const d = pic(i); let p = b.pics.get(d.src); if (!p) { const im = new Image(); im.alt = ''; im.draggable = false; im.decoding = 'sync'; im.src = d.src; b.pics.set(d.src, p = { im, w: 0, h: 0 }); } return p; }

  // ---- what comes next in a box: sideways the next work that is not on the grid yet, up and down the next one of this work
  function near(b, ax, k) {
    if (ax === 'y') return { f: b.it.f, i: mod(b.it.i + k, works[b.it.f].items.length) };
    const taken = new Set(shown.filter((o) => o !== b).map((o) => o.it.f)), full = phone.matches && [...taken].filter(strip).length > 1;
    for (let s = 1, f = b.it.f; s < works.length; s++) { f = mod(f + k, works.length); if (!taken.has(f) && f !== b.it.f && !(full && strip(f)) && !(phone.matches && b === big && strip(f))) return { f, i: at[f] }; }
    return b.it;
  }
  const around = (b) => { for (const ax of ['x', 'y']) for (const k of [1, -1]) load(near(b, ax, k)); };

  // ---- the grid, and the change that is on its way: `move` goes from how it looks now (t = 0) to the next grid (t = 1)
  const solve = (items, still, b, top = big) => bento({ ars: items.map(ar), W, H, gap, big: top ? shown.indexOf(top) : -1, from: grid, still, stay: b ? shown.indexOf(b) : -1, grow: still === KEEP_BIG && !!top });
  const key = () => `${W}|${H}|${shown.map((b) => ar(b.it).toFixed(3))}|${shown.indexOf(big)}`; let now = '';
  const same = (a, b) => a.f === b.f && a.i === b.i, snap = (b) => ({ rect: [...b.rect], size: fit(b), face: b.face, th: b.th, ax: b.ax, turn: b.turn });
  const cos = (b) => Math.max(.0001, Math.abs(Math.cos(b.th * Math.PI / 180))), fit = (b) => { const c = cos(b), X = b.ax === 'x', [, , w, h] = b.rect, z = b.turn || b.th ? Math.min(1, b.size[0] > .01 && b.size[1] > .01 ? 1 : 0, w / (Math.max(.01, b.size[0]) * (X ? c : 1)), h / (Math.max(.01, b.size[1]) * (X ? 1 : c))) : 1; return [b.size[0] * z, b.size[1] * z]; };      // how big a turned picture can be in its place
  // Who can glide: the biggest group of boxes that stay left / right / above / below each other all the way. The others have to turn.
  function calm(from, to, act, fly = 0) {
    const n = to.length, all = (1 << n) - 1 & ~fly, ok = new Int32Array(n), sep = (a, b, x) => a[x] + a[x + 2] + gap <= b[x] + .6, area = to.map((r, i) => r[2] * r[3] / (W * H) + .05 + (i === act ? 9 : 0));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i === j || [0, 1].some((x) => (sep(from[i], from[j], x) && sep(to[i], to[j], x)) || (sep(from[j], from[i], x) && sep(to[j], to[i], x)))) ok[i] |= 1 << j;
    let best = 0, top = -1; for (let s = all; s; s = s - 1 & all) { let a = 0, good = true; for (let i = 0; i < n && good; i++) if (s >> i & 1) { if ((ok[i] & s) !== s) good = false; a += area[i]; } if (good && a > top) { top = a; best = s; } } return best;
  }
  function begin(g, b, ax, k, { items = shown.map((o) => o.it), from = shown.map(snap), hand = null, lift = false } = {}) {
    const act = b ? shown.indexOf(b) : -1, fly = (move && !move.hand ? move.fly : 0) & ~(lift || act < 0 ? 0 : 1 << act) | (lift ? 1 << act : 0);      // one that is still in the air stays there
    move = { g, items, from, ax, k, hand, fly, glide: calm(from.map((f) => f.rect), g.at, act, fly), top: lift ? act : move?.top ?? -1, t: 0, v: 0, s: 0, goal: 1 }; if (!hand) grid = g;
  }
  function relay(b, still, ax, k, lift = false) { const was = now; now = key(); const g = now === was && grid ? grid : solve(shown.map((o) => o.it), still, b); if (grid) begin(g, b, ax, k, { lift }); else { grid = g; move = null; rest(); } }
  function plan(b, k) { const d = b.drag; return d.plan[k] ||= { it: d.next[k], g: ar(d.next[k]).toFixed(3) === ar(b.it).toFixed(3) ? grid : solve(shown.map((o) => (o === b ? d.next[k] : o.it)), KEEP, b) }; }
  const rest = () => shown.forEach((b, i) => { const r = grid.at[i]; b.rect = r; b.size = [r[2], r[3]]; b.lay = b.size; b.face = b.it; b.th = 0; b.turn = false; b.up = 0; });
  function place(m) {
    const t = m.t, first = t < .5, held = [], air = (i) => m.fly >> i & 1, go = (i) => !air(i) && !(m.glide >> i & 1);
    shown.forEach((b, i) => {
      const f = m.from[i], r = m.g.at[i], full = [r[2], r[3]]; b.turn = go(i) || !same(f.face, m.items[i]); b.up = air(i) ? (i === m.top ? 2 : 1) : 0;
      if (b.turn) { b.face = first ? f.face : m.items[i]; b.size = first ? f.size : full; b.ax = first && f.th ? f.ax : m.ax; b.th = first ? mix(f.th, 90 * (Math.sign(f.th) || m.k), (t * 2) ** 1.7) : mix(0, -90 * m.k, (2 - t * 2) ** 1.7); } else { b.face = m.items[i]; b.size = [mix(f.size[0], full[0], t), mix(f.size[1], full[1], t)]; b.ax = f.ax; b.th = mix(f.th, 0, t); }
      b.lay = b.turn ? [...b.size] : [Math.max(f.size[0], full[0]), Math.max(f.size[1], full[1])];      // it is laid out once, as big as it gets on the way, and only ever made smaller: so it stays sharp
      if (!go(i)) { b.rect = f.rect.map((v, n) => mix(v, r[n], t)); if (!air(i)) held.push(b.rect); }
    });
    // One that changes its place turns on the spot, and is as big as the gliding ones around it let it be.
    shown.forEach((b, i) => {
      if (!go(i)) return; const [x, y, w, h] = first ? m.from[i].rect : m.g.at[i], cx = x + w / 2, cy = y + h / 2, c = cos(b), hw = Math.max(.01, b.size[0] / 2 * (b.ax === 'x' ? c : 1)), hh = Math.max(.01, b.size[1] / 2 * (b.ax === 'x' ? 1 : c));
      let z = 1; for (const o of held) z = Math.min(z, Math.max((o[0] - gap - cx) / hw, (cx - o[0] - o[2] - gap) / hw, (o[1] - gap - cy) / hh, (cy - o[1] - o[3] - gap) / hh)); z = Math.max(0, z); b.size = [b.size[0] * z, b.size[1] * z]; b.rect = [cx - hw * z, cy - hh * z, hw * z * 2, hh * z * 2];
    });
  }

  function draw(b, still) {
    const dpr = devicePixelRatio || 1, q = still ? (v) => Math.round(v * dpr) / dpr : (v) => v, [x0, y0, w0, h0] = b.rect, x = q(x0), y = q(y0), w = q(x0 + w0) - x, h = q(y0 + h0) - y, s = b.el.style, flat = !b.turn && Math.abs(b.th) < .01, m = image(b, b.face);
    b.el.classList.toggle('turn', !flat); b.el.classList.toggle('fly', !!b.up && !still); s.zIndex = b.up || ''; s.transform = `translate3d(${x}px,${y}px,0)`; s.width = `${w}px`; s.height = `${h}px`;
    const [lw, lh] = still ? [w, h] : b.lay; if (still ? m.w !== w || m.h !== h : m.w < lw - .5 || m.w > lw * 4 + 1 || Math.abs(m.w / m.h / (lw / lh) - 1) > .03) { m.w = Math.max(1, lw); m.h = Math.max(1, lh); m.im.style.width = `${m.w}px`; m.im.style.height = `${m.h}px`; }
    if (flat) { m.im.style.transform = `translate3d(0,0,0) scale(${w / m.w},${h / m.h})`; m.im.style.opacity = ''; s.visibility = ''; } else {
      const n = Math.abs(Math.sin(b.th * Math.PI / 180)), X = b.ax === 'x', [fw, fh] = fit(b), side = (X ? fw : fh) / 2;
      s.visibility = Math.min(fw, fh) < 3 || cos(b) < .01 ? 'hidden' : ''; m.im.style.opacity = (1 - .45 * n).toFixed(3);
      m.im.style.transform = `translate3d(${w / 2}px,${h / 2}px,0) perspective(${Math.max(fw, fh) * 2.4 + 1}px) translateZ(${-side * n}px) rotate${X ? 'Y' : 'X'}(${X ? -b.th : b.th}deg) scale(${fw / m.w},${fh / m.h}) translate(${-m.w / 2}px,${-m.h / 2}px)`;      // its near edge never comes out of its place
    }
    if (m.im.parentNode !== b.el) b.el.append(m.im); for (const [k, o] of b.pics) if (o !== m) { o.im.remove(); o.w = 0; if (still) b.pics.delete(k); }
  }
  const words = (b) => { const i = pic(b.it); return `<b>${esc(i.name)}</b><span>${esc(i.kind)}</span>`; };
  function name() { const b = over || sel || shown[0], t = words(b); if (say.dataset.t !== t) { say.dataset.t = t; say.innerHTML = t; } }
  function tell(b) { const i = pic(b.it), w = works[b.it.f]; b.el.setAttribute('aria-label', `${i.name}, ${i.kind}. ${w.label}, ${b.it.i + 1} of ${w.items.length}`); b.el.setAttribute('aria-pressed', String(b === big)); b.el.style.backgroundColor = pic(b.it).c; b.el.classList.toggle('mine', mine && b === big); }

  // ---- movement: one loop, and only while something moves. All sizes follow the same spring, so the gaps stay even on the way.
  const next = (f) => (document.hidden ? setTimeout(() => f(performance.now()), 16) : requestAnimationFrame(f));
  let dark = 0; const light = (ax, k) => { root.querySelectorAll('[data-d]').forEach((a) => a.classList.toggle('go', KEY[a.dataset.d][0] === ax && KEY[a.dataset.d][1] === k)); clearTimeout(dark); dark = setTimeout(() => root.querySelectorAll('.go').forEach((a) => a.classList.remove('go')), 1700); };      // the arrow of the way it goes lights up
  const wake = () => { if (!raf && grid && !still) { last = 0; raf = next(frame); } };
  function frame(t) { raf = 0; if (!root.isConnected) return stop.abort(); const dt = last ? Math.min(.034, (t - last) / 1000) : 1 / 60; last = t; if (tick(dt, reduced || document.hidden)) raf = next(frame); }
  function tick(dt, jump) {
    const b = shown.find((o) => o.drag?.ax), d = b?.drag, soft = 1 - Math.exp(-dt * 11), S = 5;      // calm enough to see which way it goes, and it starts softly
    if (d && Math.abs(d.q) > .003 && (move?.hand !== b || move.k !== Math.sign(d.q))) { const k = Math.sign(d.q), p = plan(b, k); begin(p.g, b, d.ax, k, { items: shown.map((o) => (o === b ? p.it : o.it)), from: d.base, hand: b }); }
    const m = move; if (m) {
      if (m.hand) { m.t = m.s = Math.min(1, Math.abs(d.q)); m.v = 0; } else {
        m.s += (m.goal - m.s) * soft; if (jump) { m.t = m.goal; m.v = 0; } else for (let n = 0; n < 2; n++) { m.v += ((m.s - m.t) * S * S - 2 * S * m.v) * dt / 2; m.t = clamp(m.t + m.v * dt / 2, 0, 1); }
        if (Math.abs(m.goal - m.t) < .0007 && Math.abs(m.v) < .02) { m.t = m.goal; m.v = 0; }
      }
      place(m); if (!m.hand && m.t === m.goal) { move = null; if (m.goal === 1) rest(); else if (m.from.some((f, i) => f.th || f.rect.some((v, n) => Math.abs(v - grid.at[i][n]) > .5))) begin(grid, null, m.ax, m.k); else rest(); }      // let go on the way: back to where it was
    }
    const busy = !!move || !!d; root.classList.toggle('mv', busy); for (const o of shown) draw(o, !busy); return busy;
  }

  // ---- a change: new pictures in one or more boxes, and the grid that fits them
  function go(list, user, late) {
    if (user) { lastUser = performance.now(); say.setAttribute('aria-live', 'polite'); } else say.removeAttribute('aria-live');
    list = list.filter(([b]) => !b.drag?.ax); if (!list.length || shown.some((o) => o.drag?.ax)) return;
    const wait = late ? [] : list.map(([b, ax, k]) => load(near(b, ax, k))).filter((l) => !l.ok);
    if (wait.length) { Promise.race([Promise.all(wait.map((l) => l.done)), new Promise((r) => setTimeout(r, 1200))]).then(() => root.isConnected && go(list, user, true)); return; }
    for (const [b, ax, k] of list) { const i = near(b, ax, k); if (same(i, b.it)) continue; b.it = i; at[i.f] = i.i; sel = b; tell(b); light(ax, k); relay(b, KEEP, ax, k); } name(); wake();
  }
  function grow(b, user) {
    if (user) { lastUser = performance.now(); mine = true; }
    const was = big; sel = b; if (phone.matches && strip(b.it.f)) big = null; else big = user && big === b ? null : b; if (!user) mine = false;
    for (const o of [was, b]) if (o) tell(o); relay(b, KEEP_BIG, 'x', 1, true); name(); wake();
  }

  // ---- the hand
  boxes.forEach((b) => {
    const { el } = b; let dragged = false;
    el.addEventListener('pointerdown', (e) => { dragged = false; if (e.button || shown.some((o) => o.drag)) return; b.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sp: 0, ax: '', plan: {} }; around(b); }, on);
    el.addEventListener('pointermove', (e) => {
      const d = b.drag; if (!d || d.id !== e.pointerId) return;
      if (!d.ax) {
        const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) < 7) return; const ax = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        d.ax = ax; dragged = true; d.q = 0; d.at = ax === 'x' ? e.clientX : e.clientY; d.t = e.timeStamp; d.next = { [-1]: near(b, ax, -1), 1: near(b, ax, 1) }; d.base = shown.map(snap); move = null;      // from how it looks right now
        d.full = Math.max(160, ax === 'x' ? b.rect[2] : b.rect[3]); sel = b; el.setPointerCapture(e.pointerId); el.classList.add('held'); lastUser = performance.now();
      }
      const p = d.ax === 'x' ? e.clientX : e.clientY, by = (d.at - p) / d.full, dt = Math.max(1, e.timeStamp - d.t); d.sp = mix(d.sp, by / dt * 1000, .4); d.at = p; d.t = e.timeStamp; d.q = clamp(d.q + by, -1, 1); wake();
    }, on);
    const up = (e) => {
      const d = b.drag; if (!d || d.id !== e.pointerId) return; b.drag = null; el.classList.remove('held'); if (!d.ax) return; lastUser = performance.now();
      const q = d.q, sp = e.timeStamp - d.t > 90 ? 0 : d.sp, far = q + clamp(sp * .16, -.6, .6), k = Math.abs(far) > .22 && Math.sign(far) === Math.sign(q || far) && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 18 ? Math.sign(far) : 0;
      b.drag = d; if (k && !(move?.hand === b && move.k === k)) { const p = plan(b, k); begin(p.g, b, d.ax, k, { items: shown.map((o) => (o === b ? p.it : o.it)), from: d.base, hand: b }); } const p = k && plan(b, k); b.drag = null;
      if (move) { move.hand = null; move.v = k ? clamp(Math.abs(sp), 0, 3) : 0; move.goal = k ? 1 : 0; } else begin(grid, null, d.ax, 1);
      if (k) { b.it = p.it; at[b.it.f] = b.it.i; grid = p.g; now = key(); light(d.ax, k); tell(b); say.setAttribute('aria-live', 'polite'); } name(); wake();
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, up, on);
    el.addEventListener('click', () => { if (dragged) { dragged = false; return; } grow(b, true); }, on);
    // the arrow keys turn to another project on the rest of the page, so they stop here
    el.addEventListener('keydown', (e) => { if (e.metaKey || e.altKey || e.ctrlKey) return; const k = KEY[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); go([[b, ...k]], true); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); grow(b, true); } }, on);
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { over = b; name(); } }, on); el.addEventListener('pointerleave', () => { if (over === b) { over = null; name(); } }, on);
  });
  // Two fingers (or a wheel) on the pictures move the picture under the pointer, in all four directions. Next to the pictures they scroll the page. A scroll belongs to where it began, so the page does not stop halfway when the pictures come under the pointer.
  const wh = { last: -1e9, mine: false, b: null, x: 0, y: 0, done: -1e9, low: 0, top: 0 };
  scroller.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return; const t = performance.now(), on = stage.contains(e.target), u = e.deltaMode === 1 ? 16 : 1, dx = e.deltaX * u, dy = e.deltaY * u, d = Math.max(Math.abs(dx), Math.abs(dy));
    if (t - wh.last > 170) Object.assign(wh, { mine: on, x: 0, y: 0, done: -1e9, low: 1e9, top: 0 }); wh.last = t; if (!wh.mine) return; e.preventDefault(); if (!on) return;
    const wait = t - wh.done; wh.low = Math.min(wh.low, d); wh.top = Math.max(wh.top, d); if (wait < 450 || (wait < 1e8 && !(d > wh.low * 1.6 + 6) && !(wait > 950 && d > wh.top * .7))) { wh.x = wh.y = 0; return; }      // one push is one picture: what a trackpad rolls on by itself does not count
    wh.x += dx; wh.y += dy; const ax = Math.abs(wh.x) > Math.abs(wh.y) ? 'x' : 'y', n = wh[ax]; if (Math.abs(n) < 24) return;
    const r = stage.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, far = (b) => Math.hypot(Math.max(b.rect[0] - px, 0, px - b.rect[0] - b.rect[2]), Math.max(b.rect[1] - py, 0, py - b.rect[1] - b.rect[3])), b = shown.reduce((a, c) => (far(c) < far(a) ? c : a)); go([[b, ax, Math.sign(n)]], true); Object.assign(wh, { done: t, x: 0, y: 0, low: d, top: d });
  }, { passive: false, signal: stop.signal });
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) { const first = performance.now() - hot > 4000; hot = performance.now(); if (first && over) around(over); } }, on);
  root.querySelectorAll('[data-d]').forEach((a) => a.addEventListener('click', () => { const b = sel || big || shown[0]; go([[b, ...KEY[a.dataset.d]]], true); }, on));

  // ---- by itself: one thing after the other, and quiet as soon as somebody is there
  const pick = () => shown[[3, 6, 1, 4, 8, 2, 5, 0, 7][turn++ % 9] % shown.length], way = () => (turn % 3 ? 1 : -1);
  function play() {      // of a few possible changes it takes the calmest one: the one that moves the fewest boxes. It looks at them one by one, so the page never waits.
    const a = BEAT[beat++ % BEAT.length], k = way(), was = key(); if (a === 'y') return go([[beat % 8 === 5 && big ? big : pick(), 'y', k]]);
    const list = []; for (let n = 0; n < 9 && list.length < 5; n++) { const b = pick(); if (!list.includes(b) && !(a === 'big' && (b === big || strip(b.it.f)))) list.push(b); } if (!list.length) return; let best = null, i = 0;
    const look = () => {
      if (!root.isConnected || key() !== was || move) return; const b = list[i++], it = a === 'x' ? near(b, 'x', k) : b.it, g = solve(shown.map((o) => (o === b ? it : o.it)), a === 'x' ? KEEP : KEEP_BIG, b, a === 'x' ? big : b), me = shown.indexOf(b), fly = a === 'big' ? 1 << me : 0, glide = calm(grid.at, g.at, me, fly) | fly;
      const moved = g.at.reduce((z, r, n) => z + (glide >> n & 1 ? 0 : r[2] * r[3] / (W * H) + .04), 0) + i * .015; if (!best || moved < best.moved) best = { moved, b };
      if (i < list.length) { if (still) look(); else setTimeout(look, 60); } else if (still || (playing && performance.now() - lastUser > 7000 && !shown.some((o) => o.drag))) { if (a === 'x') go([[best.b, 'x', k]]); else grow(best.b); }
    };
    look();
  }
  const io = new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; if (seen && !warm) { warm = true; setTimeout(() => shown.forEach((b) => load(near(b, 'x', 1))), 900); } }, { root: scroller, rootMargin: '-18% 0px' }); io.observe(stage);
  const clock = still ? 0 : setInterval(() => { if (!root.isConnected) return stop.abort(); const t = performance.now(); if (!playing || !seen || document.hidden || raf || t - lastUser < 7000 || t - hot < 6000 || root.querySelector(':focus-visible')) return; play(); }, 4200);
  stop.signal.addEventListener('abort', () => { clearInterval(clock); io.disconnect(); ro.disconnect(); });
  const label = () => { pause.textContent = playing ? 'Pause' : 'Play'; }; if (reduced) pause.hidden = true; else { label(); pause.hidden = false; pause.addEventListener('click', () => { playing = !playing; lastUser = hot = -1e9; label(); }, on); }

  function measure() {
    const c = getComputedStyle(stage), w = parseFloat(c.width), h = parseFloat(c.height); if (!w || !h || (w === W && h === H)) return; const small = phone.matches, n = Math.min(boxes.length, small ? cfg.n.phone : w < 1000 ? cfg.n.wide - 1 : cfg.n.wide);
    if (shown.length !== n) { shown = boxes.slice(0, n); boxes.forEach((b, i) => { b.el.hidden = i >= n; }); const was = new Set(); for (const b of shown) { if (was.has(b.it.f)) b.it = near(b, 'x', 1); was.add(b.it.f); } if (big && !shown.includes(big)) big = null; if (!big) big = shown[0]; if (small && strip(big.it.f)) big = null; if (!sel || !shown.includes(sel)) sel = shown[0]; grid = null; }
    W = w; H = h; gap = small ? 4 : clamp(Math.round(w / 250), 5, 9); root.style.setProperty('--gap', `${gap}px`); round = small ? 7 : 10; grid = move = null; now = ''; for (const b of shown) b.drag = null; relay();
    for (const b of shown) { load(b.it); tell(b); } tick(.016, true); name();
  }
  measure(); const ro = new ResizeObserver(() => measure()); ro.observe(stage); root.classList.add('ready');
  return { boxes, works, go, grow, play, tick, load, near, get shown() { return shown; }, get grid() { return grid; }, get big() { return big; }, get move() { return move; }, pic, ar };
}

// The sizes of a bento grid in which every box has exactly the shape of its picture: no empty space, nothing cut, one gap everywhere.
// A grid is a list read from left to right: 0, 1, 2… are pictures, ROW and COL join the two parts before them (side by side, or one on top of the other).
// For any part the height is a·width + b, so the sizes follow from the shapes alone. Which way to join them is searched: small changes to the grid that is there now, keeping the best.
const ROW = -1, COL = -2, M = 64, A = new Float64Array(M), B = new Float64Array(M), L = new Int16Array(M), R = new Int16Array(M), X = new Float64Array(M), Y = new Float64Array(M), Ws = new Float64Array(M), Hs = new Float64Array(M), stack = new Int16Array(M);

function heights(e, ars, gap, s) {      // from the pictures up: a and b of every part
  let top = 0;
  for (let i = 0; i < e.length; i++) {
    const v = e[i]; if (v >= 0) { A[i] = s / ars[v]; B[i] = 0; L[i] = -1; stack[top++] = i; continue; }
    const r = stack[--top], l = stack[--top]; L[i] = l; R[i] = r;
    if (v === COL) { A[i] = A[l] + A[r]; B[i] = B[l] + B[r] + gap; } else { A[i] = 1 / (1 / A[l] + 1 / A[r]); B[i] = A[i] * (B[l] / A[l] + B[r] / A[r] - gap); }
    stack[top++] = i;
  }
}
function places(e, W, gap) {      // from the whole down: the place and size of every part
  const n = e.length - 1; X[n] = Y[n] = 0; Ws[n] = W; Hs[n] = A[n] * W + B[n];
  for (let i = n; i >= 0; i--) {
    if (L[i] < 0) continue; const l = L[i], r = R[i];
    if (e[i] === COL) { Ws[l] = Ws[r] = Ws[i]; Hs[l] = A[l] * Ws[i] + B[l]; Hs[r] = A[r] * Ws[i] + B[r]; X[l] = X[r] = X[i]; Y[l] = Y[i]; Y[r] = Y[i] + Hs[l] + gap; }
    else { Hs[l] = Hs[r] = Hs[i]; Ws[l] = (Hs[i] - B[l]) / A[l]; Ws[r] = (Hs[i] - B[r]) / A[r]; Y[l] = Y[r] = Y[i]; X[l] = X[i]; X[r] = X[i] + Ws[l] + gap; }
  }
  return Hs[n];
}
const GROW = 1.6, MOST = 2.4, FIRM = 160;      // a click: how much bigger at least, how big is big enough (in usual boxes), how firmly
const LIM = .01;      // to end on the line of the page, all pictures together may be up to 1% taller or flatter
function exact(e, ars, W, H, gap) { let s = 1; for (let k = 0; k < 4; k++) { heights(e, ars, gap, s); const h = places(e, W, gap); if (!(h > 0)) break; s = Math.min(1 + LIM, Math.max(1 - LIM, s * H / h)); } heights(e, ars, gap, s); places(e, W, gap); return s; }

// for every box, which ones come after it in a row (first n numbers) and in a column (the other n)
function order(e, n) { const o = new Int32Array(2 * n), st = []; for (const v of e) { if (v >= 0) { st.push(1 << v); continue; } const r = st.pop(), l = st.pop(); for (let i = 0; i < n; i++) if (l >> i & 1) o[(v === ROW ? 0 : n) + i] |= r; st.push(l | r); } return o; }
// ars: width / height of every picture · big: the one that should be large (or -1) · from: {e, at} the grid there is now · still: how much the boxes want to keep their place · stay: the one under the hand
export function bento({ ars, W, H, gap, big = -1, from = null, still = 1, stay = -1, grow = false, tries = 3600 }) {
  const n = ars.length, len = 2 * n - 1, mean = (W * H) / (n + (big >= 0 ? 2.4 : 0)); const must = grow && from && big >= 0 ? Math.min(GROW * from.at[big][2] * from.at[big][3], MOST * mean) / (W * H) : 0; let seed = 7; for (const a of ars) seed = (seed * 31 + Math.round(a * 1000) + big + 2) >>> 0;
  const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, any = (k) => Math.floor(rnd() * k);
  const bits = new Int32Array(len), apart = new Int32Array(n), size = new Float64Array(n), was = from?.e?.length === len ? order(from.e, n) : null, thin = W < 700 ? 24 : W * .034, least = W < 700 ? W * .2 : W * .085;
  let lid = 1e9; function cost(e) {
    heights(e, ars, gap, 1); const h = places(e, W, gap), off = (h - H) / H; let c = 22000 * Math.max(0, Math.abs(off) - .005) ** 2 + 4 * Math.abs(off);
    for (let i = 0; i < len; i++) {
      const v = e[i]; if (v < 0) continue; const w = Ws[i], hh = Hs[i], m = ars[v] > 8 ? thin : ars[v] > 4 ? thin * 1.5 : least; if (!(w > 8 && hh > 8)) return 1e6;
      const side = Math.min(w, hh); if (side < m) c += 40 * (1 - side / m) ** 2 + .5;
      size[v] = w * hh / (W * H); const q = Math.log(w * hh / (mean * (v === big ? 3.4 : 1))); c += (v === big ? (q < 0 ? 5 : .6) : q > 0 ? .8 : .4) * q * q;
    }
    if (must) {      // a picture that was clicked has to grow clearly and become the biggest: this comes before keeping places
      let other = 0; for (let v = 0; v < n; v++) if (v !== big && size[v] > other) other = size[v];
      const a = Math.log(must / size[big]), b = Math.log(1.12 * other / size[big]); if (a > 0) c += FIRM * (.1 + a); if (b > 0) c += FIRM * (.1 + b);
    }
    if (was && c < lid) {      // boxes that no longer stand side by side, or on top of each other, in the old order: as few as possible have to change their place
      let sp = 0; for (let i = 0; i < n; i++) apart[i] = 0;
      for (let i = 0; i < len; i++) {
        if (e[i] >= 0) { bits[sp++] = 1 << e[i]; continue; } const r = bits[--sp], l = bits[--sp], k = e[i] === ROW ? 0 : n; bits[sp++] = l | r;
        for (let m = l; m; m &= m - 1) { const v = 31 - Math.clz32(m & -m), d = r & ~was[k + v]; apart[v] |= d; for (let z = d; z; z &= z - 1) apart[31 - Math.clz32(z & -z)] |= 1 << v; }
      }
      for (let left = (1 << n) - 1 & ~(grow && big >= 0 ? 1 << big : 0); ;) {      // (the one that was clicked flies, so its way costs nothing)
        let top = -1, score = 0; for (let v = 0; v < n; v++) if (left >> v & 1) { let z = apart[v] & left, k = 0; while (z) { k++; z &= z - 1; } if (k && (k = k * (v === stay ? .01 : 1) / (size[v] + .06)) > score) { score = k; top = v; } } if (top < 0) break; left &= ~(1 << top); c += still * (size[top] + .05); }
    }
    return c;
  }
  const good = (e) => { let k = 0; for (let i = 0; i < len; i++) { k += e[i] >= 0 ? 1 : -1; if (k < 1) return false; } return k === 1; };
  function change(e) {
    const t = rnd();
    for (let g = 0; g < 12; g++) {
      const i = any(len);
      if (t < .38) { const j = any(len); if (i === j || e[i] < 0 || e[j] < 0) continue; const v = e[i]; e[i] = e[j]; e[j] = v; return true; }
      if (t < .62) { if (e[i] >= 0) continue; e[i] = e[i] === ROW ? COL : ROW; return true; }
      const j = t < .85 ? i + 1 : any(len); if (j >= len || i === j || (e[i] < 0) === (e[j] < 0)) continue;
      const v = e[i]; e[i] = e[j]; e[j] = v; if (good(e)) return true; e[j] = e[i]; e[i] = v;
    }
    return false;
  }
  function search(e, steps, hot) {
    let now = Int8Array.from(e), c = cost(now), best = now, bc = c;
    for (let k = 0; k < steps; k++) {
      const t = hot * (.012 / hot) ** (k / steps), next = Int8Array.from(now); if (!change(next)) continue; if (rnd() < .25) change(next);
      const d = cost(next); if (d < c || rnd() < Math.exp((c - d) / t)) { now = next; c = d; if (d < bc) { best = next; bc = d; } }
    }
    return [best, bc];
  }
  let top = null; const t0 = performance.now(), fine = (big >= 0 ? 3.8 : 3) + (from ? still * .12 : 0);
  if (was) { top = search(from.e, tries, .22); if (top[1] > fine) { const r = search(from.e, tries, .9); if (r[1] < top[1]) top = r; } }      // first close by, then wider
  for (let k = 0; !top || (k < (from ? 3 : 6) && (!from || (top[1] > fine && performance.now() - t0 < 22))); k++) {      // no good grid close by: begin again from rows
    const e = []; for (let i = 0; i < n; i++) { e.push((i + k) % n); if (i) e.push(any(2) ? ROW : COL); } const r = search(Int8Array.from(e), tries, 1.2); if (!top || r[1] < top[1]) top = r;
  }
  const e = top[0], s = exact(e, ars, W, H, gap), at = []; for (let i = 0; i < len; i++) if (e[i] >= 0) at[e[i]] = [X[i], Y[i], Ws[i], Hs[i]];
  return { e, at, H: Hs[len - 1], s, cost: top[1] };
}
