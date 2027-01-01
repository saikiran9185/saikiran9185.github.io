// `boxes`: a bento grid that takes the shape of its pictures. Every box is exactly as wide and high as the picture in it, so nothing is cut and nothing stays empty, and the gap is the same everywhere.
// From one grid to the next it moves like sliding doors (see `join`).
// Any work can come into any box: sideways brings another kind of work, up and down another one of the same kind. A click makes a picture big and the others make room.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const KEEP = 22, KEEP_BIG = 11, KEY = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] }, BEAT = ['x', 'y', 'big', 'x', 'y', 'x', 'big', 'y'];

export function start(root, cfg, { reduced, scroller, still = false }) {
  const stage = root.querySelector('.bx-g'), say = root.querySelector('.bx-n'), pause = root.querySelector('.bx-p'), phone = matchMedia('(max-width: 760px)'), stop = new AbortController(), on = { signal: stop.signal };
  const works = cfg.works, at = works.map(() => 0), pic = (i) => works[i.f].items[i.i], ar = (i) => pic(i).w / pic(i).h, strip = (f) => works[f].items[0].w / works[f].items[0].h > 4;
  let W = 0, H = 0, gap = 6, round = 10, grid = null, move = null, ghosts = new Map(), count = 0, big = null, mine = false, sel = null, over = null, shown = [], playing = !reduced, seen = false, warm = false, hot = -1e9, lastUser = -1e9, beat = 0, turn = 0, raf = 0, last = 0;

  const boxes = cfg.start.map((id) => {
    const el = document.createElement('div'), f = works.findIndex((w) => w.id === id), it = { f, i: 0 }; el.className = 'bx'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.hidden = true; stage.append(el);
    return { el, it, p: 0, pv: 0, t: 0, s: 0, ax: 'x', line: new Map([[0, it]]), pics: new Map(), rect: [0, 0, 0, 0], drag: null, then: null };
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

  // ---- the grid, and the change that is on its way: `move` goes from the grid that is there (t = 0) to the next one (t = 1)
  const solve = (items, still, b, top = big) => bento({ ars: items.map(ar), W, H, gap, big: top ? shown.indexOf(top) : -1, from: grid, still, stay: b ? shown.indexOf(b) : -1, grow: still === KEEP_BIG && !!top });
  const key = () => `${W}|${H}|${shown.map((b) => ar(b.it).toFixed(3))}|${shown.indexOf(big)}`; let now = '';
  function begin(g, b, hand) {
    let from = grid.tree, h = grid.H; if (move) { const m = moment(move.u, W, move.h, W, move.g.H, move.t), name = (n) => (n.kids ? { d: n.d, r: n.r, kids: n.kids.map(name) } : { id: n.id, r: n.r }); from = tidy(name(m.tree)); h = m.tree.r[3]; }
    const act = b ? shown.indexOf(b) : -1, j = join(from, g.tree, shown.length, (i) => g.at[i][2] * g.at[i][3] / (W * H) + (i === act ? 10 : 0)); if (!j) { move = null; clear(); grid = g; return; }
    const used = new Set(), names = (n) => { if (n.kids) { n.kids.forEach((k) => names(k.n)); return; } if (typeof n.id === 'string') used.add(n.id); if (n.side !== 'old' || typeof n.id === 'string') return; const o = shown[n.id], el = document.createElement('div'), i = o.line.get(Math.round(o.p)) || o.it; el.className = 'bx'; el.ariaHidden = 'true'; el.style.backgroundColor = pic(i).c; stage.append(el); n.id = `g${count++}`; used.add(n.id); ghosts.set(n.id, { el, it: i, p: 0, t: 0, ax: 'x', line: new Map([[0, i]]), pics: new Map(), rect: [...o.rect], to: o.rect }); };
    names(j.u); for (const [id, o] of ghosts) if (!used.has(id)) { o.el.remove(); ghosts.delete(id); } for (const [i, o] of shown.entries()) if (!j.stay.has(i) && o !== b) { o.p = o.t = o.pv = o.s = 0; o.line = new Map([[0, o.it]]); for (const m of o.pics.values()) { m.w = 0; m.set = false; } }      // it closes at its old place (a copy does that) and opens at the new one
    move = { u: j.u, g, h, stay: j.stay, t: 0, v: 0, s: 0, goal: 1, hand: hand || null, last: grid }; if (!hand) grid = g; shown.forEach((o, i) => { o.to = g.at[i]; });
  }
  const clear = () => { for (const g of ghosts.values()) g.el.remove(); ghosts.clear(); };
  function relay(b, still = KEEP) { const k = key(); if (k === now) return; now = k; const g = solve(shown.map((o) => o.it), still, b); if (!grid) { grid = g; move = null; clear(); shown.forEach((o, i) => { o.to = g.at[i]; }); } else begin(g, b); }      // the same shapes: the grid stays and only the picture moves
  function plan(b, k) { const d = b.drag; return d.plan[k] ||= { k, it: d.next[k], g: solve(shown.map((o) => (o === b ? d.next[k] : o.it)), KEEP, b) }; }

  function draw(b, rest) {
    const dpr = devicePixelRatio || 1, r = rest ? (v) => Math.round(v * dpr) / dpr : (v) => v, [x0, y0, w0, h0] = b.rect, x = r(x0), y = r(y0), w = r(x0 + w0) - x, h = r(y0 + h0) - y, s = b.el.style, used = new Set();
    const thin = Math.min(w, h); s.visibility = thin < .7 ? 'hidden' : ''; s.borderRadius = thin < round * 2 && !rest ? `${thin / 2}px` : ''; s.transform = `translate3d(${x}px,${y}px,0)`; s.width = `${w}px`; s.height = `${h}px`;
    for (const n of new Set([Math.floor(b.p), Math.ceil(b.p)])) {
      const i = b.line.get(n); if (!i) continue; const m = image(b, i), a = ar(i), off = n - b.p; used.add(m);
      if (rest) { m.w = w; m.h = h; } else if (!m.w) { const t = b.to; m.w = Math.max(t[2], t[3] * a); m.h = m.w / a; }      // sharp at rest; only scaled while it moves
      if (rest || !m.set) { m.im.style.width = `${m.w}px`; m.im.style.height = `${m.h}px`; m.set = true; }
      const c = Math.max(w / m.w, h / m.h), sx = Math.max(w / m.w, c * .985), sy = Math.max(h / m.h, c * .985);      // it fills its box at every moment, and ends whole
      m.im.style.transform = `translate3d(${(w - m.w * sx) / 2 + (b.ax === 'x' ? off * (w + gap) : 0)}px,${(h - m.h * sy) / 2 + (b.ax === 'y' ? off * (h + gap) : 0)}px,0) scale(${sx},${sy})`;
      if (m.im.parentNode !== b.el) b.el.append(m.im);
    }
    for (const [k, m] of b.pics) if (!used.has(m)) { m.im.remove(); if (rest) b.pics.delete(k); else m.w = 0, m.set = false; }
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
    let busy = false; const P = 5.2, S = move?.hand ? 24 : 4.8, soft = 1 - Math.exp(-dt * 11);      // calm enough to see which way it goes, and it starts softly
    for (const b of shown) {
      if (b.drag?.ax) { busy = true; b.s = b.p; continue; } if (b.p === b.t) { b.s = b.t; continue; } b.s += (b.t - b.s) * soft;
      if (jump) { b.p = b.t; b.pv = 0; } else for (let n = 0; n < 2; n++) { b.pv += ((b.s - b.p) * P * P - 2 * P * b.pv) * dt / 2; b.p += b.pv * dt / 2; }
      if (Math.abs(b.t - b.p) < .0012 && Math.abs(b.pv) < .03) { b.p = b.t; b.pv = 0; } if (b.p !== b.t) { busy = true; continue; }
      b.p = b.t = b.s = 0; b.line = new Map([[0, b.it]]); if (b.then) { const [ax, k] = b.then; b.then = null; queueMicrotask(() => go([[b, ax, k]])); }
    }
    // the change follows one spring; under the hand it follows the finger
    const b = shown.find((o) => o.drag?.ax), q = b ? b.p - b.t : 0, k = Math.sign(q);
    if (b && !move && Math.abs(q) > .01) { const pl = plan(b, k); if (pl.g.at.some((r, i) => r.some((v, n) => Math.abs(v - grid.at[i][n]) > .5))) begin(pl.g, b, { b, k }); }
    if (move) {
      const m = move; if (m.hand) m.goal = b === m.hand.b && k === m.hand.k ? Math.min(1, Math.abs(q)) : 0;
      m.s = m.hand ? m.goal : m.s + (m.goal - m.s) * soft; if (jump) { m.t = m.goal; m.v = 0; } else for (let n = 0; n < 2; n++) { m.v += ((m.s - m.t) * S * S - 2 * S * m.v) * dt / 2; m.t = clamp(m.t + m.v * dt / 2, 0, 1); }
      if (Math.abs(m.goal - m.t) < .0007 && Math.abs(m.v) < .02) { m.t = m.goal; m.v = 0; }
      if (!m.hand && m.t === 1 || m.t === 0 && m.goal === 0) { move = null; clear(); shown.forEach((o, i) => { o.to = grid.at[i]; }); } else { busy = true; for (const [id, side, r] of moment(m.u, W, m.h, W, m.g.H, m.t).at) { const o = typeof id === 'string' ? ghosts.get(id) : shown[id]; if (o) o.rect = r; } }
    }
    if (!move) shown.forEach((o, i) => { o.rect = grid.at[i]; });
    root.classList.toggle('mv', busy); for (const o of shown) draw(o, !busy); for (const o of ghosts.values()) draw(o, false); return busy;
  }

  // ---- a change: new pictures in one or more boxes, and the grid that fits them
  function go(list, user, late) {
    if (user) { lastUser = performance.now(); say.setAttribute('aria-live', 'polite'); } else say.removeAttribute('aria-live');
    list = list.filter(([b, ax, k]) => { if (b.drag?.ax) return false; if (b.p !== b.t && b.ax !== ax) { b.then = [ax, k]; return false; } return true; }); if (!list.length) return;
    const wait = late ? [] : list.map(([b, ax, k]) => load(near(b, ax, k))).filter((l) => !l.ok);
    if (wait.length) { Promise.race([Promise.all(wait.map((l) => l.done)), new Promise((r) => setTimeout(r, 1200))]).then(() => root.isConnected && go(list, user, true)); return; }
    let any = false; for (const [b, ax, k] of list) { const i = near(b, ax, k); if (i.f === b.it.f && i.i === b.it.i) continue; any = true; b.ax = ax; b.t += k; b.line.set(b.t, i); b.it = i; at[i.f] = i.i; sel = b; tell(b); light(ax, k); }
    if (any) { relay(list.at(-1)[0]); name(); wake(); }
  }
  function grow(b, user) {
    if (user) { lastUser = performance.now(); mine = true; }
    const was = big; sel = b; if (phone.matches && strip(b.it.f)) big = null; else big = user && big === b ? null : b; if (!user) mine = false;
    for (const o of [was, b]) if (o) tell(o); relay(b, KEEP_BIG); name(); wake();
  }

  // ---- the hand
  boxes.forEach((b) => {
    const { el } = b; let dragged = false;
    el.addEventListener('pointerdown', (e) => { dragged = false; if (e.button || shown.some((o) => o.drag)) return; b.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sp: 0, ax: '', plan: {} }; around(b); }, on);
    el.addEventListener('pointermove', (e) => {
      const d = b.drag; if (!d || d.id !== e.pointerId) return;
      if (!d.ax) {
        const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) < 7) return; const ax = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        if (b.p !== b.t) { b.line = new Map([[0, b.it]]); b.p = b.t = b.s = 0; b.pv = 0; } b.then = null; b.ax = d.ax = ax; dragged = true; d.at = ax === 'x' ? e.clientX : e.clientY; d.t = e.timeStamp; d.next = { [-1]: near(b, ax, -1), 1: near(b, ax, 1) };
        b.line.set(b.t - 1, d.next[-1]); b.line.set(b.t + 1, d.next[1]); d.full = Math.max(160, ax === 'x' ? b.rect[2] : b.rect[3]); sel = b; el.setPointerCapture(e.pointerId); el.classList.add('held'); lastUser = performance.now();
      }
      const p = d.ax === 'x' ? e.clientX : e.clientY, by = (d.at - p) / d.full, dt = Math.max(1, e.timeStamp - d.t); d.sp = mix(d.sp, by / dt * 1000, .4); d.at = p; d.t = e.timeStamp; b.p = clamp(b.p + by, b.t - 1, b.t + 1); wake();
    }, on);
    const up = (e) => {
      const d = b.drag; if (!d || d.id !== e.pointerId) return; b.drag = null; el.classList.remove('held'); if (!d.ax) return; lastUser = performance.now();
      const q = b.p - b.t, sp = e.timeStamp - d.t > 90 ? 0 : d.sp, far = q + clamp(sp * .16, -.6, .6), k = Math.abs(far) > .22 && Math.sign(far) === Math.sign(q || far) && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 18 ? Math.sign(far) : 0; b.pv = clamp(sp, -6, 6);
      if (k) { b.s = b.t + k; const m = move?.hand ? move : null; b.drag = d; const pl = plan(b, k); b.drag = null; b.t += k; b.it = pl.it; at[b.it.f] = b.it.i; light(b.ax, k); now = key(); if (m && m.hand.k === k) { m.hand = null; m.goal = 1; grid = m.g; } else if (pl.g.at.some((r, i) => r.some((v, n) => Math.abs(v - grid.at[i][n]) > .5))) begin(pl.g, b); tell(b); say.setAttribute('aria-live', 'polite'); } else if (move?.hand) { move.hand = null; move.goal = 0; } name(); wake();
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, up, on);
    el.addEventListener('click', () => { if (dragged) { dragged = false; return; } grow(b, true); }, on);
    // the arrow keys turn to another project on the rest of the page, so they stop here
    el.addEventListener('keydown', (e) => { if (e.metaKey || e.altKey || e.ctrlKey) return; const k = KEY[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); go([[b, ...k]], true); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); grow(b, true); } }, on);
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { over = b; name(); } }, on); el.addEventListener('pointerleave', () => { if (over === b) { over = null; name(); } }, on);
    // Two fingers sideways always move the picture. Up and down belong to the page, except on a picture that somebody made big.
    const wh = { last: 0, sum: 0, done: 0, as: '' };
    el.addEventListener('wheel', (e) => {
      if (e.ctrlKey) return; const t = performance.now(), side = Math.abs(e.deltaX) > Math.abs(e.deltaY); if (t - wh.last > 170) Object.assign(wh, { sum: 0, done: 0, as: side ? 'x' : mine && b === big ? 'y' : '' });
      wh.last = t; if (!wh.as) return; e.preventDefault(); wh.sum += (wh.as === 'x' ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
      if (Math.abs(wh.sum) > (wh.done ? 260 : 24) && t - wh.done > 380) { go([[b, wh.as, Math.sign(wh.sum)]], true); wh.done = t; wh.sum = 0; }
    }, { passive: false, signal: stop.signal });
  });
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) { const first = performance.now() - hot > 4000; hot = performance.now(); if (first && over) around(over); } }, on);
  root.querySelectorAll('[data-d]').forEach((a) => a.addEventListener('click', () => { const b = sel || big || shown[0]; go([[b, ...KEY[a.dataset.d]]], true); }, on));

  // ---- by itself: one thing after the other, and quiet as soon as somebody is there
  const pick = () => shown[[3, 6, 1, 4, 8, 2, 5, 0, 7][turn++ % 9] % shown.length], way = () => (turn % 3 ? 1 : -1);
  function play() {      // of a few possible changes it takes the calmest one: the one that moves the fewest boxes. It looks at them one by one, so the page never waits.
    const a = BEAT[beat++ % BEAT.length], k = way(), was = key(); if (a === 'y') return go([[beat % 8 === 5 && big ? big : pick(), 'y', k]]);
    const list = []; for (let n = 0; n < 9 && list.length < 5; n++) { const b = pick(); if (!list.includes(b) && !(a === 'big' && (b === big || strip(b.it.f)))) list.push(b); } if (!list.length) return; let best = null, i = 0;
    const look = () => {
      if (!root.isConnected || key() !== was || move) return; const b = list[i++], it = a === 'x' ? near(b, 'x', k) : b.it, g = solve(shown.map((o) => (o === b ? it : o.it)), a === 'x' ? KEEP : KEEP_BIG, b, a === 'x' ? big : b), j = join(grid.tree, g.tree, shown.length, (n) => g.at[n][2] * g.at[n][3] / (W * H) + (shown[n] === b ? 10 : 0));
      const moved = j ? g.at.reduce((z, r, n) => z + (j.stay.has(n) ? 0 : r[2] * r[3] / (W * H) + .04), 0) + i * .015 : 9; if (!best || moved < best.moved) best = { moved, b };
      if (i < list.length) { if (still) look(); else setTimeout(look, 60); } else if (still || (playing && performance.now() - lastUser > 7000 && !shown.some((o) => o.drag))) { if (a === 'x') go([[best.b, 'x', k]]); else grow(best.b); }
    };
    look();
  }
  const io = new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; if (seen && !warm) { warm = true; setTimeout(() => shown.forEach((b) => load(near(b, 'x', 1))), 900); } }, { root: scroller, rootMargin: '-18% 0px' }); io.observe(stage);
  const clock = still ? 0 : setInterval(() => { if (!root.isConnected) return stop.abort(); const t = performance.now(); if (!playing || !seen || document.hidden || raf || t - lastUser < 7000 || t - hot < 3500 || root.querySelector(':focus-visible')) return; play(); }, 4200);
  stop.signal.addEventListener('abort', () => { clearInterval(clock); io.disconnect(); ro.disconnect(); });
  const label = () => { pause.textContent = playing ? 'Pause' : 'Play'; }; if (reduced) pause.hidden = true; else { label(); pause.hidden = false; pause.addEventListener('click', () => { playing = !playing; lastUser = hot = -1e9; label(); }, on); }

  function measure() {
    const c = getComputedStyle(stage), w = parseFloat(c.width), h = parseFloat(c.height); if (!w || !h || (w === W && h === H)) return; const small = phone.matches, n = Math.min(boxes.length, small ? cfg.n.phone : w < 1000 ? cfg.n.wide - 1 : cfg.n.wide);
    if (shown.length !== n) { shown = boxes.slice(0, n); boxes.forEach((b, i) => { b.el.hidden = i >= n; }); const was = new Set(); for (const b of shown) { if (was.has(b.it.f)) b.it = near(b, 'x', 1); was.add(b.it.f); } if (big && !shown.includes(big)) big = null; if (!big) big = shown[0]; if (small && strip(big.it.f)) big = null; if (!sel || !shown.includes(sel)) sel = shown[0]; grid = null; }
    W = w; H = h; gap = small ? 4 : clamp(Math.round(w / 250), 5, 9); root.style.setProperty('--gap', `${gap}px`); round = small ? 7 : 10; grid = move = null; clear(); now = ''; relay();
    for (const b of shown) { b.p = b.t = b.pv = b.s = 0; b.line = new Map([[0, b.it]]); b.drag = b.then = null; load(b.it); tell(b); } tick(.016, true); tick(.016, true); name();
  }
  measure(); const ro = new ResizeObserver(() => measure()); ro.observe(stage); root.classList.add('ready');
  return { boxes, works, go, grow, play, tick, load, near, get shown() { return shown; }, get grid() { return grid; }, get big() { return big; }, get move() { return move; }, ghosts, pic, ar };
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
const LIM = .01;      // to end on the line of the page, all pictures together may be up to 1% taller or flatter
function exact(e, ars, W, H, gap) { let s = 1; for (let k = 0; k < 4; k++) { heights(e, ars, gap, s); const h = places(e, W, gap); if (!(h > 0)) break; s = Math.min(1 + LIM, Math.max(1 - LIM, s * H / h)); } heights(e, ars, gap, s); places(e, W, gap); return s; }

// for every box, which ones come after it in a row (first n numbers) and in a column (the other n)
function order(e, n) { const o = new Int32Array(2 * n), st = []; for (const v of e) { if (v >= 0) { st.push(1 << v); continue; } const r = st.pop(), l = st.pop(); for (let i = 0; i < n; i++) if (l >> i & 1) o[(v === ROW ? 0 : n) + i] |= r; st.push(l | r); } return o; }
// ars: width / height of every picture · big: the one that should be large (or -1) · from: {e, at} the grid there is now · still: how much the boxes want to keep their place · stay: the one under the hand
export function bento({ ars, W, H, gap, big = -1, from = null, still = 1, stay = -1, grow = false, tries = 3600 }) {
  const n = ars.length, len = 2 * n - 1, mean = (W * H) / (n + (big >= 0 ? 2.4 : 0)); const must = grow && from && big >= 0 ? Math.min(1.8 * from.at[big][2] * from.at[big][3], 3 * mean) / (W * H) : 0; let seed = 7; for (const a of ars) seed = (seed * 31 + Math.round(a * 1000) + big + 2) >>> 0;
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
      const a = Math.log(must / size[big]), b = Math.log(1.12 * other / size[big]); if (a > 0) c += 3 + 45 * a; if (b > 0) c += 3 + 30 * b;
    }
    if (was && c < lid) {      // boxes that no longer stand side by side, or on top of each other, in the old order: as few as possible have to change their place
      let sp = 0; for (let i = 0; i < n; i++) apart[i] = 0;
      for (let i = 0; i < len; i++) {
        if (e[i] >= 0) { bits[sp++] = 1 << e[i]; continue; } const r = bits[--sp], l = bits[--sp], k = e[i] === ROW ? 0 : n; bits[sp++] = l | r;
        for (let m = l; m; m &= m - 1) { const v = 31 - Math.clz32(m & -m), d = r & ~was[k + v]; apart[v] |= d; for (let z = d; z; z &= z - 1) apart[31 - Math.clz32(z & -z)] |= 1 << v; }
      }
      for (let left = (1 << n) - 1; ;) { let top = -1, score = 0; for (let v = 0; v < n; v++) if (left >> v & 1) { let z = apart[v] & left, k = 0; while (z) { k++; z &= z - 1; } if (k && (k = k * (v === stay ? .01 : 1) / (size[v] + .06)) > score) { score = k; top = v; } } if (top < 0) break; left &= ~(1 << top); c += still * (size[top] + .05); }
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
  let root = null; { const st = []; for (let i = 0; i < len; i++) { const r = [X[i], Y[i], Ws[i], Hs[i]]; if (e[i] >= 0) st.push({ id: e[i], r }); else { const y = st.pop(), x = st.pop(); st.push({ d: e[i], kids: [x, y], r }); } } root = tidy(st[0]); }
  return { e, at, tree: root, H: Hs[len - 1], s, cost: top[1] };
}

// ---- From one grid to the next, like sliding doors. Boxes that keep their place push and stretch; a box that changes its place closes here and opens there.
// So every moment in between is a complete grid too: nothing overlaps, and no hole opens.
// A tree is {d, kids, r} or {id, r}; r = [x, y, width, height].
const long = (d) => (d === ROW ? 2 : 3);
function tidy(n) {      // no row directly in a row, no part with one child, nothing that is closed
  if (n.kids === undefined) return n; const kids = [];
  for (const k0 of n.kids) { const k = tidy(k0); if (!k || k.r[2] < .5 || k.r[3] < .5) continue; if (k.kids && k.d === n.d) kids.push(...k.kids); else kids.push(k); }
  return kids.length > 1 ? { d: n.d, kids, r: n.r } : kids[0] || null;
}
function outline(n, keep) {      // the tree with only the boxes of `keep`, as words: two grids with the same words can be pushed into each other
  const go = (m) => { if (!m.kids) return keep(m.id) ? { s: String(m.id) } : null; const k = []; for (const c of m.kids) { const o = go(c); if (!o) continue; if (o.d === m.d) k.push(...o.k); else k.push(o); } return k.length > 1 ? { d: m.d, k, s: `${m.d === ROW ? 'r' : 'c'}(${k.map((o) => o.s)})` } : k[0] || null; };
  return go(n)?.s || '';
}
export function join(a, b, n, weight, gap) {
  const inA = new Set(), ids = (m) => { if (m.kids) m.kids.forEach(ids); else inA.add(m.id); }; ids(a); const both = []; for (let i = 0; i < n; i++) if (inA.has(i)) both.push(i);
  const sets = []; for (let m = 1; m < 1 << both.length; m++) { let w = 0; for (let j = 0; j < both.length; j++) if (m >> j & 1) w += weight(both[j]); sets.push([w, m]); } sets.sort((x, y) => y[0] - x[0]);
  for (const [, m] of sets) {      // as many boxes as possible keep their place
    const stay = new Set(both.filter((_, j) => m >> j & 1)), keep = (id) => stay.has(id); if (outline(a, keep) !== outline(b, keep)) continue;
    const u = merge(a, b, keep, gap); if (u) return { u, stay };
  }
  return null;
}
function merge(a, b, keep) {
  const count = (n) => { if (n.n !== undefined && n.k0 === keep) return n.n; n.k0 = keep; return (n.n = n.kids ? n.kids.reduce((s, k) => s + count(k), 0) : keep(n.id) ? 1 : 0); };
  const space = (kids, i, d) => (i ? kids[i].r[d === ROW ? 0 : 1] - kids[i - 1].r[d === ROW ? 0 : 1] - kids[i - 1].r[long(d)] : 0);
  const solo = (n, side) => (n.kids ? { d: n.d, e: n.r[long(n.d)], kids: n.kids.map((k, i) => { const s = k.r[long(n.d)], g = space(n.kids, i, n.d); return { n: solo(k, side), s0: s, s1: s, g0: g, g1: g }; }) } : { id: n.id, side });
  const one = (n, other, old) => ({ d: n.d, kids: n.kids.map((k, i) => { const s = k.r[long(n.d)], g = space(n.kids, i, n.d), live = count(k) > 0, c = live ? (old ? go(k, other) : go(other, k)) : solo(k, old ? 'old' : 'new'); return old ? { n: c, s0: s, s1: live ? 1 : 0, g0: g, g1: 0 } : { n: c, s0: live ? 1 : 0, s1: s, g0: 0, g1: g }; }) });
  const part = (d, kids) => (kids.length === 1 ? kids[0] : { d, kids, r: d === ROW ? [kids[0].r[0], kids[0].r[1], kids.at(-1).r[0] + kids.at(-1).r[2] - kids[0].r[0], kids[0].r[3]] : [kids[0].r[0], kids[0].r[1], kids[0].r[2], kids.at(-1).r[1] + kids.at(-1).r[3] - kids[0].r[1]] });
  let fail = false; const u = go(a, b); return fail ? null : u;
  function go(a, b) {
    if (fail) return null; if (!a.kids && !b.kids) return { id: a.id, side: 'both' };
    if (a.kids && a.kids.filter((k) => count(k)).length === 1) return one(a, b, true);
    if (b.kids && b.kids.filter((k) => count(k)).length === 1) return one(b, a, false);
    if (!a.kids || !b.kids || a.d !== b.d) { fail = true; return null; }
    const cuts = (n) => { let c = 0; return n.kids.map((k) => (c += count(k))); }, ca = cuts(a), cb = cuts(b), all = ca.at(-1), shared = [...new Set(ca)].filter((c) => c && cb.includes(c)), kids = []; let ia = 0, ib = 0, done = 0, pa = -1, pb = -1;      // pa, pb: the last box that stands there in the old and in the new grid
    const add = (n, i0, i1, s0, s1) => { kids.push({ n, s0, s1, g0: i0 === null ? 0 : space(a.kids, i0, a.d), g1: i1 === null ? 0 : space(b.kids, i1, b.d) }); };
    const dead = () => { while (ia < a.kids.length && !count(a.kids[ia])) { add(solo(a.kids[ia], 'old'), ia, null, a.kids[ia].r[long(a.d)], 0); ia++; } }, born = () => { while (ib < b.kids.length && !count(b.kids[ib])) { add(solo(b.kids[ib], 'new'), null, ib, 0, b.kids[ib].r[long(b.d)]); ib++; } };
    for (const c of shared) {
      dead(); born(); const a0 = ia, b0 = ib; while (ca[ia] < c) ia++; while (cb[ib] < c) ib++; ia++; ib++; const A = a.kids.slice(a0, ia), B = b.kids.slice(b0, ib); if (A.length > 1 && B.length > 1) { fail = true; return null; }
      const x = part(a.d, A), y = part(b.d, B); add(go(x, y), a0, b0, x.r[long(a.d)], y.r[long(b.d)]); if (fail) return null; done = c;
    }
    dead(); born(); if (done !== all) { fail = true; return null; } return { d: a.d, kids };
  }
}
// every box at the moment t of the change; `shape` also gives the tree itself, to start the next change from there
export function moment(u, W0, H0, W1, H1, t) {
  const at = [], go = (n, x, y, w, h) => {
    if (!n.kids) { at.push([n.id, n.side, [x, y, w, h]]); return { id: n.id, side: n.side, r: [x, y, w, h] }; }
    const E = n.d === ROW ? w : h, tight = n.e ? Math.min(1, E / n.e) : 1, S0 = n.kids.reduce((s, k) => s + k.s0, 0), S1 = n.kids.reduce((s, k) => s + k.s1, 0); let G = 0; for (const k of n.kids) G += (k.g0 + (k.g1 - k.g0) * t) * tight; const room = Math.max(0, E - G), kids = []; let p = 0;
    for (const k of n.kids) { p += (k.g0 + (k.g1 - k.g0) * t) * tight; const s = room * (k.s0 / S0 * (1 - t) + k.s1 / S1 * t); kids.push(n.d === ROW ? go(k.n, x + p, y, s, h) : go(k.n, x, y + p, w, s)); p += s; }
    return { d: n.d, kids, r: [x, y, w, h] };
  };
  const tree = go(u, 0, 0, W0 + (W1 - W0) * t, H0 + (H1 - H0) * t); return { at, tree };
}
