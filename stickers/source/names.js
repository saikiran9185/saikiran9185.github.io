// The name under the role. It is set letter by letter from name.webp, in the letters of the printed T-shirts. What a visitor types stays in the browser.
import * as THREE from 'three';
import roles from './roles.json';
const A = roles.name, W = 1024, Q = W / 690, H = Math.round(218 * Q), CAP = 166, TOP = 26, WIDE = 640, U = CAP / A.cap;   // the field in points: 690 x 218, capitals 166 high
const sheet = new Image(); export const lettersReady = new Promise((ok, no) => { sheet.onload = ok; sheet.onerror = () => no(new Error('name.webp')); }); sheet.src = 'name.webp';
const ours = t => [...t].every(c => c === ' ' || A.glyphs[c]), other = px => `700 ${px}px system-ui, sans-serif`;
const steps = t => { let x = 0, p = ''; const at = [0]; for (const c of t) { x += (A.kern[p + c] || 0) + (c === ' ' ? A.space : A.glyphs[c][3]); at.push(x); p = c; } return at; };
export class Name {
  constructor() { this.text = ''; this.canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }); this.x = this.canvas.getContext('2d'); const t = this.tex = new THREE.CanvasTexture(this.canvas); t.flipY = false; t.premultiplyAlpha = true; t.anisotropy = 8; }
  lines(t, font) { // one line, or two when that makes the letters bigger
    const x = this.x, long = s => { if (!font) return steps(s).at(-1) * U; x.font = other(100); return x.measureText(s).width * CAP * .0105; }, high = /[^ -Z]/.test(t) && !font ? .84 : 1, one = Math.min(high, WIDE / long(t)); let best = { k: one, rows: [t] };
    const w = t.split(' '); for (let i = 1; i < w.length; i++) { const rows = [w.slice(0, i).join(' '), w.slice(i).join(' ')], k = Math.min((CAP - (high < 1 ? 44 : 16)) / 2 / CAP, WIDE / Math.max(...rows.map(long))); if (best.rows.length > 1 ? k > best.k : one < .62 && k > one * .74) best = { k, rows }; }
    return { ...best, long, drop: high < 1 ? 9 : 0, air: high < 1 ? 40 : 16 }; }
  draw(edit, caret) {
    const x = this.x, t = this.text.trim().replace(/\s+/g, ' ').toLocaleUpperCase(), say = t || 'YOUR NAME', font = !ours(say), { k, rows, long, drop, air } = this.lines(say, font), cap = CAP * k, mid = 345; x.setTransform(Q, 0, 0, Q, 0, 0); x.clearRect(0, 0, 690, 218); x.fillStyle = '#fff'; x.imageSmoothingQuality = 'high'; x.globalAlpha = edit && !t ? .42 : 1;
    const y0 = TOP + (CAP - cap * rows.length - air * (rows.length - 1)) / 2 + drop, spots = []; let end = [mid, y0];
    rows.forEach((r, n) => { const y = y0 + n * (cap + air), w = long(r) * k, left = mid - w / 2, s = U * k;
      if (font) { x.font = other(CAP * 1.05 * k); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(r, mid, y + cap * .9); spots.push([left - 8, y + cap * .95], [left + w + 8, y + cap * .04]); }
      else { const at = steps(r); [...r].forEach((c, i) => { if (c === ' ') return; const g = A.glyphs[c]; x.drawImage(sheet, g[0], g[1] * A.row, g[2], A.row, left + (at[i + 1] - g[3] + g[4]) * s, y - A.up * s, g[2] * s, A.row * s); });
        const up = rows.length === 1 || !n, low = rows.length === 1 || n, L = [...r]; let turn = 0; spots.push([left - 5, y + cap * .95]);
        for (let i = 1; i < L.length; i++) { if (L[i] === ' ') { spots.push([left + (at[i] + at[i + 1]) / 2 * s, y + cap * .5]); continue; } if (L[i - 1] === ' ' || (turn++ % 2)) continue; const top = up && (!low || turn % 4 === 1); spots.push([left + at[i] * s, top ? y - cap * .02 : low ? y + cap * 1.02 : y - cap * .02]); } spots.push([left + w + 6, y + cap * .04]); }
      end = [left + w + 7, y]; });
    if (!edit) spots.slice(0, 14).forEach(([a, b], i) => { const f = A.flowers[i % A.flowers.length], z = .45 * Math.max(.62, Math.min(1, k * 1.25)); x.drawImage(sheet, ...f, a - f[2] * z / 2, Math.min(218 - f[3] * z, Math.max(0, b - f[3] * z / 2)), f[2] * z, f[3] * z); });
    x.globalAlpha = 1; if (edit) { x.strokeStyle = '#fff'; x.lineWidth = 3.4; x.setLineDash([15, 10]); x.strokeRect(5, 5, 680, 208); x.setLineDash([]); if (caret) x.fillRect(Math.min(672, t ? end[0] : 345 - long(say) * k / 2 - 14), (t ? end[1] : y0) - 4, 6, cap + 8); }
    this.tex.needsUpdate = true; return t || 'YOUR NAME'; }
}
