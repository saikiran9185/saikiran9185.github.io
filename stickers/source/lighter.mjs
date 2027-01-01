// Makes the T-shirt light enough to move smoothly: fewer triangles on the same simulated cloth (it strays less than 0.1 % of its height).
// Run once on the full cloth: node stickers/source/lighter.mjs full/shirt.bin.gz full/list.json   (needs: npm i meshoptimizer; the full cloth is in git, commit 5504806)
import fs from 'fs'; import zlib from 'zlib'; import { MeshoptSimplifier as M } from 'meshoptimizer';
await M.ready; const [, , bin, json, want = 16000] = process.argv, list = JSON.parse(fs.readFileSync(json)), raw = zlib.gunzipSync(fs.readFileSync(bin)), here = (f) => new URL(f, import.meta.url);
const TYPE = { int16: Int16Array, int8: Int8Array, uint16: Uint16Array, uint8: Uint8Array }, S = {}; let at = 0;
for (const [name, type, wide, n] of list.shape) { const a = S[name] = new TYPE[type](n), rows = n / wide, two = a.BYTES_PER_ELEMENT === 2; for (let c = 0; c < wide; c++) { let v = 0; for (let r = 0; r < rows; r++) { v += two ? raw[at + r] | raw[at + rows + r] << 8 : raw[at + r]; a[r * wide + c] = v; } at += rows * a.BYTES_PER_ELEMENT; } }
const nv = S.pos.length / 3, pos = Float32Array.from(S.pos, (v) => v / 32000 * 7.8), more = new Float32Array(nv * 7);
for (let i = 0; i < nv; i++) more.set([S.nor[3 * i] / 127, S.nor[3 * i + 1] / 127, S.nor[3 * i + 2] / 127, S.ao[2 * i] / 255, S.ao[2 * i + 1] / 255, S.uv[2 * i] / 65535, S.uv[2 * i + 1] / 65535], i * 7);
const [idx, err] = M.simplifyWithAttributes(Uint32Array.from(S.idx), pos, 3, more, 7, [.3, .3, .3, .35, .1, .5, .5], null, want * 3, .01, ['LockBorder']);
// only the points that are still used, in the order they are met, which packs best
const to = new Int32Array(nv).fill(-1), keep = []; for (const i of idx) if (to[i] < 0) { to[i] = keep.length; keep.push(i); }
const first = new Map(), weld = keep.map((i, k) => { const w = S.weld[i]; if (!first.has(w)) first.set(w, k); return first.get(w); }), pick = (a, w) => keep.flatMap((i) => [...a.subarray(i * w, i * w + w)]);
const out = { pos: pick(S.pos, 3), nor: pick(S.nor, 3), uv: pick(S.uv, 2), ao: pick(S.ao, 2), idx: [...idx].map((i) => to[i]), weld }, parts = [], shape = [];
for (const [name, type, wide] of list.shape) { const a = new TYPE[type](out[name]), rows = a.length / wide, two = a.BYTES_PER_ELEMENT === 2; shape.push([name, type, wide, a.length]);
  for (let c = 0; c < wide; c++) { const lo = Buffer.alloc(rows), hi = Buffer.alloc(two ? rows : 0); let v = 0; for (let r = 0; r < rows; r++) { const d = a[r * wide + c] - v; v = a[r * wide + c]; lo[r] = d & 255; if (two) hi[r] = d >> 8 & 255; } parts.push(lo, hi); } }
const z = zlib.gzipSync(Buffer.concat(parts), { level: 9 }); fs.writeFileSync(here('../shirt.bin.gz'), z); const now = JSON.parse(fs.readFileSync(here('list.json'))); now.shape = shape; fs.writeFileSync(here('list.json'), JSON.stringify(now));
console.log(S.idx.length / 3, '->', idx.length / 3, 'triangles,', nv, '->', keep.length, 'points,', Math.round(fs.statSync(bin).size / 1024), '->', Math.round(z.length / 1024), 'KB');
