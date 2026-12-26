/* Turns the list of pages into a book. Without this file, or on a phone or upright tablet, the pages simply scroll. */
(() => {
  'use strict';
  const book = document.getElementById('book');
  const pages = [...book.querySelectorAll('.page')];
  const wide = matchMedia('(min-width: 1000px)');
  const prev = document.getElementById('prev'), next = document.getElementById('next'), where = document.getElementById('where');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let leaves = [], at = 0, timer = 0;

  function build() {
    leaves = [];
    for (let i = 0; i < pages.length; i += 2) {
      const l = document.createElement('div');
      l.className = 'leaf';
      l.append(pages[i], pages[i + 1]);
      book.append(l);
      leaves.push(l);
    }
    document.documentElement.classList.add('js');
  }
  function flat() {
    clearTimeout(timer); timer = 0;
    document.documentElement.classList.remove('js');
    pages.forEach((p) => { p.inert = false; p.style.visibility = ''; book.append(p); });
    leaves.forEach((l) => l.remove());
    leaves = [];
  }
  // "at" is how many leaves are turned: 0 is the front cover, leaves.length is the back cover.
  function go(n, still) {
    if (!leaves.length) return;
    n = Math.max(0, Math.min(leaves.length, n));
    const from = at;
    at = n;
    if (still) document.documentElement.classList.add('still');
    const moving = leaves.filter((l, i) => i >= Math.min(from, at) && i < Math.max(from, at));
    leaves.forEach((l, i) => {
      l.classList.toggle('turned', i < at);
      if (moving.includes(l)) l.style.zIndex = 50 + (at > from ? leaves.length - i : i);
    });
    // Show only what can be seen: the old spread, the new one, and the side of each moving leaf that faces the reader.
    const spread = (n) => [n * 2 - 1, n * 2];
    const seen = new Set([...spread(from), ...spread(at)]);
    pages.forEach((p, i) => { p.style.visibility = seen.has(i) ? '' : 'hidden'; });
    clearTimeout(timer);
    const settle = () => {
      timer = 0;
      leaves.forEach((l, i) => { l.style.zIndex = i < at ? i : leaves.length - i; });
      pages.forEach((p, i) => { p.style.visibility = spread(at).includes(i) ? '' : 'hidden'; });
    };
    const face = () => {
      if (!timer) return;
      moving.forEach((l) => {
        const back = new DOMMatrixReadOnly(getComputedStyle(l).transform).m11 < 0;
        l.children[0].style.visibility = back ? 'hidden' : '';
        l.children[1].style.visibility = back ? '' : 'hidden';
      });
      requestAnimationFrame(face);
    };
    if (still || calm.matches || !moving.length) settle();
    else { timer = setTimeout(settle, 920); face(); }
    pages.forEach((p, i) => { p.inert = !(i === at * 2 - 1 || i === at * 2); });
    book.classList.toggle('shut-front', at === 0);
    book.classList.toggle('shut-back', at === leaves.length);
    prev.disabled = at === 0;
    next.disabled = at === leaves.length;
    where.textContent = at === 0 ? 'Cover' : at === leaves.length ? 'Back cover' : `Pages ${at * 2} and ${at * 2 + 1}`;
    if (still) { void book.offsetWidth; document.documentElement.classList.remove('still'); }
    try { history.replaceState(null, '', at ? `#p${at * 2}` : location.pathname + location.search); } catch { /* sandboxed */ }
  }
  const leafOf = (hash) => { const m = /^#p(\d+)$/.exec(hash); return m ? Math.floor(Number(m[1]) / 2) : 0; };

  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(at + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(at - 1); }
    if (e.key === 'Home') go(0);
    if (e.key === 'End') go(leaves.length);
  });
  book.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a) {
      const h = a.getAttribute('href');
      if (h.startsWith('#p') && leaves.length) { e.preventDefault(); go(leafOf(h)); }
      return;
    }
    if (!leaves.length || String(getSelection())) return;
    const r = book.getBoundingClientRect();
    if (at === 0) go(1); else if (at === leaves.length) go(at - 1); else go(at + (e.clientX > r.left + r.width / 2 ? 1 : -1));
  });
  let x0 = null;
  book.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  book.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1));
  });
  pages.forEach((p) => { p.id = `p${p.dataset.p}`; });
  addEventListener('hashchange', () => { if (leafOf(location.hash) !== at) go(leafOf(location.hash)); });
  function setup() { if (wide.matches) { if (!leaves.length) { build(); go(leafOf(location.hash), true); } } else if (leaves.length) flat(); }
  wide.addEventListener('change', setup);
  setup();
})();
