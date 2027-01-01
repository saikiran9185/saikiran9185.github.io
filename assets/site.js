/* Portfolio demo. Everything on the page comes from content/site.json:
   site text, theme tokens, categories, best-work order, projects, tiles and case-study blocks.
   The Customize panel edits the same data live and keeps it in this browser. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const fmt = (n) => Number(n).toLocaleString('en-IN');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  const STORE = 'portfolio-tune-v1';
  const EASE = 'cubic-bezier(.2,.75,.1,1)';

  // Google Fonts offered in the Customize panel; any other family name can be typed in.
  const FONTS = {
    'Anybody': 'Anybody:wdth,wght@50..150,100..900',
    'Hanken Grotesk': 'Hanken+Grotesk:wght@300..800',
    'Instrument Serif': 'Instrument+Serif:ital@0;1',
    'Bricolage Grotesque': 'Bricolage+Grotesque:opsz,wght@12..96,200..800',
    'Fraunces': 'Fraunces:opsz,wght@9..144,100..900',
    'DM Serif Display': 'DM+Serif+Display:ital@0;1',
    'Syne': 'Syne:wght@400..800',
    'Unbounded': 'Unbounded:wght@200..900',
    'Archivo': 'Archivo:wdth,wght@62..125,100..900',
    'Big Shoulders Display': 'Big+Shoulders+Display:wght@100..900',
    'Space Grotesk': 'Space+Grotesk:wght@300..700',
    'Manrope': 'Manrope:wght@200..800',
    'IBM Plex Sans': 'IBM+Plex+Sans:wght@300;400;500;600;700',
    'Jersey 10': 'Jersey+10',
    'Martian Mono': 'Martian+Mono:wdth,wght@75..112.5,300..600',
    'JetBrains Mono': 'JetBrains+Mono:wght@200..800',
  };
  const loadedFonts = new Set(['Anybody', 'Hanken Grotesk', 'Martian Mono', 'Instrument Serif', 'Jersey 10',
    'Noto Sans Telugu', 'Ramaraja', 'Suravaram', 'Gidugu', 'Tenali Ramakrishna']);
  const FALLBACK = { display: '"Arial Narrow", system-ui, sans-serif', body: 'system-ui, -apple-system, "Segoe UI", sans-serif' };

  function loadFont(name) {
    if (!name || loadedFonts.has(name)) return;
    loadedFonts.add(name);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${FONTS[name] || name.trim().replace(/\s+/g, '+')}&display=swap`;
    document.head.appendChild(link);
  }
  const family = (name, fallback) => `"${name}", ${fallback}`;

  let BASE, DATA, projects, byId, tiles;
  const state = { filter: 'Design', pushed: false, current: null, source: null, lastFocus: null };

  /* ---------------- data + storage ---------------- */

  const getPath = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
  const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
  function merge(target, src) {
    for (const k in src) {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && target[k] && typeof target[k] === 'object') merge(target[k], src[k]);
      else target[k] = src[k];
    }
    return target;
  }
  function loadSaved() { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ site: DATA.site, theme: DATA.theme })); } catch { /* storage blocked */ }
    $('#tJson').value = JSON.stringify({ site: DATA.site, theme: DATA.theme }, null, 2);
  }

  /* ---------------- theme ---------------- */

  const resolvedMode = () => (DATA.theme.mode === 'system' ? (darkMQ.matches ? 'dark' : 'light') : DATA.theme.mode);

  function applyTheme() {
    const t = DATA.theme;
    const root = document.documentElement;
    const mode = resolvedMode();
    root.dataset.mode = t.mode;
    root.dataset.resolved = mode;
    for (const [k, v] of Object.entries(t.colors[mode])) root.style.setProperty(`--${k}`, v);
    loadFont(t.fonts.display);
    loadFont(t.fonts.body);
    root.style.setProperty('--f-display', family(t.fonts.display, FALLBACK.display));
    root.style.setProperty('--f-body', family(t.fonts.body, FALLBACK.body));
    root.style.setProperty('--title-scale', t.titleScale);
    root.style.setProperty('--gap', `${t.wall.gap}px`);
    root.style.setProperty('--radius', `${t.wall.radius}px`);
    const wall = $('#wallGrid');
    wall.classList.remove('c-hover', 'c-below', 'c-off', 'h-lift', 'h-zoom', 'h-none');
    wall.classList.add(`c-${t.wall.captions}`, `h-${t.wall.hover}`);
    $$('[data-show]').forEach((el) => { el.hidden = !t.show[el.dataset.show]; });
    layoutWall();
  }
  darkMQ.addEventListener('change', () => { if (DATA && DATA.theme.mode === 'system') { applyTheme(); syncTune(); } });

  function applyText() {
    $$('[data-edit]').forEach((el) => { if (document.activeElement !== el) el.textContent = getPath(DATA, el.dataset.edit) ?? ''; });
    document.title = DATA.site.name;
    $('#email').textContent = DATA.site.email;
    $('#skills').innerHTML = DATA.site.skills.map((s) => `<li>${esc(s)}</li>`).join('');
    const S = DATA.site;
    document.querySelectorAll('.cv-link').forEach((a) => { a.hidden = !S.cv; if (S.cv) a.href = S.cv; });
    $('#experience').hidden = !S.experience?.length;
    $('#expList').innerHTML = (S.experience || []).map((x) => `<li><span class="when">${esc(x.when)}</span><div><b>${esc(x.role)}</b><span>${esc(x.place)}</span></div><p>${esc(x.text)}</p></li>`).join('');
    $('#closing').hidden = !S.closing;
    $('#closingGo').textContent = S.closingAction || 'Write to me';
    $('#closingGo').href = `mailto:${S.email}`;
    $('#aboutLinks').innerHTML = DATA.site.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('');
  }

  /* ---------------- media ---------------- */

  function media(t, eager) {
    if (t.type === 'video') {
      return `<video src="${esc(t.src)}" poster="${esc(t.poster || '')}" muted loop playsinline preload="metadata" aria-label="${esc(t.caption || '')}"></video>`;
    }
    if (t.type === 'text') {
      const fonts = t.fonts?.length ? t.fonts : ['Noto Sans Telugu'];
      return `<div class="tt" style="background:${esc(t.bg)};color:${esc(t.fg)}" data-fonts="${esc(JSON.stringify(fonts))}" data-k="0">`
        + `<div class="te"${/[\u0C00-\u0C7F]/.test(t.text) ? ' lang="te"' : ''} style="font-family:'${esc(fonts[0])}', var(--f-te)">${esc(t.text)}</div>`
        + (t.sub ? `<div class="sub">${esc(t.sub)}</div>` : '')
        + `<span class="fname">${esc(fonts[0])}</span></div>`;
    }
    const light = !eager && t.small?.startsWith(t.src.replace(/\.\w+$/, '')) ? t.small : t.src;       // `small` is a lighter copy for the front page
    return `<img src="${esc(light)}" alt="${esc(t.caption || t.alt || '')}"${eager ? '' : ' loading="lazy"'} decoding="async">`;
  }

  // Videos play only while on screen; live type tiles cycle fonts only while on screen.
  const videoIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && !reduced) e.target.play().catch(() => {}); else e.target.pause();
  }), { threshold: 0.25 });
  const liveText = new Set();
  const textIO = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? liveText.add(e.target) : liveText.delete(e.target))));
  function watchMedia(root) {
    $$('video', root).forEach((v) => { if (!v.controls && !('film' in v.dataset)) videoIO.observe(v); });
    $$('.tt', root).forEach((t) => textIO.observe(t));
    $$('img', root).forEach((i) => { if (i.complete && i.naturalWidth) i.classList.add('ok'); });
  }
  document.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
  setInterval(() => {
    if (reduced || document.hidden) return;
    liveText.forEach((tt) => {
      const fonts = JSON.parse(tt.dataset.fonts);
      if (fonts.length < 2) return;
      const k = (Number(tt.dataset.k) + 1) % fonts.length;
      tt.dataset.k = k;
      const te = $('.te', tt);
      te.style.opacity = 0;
      setTimeout(() => {
        te.style.fontFamily = `'${fonts[k]}', var(--f-te)`;
        $('.fname', tt).textContent = fonts[k];
        te.style.opacity = 1;
      }, 250);
    });
  }, 1800);

  /* ---------------- intro + chips ---------------- */

  // The wall opens on design work. Photographs have their own chip, so they never bury a project.
  const isPhoto = (p) => p.cats.length === 1 && p.cats[0] === 'Photography';
  const inFilter = (p, c) => (c === 'Design' ? !isPhoto(p) : p.cats.includes(c));
  const countIn = (c) => projects.filter((p) => inFilter(p, c)).length;
  // Previous and next stay with the same kind of work.
  // Next and previous follow the front page: first the projects of the shop, in its order, then the rest. Photo sets stay among themselves.
  const place = (p) => { const i = (DATA.issues || []).findIndex((x) => x.id === p.id); return i < 0 ? 999 : i; };
  const neighbour = (p, d) => { const l = projects.filter((q) => isPhoto(q) === isPhoto(p)).sort((a, b) => place(a) - place(b)); return l[(l.indexOf(p) + d + l.length) % l.length]; };

  function buildChips() {
    const cats = ['Design', ...DATA.categories.filter((c) => c !== 'Photography'), 'Photography'].filter((c) => countIn(c));
    $('#chips').innerHTML = cats.map((c) => `<button type="button" class="chip" data-c="${esc(c)}" aria-pressed="${c === state.filter}">${esc(c)}<span>${countIn(c)}</span></button>`).join('');
  }
  function setFilter(c) {
    state.filter = c;
    $$('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === c)));
    layoutWall();
  }
  $('#chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) setFilter(b.dataset.c); });

  /* ---------------- best work covers + tools ---------------- */

  // A cover is one object or word on one flat colour. Without a `cover` the first picture is used.
  function coverArt(p) {
    const c = p.cover;
    if (c?.text) return `<span class="cv-word"${/[\u0C00-\u0C7F]/.test(c.text) ? ' lang="te"' : ''} style="font-family:'${esc(c.font || 'Noto Sans Telugu')}', var(--f-te)" aria-hidden="true">${esc(c.text)}</span>`;
    if (c?.src) return `<img src="${esc(c.src)}" alt="" decoding="async">`;
    const t = p.tiles.find((x) => x.type !== 'text') || p.tiles[0];
    return t ? media(t) : '';
  }
  function coverStyle(p) {
    const c = p.cover || {};
    return `--cv-bg:${esc(c.bg || p.style?.bg || 'var(--tile)')};--cv-fg:${esc(c.fg || p.style?.fg || 'var(--fg)')}`;
  }
  const coverClass = (p) => `cv cv-${p.cover ? (p.cover.text ? 'text' : p.cover.fit || 'object') : 'photo'}`;

  // A word with a hyphen never breaks over two lines.
  const whole = (s) => esc(s).replace(/\S+-\S+/g, (w) => `<span class="nb">${w}</span>`);
  // The shop: one product per entry in `issues`, with its photo, its magazine and one button that opens the magazine in 3D.
  const issueOf = (id) => (DATA.issues || []).find((x) => x.id === id && x.pages);
  const issueCover = (x) => `media/magazines/${x.id}/01.${x.ext || 'jpg'}${x.v ? `?v=${x.v}` : ''}`;
  // The one picture that stands for a project: its photo in `issues`, or its cover, or its first picture.
  const photoStyle = (p) => { const x = (DATA.issues || []).find((y) => y.id === p.id) || {}; return `--cv-bg:${esc(x.bg || p.cover?.bg || 'var(--tile)')};--cv-fg:${esc(p.cover?.fg || '#fff')}`; };
  function photo(p, lazy) {
    const x = (DATA.issues || []).find((y) => y.id === p.id) || {};
    const fit = x.photo ? x.fit || 'fill' : p.cover?.text ? 'text' : 'fill';
    return `<span class="m pic fit-${esc(fit)}">${x.photo ? `<img src="${esc(x.photo)}" alt="${esc(p.title)}"${lazy ? ' loading="lazy"' : ''} decoding="async"${x.pos ? ` style="object-position:${esc(x.pos)}"` : ''}>` : coverArt(p)}</span>`;
  }
  function buildCovers() {
    const list = (DATA.issues || []).filter((x) => byId[x.id]);
    $('#covers').innerHTML = list.map((x, n) => {
      const p = byId[x.id], url = `magazine/?p=${encodeURIComponent(x.id)}`;
      const book = x.pages ? `<a class="bk" href="${esc(url)}" title="Open the magazine" tabindex="-1" aria-hidden="true"><span class="bk-in"><span class="bk-back"></span><span class="bk-pages"></span><span class="bk-spine"></span><span class="bk-front"><img src="${esc(issueCover(x))}" alt="" loading="lazy" decoding="async"></span></span></a>` : '';
      return `<article class="prod" data-id="${esc(x.id)}" style="${photoStyle(p)}">`
        + `<div class="prod-pic"><a class="shot" href="#${esc(x.id)}" tabindex="-1" aria-hidden="true">${photo(p, n > 2)}</a>${book}</div>`
        + `<div class="prod-x"><h3>${whole(p.title)}</h3><p>${esc(p.one)}</p>`
        + `<div class="prod-go">${x.pages ? `<a class="buy" href="${esc(url)}">Open the magazine</a>` : ''}<button type="button" class="see" data-pid="${esc(x.id)}" data-ti="0">See the project</button></div></div></article>`;
    }).join('');
    watchMedia($('#covers'));
  }

  // The object beside the headline (`front`), and a second one behind it if there is a `back`.
  function buildPair() {
    const h = DATA.site.hero;
    const el = $('#pair');
    el.hidden = !h;
    if (!h) return;
    el.innerHTML = `${h.back ? `<img src="${esc(h.back)}" alt="">` : ''}<img src="${esc(h.front)}" alt="${esc(h.alt)}">`;
    const line = $('.shelf-h'), sill = () => el.style.setProperty('--sill', `${line.getBoundingClientRect().bottom - 1 - $('.intro').getBoundingClientRect().bottom}px`);
    sill(); new ResizeObserver(sill).observe(line);                    // the line that cuts the objects off
    el.classList.toggle('solo', !h.back);
    const p = byId[h.open];
    if (!p) return;
    el.href = `#${h.open}`;
    el.setAttribute('aria-label', `See ${p.title}`);
    el.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openCase(h.open, 0, el); });
  }

  function buildStage() {
    const el = $('#stage'), s = DATA.stage;
    el.hidden = !(s && byId[s.id]);
    if (el.hidden) return;
    el.style.setProperty('--st-bg', s.bg); el.style.setProperty('--st-fg', s.fg);
    el.innerHTML = `<div class="st-pin">${s.steps.map((x, i) => `<div class="st-step st-${i + 1}"><h2>${i ? esc(x.title) : x.title.split(' ').map((w) => `<span>${esc(w)}</span>`).join(' ')}</h2>${x.text ? `<p>${esc(x.text)}</p>` : ''}`
      + `${x.links ? `<p class="st-go">${x.links.map((l) => `<a href="${esc(l.url)}"${l.url.startsWith('#') ? ` data-open="${esc(l.url.slice(1))}"` : ''}>${esc(l.label)}</a>`).join('')}</p>` : ''}</div>`).join('')}`
      + `<img class="st-still" src="${esc(s.still)}" alt="${esc(s.alt)}"><canvas tabindex="0" role="img" aria-label="${esc(s.alt)}. Drag sideways or use the arrow keys to turn it."></canvas>`
      + `<div class="st-tags" aria-hidden="true">${s.parts.map((x) => `<span class="st-tag" data-part="${esc(x.id)}">${esc(x.label)}</span>`).join('')}</div>`
      + `<a class="st-open" href="#${esc(s.id)}" data-open="${esc(s.id)}">See the project</a></div>`;
    el.addEventListener('click', (e) => { const a = e.target.closest('[data-open]'); if (a && byId[a.dataset.open]) { e.preventDefault(); openCase(a.dataset.open, 0, el); } });
    el.addEventListener('pick', () => openCase(s.id, 0, el));       // a click on the object itself (assets/stage.js)
    // Without 3D, or when the visitor asks for less motion, the steps stay as a plain list with the picture.
    if (reduced) return;
    el.classList.add('live');
    const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { near.disconnect(); whenHome(() => import('./stage.js?v=1233a').then((m) => m.start(el, s)).catch((err) => { el.classList.remove('live'); console.error(err); })); } }, { rootMargin: '1200px 0px' });
    near.observe(el);
  }
  new IntersectionObserver((es) => $('#top').classList.toggle('stuck', !es[0].isIntersecting)).observe($('.mast'));

  function buildTools() {
    const list = (DATA.tools || []).filter((id) => byId[id]);
    $$('[data-tools]').forEach((el) => { el.hidden = !list.length; });
    $('#toolList').innerHTML = list.map((id) => {
      const p = byId[id];
      const t = p.tiles.find((x) => x.type === 'image') || p.tiles[0];
      return `<button type="button" class="tool" data-pid="${esc(id)}" data-ti="${Math.max(0, p.tiles.indexOf(t))}"><span class="m"${t?.bg ? ` style="background:${esc(t.bg)}"` : ''}>${t ? media(t) : ''}</span>`
        + `<span class="tool-x"><b>${esc(p.title)}</b><span>${esc(p.one)}</span></span></button>`;
    }).join('');
    watchMedia($('#toolList'));
  }

  // Mouse drag-to-scroll for horizontal strips; touch keeps native scrolling.
  function dragScroll(el) {
    let down = false, moved = false, sx = 0, sl = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = el.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add('drag'); }
      if (moved) el.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (moved) { el.classList.remove('drag'); el.dataset.dragged = '1'; setTimeout(() => delete el.dataset.dragged, 60); }
    });
    el.addEventListener('click', (e) => { if (el.dataset.dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  /* ---------------- masonry wall ---------------- */

  function buildWall() {
    const wall = $('#wallGrid');
    // Round-robin across projects so one project's pieces don't clump together.
    const order = [];
    const most = Math.max(...projects.map((p) => p.tiles.length));
    for (let i = 0; i < most; i++) for (const p of projects) if (p.tiles[i]) order.push({ p, t: p.tiles[i], i });
    wall.innerHTML = '';
    tiles = order.map(({ p, t, i }) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tile';
      el.dataset.pid = p.id;
      el.dataset.ti = i;
      el.setAttribute('aria-label', t.caption ? `${p.title}, ${t.caption}` : p.title);
      const kind = t.type === 'video' ? '<span class="kind">VIDEO</span>' : t.type === 'text' && (t.fonts || []).length > 1 ? '<span class="kind">LIVE TYPE</span>' : '';
      el.innerHTML = `<div class="m" style="aspect-ratio:${t.w}/${t.h};${t.bg ? `background:${esc(t.bg)}` : ''}">${media(t)}${kind}</div>`
        + `<div class="cap"><b>${esc(p.title)}</b><i>${esc(t.caption || p.year)}</i></div>`;
      wall.appendChild(el);
      return { p, t, el, x: 0, y: 0, w: 0 };
    });
    watchMedia(wall);
    layoutWall();
    requestAnimationFrame(() => requestAnimationFrame(() => wall.classList.add('ready')));
  }

  function layoutWall() {
    if (!tiles) return;
    const wall = $('#wallGrid');
    const W = wall.clientWidth;
    const { gap, columns, captions } = DATA.theme.wall;
    const auto = W < 520 ? 2 : W < 860 ? 3 : W < 1250 ? 4 : 5;
    const n = Math.max(1, Math.min(columns === 'auto' ? auto : Number(columns), Math.floor((W + gap) / 110)));
    const cw = (W - gap * (n - 1)) / n;
    const capH = captions === 'below' ? 30 : 0;
    const heights = new Array(n).fill(0);
    for (const T of tiles) {
      const show = inFilter(T.p, state.filter);
      if (show) {
        let c = 0;
        for (let k = 1; k < n; k++) if (heights[k] < heights[c] - 1) c = k;
        T.x = c * (cw + gap); T.y = heights[c]; T.w = cw;
        heights[c] += (cw * T.t.h) / T.t.w + capH + gap;
      }
      T.el.classList.toggle('out', !show);
      T.el.tabIndex = show ? 0 : -1;
      T.el.style.width = `${T.w || cw}px`;
      T.el.style.transform = `translate(${T.x}px, ${T.y}px)${show ? '' : ' scale(.92)'}`;
    }
    wall.style.height = `${Math.max(0, Math.max(...heights) - gap)}px`;
  }
  let raf = 0;
  new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { layoutWall(); }); }).observe($('#wallGrid'));

  /* ---------------- case study ---------------- */

  const caseEl = $('#case');
  const caseScroll = $('#caseScroll');
  const caseBody = $('#caseBody');

  const line = (t) => `style="--len:${t.length}"`, long = (t) => (t.length > 24 ? ' long' : '');      // how wide a one-line heading is (product pages)
  const head = (b) => (b.title ? `<header class="blk-h${long(b.title)}"><h3 ${line(b.title)}>${esc(b.title)}</h3>${b.body ? `<p>${esc(b.body)}</p>` : ''}</header>` : '');

  // One word that points at a spot in a picture, in the picture's own pixels: `at` is the spot, `from` is where the word ends.
  // A picture you can press: `press` = { down: the pressed part (src, x, y, w, h), mist: the spray (src, x, y, w, h), hit: [x, y, w, h] = where to press }, all in pixels of the picture.
  const pct = (b, x, y, w, h) => `left:${x / b.w * 100}%;top:${y / b.h * 100}%;width:${w / b.w * 100}%;height:${h / b.h * 100}%`;
  const presser = (b) => { const { down: d, mist: m, hit } = b.press; return `<div class="ps"><img class="ps-d" src="${esc(d.src)}" alt="" style="${pct(b, d.x, d.y, d.w, d.h)}"><canvas class="ps-m" data-src="${esc(m.src)}" width="${m.w}" height="${m.h}" style="${pct(b, m.x, m.y, m.w, m.h)}" aria-hidden="true"></canvas><button type="button" class="ps-b" aria-label="${esc(b.press.label)}" style="${pct(b, ...hit)}"></button></div>`; };
  const note = (b) => { const { text, from, at: [x, y] } = b.note; return `<svg class="im-n" viewBox="0 0 ${b.w} ${b.h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><text x="${from}" y="${y}" dy=".34em">${esc(text)}</text><path d="M${from + 24} ${y}H${x}"/><circle class="tap" cx="${x}" cy="${y}" r="26"/><circle class="dot" cx="${x}" cy="${y}" r="10"/></svg>`; };

  // The 3D that opens a project page. assets/scroll3d.js scrolls it; `scene` names the file that builds it (packs.js, bottle.js).
  function packs(p) {
    const s = p.show, cfg = { ...s, steps: undefined }, tone = s.tone ? ` style="--pk-tile:${esc(s.tone.tile)};--pk-ink:${esc(s.tone.ink)};--pk-soft:${esc(s.tone.soft)};--pk-pill:${esc(s.tone.ink)};--pk-say:#D5D7D9;--pk-count:#fff"` : '';
    const say = (x) => `<h2>${esc(x.title)}</h2><p>${esc(x.body)}</p>`;
    const faces = s.prints && `<div class="pk-faces">${s.prints.map((x, i) => `<button type="button" data-face="${i}" aria-pressed="${i === 0}" aria-label="${esc(x.label)}"><img src="${esc(x.face)}" alt=""></button>`).join('')}</div>`;
    return `<section class="b-packs${s.full ? ' full' : ''}${s.beside ? ' beside' : ''}"${tone} data-scene="${esc(s.scene)}" data-cfg="${esc(JSON.stringify(cfg))}"><div class="pk-pin">
      <div class="pk-stage"><img class="pk-still" src="${esc(s.still)}" alt="${esc(s.alt)}">
        <canvas tabindex="0" role="img" aria-label="${esc(s.alt)}. Drag sideways or use the arrow keys to turn it."></canvas><i class="pk-ring"></i><p class="pk-note" aria-hidden="true"></p></div>
      <p class="pk-out" aria-hidden="true">Scroll here for the next part</p>
      <div class="pk-step pk-1"><p class="eyebrow">${p.cats.map(esc).join(' · ')}</p><h1 id="caseTitle">${s.beside ? p.title.split(' ').map((w) => `<span>${esc(w)}</span>`).join(' ') : whole(p.title)}</h1><p class="one">${esc(p.one)}</p>
        ${issueOf(p.id) ? `<a class="buy" href="magazine/?p=${encodeURIComponent(p.id)}">Open the magazine</a>` : ''}</div>
      ${s.steps.map((x, i, a) => `<div class="pk-step${i === a.length - 1 && !s.full ? ' pk-last' : ''}${x.side === 'r' ? ' pk-r' : ''}${x.dark ? ' pk-dark' : ''}">${say(x)}${x.live ? '<p class="pk-now" aria-live="off"></p>' : ''}${x.live && s.prints ? faces : ''}</div>`).join('')}
      <ul class="pk-tags">${[...s.parts, ...(s.marks || [])].map((x) => `<li class="pk-tag${x.side ? ` side ${esc(x.side)}` : ''}${x.dark ? ' pk-dark' : ''}"><b>${esc(x.label)}</b><span>${esc(x.sub || '')}</span></li>`).join('')}</ul>
    </div></section>`;
  }

  // A short film with its own sound. It plays once when it is reached and stays on its last picture. `hydrate` runs it.
  const film = (x) => `<video data-film data-src="${esc(x.src)}" data-start="${esc(x.start)}" data-end="${esc(x.end)}"${x.phone ? ` data-phone="${esc(JSON.stringify(x.phone))}"` : ''} poster="${esc(x.phone && matchMedia('(max-width: 760px)').matches ? x.phone.start : x.start)}" playsinline preload="auto" aria-label="${esc(x.alt)}"></video>`;
  const filmKeys = (x) => `<span class="fm-ctl"><button type="button" data-fm="again" data-word="${esc(x.again || 'Play again')}">Play</button><button type="button" data-fm="sound">Turn on sound</button></span>`;

  const stand = (p, alt) => `<img class="tm-f" src="${esc(p.flower)}" alt="" loading="lazy" decoding="async">${p.src ? `<img class="tm-p" src="${esc(p.src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : ''}`;      // a person in front of a flower
  function block(b) {
    const cap = b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : '';
    switch (b.type) {
      case 'text':
        return `<section class="blk b-text${b.big ? ' big' : ''}"${b.at ? ` data-at="${esc(b.at)}"` : ''}><h3>${esc(b.title || '')}</h3>${b.body ? `<p>${esc(b.body)}</p>` : ''}</section>`;
      case 'quote':
        return `<blockquote class="blk b-quote">${esc(b.text)}</blockquote>`;
      case 'flow':      // full-width pictures, one under the other, never cropped
        return `<figure class="blk b-flow" style="background:${esc(b.bg || 'none')}">${b.items.map((i) => `<img src="${esc(i.src)}" width="${i.w}" height="${i.h}" alt="${esc(i.alt || '')}" loading="lazy" decoding="async">`).join('')}</figure>`;
      case 'image':
        return `<figure class="blk b-image${b.w > b.h ? ' land' : ''}${b.bleed ? ' bleed' : ''}">${head(b)}<div class="frame${b.phone ? ' two' : ''}" style="--arn:${b.w / b.h};--ar:${b.w}/${b.h};${b.phone ? `--arp:${b.phone.w}/${b.phone.h};` : ''}aspect-ratio:var(--ar);${b.bg ? `background:${esc(b.bg)}` : ''}"><picture>${b.phone ? `<source media="(max-width: 760px)" srcset="${esc(b.phone.src)}">` : ''}<img src="${esc(b.src)}" alt="${esc(b.alt || b.caption || '')}" loading="lazy" decoding="async"></picture>${b.press ? presser(b) : ''}${b.note ? note(b) : ''}</div>${cap}</figure>`;
      case 'grid':
        return `<figure class="blk b-grid${b.tall ? ' tall' : ''}"><div class="g">${b.items.map((i) => `<figure class="s${Number(i.span) || 1}${i.fit === 'contain' ? ' fit' : i.fit === 'bottom' ? ' fit-b' : ''}" style="${i.bg ? `background:${esc(i.bg)}` : ''}"><img src="${esc(i.src)}" alt="${esc(i.caption || '')}" loading="lazy" decoding="async"></figure>`).join('')}</div>${cap}</figure>`;
      case 'swatches':
        return `<section class="blk b-swatches">${b.items.map((i) => `<div style="background:${esc(i.bg)};color:${esc(i.fg)}"><b>${esc(i.title)}</b><span>${esc(i.sub || '')}</span></div>`).join('')}</section>`;
      case 'bars': {
        const top = Math.max(...b.items.map((i) => i.n));
        const dp = b.items.some((i) => i.n % 1) ? 2 : 0;
        return `<figure class="blk b-bars">${b.items.map((i) => `<div class="${i.hot ? 'hot' : ''}"><span>${esc(i.label)}</span><i style="--w:${(i.n / top) * 100}%"></i><b>${esc(Number(i.n).toFixed(dp))}</b></div>`).join('')}${cap}</figure>`;
      }
      case 'versus':
        return `<section class="blk b-versus"><table><thead><tr><th></th><th scope="col">${esc(b.la)}</th><th scope="col">${esc(b.lb)}</th></tr></thead><tbody>${b.items.map((i) => `<tr><th scope="row">${esc(i.label)}</th><td>${esc(i.a)}</td><td>${esc(i.b)}</td></tr>`).join('')}</tbody></table></section>`;
      case 'video':
        return `<figure class="blk b-video"><div class="frame" style="aspect-ratio:${b.w}/${b.h}"><video src="${esc(b.src)}" poster="${esc(b.poster || '')}" muted loop playsinline preload="metadata" data-auto></video></div>${cap}</figure>`;
      case 'film':        // a short film with sound; `labels` are words under it, one for each column (`cols`, and `phone.cols`)
        return `<figure class="blk b-film fm">${head(b)}<div class="fm-in" style="--ar:${b.w}/${b.h};${b.phone ? `--arp:${b.phone.w}/${b.phone.h};` : ''}--n:${b.cols || 1};--np:${b.phone?.cols || b.cols || 1}">${film(b)}${b.labels ? `<ul>${b.labels.map((l) => `<li style="color:${esc(l.color)}">${esc(l.text)}</li>`).join('')}</ul>` : ''}</div><figcaption><span>${esc(b.caption || '')}</span>${filmKeys(b)}</figcaption></figure>`;
      case 'wordmark':    // the wordmark, drawn from its own paths. The pointer turns it into outlines, like Outline mode in Illustrator, and shows the points of the letter under it.
        return `<figure class="blk b-anat" data-src="${esc(b.src)}"><div class="wm" role="img" aria-label="${esc(b.alt)}"></div><div class="wm-row"><p class="wm-say">${esc(b.hint)}</p></div>`
          + `<ul>${b.parts.map((i) => `<li><img src="${esc(i.src)}" alt="" width="1040" height="192" loading="lazy" decoding="async"><b>${esc(i.name)}</b><p>${esc(i.text)}</p></li>`).join('')}</ul></figure>`;
      case 'rows':        // pictures in rows, every one whole: the widths follow their own shapes, and `h` is the height of the row in squares, with room for the names
        return `<figure class="blk b-rows">${b.rows.map((r) => `<div class="rw" style="--h:${r.h}">${r.items.map((i) => `<figure style="--ar:${(i.w / i.h).toFixed(4)}"><img src="${esc(i.src)}" alt="${esc(i.alt || i.caption)}" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"><figcaption>${esc(i.caption)}</figcaption></figure>`).join('')}</div>`).join('')}</figure>`;
      case 'boxes': {     // a bento grid that takes the shape of its pictures (boxes.js). `works` are the kinds of work with their pictures, `start` the ones on the grid at first, `n` how many boxes, `h` the height in squares.
        const key = (d, n, p) => `<button type="button" data-d="${d}" aria-label="${n}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg></button>`;
        return `<figure class="blk b-boxes" style="--h:${b.h.wide};--hp:${b.h.phone}" data-cfg="${esc(JSON.stringify({ n: b.n, start: b.start, works: b.works }))}"><div class="bx-g" role="group" aria-label="${esc(b.label)}"></div><figcaption><p class="bx-n"></p><div class="bx-b">${key('ArrowLeft', 'Another kind of work, back', 'M19 12H5M11 6l-6 6 6 6')}${key('ArrowRight', 'Another kind of work', 'M5 12h14M13 6l6 6-6 6')}${key('ArrowUp', 'Another version, back', 'M12 19V5M6 11l6-6 6 6')}${key('ArrowDown', 'Another version', 'M12 5v14M6 13l6 6 6-6')}<button type="button" class="bx-p" hidden>Pause</button></div><p class="bx-h"><span class="wide">${esc(b.hint)}</span><span class="small">${esc(b.phoneHint)}</span></p></figcaption></figure>`;
      }
      case 'heat': {      // one square per person, like a GitHub graph
        const avg = (r) => (r.n.reduce((a, v) => a + v, 0) / r.n.length).toFixed(2);
        return `<figure class="blk b-heat">${head(b)}<table><thead><tr><th></th><th colspan="${b.rows[0].n.length}"><span>${esc(b.from)}</span><span>${esc(b.to)}</span></th><th scope="col">Average</th></tr></thead>`
          + `<tbody>${b.rows.map((r) => `<tr class="${r.hot ? 'hot' : ''}"><th scope="row">${esc(r.label)}</th>${r.n.map((v, k) => `<td><i data-l="${v}" title="Person ${k + 1} gave ${esc(r.label)} ${v} of 5"><span class="sr">${v}</span></i></td>`).join('')}<td class="av">${avg(r)}</td></tr>`).join('')}</tbody></table>`
          + `<p class="heat-key" aria-hidden="true"><span>${esc(b.low)}</span>${[1, 2, 3, 4, 5].map((v) => `<i data-l="${v}"></i>`).join('')}<span>${esc(b.high)}</span></p>${cap}</figure>`;
      }
      case 'tally':       // "10 of 11" as dots, with a small drawing over it if there is one (`pic`)
        return `<section class="blk b-tally">${head(b)}<ul>${b.items.map((i) => `<li>${i.pic ? `<img src="${esc(i.pic)}" alt="${esc(i.alt)}" width="110" height="108" loading="lazy" decoding="async">` : ''}<span class="dots" aria-hidden="true">${Array.from({ length: i.of }, (_, k) => `<i class="${k < i.n ? 'on' : ''}"></i>`).join('')}</span><b>${i.n} of ${i.of}</b><span>${esc(i.label)}</span></li>`).join('')}</ul></section>`;
      case 'wall': {      // a full-width band of paper with loose pictures on it
        const band = `${b.bg ? `--wb:${esc(b.bg)};` : ''}${b.fg ? `--wf:${esc(b.fg)};` : ''}`;
        // On phones: wide pictures take the full width, the others go in pairs, and nobody sits alone at half width.
        const half = []; b.items.forEach((i, k) => { const tall = (x) => x && x.w / x.h < 1.4; half[k] = tall(i) && (half[k - 1] === 1 || tall(b.items[k + 1])) ? (half[k - 1] === 1 ? 2 : 1) : 0; });
        return `<section class="blk b-wall${b.bg ? ' paper' : ''}" style="${band}">${head(b)}<div class="wall-g">${b.items.map((i, k) => `<figure${half[k] ? ' class="half"' : ''} style="--s:${i.span || 4}"><picture>${i.still ? `<source media="(prefers-reduced-motion: reduce)" srcset="${esc(i.still)}">` : ''}<img class="${esc(i.look || '')}" src="${esc(i.src)}" alt="${esc(i.alt || i.caption || '')}" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"></picture>${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ''}</figure>`).join('')}</div></section>`;
      }
      case 'say':         // one big sentence with a few words under it
        return `<section class="blk b-say"><h3>${esc(b.title)}</h3>${b.body ? `<p>${esc(b.body)}</p>` : ''}</section>`;
      case 'bento': {     // rounded tiles packed tight on 24 columns. `at` = column / row / columns wide / rows tall. `m` = columns (of 2) and shape on a phone.
        const tile = (i) => {
          const [c, r, cs, rs] = i.at, look = `--a:${r} / ${c} / span ${rs || 1} / span ${cs};--m:${i.m[0]};--mr:${i.m[1]};${i.bg ? `background:${esc(i.bg)};` : ''}${i.fg ? `color:${esc(i.fg)};` : ''}${i.pos ? `--pos:${esc(i.pos)};` : ''}`;
          if (i.big) return `<li class="bt num${i.line ? ' line' : ''}" style="${look}"><b>${esc(i.big)}</b><span>${esc(i.label)}</span></li>`;
          return `<li class="bt${i.fit === 'contain' ? ' whole' : ''}${i.caption ? ' cap' : ''}" style="${look}"><picture>${i.still ? `<source media="(prefers-reduced-motion: reduce)" srcset="${esc(i.still)}">` : ''}<img class="${esc(i.look || '')}" src="${esc(i.src)}" alt="${esc(i.alt || '')}" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"></picture>${i.caption ? `<span class="bt-c">${esc(i.caption)}</span>` : ''}</li>`;
        };
        return `<section class="blk b-bento">${b.title ? head(b) : ''}<ul class="bt-g" style="--rows:${b.rows.map((r) => `calc(var(--page) * ${r})`).join(' ')}">${b.items.map(tile).join('')}</ul></section>`;
      }
      case 'highlights':  // big pictures in one row that slides sideways, a short line on each
        return `<section class="blk b-hi">${head(b)}<ul class="strip" tabindex="0" aria-label="${esc(b.title)}">${b.items.map((i) => `<li class="hi"><picture><source media="(max-width: 760px)" srcset="${esc(i.phone)}"><img src="${esc(i.src)}" alt="${esc(i.alt || '')}" loading="lazy" decoding="async"></picture><p>${esc(i.text)}</p></li>`).join('')}</ul>`
          + `<div class="hi-nav"><div class="hi-dots">${b.items.map((i, k) => `<button type="button" data-to="${k}" aria-label="Picture ${k + 1} of ${b.items.length}"></button>`).join('')}</div><button type="button" class="icon-btn" data-slide="-1" aria-label="Back">&#8592;</button><button type="button" class="icon-btn" data-slide="1" aria-label="Next">&#8594;</button></div></section>`;
      case 'closer': {    // one picture, and a list of names that change it. `colours` on an item gives it round colour buttons.
        const pics = b.items.flatMap((i) => (i.colours ? i.colours.map((c) => ({ src: c.src, alt: `${i.alt}, ${c.name}` })) : [i])); let at = 0;
        return `<section class="blk b-closer">${head(b)}<div class="cl"><div class="cl-pics">${pics.map((i, k) => `<img src="${esc(i.src)}" alt="${esc(i.alt || '')}" class="${k ? '' : 'on'}" loading="lazy" decoding="async">`).join('')}</div><ul>${b.items.map((i, k) => {
          const from = at; at += i.colours ? i.colours.length : 1;
          return `<li class="${k ? '' : 'on'}" data-pic="${from}"><button type="button" class="cl-go" aria-expanded="${!k}"><i aria-hidden="true"></i>${esc(i.label)}</button><div class="cl-x"><p><b>${esc(i.label)}.</b> ${esc(i.text)}</p>${i.colours ? `<div class="cl-dots">${i.colours.map((c, j) => `<button type="button" data-pic="${from + j}" aria-pressed="${!j}" aria-label="${esc(c.name)}" style="--dot:${esc(c.dot)}"></button>`).join('')}</div>` : ''}</div></li>`;
        }).join('')}</ul></div></section>`;
      }
      case 'split':       // a heading on one line, with its words on the right
        return `<section class="blk b-split${long(b.title)}"><h3 ${line(b.title)}>${esc(b.title)}</h3><p>${esc(b.body)}</p></section>`;
      case 'full':        // a picture from edge to edge
        return `<figure class="blk b-full"><img src="${esc(b.src)}" alt="${esc(b.alt || '')}" width="${b.w}" height="${b.h}" loading="lazy" decoding="async"></figure>`;
      case 'team':        // the people: each stands in front of a flower. Without `src` the flower stands alone.
        return `<ul class="blk b-team">${b.people.map((p) => `<li><div class="tm">${stand(p, p.name)}</div><strong>${esc(p.name)}</strong>${p.role ? `<span>${esc(p.role)}</span>` : ''}</li>`).join('')}</ul>`;
      case 'row':         // pictures side by side in one shape. `cols` on a computer, `phone` columns on a phone (0 = one row to swipe).
        return `<figure class="blk b-row${b.phone === 0 ? ' swipe' : ''}" style="--n:${b.cols || b.items.length};--p:${b.phone || 1};--ar:${esc(b.shape || '4 / 5')}">${b.items.map((i) => `<div><img src="${esc(i.src)}" alt="${esc(i.alt || '')}" style="${i.pos ? `object-position:${esc(i.pos)}` : ''}" loading="lazy" decoding="async">${i.text ? `<p${i.text[0] === '“' ? ' class="said"' : ''}>${i.lead ? `<b>${esc(i.lead)}.</b> ` : ''}${esc(i.text)}</p>` : ''}</div>`).join('')}</figure>`;
      case 'play':        // a small page you can play with (`src`), inside the story. The still shows first; it starts by itself on a computer and with a tap on a phone. `clear` lets the page behind show through, `wide` goes to both edges of the window.
        // `steps`: the section stays in the window while the page scrolls through that many stops, and tells the small page how far it is.
        return `<figure class="blk b-play${b.clear ? ' clear' : ''}${b.wide ? ' wide' : ''}${b.steps && !reduced && !navigator.connection?.saveData ? ' steps' : ''}" data-src="${esc(b.src)}" data-name="${esc(b.name)}"${b.steps ? ` data-steps="${b.steps}" style="--steps:${b.steps}"` : ''}>${head(b)}<div class="pl-pin"><div class="pl" style="--ar:${b.w}/${b.h};--arp:${b.phone.w}/${b.phone.h}"><picture><source media="(max-width: 760px)" srcset="${esc(b.phone.src)}"><img src="${esc(b.still)}" alt="${esc(b.alt)}" loading="lazy" decoding="async"></picture><button type="button" class="pl-go">${esc(b.go)}</button></div>`
          + `<figcaption>${esc(b.caption || '')} <a href="${esc(b.src)}">Open it full screen</a></figcaption></div></figure>`;
      case 'reach':       // the X-ray: a bottle makes one turn along a hand and leaves its length behind
        return `<figure class="blk b-reach" data-cfg="${esc(JSON.stringify({ hand: b.hand, items: b.items }))}"><div class="rc-w"><div class="pick" role="group" aria-label="Which bottle">${b.items.map((i, k) => `<button type="button" data-k="${k}" aria-pressed="${!k}">${esc(i.label)}</button>`).join('')}</div><b class="rc-n"><span>0</span> mm</b><p class="rc-t">${esc(b.items[0].text)}</p></div>
          <svg viewBox="96 -72 700 808" role="img" aria-label="${esc(b.alt)}"><image href="${esc(b.src)}" x="150" y="0" width="736" height="736"/><path class="rc-g" d="M306 45H486M306 600H400"/><line class="rc-old" x1="322" x2="322" y1="600" y2="600"/><line class="rc-line" x1="300" x2="300" y1="600" y2="600"/><g class="rc-o"><circle r="10"/><path/><text dy=".35em">0</text></g></svg>${cap}</figure>`;
      case 'fit': {       // the same hands at one scale, a line through every joint behind them, a bottle in every palm, and a slider for its width
        // Joints down the middle finger, in the X-ray's own pixels (736 high, wrist at 600). Each line steps up from hand to hand.
        const joints = [['Fingertip', 45], ['Top joint', 105], ['Middle joint', 181], ['Knuckle', 311], ['Palm', 497], ['Wrist', 600]];
        const at = (n, py) => { const i = b.items[Math.max(0, Math.min(b.items.length - 1, n))]; return 200 - (600 - py) * i.best * 5 / 555; };
        const across = (n) => joints.map(([, py]) => { const y = at(n, py), l = (at(n - 1, py) + y) / 2, r = (y + at(n + 1, py)) / 2; return `M${n ? 0 : -60} ${l.toFixed(2)}H0L15 ${y.toFixed(2)}H85L100 ${r.toFixed(2)}${n === b.items.length - 1 ? 'H160' : ''}`; }).join('');
        const names = `<div class="ft-n" aria-hidden="true">${joints.map(([name, py]) => `<span style="--y:${((at(0, py) + 14) / 240).toFixed(4)}">${name}</span>`).join('')}</div>`;
        return `<figure class="blk b-fit" data-to="${b.now}" data-from="${b.from}">${head(b)}<div class="ft"><div class="ft-h">${names}<ul>${b.items.map((i, n) => { const k = i.best * 5 / 555, y = 200 - 175 * k, mm = Math.round(i.best * 5); return `<li data-best="${i.best}"><svg class="ft-j" viewBox="0 -14 100 240" preserveAspectRatio="none" aria-hidden="true"><path d="${across(n)}"/></svg><svg viewBox="0 -14 160 240" role="img" aria-label="X-ray of a hand, ${esc(i.label)}, ${mm} mm long"><text class="ft-long" x="150" y="${(195 - i.best * 5).toFixed(1)}">${mm} mm long</text><image href="${esc(b.src)}" x="${(56 - 335 * k).toFixed(2)}" y="${(200 - 600 * k).toFixed(2)}" width="${(736 * k).toFixed(2)}" height="${(736 * k).toFixed(2)}"/><circle class="ft-now" cx="56" cy="${y.toFixed(2)}" r="${b.now / 2}"/><circle class="ft-best" cx="56" cy="${y.toFixed(2)}" r="${i.best / 2}"/></svg><b>${esc(i.label)}</b><span>Grips best at ${Math.round(i.best)} mm</span><em></em></li>`; }).join('')}</ul></div>
          <div class="ft-c"><p class="ft-key"><span class="k-best">The width this hand grips best</span><span class="k-now">The bottle, <output>${b.now} mm</output></span></p><input type="range" min="26" max="60" step="1" value="${b.now}" aria-label="Width of the bottle in millimetres"><div class="pick" role="group" aria-label="Which bottle">${b.marks.map((m) => `<button type="button" data-mm="${m.mm}" aria-pressed="${m.mm === b.now}">${esc(m.label)}</button>`).join('')}</div></div></div>${cap}</figure>`;
      }
      case 'origin': {    // one very big object cut off by the left and bottom edges, heading and words on the right; each row points at its part
        // The parts, in the picture's own pixels: `lota` is 1117 x 1161, `bottle` (what it became) is 482 x 1318.
        const cuts = { a: ['M96 106A460 112 0 0 1 1016 106A460 102 0 0 1 96 106Z', 'M96 106A460 102 0 0 0 1016 106L960 345Q880 440 556 440T155 345Z', 'M155 345Q240 440 556 440T960 345L1117 420V1161H0V420Z'], b: ['M0 0H482V206H0Z', 'M0 206H482V640Q241 670 0 640Z', 'M0 640Q241 670 482 640V1318H0Z'] };
        const clip = (k, w, h) => cuts[k].map((d, i) => `<clipPath id="or-${k}${i}" clipPathUnits="objectBoundingBox"><path transform="scale(${1 / w} ${1 / h})" d="${d}"/></clipPath>`).join('');
        const stack = (k, src, alt) => `<div class="or-${k}"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">${b.items.map((_, i) => `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" data-k="${i}" style="-webkit-clip-path:url(#or-${k}${i});clip-path:url(#or-${k}${i})">`).join('')}</div>`;
        return `<section class="blk b-origin"><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${clip('a', 1117, 1161)}${clip('b', 482, 1318)}</defs></svg>${stack('a', b.src, b.alt)}${stack('b', b.became, '')}
          <div class="or-w"><h3>${esc(b.title)}</h3><p>${esc(b.body)}</p><ul>${b.items.map((i, k) => `<li><button type="button" data-k="${k}" aria-pressed="false"><b>${esc(i.from)}</b><span>${esc(i.to)}</span></button></li>`).join('')}</ul></div>
          <svg class="or-l" aria-hidden="true">${b.items.map((_, k) => `<g data-k="${k}"><path class="rim" pathLength="1"/><path class="to" pathLength="1"/><path class="then" pathLength="1"/><circle class="at" r="4.5"/><circle class="end" r="4.5"/></g>`).join('')}</svg></section>`;
      }
      case 'big':         // one number that says it all, with a few words under it
        return `<section class="blk b-big">${b.items.map((i) => `<div${i.quiet ? ' class="quiet"' : ''}><b>${esc(i.n)}</b><span>${esc(i.label)}</span></div>`).join('')}</section>`;
      case 'go':          // the last call to action
        return `<section class="blk b-go">${b.links.map((l, k) => `<a class="buy${k ? ' line' : ''}" href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}</section>`;
      case 'lineup':      // models side by side at the same scale
        return `<section class="blk b-lineup${b.small ? ' small' : ''}">${head(b)}<ol style="--n:${b.items.length};--lh:${b.height || .3}">${b.items.map((i) => `<li class="${i.hot ? 'hot' : ''}"><span class="lp"><img src="${esc(i.src)}" alt="${esc(i.name)}" width="${i.w}" height="${i.h}" style="height:${i.tall}%" loading="lazy" decoding="async"></span><b>${esc(i.name)}</b>${i.tag ? `<i>${esc(i.tag)}</i>` : ''}${i.note ? `<p>${esc(i.note)}</p>` : ''}</li>`).join('')}</ol></section>`;
      case 'rings': {     // round sizes drawn at the same scale
        const max = Math.max(...b.items.map((i) => i.d));
        return `<figure class="blk b-rings">${head(b)}<ul>${b.items.map((i) => `<li class="${i.hot ? 'hot' : ''}"><i style="--d:${(i.d / max).toFixed(4)}"></i><b>${esc(i.d)} mm</b><span>${esc(i.label)}</span></li>`).join('')}</ul>${cap}</figure>`;
      }
      case 'voices':      // short quotes in a row
        return `<section class="blk b-voices">${head(b)}<div>${b.items.map((i) => `<blockquote>\u201C${esc(i)}\u201D</blockquote>`).join('')}</div></section>`;
      case 'sheets':      // printed boards, each one opens the PDF
        return `<section class="blk b-sheets">${head(b)}<div>${b.items.map((i) => `<a href="${esc(b.pdf)}#page=${i.page}" target="_blank" rel="noopener"><img src="${esc(i.src)}" alt="${esc(i.alt)}" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"><span>${esc(i.label)}</span></a>`).join('')}</div></section>`;
      case 'stats':
        return `<section class="blk b-stats">${b.items.map((i) => `<div class="${i.pic ? 'has' : ''}"><div class="n" data-n="${Number(i.n)}">${fmt(i.n)}</div><div class="l">${esc(i.label)}</div>${i.pic ? `<img class="s-pic" src="${esc(i.pic)}" alt="${esc(i.alt || '')}" width="640" height="320" loading="lazy" decoding="async">` : ''}${i.text ? `<p class="tx">${esc(i.text)}</p>` : ''}</div>`).join('')}</section>`;
      case 'gallery':
        return `<figure class="blk b-gallery"><div class="strip">${b.items.map((i) => `<figure><div class="frame" style="--ar:${i.w}/${i.h};${i.bg ? `background:${esc(i.bg)}` : ''}"><img src="${esc(i.src)}" alt="${esc(i.caption || '')}" loading="lazy" decoding="async"></div>${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ''}</figure>`).join('')}</div>${cap}</figure>`;
      case 'compare':
        return `<figure class="blk b-compare"><div class="cmp" style="--ar:${b.w}/${b.h};--arn:${b.w / b.h}">`
          + `<img class="b" src="${esc(b.b)}" alt="${esc(b.lb)}"><img class="a" src="${esc(b.a)}" alt="${esc(b.la)}">`
          + `<span class="tag l">${esc(b.la)}</span><span class="tag r">${esc(b.lb)}</span>`
          + `<div class="handle"><button type="button" class="knob" role="slider" aria-label="Compare ${esc(b.la)} and ${esc(b.lb)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">&#8249;&#8250;</button></div></div>${cap}</figure>`;
      case 'switcher':
        return `<figure class="blk b-switcher"><div class="sw"><div class="stage" style="--ar:${b.w}/${b.h}">${b.items.map((it, k) => `<img src="${esc(it.src)}" alt="${esc(it.label)}" loading="lazy" style="opacity:${k ? 0 : 1}">`).join('')}</div>`
          + `<div class="opts">${b.items.map((it, k) => `<button type="button" data-k="${k}" aria-pressed="${k === 0}">${esc(it.label)}</button>`).join('')}</div></div>${cap}</figure>`;
      case 'anatomy':
        return `<figure class="blk b-anatomy" data-cfg="${esc(JSON.stringify({ model: b.model, prints: b.prints, parts: b.parts }))}"><div class="an">`
          + `<img class="an-still" src="${esc(b.still)}" alt="${esc(b.alt)}" loading="lazy"><canvas tabindex="0" role="img" aria-label="${esc(b.alt)}. Drag sideways or use the arrow keys to turn it."></canvas>`
          + `<ul class="an-tags">${b.parts.map((x, k) => `<li class="an-tag ${k % 2 ? 'l' : 'r'}"><b>${esc(x.label)}</b><span>${esc(x.sub || '')}</span></li>`).join('')}</ul></div>`
          + `<div class="an-ctl"><label><span>Closed</span><input type="range" min="0" max="100" value="0" aria-label="Take the pack apart"><span>Apart</span></label>`
          + `<div class="an-ink">${b.prints.map((x, k) => `<button type="button" data-print="${k}" aria-pressed="${k === 0}">${esc(x.label)}</button>`).join('')}</div></div>${cap}</figure>`;
      case 'tester':
        return `<figure class="blk b-tester"><div class="tst"><div class="ctl"><div class="fonts">${b.fonts.map((f, k) => `<button type="button" data-f="${esc(f)}" aria-pressed="${k === 0}">${esc(f)}</button>`).join('')}</div>`
          + `<label>Size <input type="range" min="24" max="160" value="72" data-size aria-label="Text size"></label></div>`
          + `<div class="txt" contenteditable="true" spellcheck="false" lang="te" style="font-family:'${esc(b.fonts[0])}', var(--f-te)">${esc(b.text)}</div></div>${cap}</figure>`;
      case 'figma':
        return b.url
          ? `<figure class="blk b-figma"><iframe src="https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(b.url)}" allowfullscreen loading="lazy" title="Figma prototype"></iframe>${cap}</figure>`
          : `<figure class="blk b-figma"><div class="ph"><strong>Figma prototype</strong><span>${esc(b.caption || '')}</span></div></figure>`;
      default:
        return '';
    }
  }

  // `look: "product"`: a light product page. The story runs down in full-width bands of white and light grey. Blocks that follow each other with the same `band` share one.
  function bands(p, list) {
    const out = [];
    p.blocks.forEach((b) => { const last = out[out.length - 1]; if (last && last.band === b.band) last.all.push(b); else out.push({ band: b.band, all: [b] }); });
    return `<div class="blocks product">${out.map((x, i) => `<div class="band ${esc(x.band)}">${x.all.map(block).join('')}${i === out.length - 1 ? `<div class="blk pk-facts">${list}</div>` : ''}</div>`).join('')}</div>`;
  }

  function renderCase(p, ti) {
    const t = p.tiles[ti] || p.tiles[0];
    const arn = t.w / t.h;
    const next = neighbour(p, 1);
    const crew = p.overview ? p.blocks.find((b) => b.type === 'team')?.people || [] : [];       // [[Name]] in the overview: the person appears beside the text
    const named = (t) => t.replace(/\[\[(.+?)\]\]/g, (_, n) => { const i = crew.findIndex((m) => esc(m.name) === n); return i < 0 ? n : `<button type="button" class="who" data-who="${i}" style="--wc:${esc(crew[i].color)}">${n}</button>`; });
    const facts = [['Year', p.year], ['Role', p.role], ['Tools', p.tools], ['Status', p.status]].filter((f) => f[1]);
    const list = `<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
    caseBody.innerHTML = `
      ${p.show ? packs(p) + (p.look === 'product' ? '' : `<div class="pk-facts">${list}</div>`) : `<header class="ch ${p.cover ? 'covered' : arn < 1.5 ? 'split' : 'stack wide'}">
        ${p.film ? `<div class="ch-media fm film">${film(p.film)}${filmKeys(p.film)}</div>`
    : p.cover
    ? `<div class="ch-media ${coverClass(p)}" style="${coverStyle(p)}"><span class="cv-art">${coverArt(p)}</span></div>`
    : `<div class="ch-media" style="--arn:${arn};aspect-ratio:${t.w}/${t.h};${t.bg ? `background:${esc(t.bg)}` : ''}">${media(t, true)}</div>`}
        <div class="ch-meta${p.overview ? ' over' : ''}">
          ${p.overview ? `<h1 class="eyebrow" id="caseTitle">${whole(p.title)}</h1><h2>${esc(p.overview.title)}</h2><p class="sub">${esc(p.overview.sub)}</p>${p.overview.body.map((t) => `<p>${named(esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'))}</p>`).join('')}${crew.map((m, i) => `<div class="tm who-p" data-who="${i}" aria-hidden="true">${stand(m, '')}</div>`).join('')}`
    : `<p class="eyebrow">${p.cats.map(esc).join(' · ')}</p>
          <h1 id="caseTitle">${whole(p.title)}</h1>
          <p class="one">${esc(p.one)}</p>`}
          ${list}
          ${issueOf(p.id) ? `<a class="buy" href="magazine/?p=${encodeURIComponent(p.id)}">Open the magazine</a>` : ''}
          ${p.links?.length ? `<div class="links">${p.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} &#8599;</a>`).join('')}</div>` : ''}
        </div>
      </header>`}
      ${p.look === 'product' ? bands(p, list) : `<div class="blocks">${p.blocks.map(block).join('')}</div>`}
      <footer class="next"><div class="next-pin"><span class="mono">Next project${reduced ? '' : '<i>Keep scrolling to open it</i>'}</span>
        <button type="button" data-next="${esc(next.id)}" style="${photoStyle(next)}"><span class="next-x"><span class="t">${whole(next.title)}</span><span class="o">${esc(next.one)}</span></span>${photo(next)}</button></div>
        ${reduced ? '' : '<div class="next-run"></div>'}
      </footer>`;
    const gr = p.film?.grid;      // the lines of the film run on through the whole page
    caseEl.classList.toggle('on-grid', !!gr);
    caseBody.classList.remove('lit');
    if (gr) { for (const [k, v] of Object.entries({ '--vw': gr.w / gr.cell, '--vx': gr.x / gr.cell, '--vy': gr.y / gr.cell })) caseBody.style.setProperty(k, v.toFixed(4)); caseBody.style.setProperty('--glow', `url("${new URL(gr.glow, location.href)}")`); }
    $('#caseBarTitle').textContent = p.title;
    pinNext();
    hydrate(caseBody);
    watchMedia(caseBody);
    $$('video[data-auto]', caseBody).forEach((v) => videoIO.observe(v));
    snapping?.disconnect(); snapping = null;
    if (gr) { snapping = new ResizeObserver(() => snap()); [caseScroll, ...$$('.ch-meta, .blocks > .blk', caseBody)].forEach((el) => snapping.observe(el)); snap(); }
  }

  // The opening film holds letters on black. It is drawn with the black taken out, so the letters stand on the lines and the light of the page.
  function seeThrough(v, box, end) {
    const c = document.createElement('canvas'), gl = c.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
    box.insertAdjacentHTML('beforeend', `<img class="fm-end" src="${esc(end)}" alt="" decoding="async">`);
    if (!gl) return;      // the film is then laid over the page with `mix-blend-mode: lighten`
    c.className = 'fm-see'; c.width = 1920; c.height = 1080; c.setAttribute('aria-hidden', 'true'); v.after(c); box.classList.add('see');
    const P = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,vec2(u.x,1.-u.y)).rgb;float m=max(c.r,max(c.g,c.b));float a=smoothstep(.02,.6,m);gl_FragColor=vec4(min(c,vec3(a)),a);}']].forEach(([k, s]) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(P, o); });
    gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    let loop = 0;
    const draw = () => { if (v.readyState < 2 || !v.videoWidth) return; if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; } gl.viewport(0, 0, c.width, c.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const run = () => { cancelAnimationFrame(loop); draw(); if (!v.isConnected) return gl.getExtension('WEBGL_lose_context')?.loseContext(); if (!v.paused && !v.ended) loop = requestAnimationFrame(run); };
    ['playing', 'pause', 'ended', 'seeked', 'timeupdate'].forEach((n) => v.addEventListener(n, run));
  }

  // On a page with a grid every part starts on a line. Phones have four wide columns, and only the pictures snap there.
  let snapping = null;
  const again = () => { if (snapping && !caseEl.hidden) snap(); };       // a font that comes late changes the heights; a tab opened in the background is measured when it is looked at
  document.fonts?.addEventListener?.('loadingdone', again); document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
  function snap() {
    const top = $('.ch-media.film', caseBody);
    if (!top || !caseBody.clientWidth) return;
    const narrow = matchMedia('(max-width: 760px)').matches, dot = `${1 / devicePixelRatio}px`;
    if (caseEl.style.getPropertyValue('--dot') !== dot) caseEl.style.setProperty('--dot', dot);       // one real pixel of the screen: squares are whole pixels at every browser zoom, so all lines are equally thin
    const cell = parseFloat(getComputedStyle(caseBody).getPropertyValue('width')) / (narrow ? 4 : 21);
    const at = (el) => { let y = 0; for (; el && el !== caseBody; el = el.offsetParent) y += el.offsetTop; return y; }, y0 = at(top);       // step by step up to the page: while a part is moving in, the browser counts offsetTop from that part
    const list = [$('.ch-meta', caseBody), ...$$('.over .facts, .over .buy, .blocks > .blk', caseBody)];
    $$('.b-image .frame', caseBody).forEach((f) => { const r = 1 / parseFloat(f.style.getPropertyValue('--arn')) * (narrow ? 4 : 21), n = Math.round(r); f.style.aspectRatio = Math.abs(n - r) / r < .025 ? `${narrow ? 4 : 21} / ${n}` : 'var(--ar)'; });
    list.forEach((el) => { el.style.marginTop = ''; });
    list.forEach((el) => {
      if (narrow && el.matches('.b-text, .b-stats, .ch-meta, .over *')) return;
      const off = (at(el) - y0) % cell;
      if (off > 1 && cell - off > 1) el.style.marginTop = `${(parseFloat(getComputedStyle(el).marginTop) || 0) + cell - off}px`;
    });
  }

  function styleCase(p) {
    const s = p.style || {};
    const map = { bg: '--c-bg', fg: '--c-fg', muted: '--c-muted', line: '--c-line', accent: '--c-accent', head: '--c-head', weight: '--c-weight' };
    for (const [k, v] of Object.entries(map)) { if (s[k] != null) caseEl.style.setProperty(v, s[k]); else caseEl.style.removeProperty(v); }
    if (s.display) { loadFont(s.display); caseEl.style.setProperty('--c-display', family(s.display, 'Georgia, serif')); } else caseEl.style.removeProperty('--c-display');
  }

  // Shared-element move: the clicked tile's picture grows into the case-study hero (and back on close).
  function morph(from, to, reverse) {
    if (!from || !to || reduced) return Promise.resolve();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    if (!a.width || !b.width || a.bottom < 0 || a.top > innerHeight) return Promise.resolve();
    let start;
    const sameShape = Math.abs(a.width / a.height - b.width / b.height) / (b.width / b.height) < 0.06;
    if (sameShape) {
      start = { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` };
    } else {
      const s = a.width / b.width;
      start = { transform: `translate(${a.left - b.left}px, ${a.top + a.height / 2 - b.top - (b.height * s) / 2}px) scale(${s})`, opacity: 0.2 };
    }
    const end = { transform: 'none', opacity: 1 };
    from.style.visibility = 'hidden';
    const anim = to.animate(reverse ? [end, start] : [start, end], { duration: reverse ? 520 : 700, easing: EASE, fill: reverse ? 'forwards' : 'none' });
    return anim.finished.catch(() => {}).then(() => { if (!reverse) from.style.visibility = ''; });
  }

  /* A project that opens in 3D. The clicked object travels to its place on the project page, and the tile grows around it.
     Closing at the top of the page plays it the other way. `show.box` in content/site.json says where the objects stand. */
  function seat(p) {                                    // puts the still picture exactly where the 3D will draw it, and returns the places
    const stage = $('.pk-stage', caseBody), b = p.show.box, narrow = stage.clientWidth < 760, words = $('.pk-1', caseBody);
    if (narrow || p.show.full) stage.style.setProperty('--t', `${p.show.beside ? 14 : words.offsetTop + words.offsetHeight + 18}px`);
    const s = stage.getBoundingClientRect(), t = $('.pk-ring', stage).getBoundingClientRect(), [hi, wi] = narrow ? b.phone : b.desk, u = Math.min(t.height / hi, t.width / wi);
    const title = p.show.beside && !narrow ? $$('h1 span', words).map((x) => x.getBoundingClientRect()) : [], gap = title.length === 2 ? (title[0].right + title[1].left) / 2 - (t.left + t.width / 2) : 0;      // between the two words of the title
    const w = b.w * u, h = b.h * u, x = t.left + t.width / 2 + gap + b.x * u - w / 2, y = t.top + t.height / 2 + (narrow ? b.phoneY ?? b.y : b.y) * u - h / 2;
    for (const [k, v] of [['x', x + w / 2 - s.left], ['y', y + h / 2 - s.top], ['h', h]]) stage.style.setProperty(`--s${k}`, `${v}px`);
    return { stage, s, t: p.show.full ? s : t, still: { x, y, w, h } };
  }
  function flight(from, p, back) {
    const { stage, s, t, still } = seat(p), a = from.getBoundingClientRect(), ms = back ? 620 : 880, way = (x) => (back ? [...x].reverse() : x), all = [];
    const go = (el, keys, o = {}) => { const m = el.animate(keys, { duration: ms, easing: 'cubic-bezier(.5, 0, .1, 1)', fill: 'both', ...o }); all.push(m); return m; };
    const sky = document.createElement('div'), place = p.show.box.objects.map(([x0, y0, x1, y1]) => ({ x: still.x + x0 * still.w, y: still.y + y0 * still.h, w: (x1 - x0) * still.w, h: (y1 - y0) * still.h }));
    sky.className = 'fly'; caseEl.append(sky);
    const put = (el, r, move) => { Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); sky.append(el); go(el, way([{ transform: move }, { transform: 'none' }])); };
    let cut = a, tint = 'transparent', hide = [from];
    if (from.id === 'pair') {                             // the picture beside the headline (one or two objects), each to its own place
      hide = $$('img', from);
      hide.forEach((img, i) => {
        const r = img.getBoundingClientRect(), q = place[place.length - hide.length + i], c = img.cloneNode(), under = Math.max(0, (r.bottom - a.bottom) / r.height * 100); c.alt = '';
        // The front page cuts them off at a line: the whole object comes out while it travels. An object with no place on the project page slides out and fades.
        if (q) put(c, q, `translate(${r.left - q.x}px, ${r.top - q.y}px) scale(${r.width / q.w}, ${r.height / q.h})`); else { put(c, { x: r.left, y: r.top, w: r.width, h: r.height }, 'none'); go(c, way([{ transform: 'none', opacity: 1 }, { opacity: 0, offset: .5 }, { transform: 'translateX(-9vw)', opacity: 0 }])); }
        go(c, way([{ clipPath: `inset(0 0 ${under}% 0)` }, { clipPath: `inset(0 0 ${q ? 0 : under}% 0)`, offset: back ? .7 : .3 }, { clipPath: `inset(0 0 ${q ? 0 : under}% 0)` }]));
      });
    } else if (from.snap) {                               // the big 3D object: a picture of it as it stands now
      const o = from.snap(), q = place[place.length - 1], k = q.h / o.h, r = { x: q.x + q.w / 2 - o.cx * k, y: q.y - o.top * k, w: o.w * k, h: o.full * k };
      put(o.img, r, `translate(${o.x - r.x}px, ${o.y - r.y}px) scale(${1 / k})`);
      hide = [$('canvas', from)]; cut = $('.st-pin', from).getBoundingClientRect(); tint = DATA.stage.bg;
    } else {                                              // a card: its photo opens into the tile
      const c = from.cloneNode(true), k = Math.max(t.width / a.width, t.height / a.height), w = a.width * k, h = a.height * k, x = t.left + (t.width - w) / 2, y = t.top + (t.height - h) / 2;
      c.style.cssText = `position:absolute;inset:auto;left:${a.left - s.left}px;top:${a.top - s.top}px;width:${a.width}px;height:${a.height}px;transform-origin:0 0;z-index:1`;
      stage.append(c); sky.also = c; tint = getComputedStyle(from).backgroundColor;
      go(c, way([{ transform: 'none' }, { transform: `translate(${x - a.left}px, ${y - a.top}px) scale(${k})` }]));
      go(c, back ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: back ? 260 : 540, easing: 'linear' });
    }
    const inset = (r) => `inset(${r.top - s.top}px ${s.right - r.right}px ${s.bottom - r.bottom}px ${r.left - s.left}px round ${r !== t ? '6px' : p.show.full ? '0px' : getComputedStyle($('.pk-ring', stage)).borderRadius})`;
    const tile = p.show.tone?.tile || '#E6E6E4';
    if (p.show.full && from.id === 'pair') go(stage, way([{ backgroundColor: 'transparent' }, { backgroundColor: tile, offset: .6 }, { backgroundColor: tile }]));      // one calm change of colour over the whole screen
    else go(stage, way([{ clipPath: inset(cut), backgroundColor: tint }, { clipPath: inset(t), backgroundColor: tile }]));
    // Under the travelling picture the page's own picture comes in just before landing; then the travelling one goes.
    const card = sky.also, own = [$('.pk-still', stage), $('canvas', stage)];
    own.forEach((el) => go(el, back ? [{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: el.localName === 'img' ? 1 : 0 }], back ? { duration: 160 } : { delay: card ? 480 : 640, duration: card ? 400 : 260, easing: 'ease-in-out' }));
    if (back) go(sky, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 }); else go(sky, [{ opacity: 1 }, { opacity: 0 }], { delay: 900, duration: 300, easing: 'ease-in-out' });
    hide.forEach((el) => { el.style.visibility = 'hidden'; });
    caseEl.classList.add('flying');
    // Timers, not animation events: a hidden tab stops those.
    return new Promise((done) => {
      const end = () => { clearTimeout(timer); state.endFlight = null; all.forEach((m) => m.cancel()); sky.remove(); card?.remove(); hide.forEach((el) => { el.style.visibility = ''; }); caseEl.classList.remove('flying'); done(); };
      const timer = setTimeout(end, back ? ms : 1210);
      state.endFlight = end;
    });
  }
  caseEl.addEventListener('wheel', (e) => { if (caseEl.classList.contains('flying')) e.preventDefault(); }, { passive: false });

  function openCase(id, ti = 0, fromEl = null, fromHistory = false) {
    const p = byId[id];
    if (!p) return;
    state.endFlight?.();
    const first = caseEl.hidden, fly = first && fromEl && p.show?.box && !reduced && !document.hidden;
    let land = null;
    state.landed = fly ? new Promise((r) => { land = r; }) : Promise.resolve();       // the 3D starts after the landing, so nothing stutters
    state.current = { p, ti };
    caseEl.classList.remove('night');
    styleCase(p);
    renderCase(p, ti);
    if (first) {
      state.lastFocus = document.activeElement;
      state.source = fromEl;
      caseEl.hidden = false;
      document.documentElement.classList.add('locked');
      pageWidth();
      snap();                                             // it had no width until now
      caseScroll.scrollTop = 0;
      caseEl.classList.remove('leaving');
      if (!document.hidden) { caseEl.classList.add('entering'); if (fly) flight(fromEl, p, false).then(land); else morph(fromEl, $('.ch-media', caseBody), false); }
      setTimeout(() => caseEl.classList.remove('entering'), 1100);
      caseScroll.focus({ preventScroll: true });      // the page itself, so the arrow keys and space scroll it
    } else {
      state.source = null;
      caseScroll.scrollTo({ top: 0 });
      caseEl.classList.remove('swap');
      void caseEl.offsetWidth;
      if (!document.hidden) caseEl.classList.add('swap');
    }
    document.title = `${p.title} · ${DATA.site.name}`;
    // Opening a project adds one history entry, so the browser's Back button closes it.
    try {
      if (!fromHistory) {
        if (first) { history.pushState(null, '', `#${id}`); state.pushed = true; } else history.replaceState(null, '', `#${id}`);
      }
    } catch { /* sandboxed */ }
    observeBlocks();
    onCaseScroll();
  }

  // A link to one section, used by the small works on itch.io: ?to=posters#synesthesia. "at" in content/site.json gives a text its name.
  // Pictures above may still be loading, so the place is kept until the visitor moves the page.
  function goTo(at) {
    const el = at && $$('[data-at]', caseBody).find((x) => x.dataset.at === at);
    if (!el) return;
    const top = (n) => (n ? n.offsetTop + top(n.offsetParent) : 0);      // where it rests, also while it is still sliding in
    const put = () => { const y = top(el) - top(caseScroll) - 96; if (Math.abs(y - caseScroll.scrollTop) > 2) caseScroll.scrollTo({ top: y, behavior: 'instant' }); };
    const ro = new ResizeObserver(put), moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'], stop = () => { ro.disconnect(); clearTimeout(timer); moves.forEach((t) => removeEventListener(t, stop, true)); }, timer = setTimeout(stop, 6000);
    moves.forEach((t) => addEventListener(t, stop, { capture: true, passive: true }));
    put(); ro.observe(caseBody);
  }

  function findSource() {
    const { p, ti } = state.current;
    const visible = (m) => { const r = m.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
    if (state.source && visible(state.source)) return state.source;
    return [...$$(`.tile[data-pid="${p.id}"][data-ti="${ti}"]:not(.out) .m`), ...$$(`.prod[data-id="${p.id}"] .m, .tool[data-pid="${p.id}"] .m`)].find(visible) || null;
  }

  // Heavy things on the front page wait while a project covers it.
  const atHome = [];
  const whenHome = (fn) => { if (caseEl.hidden) fn(); else atHome.push(fn); };

  function closeCase(fromHistory = false) {
    if (caseEl.hidden || caseEl.classList.contains('leaving')) return;
    state.endFlight?.();
    const target = findSource();
    const hero = $('.ch-media', caseBody);
    const heroOnScreen = hero && hero.getBoundingClientRect().bottom > 60;
    caseEl.classList.remove('entering', 'swap');
    caseEl.classList.add('leaving');
    const done = () => {
      caseEl.hidden = true;
      caseEl.classList.remove('leaving');
      document.documentElement.classList.remove('locked');
      $$('video', caseBody).forEach((v) => v.pause());
      caseBody.innerHTML = '';
      if (target) target.style.visibility = '';
      document.title = DATA.site.name;
      try {
        if (fromHistory !== true) { if (state.pushed) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
      } catch { /* sandboxed */ }
      state.pushed = false;
      state.lastFocus?.focus?.({ preventScroll: true });
      atHome.splice(0).forEach((fn) => fn());
    };
    const calm = reduced || document.hidden;
    if (target && state.current.p.show?.box && caseScroll.scrollTop < 60 && !calm) flight(target, state.current.p, true).then(done);
    else if (target && heroOnScreen && !calm) morph(target, hero, true).then(done);
    else setTimeout(done, reduced ? 0 : 380);
  }

  function step(d) {
    openCase(neighbour(state.current.p, d).id, 0);
  }

  // Full-width bands use the scroller's real width, so a visible scrollbar can't push them off centre.
  const pageWidth = () => { if (caseScroll.clientWidth) caseEl.style.setProperty('--page-w', `${caseScroll.clientWidth}px`); };
  new ResizeObserver(pageWidth).observe(caseScroll);

  /* Scrolling past the end goes on into the next project.
     The "Next project" block stays put while its picture grows to fill the screen; then that project opens. */
  let run = 0, lastTop = 0, inertia = 0, lastWheel = 0;
  const pinSize = new ResizeObserver(() => pinTop());
  function pinTop() { const pin = $('.next-pin', caseBody); if (pin) pin.style.top = `${caseScroll.clientHeight - pin.offsetHeight}px`; run = $('.next-run', caseBody)?.offsetHeight || 0; }
  function pinNext() { pinSize.disconnect(); lastTop = 0; pinTop(); const pin = $('.next-pin', caseBody); if (pin) { pinSize.observe(pin); pinSize.observe(caseScroll); } }
  function pastEnd(top, max) {
    if (!run || caseEl.classList.contains('leaving')) return;
    const from = max - run, before = lastTop;
    lastTop = top;
    const p = Math.min(1, Math.max(0, (top - from) / run));
    if (before < from - 2 && p > .5) { caseScroll.scrollTop = lastTop = from; return; }   // the End key stops at the block first
    const pin = $('.next-pin', caseBody), pic = $('.pic', pin);
    const e = p * p * (3 - 2 * p);
    pin.style.setProperty('--gone', Math.max(0, 1 - p * 5).toFixed(3));
    if (!e) { pic.style.transform = ''; return; }
    const box = caseScroll.getBoundingClientRect(), r = pin.getBoundingClientRect();
    const w = pic.offsetWidth, h = pic.offsetHeight, x = r.left + pic.offsetLeft, y = r.top + pic.offsetTop;
    const s = Math.max(box.width / w, box.height / h) * 1.01;
    pic.style.transform = `translate(${((box.left + box.width / 2 - x - w / 2) * e).toFixed(1)}px, ${((box.top + box.height / 2 - y - h / 2) * e).toFixed(1)}px) scale(${(1 + (s - 1) * e).toFixed(4)})`;
    if (p < .985) return;
    // The full-screen picture stays on top for a moment and fades, so the change is never a blank page.
    const veil = document.createElement('div');
    veil.className = 'veil'; veil.style.cssText = $('[data-next]', pin).style.cssText;
    const bar = $('.case-bar', caseEl).offsetHeight;   // the bar with Close and the arrows stays in view
    veil.style.top = `${bar}px`;
    const copy = pic.cloneNode(true);
    Object.assign(copy.style, { position: 'absolute', left: `${x - box.left}px`, top: `${y - box.top - bar}px`, width: `${w}px`, height: `${h}px` });
    veil.append(copy); caseEl.append(veil);
    inertia = performance.now() + 1400; lastWheel = performance.now();
    if (matchMedia('(pointer: coarse)').matches) { caseScroll.style.overflowY = 'hidden'; setTimeout(() => { caseScroll.style.overflowY = ''; }, 320); }   // stops a finger swipe the same way
    openCase($('[data-next]', pin).dataset.next, 0);
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay: 60, easing: 'ease-out', fill: 'both' });
    setTimeout(() => veil.remove(), 600);
  }
  // What is left of the same swipe does not run on into the new project.
  caseScroll.addEventListener('wheel', (e) => {
    if (!inertia) return;
    const now = performance.now();
    if (now > inertia || now - lastWheel > 110) { inertia = 0; return; }
    lastWheel = now; e.preventDefault();
  }, { passive: false, capture: true });

  function onCaseScroll() {
    const max = caseScroll.scrollHeight - caseScroll.clientHeight, end = max - run;
    $('#caseProgress').style.transform = `scaleX(${end > 0 ? Math.min(1, caseScroll.scrollTop / end) : 0})`;
    pastEnd(caseScroll.scrollTop, max);
    $('#caseBarTitle').classList.toggle('on', caseScroll.scrollTop > 260);
  }
  caseScroll.addEventListener('scroll', onCaseScroll, { passive: true });
  $('#caseClose').addEventListener('click', closeCase);
  $('#casePrev').addEventListener('click', () => step(-1));
  $('#caseNext').addEventListener('click', () => step(1));
  caseBody.addEventListener('click', (e) => { const b = e.target.closest('[data-next]'); if (b) openCase(b.dataset.next, 0); });

  // Blocks rise in as they scroll into view; stats count up, compare sliders do a short sweep.
  let blockIO;
  function observeBlocks() {
    blockIO?.disconnect();
    blockIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      blockIO.unobserve(e.target);
      $$('.n[data-n]', e.target).forEach(countUp);
      const cmp = $('.cmp', e.target);
      if (cmp) sweep(cmp);
    }), { root: caseScroll, rootMargin: '0px 0px -2% 0px' });   // as soon as a block shows, so nobody scrolls into an empty screen
    $$('.blk', caseBody).forEach((b) => { if (!reduced && !document.hidden) b.classList.add('rv'); blockIO.observe(b); });
  }
  function countUp(el) {
    const n = Number(el.dataset.n);
    if (reduced || !n) return;
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 1100);
      el.textContent = fmt(Math.round(n * (1 - (1 - k) ** 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function setCmp(cmp, pct) {
    pct = Math.max(0, Math.min(100, pct));
    cmp.style.setProperty('--x', `${pct}%`);
    $('.knob', cmp).setAttribute('aria-valuenow', Math.round(pct));
  }
  function sweep(cmp) {
    if (reduced || cmp.dataset.touched) return;
    const t0 = performance.now();
    const tick = (t) => {
      if (cmp.dataset.touched) return;
      const k = Math.min(1, (t - t0) / 1600);
      setCmp(cmp, 50 + Math.sin(k * Math.PI * 2) * 22 * (1 - k));
      if (k < 1) requestAnimationFrame(tick);
    };
    setTimeout(() => requestAnimationFrame(tick), 300);
  }

  const sound = {   // one choice for every film, remembered
    on: (() => { try { return localStorage.getItem('film-sound') !== 'off'; } catch { return true; } })(),
    set(on) { this.on = on; try { localStorage.setItem('film-sound', on ? 'on' : 'off'); } catch { /* storage blocked */ } },
  };

  function hydrate(root) {
    // Names in the overview: point at one and the person appears in the empty squares beside the text. A click or a tap goes to them in the team.
    const names = $$('.who', root), beside = $$('.who-p', root);
    names.forEach((b) => {
      const pic = beside[b.dataset.who], show = (on) => {
        if (on) { const m = pic.parentElement.getBoundingClientRect(), r = names.map((n) => n.getBoundingClientRect()), g = m.width / 13; pic.style.top = `${Math.max(0, Math.round(((r[0].top + r[r.length - 1].bottom) / 2 - m.top) / g - 2) * g)}px`; }      // one place for all four, standing on a line
        beside.forEach((o) => o.classList.toggle('on', on && o === pic)); names.forEach((o) => o.classList.toggle('on', on && o === b));
      };
      b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') show(true); }); b.addEventListener('pointerleave', () => show(false));
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) show(true); }); b.addEventListener('blur', () => show(false));
      b.addEventListener('click', () => { const li = $$('.b-team li', root)[b.dataset.who]; if (!li) return; li.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); li.classList.add('hi'); setTimeout(() => li.classList.remove('hi'), 2200); });
    });
    $$('.cmp', root).forEach((cmp) => {
      const at = (e) => { const r = cmp.getBoundingClientRect(); setCmp(cmp, ((e.clientX - r.left) / r.width) * 100); };
      cmp.addEventListener('pointerdown', (e) => { cmp.dataset.touched = '1'; cmp.setPointerCapture(e.pointerId); at(e); });
      cmp.addEventListener('pointermove', (e) => { if (cmp.hasPointerCapture(e.pointerId)) at(e); });
      $('.knob', cmp).addEventListener('keydown', (e) => {
        const now = parseFloat(cmp.style.getPropertyValue('--x')) || 50;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); cmp.dataset.touched = '1'; setCmp(cmp, now + (e.key === 'ArrowRight' ? 5 : -5)); }
      });
    });

    $$('.b-switcher', root).forEach((sw) => {
      const imgs = $$('.stage img', sw);
      const btns = $$('.opts button', sw);
      let k = 0, touched = false;
      const show = (n) => {
        k = n;
        imgs.forEach((im, j) => { im.style.opacity = j === n ? 1 : 0; });
        btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === n)));
      };
      btns.forEach((b, j) => b.addEventListener('click', () => { touched = true; show(j); }));
      const timer = setInterval(() => {
        if (!sw.isConnected) return clearInterval(timer);
        const r = sw.getBoundingClientRect();
        if (!touched && !reduced && r.top < innerHeight && r.bottom > 0) show((k + 1) % imgs.length);
      }, 2200);
    });

    // The take-apart 3D pack. Without 3D, the picture and the list of parts stay.
    $$('.b-packs', root).forEach((pk) => {
      const file = import(`./${pk.dataset.scene}.js?v=1233a`);
      state.landed.then(() => { const now = state.current?.p; if (now?.show?.box && !reduced && pk.isConnected) seat(now); return file; }).then((m) => pk.isConnected && m.start(pk, JSON.parse(pk.dataset.cfg), reduced, caseScroll)).catch((err) => { console.error(err); pk.classList.add('flat'); });
    });
    // Pictures below the screen start loading well before they are reached.
    const early = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.loading = 'eager'; early.unobserve(e.target); } }), { root: caseScroll, rootMargin: '1400px 0px' });
    $$('img[loading="lazy"]', root).forEach((i) => early.observe(i));
    $$('.b-anatomy', root).forEach((an) => {
      import('./anatomy.js?v=1233a').then((m) => m.start(an, JSON.parse(an.dataset.cfg), reduced)).catch((err) => console.error(err));
    });

    $$('.b-boxes', root).forEach((bx) => {
      const near = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; near.disconnect(); import('./boxes.js?v=1240b').then((m) => bx.isConnected && m.start(bx, JSON.parse(bx.dataset.cfg), { reduced, scroller: caseScroll })).catch((err) => console.error(err)); }, { root: caseScroll, rootMargin: '1400px 0px' });
      near.observe(bx);
    });
    $$('.b-anat', root).forEach(async (fig) => {
      const wm = $('.wm', fig), say = $('.wm-say', fig), hint = say.textContent, svg = await fetch(fig.dataset.src).then((r) => r.text());
      wm.innerHTML = svg.replace('<svg', '<svg class="wm-a"') + svg.replace('<svg', '<svg class="wm-b"');      // colour, and the same wordmark as outlines. A round light around the pointer swaps one for the other
      const hits = $$('.wm-a .H rect', wm).map((r) => ({ ...r.dataset, x: Number(r.getAttribute('x')) - 37, w: Number(r.getAttribute('width')) }));
      let now = null, own = true;
      const at = (cx, cy) => {
        const b = wm.getBoundingClientRect(), u = (cx - b.left) / b.width * 966, low = cy - b.top > b.height * .78, h = low ? null : hits.find((t) => u >= t.x && u < t.x + t.w);
        wm.style.setProperty('--x', `${cx - b.left}px`); wm.style.setProperty('--y', `${cy - b.top}px`);
        if ((h?.i ?? null) === now) return;
        now = h?.i ?? null;
        $$('.on', wm).forEach((el) => el.classList.remove('on'));
        if (h) $$(`.wm-b [data-i="${h.i}"]`, wm).forEach((el) => el.classList.add('on'));
        say.innerHTML = h ? `<b>${esc(h.l === '.' ? 'Dot' : h.l)}</b> ${esc(h.k)}<span>${h.n} anchor points</span>` : esc(hint);
      };
      const off = () => { wm.classList.remove('lit'); if (now !== null) { now = null; say.textContent = hint; $$('.on', wm).forEach((el) => el.classList.remove('on')); } };
      for (const t of ['pointerdown', 'pointermove']) wm.addEventListener(t, (ev) => { own = false; at(ev.clientX, ev.clientY); wm.classList.add('lit'); });
      for (const t of ['pointerleave', 'pointercancel']) wm.addEventListener(t, off);
      if (reduced) return;
      const once = new IntersectionObserver((es) => {      // the light crosses the wordmark once by itself, so you know it is there
        if (!es.some((x) => x.isIntersecting)) return;
        once.disconnect(); let t0 = 0;
        const go = (t) => {
          t0 ||= t; const k = (t - t0) / 3600;
          if (!own || !wm.isConnected) return;
          if (k >= 1) { off(); return; }
          const b = wm.getBoundingClientRect(), q = k * k * (3 - 2 * k);
          at(b.left + b.width * q, b.top + b.height * .4); wm.classList.add('lit'); requestAnimationFrame(go);
        };
        requestAnimationFrame(go);
      }, { root: caseScroll, threshold: .9 });
      once.observe(wm);
    });

    // Films: the sound is on unless the visitor turned it off. If the browser refuses sound, the film plays quietly and the button offers it.
    // A click that opens the page counts for the sound too: browsers let a film speak if it is loaded inside that click.
    const films = $$('video[data-film]', root), fresh = new Set(films), clicked = navigator.userActivation?.isActive;
    const wake = () => fresh.forEach((o) => o.load());
    films.forEach((v) => {
      const box = v.closest('.fm'), again = $('[data-fm="again"]', box), snd = $('[data-fm="sound"]', box);
      const ph = matchMedia('(max-width: 760px)').matches && v.dataset.phone ? JSON.parse(v.dataset.phone) : null;
      const end = ph?.end || v.dataset.end;
      let begun = false, sent = false;
      v.muted = !sound.on;
      if (!box.classList.contains('film')) { v.preload = 'none'; const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { near.disconnect(); v.preload = 'auto'; } }, { root: caseScroll, rootMargin: '1400px 0px' }); near.observe(v); }
      v.src = ph?.src || v.dataset.src;
      const show = () => {
        again.textContent = begun ? again.dataset.word : 'Play';
        again.classList.toggle('off', !v.paused && !v.ended);
        snd.textContent = v.muted ? 'Turn on sound' : 'Mute';
      };
      const run = async () => {
        films.forEach((o) => { if (o !== v) o.pause(); });
        begun = true; fresh.delete(v); v.muted = !sound.on; v.currentTime = 0;
        try { await v.play(); } catch (e) {
          if (e.name !== 'NotAllowedError') return;
          v.muted = true;
          await v.play().catch(() => { begun = false; v.poster = end; v.load(); if (box.classList.contains('film')) { caseBody.classList.add('lit'); box.classList.add('still'); } });
        }
        show();
      };
      ['play', 'pause', 'ended', 'volumechange'].forEach((n) => v.addEventListener(n, show));
      const press = () => { fresh.delete(v); wake(); run(); };
      again.addEventListener('click', press);
      v.addEventListener('click', press);
      snd.addEventListener('click', () => { sound.set(v.muted); if (sound.on) press(); else { v.muted = true; show(); } });
      if (clicked) v.load();
      if (reduced) v.poster = end;
      if (box.classList.contains('film')) {
        const grid = byId[state.current?.p.id]?.film?.grid, lit = grid?.lit || 0;
        if (grid) seeThrough(v, box, end);
        const light = () => { const still = !begun && v.poster.endsWith(end); box.classList.toggle('still', still); caseBody.classList.toggle('lit', v.ended || still || v.currentTime >= lit); if (!v.paused && !v.ended && v.isConnected) requestAnimationFrame(light); };
        ['play', 'playing', 'pause', 'ended', 'seeked', 'timeupdate'].forEach((n) => v.addEventListener(n, light));
        light();
      }
      show();
      if (clicked && !reduced && box.classList.contains('film')) { sent = true; run(); }
      const io = new IntersectionObserver((es) => {
        if (!v.isConnected) return io.disconnect();
        if (!es[es.length - 1].isIntersecting) return v.pause();
        if (reduced || v.ended) return;
        if (begun) { if (v.paused) v.play().catch(() => {}); return; }
        if (sent) return;
        sent = true;
        state.landed.then(() => setTimeout(() => { if (v.isConnected) run(); }, box.classList.contains('film') ? 550 : 0));   // after the picture has landed
      }, { root: caseScroll, threshold: .55 });
      io.observe(v);
    });

    // The play sections start by themselves: one after the other, long before they are reached, and never while the opening film plays.
    // One that is about to show, or that the pointer enters, starts at once. The picture stays until the section moves, then the two change over softly.
    // Only visitors who ask for less motion or less data get a button.
    const opening = $('.film video[data-film]', root), playing = () => opening?.isConnected && !opening.paused && !opening.ended;
    const ask = reduced || navigator.connection?.saveData; let turn = Promise.resolve();
    $$('.b-play', root).forEach((fig) => {
      const go = $('.pl-go', fig); let f = null, done = () => {}, told = -1;
      const steps = fig.classList.contains('steps') ? Number(fig.dataset.steps) : 0, pin = steps ? $('.pl-pin', fig) : null;
      const where = (force) => { if (!pin) return; if (!fig.isConnected) return caseScroll.removeEventListener('scroll', where); if (!f) return; const a = fig.getBoundingClientRect(), b = pin.getBoundingClientRect(), r = Math.min(1, Math.max(0, (b.top - a.top) / Math.max(1, a.height - b.height))) * steps; if (force !== true && Math.abs(r - told) < .002) return; told = r; f.contentWindow?.postMessage(`play-at:${r.toFixed(3)}`, location.origin); };
      if (pin) caseScroll.addEventListener('scroll', where, { passive: true });
      const hear = (e) => {
        if (!fig.isConnected) return removeEventListener('message', hear);
        if (!f || e.source !== f.contentWindow) return;
        if (e.data === 'play-ready') { fig.classList.add('ready'); done(); where(true); }
        if (typeof e.data === 'string' && e.data.startsWith('play-to:') && pin) { const [, to, now] = e.data.split(':'), k = Math.min(steps, Math.max(0, Number(to) || 0)), top = parseFloat(getComputedStyle(pin).top) || 0; caseScroll.scrollTo({ top: caseScroll.scrollTop + fig.getBoundingClientRect().top - caseScroll.getBoundingClientRect().top - top + k / steps * (fig.offsetHeight - pin.offsetHeight), behavior: now ? 'auto' : 'smooth' }); }
        if (e.data === 'play-esc') { caseScroll.focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }
      };
      addEventListener('message', hear);
      const start = () => new Promise((ok) => {
        if (f || !fig.isConnected) return ok();
        f = document.createElement('iframe'); f.title = fig.dataset.name; f.src = `${fig.dataset.src}?embed=1`; done = ok; $('.pl', fig).append(f); const mine = f;
        setTimeout(() => { if (f === mine && !fig.classList.contains('ready')) { f.remove(); f = null; go.hidden = !ask; } ok(); }, 20000);       // it did not come: the picture stays, and the next visit tries again
      });
      go.hidden = !ask;
      go.addEventListener('click', () => { go.hidden = true; start(); });
      if (ask) return;
      fig.addEventListener('pointerenter', start);
      const seen = (margin, fn) => { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { root: caseScroll, rootMargin: `${margin}px 0px` }); io.observe(fig); };
      const close = () => { const r = fig.getBoundingClientRect(); return r.top < innerHeight * 1.6 && r.bottom > -innerHeight * .6; };
      seen(700, start);
      if (matchMedia('(hover: hover) and (pointer: fine)').matches) seen(4500, () => { turn = turn.then(async () => { while (fig.isConnected && playing() && !close()) await new Promise((r) => setTimeout(r, 200)); await start(); await new Promise((r) => setTimeout(r, 120)); }); });
    });

    $$('.b-tester', root).forEach((tb) => {
      const txt = $('.txt', tb);
      $$('[data-f]', tb).forEach((b) => b.addEventListener('click', () => {
        txt.style.fontFamily = `'${b.dataset.f}', var(--f-te)`;
        $$('[data-f]', tb).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      }));
      $('[data-size]', tb).addEventListener('input', (e) => { txt.style.fontSize = `${e.target.value}px`; });
    });

    $$('.b-origin', root).forEach((o) => {
      const A = $('.or-a', o), B = $('.or-b', o), rows = $$('button', o), marks = $$('.or-l g', o), all = $$('[data-k]', o);
      // Where each line touches the lota and the bottle, and the thin rim drawn round the lota there (from right to left, across the front).
      const lota = [[1007, 104], [884, 262], [1115, 602]], rim = [[105, 84], [224, 82], [2, 142]], bottle = [[111, 120], [122, 440], [3, 1000]];
      const lines = () => {
        const r = o.getBoundingClientRect(), a = A.getBoundingClientRect(), k = a.width / 1117, bh = B.offsetHeight, bk = bh / 1318, bx = B.offsetLeft, by = B.offsetTop;
        if (!r.width) return;
        marks.forEach((g, i) => {
          const row = rows[i].getBoundingClientRect(), y = row.top + row.height / 2 - r.top, x = row.left - r.left - 14, word = $('span', rows[i]), range = document.createRange(); range.selectNodeContents(word);
          const px = a.left - r.left + lota[i][0] * k, py = a.top - r.top + lota[i][1] * k, qx = bx + bottle[i][0] * bk, qy = by + bottle[i][1] * bk, end = range.getBoundingClientRect().right - r.left + 14, turn = Math.max(end + 8, row.right - r.left - 10);
          const wide = (lota[i][0] - rim[i][0]) / 2 * k, set = (c, d) => $(c, g).setAttribute('d', d), dot = (c, X, Y) => { $(c, g).setAttribute('cx', X); $(c, g).setAttribute('cy', Y); };
          set('.rim', `M${px} ${py}A${wide} ${rim[i][1] * k} 0 0 1 ${px - 2 * wide} ${py}`); set('.to', `M${px} ${py}L${x - 30} ${y}H${x}`); set('.then', `M${end} ${y}H${turn}L${qx} ${qy}`); dot('.at', px, py); dot('.end', qx, qy);
        });
      };
      const show = (n) => { o.classList.toggle('on', n >= 0); all.forEach((e) => e.classList.toggle('hit', Number(e.dataset.k) === n)); rows.forEach((e, i) => e.setAttribute('aria-pressed', String(i === n))); };
      let off = 0, tour = [], mine = false;
      const hold = (n) => { mine = true; tour.forEach(clearTimeout); clearTimeout(off); show(n); }, leave = () => { clearTimeout(off); off = setTimeout(() => show(-1), 160); };
      [...rows, ...$$('[data-k]', A)].forEach((e) => {
        const n = Number(e.dataset.k);
        e.addEventListener('pointerenter', (v) => { if (v.pointerType === 'mouse') hold(n); }); e.addEventListener('pointerleave', (v) => { if (v.pointerType === 'mouse') leave(); });
        e.addEventListener('click', () => hold(n));
      });
      rows.forEach((e, n) => { e.addEventListener('focus', () => { if (e.matches(':focus-visible')) hold(n); }); e.addEventListener('blur', leave); });
      new ResizeObserver(lines).observe(o); document.fonts?.ready.then(lines);
      // The first time it is on screen the lines draw themselves and every part shows once, so people see that it reacts.
      const seen = new IntersectionObserver((es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        seen.disconnect(); lines(); o.classList.add('drawn');
        if (!reduced) tour = [0, 1, 2, -1].map((n, i) => setTimeout(() => { if (!mine) show(n); }, 900 + i * 1300));
      }, { root: caseScroll, threshold: .55 });
      seen.observe(o);
    });
    $$('.strip', root).forEach(dragScroll);
    $$('.b-hi', root).forEach((c) => {
      const row = $('.strip', c), go = $$('[data-slide]', c), dots = $$('[data-to]', c), all = $$('.hi', row);
      const wide = () => all[1].offsetLeft - all[0].offsetLeft, at = () => (row.scrollLeft > row.scrollWidth - row.clientWidth - 8 ? all.length - 1 : Math.round(row.scrollLeft / wide()));
      const see = () => { const n = at(); go[0].disabled = row.scrollLeft < 8; go[1].disabled = n === all.length - 1; dots.forEach((d, k) => d.setAttribute('aria-current', String(k === n))); };
      const to = (n) => row.scrollTo({ left: n * wide(), behavior: reduced ? 'auto' : 'smooth' });
      go.forEach((b) => b.addEventListener('click', () => to(at() + Number(b.dataset.slide)))); dots.forEach((d) => d.addEventListener('click', () => to(Number(d.dataset.to))));
      row.addEventListener('scroll', see, { passive: true }); new ResizeObserver(see).observe(row);
    });
    $$('.b-closer', root).forEach((c) => {
      const pics = $$('.cl-pics img', c), items = $$('li', c), show = (n) => pics.forEach((x, k) => { x.classList.toggle('on', k === Number(n)); if (k === Number(n)) x.loading = 'eager'; });
      items.forEach((li) => {
        const dots = $$('.cl-dots button', li);
        $('.cl-go', li).addEventListener('click', () => {
          items.forEach((x) => { x.classList.toggle('on', x === li); $('.cl-go', x).setAttribute('aria-expanded', String(x === li)); });
          show(dots.find((d) => d.getAttribute('aria-pressed') === 'true')?.dataset.pic ?? li.dataset.pic);
        });
        dots.forEach((d) => d.addEventListener('click', () => { dots.forEach((x) => x.setAttribute('aria-pressed', String(x === d))); show(d.dataset.pic); }));
      });
    });
    $$('.ps-b', root).forEach(press);
    $$('.b-reach', root).forEach(reach);
    $$('.b-fit', root).forEach(fit);
  }

  const smooth = (t) => t * t * (3 - 2 * t);
  // Runs `draw` from 0 to 1. The end state always comes, also in a hidden tab where frames stop.
  function play(ms, draw, done) {
    if (reduced || document.hidden) { draw(1); done?.(); return () => {}; }
    let on = true; const t0 = performance.now();
    const tick = (t) => { if (!on) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); draw(smooth(k)); if (k < 1) requestAnimationFrame(tick); else done?.(); };
    requestAnimationFrame(tick);
    return () => { on = false; };
  }
  function whenSeen(el, start) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { root: caseScroll, threshold: .45 });
    io.observe(el);
  }
  /* Press the cap in the picture: it goes down and one spray comes out of the bottle beside it. It shows itself once when it comes into view. */
  function press(btn) {
    const frame = btn.closest('.frame'), cv = $('.ps-m', frame), g = cv.getContext('2d'), W = cv.width, H = cv.height, img = new Image(), OUT = 520, LAST = 2300;
    const drops = Array.from({ length: 420 }, () => { const a = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5 * .3; return { a, wait: Math.random() * OUT, far: W * (.35 + Math.random() * .95), size: .8 + Math.random() ** 4 * 3.6, life: 500 + Math.random() * 1100, light: .35 + Math.random() * .6 }; });
    let t0 = 0, held = false, on = false, up = 0;
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ready = () => { if (!img.src) img.src = cv.dataset.src; };
    function draw(now) {
      if (!cv.isConnected) return;
      const t = now - t0; g.clearRect(0, 0, W, H);
      if (t >= LAST) { on = false; return; }
      const far = W * 1.5, front = far * (1 - (1 - Math.min(1, t / 620)) ** 2.2), back = t < OUT ? 0 : far * Math.min(1, (t - OUT) / 1500) ** 1.25, out = 1 - Math.max(0, (t - OUT) / (LAST - OUT)) ** 1.4;
      if (img.complete && img.naturalWidth && !quiet) {
        // the cloud: it opens from the nozzle, then leaves it and thins out
        const big = 1 + .1 * t / LAST; g.save(); g.globalAlpha = Math.max(0, out); g.translate(0, NY * (1 - big) + 26 * (t / LAST) ** 2); g.drawImage(img, 0, 0, W * big, H * big); g.restore();
        const m = g.createRadialGradient(0, NY, 0, 0, NY, far), q = (v) => Math.min(1, Math.max(0, v / far));
        m.addColorStop(0, `rgb(0 0 0 / ${back > 0 ? 0 : 1})`); if (back > 0) { m.addColorStop(q(back * .55), 'rgb(0 0 0 / 0)'); m.addColorStop(q(Math.min(back * 1.3 + 60, front * .98)), '#000'); }
        m.addColorStop(q(Math.max(front * .6, back * 1.3 + 61)), '#000'); m.addColorStop(q(Math.max(front, back * 1.3 + 62)), `rgb(0 0 0 / ${front >= far ? 1 : 0})`);
        g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
        // the drops that fly
        g.fillStyle = '#fff';
        for (const d of drops) { const p = (t - d.wait) / d.life; if (p <= 0 || p >= 1) continue; const r = d.far * (1 - (1 - p) ** 2.6), x = Math.cos(d.a) * r, y = NY + Math.sin(d.a) * r + 70 * p * p; g.globalAlpha = d.light * (1 - p) ** .8 * Math.min(1, r / 60); g.beginPath(); g.arc(x, y, d.size, 0, 7); g.fill(); }
        g.globalAlpha = 1;
      } else if (img.complete && img.naturalWidth) { g.globalAlpha = Math.min(1, t / 200) * Math.min(1, (LAST - t) / 500); g.drawImage(img, 0, 0, W, H); g.globalAlpha = 1; }      // less motion: the mist only appears and goes
      requestAnimationFrame(draw);
    }
    const NY = Number(cv.dataset.nozzle || 270);
    const down = (mine) => { ready(); held = true; clearTimeout(up); frame.classList.add('down'); if (mine) frame.classList.add('pressed'); t0 = performance.now(); if (!on) { on = true; requestAnimationFrame(draw); } };
    const lift = () => { if (!held) return; held = false; up = setTimeout(() => frame.classList.remove('down'), Math.max(0, 190 - (performance.now() - t0))); };
    btn.addEventListener('pointerdown', (e) => { if (e.button) return; down(true); });
    ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((k) => btn.addEventListener(k, lift));
    btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); down(true); } });
    btn.addEventListener('keyup', lift);
    btn.addEventListener('click', (e) => { if (!e.detail && !held) { down(true); lift(); } });
    const io = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; ready(); if (!es.some((e) => e.intersectionRatio > .6)) return; io.disconnect(); if (!quiet) setTimeout(() => { if (btn.isConnected && !frame.classList.contains('pressed')) { down(false); setTimeout(lift, 420); } }, 700); }, { threshold: [0, .61] });
    io.observe(frame);
  }

  // The X-ray hand is 555 units long in the drawing. The bottle rolls up beside it: after one turn the line is as long as the way around the bottle.
  function reach(el) {
    const cfg = JSON.parse(el.dataset.cfg), k = 555 / cfg.hand, X = 300, Y = 600, btns = $$('[data-k]', el), num = $('.rc-n span', el), say = $('.rc-t', el);
    const o = $('.rc-o', el), ring = $('circle', o), tick = $('path', o), text = $('text', o), line = $('.rc-line', el), old = $('.rc-old', el);
    let stop = () => {}, timer = 0;
    const show = (n, still) => {
      stop(); clearTimeout(timer);
      const it = cfg.items[n], r = it.mm / 2 * k, all = Math.PI * it.mm;
      btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === n)));
      say.textContent = it.text; text.textContent = `${it.mm} mm`; ring.setAttribute('r', r); tick.setAttribute('d', `M${(r - 16).toFixed(1)} 0H${r.toFixed(1)}`);
      old.setAttribute('y2', n ? Y - Math.PI * cfg.items[0].mm * k : Y);
      const draw = (q) => { const s = q * all * k; o.setAttribute('transform', `translate(${X - r - 4} ${Y - s})`); tick.setAttribute('transform', `rotate(${q * 360})`); line.setAttribute('y2', Y - s); num.textContent = Math.round(q * all); };
      draw(0); if (still) return;
      stop = play(2400, draw, () => { if (!n && !el.dataset.used && !reduced && !document.hidden) timer = setTimeout(() => el.isConnected && show(1), 3200); });
    };
    btns.forEach((b) => b.addEventListener('click', () => { el.dataset.used = '1'; show(Number(b.dataset.k)); }));
    show(0, true); whenSeen(el, () => { if (!el.dataset.used) show(0); });
  }
  function fit(el) {
    const range = $('input', el), out = $('output', el), btns = $$('[data-mm]', el), hands = $$('[data-best]', el), end = Number(el.dataset.to);
    let stop = () => {};
    const draw = (mm) => {
      range.value = mm; out.textContent = `${Math.round(mm)} mm`;
      btns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.mm) === Math.round(mm))));
      hands.forEach((h) => { const d = Math.round(mm - h.dataset.best); $('.ft-now', h).setAttribute('r', mm / 2); $('em', h).textContent = d ? `${Math.abs(d)} mm ${d > 0 ? 'too wide' : 'slimmer'}` : 'A perfect fit'; h.classList.toggle('off', d > 5); });
    };
    const move = (to, ms) => { stop(); const from = Number(range.value); stop = play(ms, (q) => draw(from + (to - from) * q)); };
    range.addEventListener('input', () => { el.dataset.used = '1'; stop(); draw(Number(range.value)); });
    btns.forEach((b) => b.addEventListener('click', () => { el.dataset.used = '1'; move(Number(b.dataset.mm), 900); }));
    draw(end);
    if (!reduced && !document.hidden) { draw(Number(el.dataset.from)); whenSeen(el, () => { if (!el.dataset.used) setTimeout(() => { if (!el.dataset.used) move(end, 2200); }, 700); }); }
  }

  window.addEventListener('popstate', () => {
    if (!DATA) return;
    const id = decodeURIComponent(location.hash.slice(1));
    if (byId[id]) { if (state.current?.p.id !== id || caseEl.hidden) { state.pushed = true; openCase(id, 0, null, true); } } else closeCase(true);
  });

  /* ---------------- open from a cover, tool or tile ---------------- */

  document.addEventListener('click', (e) => {
    if (document.body.classList.contains('editing') || e.metaKey || e.ctrlKey || e.shiftKey || e.target.closest('.bk, .buy')) return;
    const card = e.target.closest('.prod');
    const el = card || e.target.closest('.tile, .tool');
    if (!el || (card && String(getSelection()))) return;
    e.preventDefault();
    openCase(card ? card.dataset.id : el.dataset.pid, card ? 0 : Number(el.dataset.ti), $('.m', el));
  });

  document.addEventListener('keydown', (e) => {
    const typing = e.target.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"]');
    if (e.key === 'Escape') {
      if (!$('#tune').hidden) return toggleTune(false);
      return closeCase();
    }
    if (caseEl.hidden || typing) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  /* ---------------- customize panel ---------------- */

  const COLOR_LABELS = { bg: 'Background', fg: 'Text', muted: 'Soft text', accent: 'Accent', tile: 'Tiles', line: 'Lines' };

  function toggleTune(open) {
    const panel = $('#tune');
    panel.hidden = !open;
    $('#tuneBtn').setAttribute('aria-expanded', String(open));
    if (open) { syncTune(); $('#tuneClose').focus(); } else $('#tuneBtn').focus();
  }
  $('#tuneBtn').addEventListener('click', () => toggleTune($('#tune').hidden));
  $('#tuneClose').addEventListener('click', () => toggleTune(false));

  function fillFontSelect(sel, current) {
    const names = Object.keys(FONTS);
    if (current && !names.includes(current)) names.unshift(current);
    sel.innerHTML = names.map((n) => `<option${n === current ? ' selected' : ''}>${esc(n)}</option>`).join('');
  }

  function syncTune() {
    const t = DATA.theme;
    const mode = resolvedMode();
    const segs = { tMode: t.mode, tCaps: t.wall.captions, tHover: t.wall.hover };
    for (const [id, v] of Object.entries(segs)) $$(`#${id} button`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    $('#tModeNote').textContent = `(${mode})`;
    $('#tColors').innerHTML = Object.keys(COLOR_LABELS).map((k) => `<label for="c-${k}">${COLOR_LABELS[k]}<input id="c-${k}" type="color" data-k="${k}" value="${esc(t.colors[mode][k])}"></label>`).join('');
    fillFontSelect($('#tDisplay'), t.fonts.display);
    fillFontSelect($('#tBody'), t.fonts.body);
    $('#tScale').value = t.titleScale; $('#tScaleOut').textContent = `${Math.round(t.titleScale * 100)}%`;
    $('#tCols').value = String(t.wall.columns);
    $('#tGap').value = t.wall.gap; $('#tGapOut').textContent = `${t.wall.gap}px`;
    $('#tRadius').value = t.wall.radius; $('#tRadiusOut').textContent = `${t.wall.radius}px`;
    $('#tShowBest').checked = t.show.best;
    $('#tShowAbout').checked = t.show.about;
    $('#tJson').value = JSON.stringify({ site: DATA.site, theme: DATA.theme }, null, 2);
  }

  function changed(sync = true) { applyTheme(); save(); if (sync) syncTune(); }

  function bindSeg(id, set) {
    $(`#${id}`).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); changed(); } });
  }
  bindSeg('tMode', (v) => { DATA.theme.mode = v; });
  bindSeg('tCaps', (v) => { DATA.theme.wall.captions = v; });
  bindSeg('tHover', (v) => { DATA.theme.wall.hover = v; });

  $('#tColors').addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    DATA.theme.colors[resolvedMode()][k] = e.target.value;
    changed(false);
  });
  $('#tDisplay').addEventListener('change', (e) => { DATA.theme.fonts.display = e.target.value; changed(); });
  $('#tBody').addEventListener('change', (e) => { DATA.theme.fonts.body = e.target.value; changed(); });
  function useCustom(slot) {
    const name = $('#tCustom').value.trim();
    if (!name) return toast('Type a Google Font name first');
    DATA.theme.fonts[slot] = name;
    changed();
    toast(`Loading ${name} from Google Fonts`);
  }
  $('#tCustomTitles').addEventListener('click', () => useCustom('display'));
  $('#tCustomBody').addEventListener('click', () => useCustom('body'));
  $('#tScale').addEventListener('input', (e) => { DATA.theme.titleScale = Number(e.target.value); $('#tScaleOut').textContent = `${Math.round(e.target.value * 100)}%`; changed(false); });
  $('#tCols').addEventListener('change', (e) => { DATA.theme.wall.columns = e.target.value === 'auto' ? 'auto' : Number(e.target.value); changed(); });
  $('#tGap').addEventListener('input', (e) => { DATA.theme.wall.gap = Number(e.target.value); $('#tGapOut').textContent = `${e.target.value}px`; changed(false); });
  $('#tRadius').addEventListener('input', (e) => { DATA.theme.wall.radius = Number(e.target.value); $('#tRadiusOut').textContent = `${e.target.value}px`; changed(false); });
  $('#tShowBest').addEventListener('change', (e) => { DATA.theme.show.best = e.target.checked; changed(); });
  $('#tShowAbout').addEventListener('change', (e) => { DATA.theme.show.about = e.target.checked; changed(); });

  // Edit text right on the page.
  $('#tEdit').addEventListener('change', (e) => {
    const on = e.target.checked;
    document.body.classList.toggle('editing', on);
    $$('[data-edit]').forEach((el) => {
      if (!on) { el.removeAttribute('contenteditable'); return; }
      el.contentEditable = 'plaintext-only';
      if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    });
    if (on) toast('Click any outlined text to change it');
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest?.('[data-edit]');
    if (!el || !document.body.classList.contains('editing')) return;
    setPath(DATA, el.dataset.edit, el.textContent.trim());
    save();
  });
  $$('.brand, .mast-in').forEach((a) => a.addEventListener('click', (e) => { if (document.body.classList.contains('editing')) e.preventDefault(); }));

  $('#tCopy').addEventListener('click', () => {
    const text = $('#tJson').value;
    navigator.clipboard.writeText(text).then(
      () => toast('Copied. Paste it over "site" and "theme" in content/site.json'),
      () => { $('#tJson').select(); toast('Press Cmd+C to copy'); },
    );
  });
  $('#tReset').addEventListener('click', () => {
    try { localStorage.removeItem(STORE); } catch { /* storage blocked */ }
    DATA.site = clone(BASE.site);
    DATA.theme = clone(BASE.theme);
    applyText();
    changed();
    toast('Back to the settings in site.json');
  });

  // Owner tools: Customize and Publish appear only in a browser signed in to Studio (or with ?edit in the address).
  let studioToken = null;
  try { studioToken = localStorage.getItem('studio-token'); } catch { /* storage blocked */ }
  $('#tuneBtn').hidden = !(studioToken || new URLSearchParams(location.search).has('edit'));
  $('#studioLink').hidden = !studioToken;
  $('#tPublish').hidden = !studioToken;

  $('#tPublish').addEventListener('click', async () => {
    const btn = $('#tPublish');
    btn.disabled = true;
    btn.textContent = 'Publishing…';
    const api = 'https://api.github.com/repos/saikiran9185/saikiran9185.github.io/contents/content/site.json';
    const headers = { Authorization: `Bearer ${studioToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    try {
      const res = await fetch(`${api}?ref=main`, { headers, cache: 'no-store' });
      if (!res.ok) throw new Error(`GitHub said ${res.status}`);
      const cur = await res.json();
      const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(cur.content.replace(/\s/g, '')), (ch) => ch.charCodeAt(0))));
      json.site = DATA.site;
      json.theme = DATA.theme;
      const bytes = new TextEncoder().encode(`${JSON.stringify(json, null, 2)}\n`);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const put = await fetch(api, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Studio: site settings from Customize', content: btoa(bin), sha: cur.sha, branch: 'main' }),
      });
      if (!put.ok) throw new Error(`GitHub said ${put.status}`);
      BASE.site = clone(DATA.site);
      BASE.theme = clone(DATA.theme);
      try { localStorage.removeItem(STORE); } catch { /* storage blocked */ }
      toast('Published. Everyone sees it in a minute or two.');
    } catch (err) {
      toast(`Could not publish: ${err.message}. Try signing in to Studio again.`);
    }
    btn.disabled = false;
    btn.textContent = 'Publish to site';
  });

  $('#copyEmail').addEventListener('click', () => {
    navigator.clipboard.writeText(DATA.site.email).then(
      () => toast('Email copied'),
      () => { getSelection().selectAllChildren($('#email')); toast('Press Cmd+C to copy'); },
    );
  });

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
  }

  /* ---------------- boot ---------------- */

  (window.siteJson || fetch('content/site.json', { cache: 'no-cache' }))       // index.html already asked for it, before this file arrived
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((json) => {
      BASE = json;
      DATA = clone(json);
      const saved = loadSaved();
      if (saved?.theme) merge(DATA.theme, saved.theme);
      if (saved?.site) merge(DATA.site, saved.site);
      projects = DATA.projects.filter((p) => !p.hidden);
      projects.forEach((p) => p.tiles.forEach((t) => { t.alt = p.title; }));
      byId = Object.fromEntries(projects.map((p) => [p.id, p]));
      applyText();
      const home = () => { buildPair(); buildStage(); projects.forEach((p) => { if (p.show?.box) new Image().src = p.show.still; }); buildCovers(); buildTools(); buildWall(); };
      const id = decodeURIComponent(location.hash.slice(1));
      buildChips();
      if (!byId[id]) home();
      applyTheme();
      setTimeout(() => document.documentElement.classList.add('live'), 50);
      if (byId[id]) { openCase(id, 0, null, true); goTo(new URLSearchParams(location.search).get('to')); setTimeout(home, 1500); }       // a direct link: the project first, the front page behind it a moment later
    })
    .catch((err) => {
      $('.headline').textContent = 'Could not load content/site.json.';
      $('.lede').textContent = 'Open the site through a local server (see README), not by double-clicking index.html.';
      console.error(err);
    });
})();
