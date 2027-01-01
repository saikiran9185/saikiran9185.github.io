// Builds the shared 3D engine and the three play pages of the Synesthesia story.
// Once: npm i three@0.188 three-mesh-bvh esbuild (anywhere above this folder, or set NODE_PATH). Then: node assets/vendor/build.mjs
// The engine is asked for by the fingerprint of its content (?v=…), so a browser never mixes an old engine with new pages. When it changes, raise the version numbers in index.html and site.js too.
import { build } from 'esbuild'; import fs from 'fs'; import { createHash } from 'crypto';
let mark = 'x'; const at = (f) => new URL(`../../${f}`, import.meta.url), nodePaths = (process.env.NODE_PATH || '').split(':').filter(Boolean);
const base = { bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', nodePaths }, kb = (n) => `${Math.round(n / 1024)} KB`;
const engine = { name: 'engine', setup: (b) => b.onResolve({ filter: /^three$/ }, () => ({ path: `../assets/vendor/three.bundle.js?v=${mark}`, external: true })) }, pages = ['posters', 'idcards', 'stickers'];
// The engine holds what the site's own files need (three.entry.js) and everything these pages use, collected here so nothing can be missing.
const T = await import('three'), entry = fs.readFileSync(at('assets/vendor/three.entry.js'), 'utf8'), have = new Set([...entry.matchAll(/\{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()))), more = new Set(['LineBasicMaterial', 'LineSegments']);      // these two are not used now; they stay so the engine, and with it every other page, does not change
for (const p of pages) {
  const t = (await build({ ...base, minify: false, entryPoints: [at(`${p}/source/main.js`).pathname], plugins: [engine] })).outputFiles[0].text, need = new Set();
  for (const m of t.matchAll(/import \{([^}]*)\} from "\.\.\/assets/g)) m[1].split(',').forEach((x) => { const n = x.trim().split(' as ')[0]; if (n) need.add(n); });
  for (const m of t.matchAll(/import \* as ([\w$]+) from "\.\.\/assets/g)) for (const k of t.matchAll(new RegExp(`(?<![\\w$.])${m[1].replaceAll('$', '\\$')}\\.(\\w+)`, 'g'))) need.add(k[1]);
  const gone = [...need].filter((n) => !(n in T)); if (gone.length) throw new Error(`${p} asks three.js for ${gone}`); need.forEach((n) => { if (!have.has(n)) more.add(n); });
}
const e = await build({ ...base, stdin: { contents: `${entry}\nexport { ${[...more].sort().join(', ')} } from 'three';`, resolveDir: at('assets/vendor').pathname } }); fs.writeFileSync(at('assets/vendor/three.bundle.js'), e.outputFiles[0].text); mark = createHash('sha1').update(e.outputFiles[0].text).digest('hex').slice(0, 8);
for (const f of ['anatomy', 'bottle', 'gold', 'packs', 'scroll3d', 'stage']) { const u = at(`assets/${f}.js`), t = fs.readFileSync(u, 'utf8'), n = t.replace(/three\.bundle\.js\?v=\w+/, `three.bundle.js?v=${mark}`); if (n !== t) fs.writeFileSync(u, n); }
 console.log('engine', kb(e.outputFiles[0].text.length), more.size, 'parts for the pages');
for (const p of pages) {
  const r = await build({ ...base, entryPoints: [at(`${p}/source/main.js`).pathname], plugins: [engine] }), js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
  const cloth = ['print.webp', 'roles.webp', 'name.webp', 'seams.webp', 'knit.jpg'], pics = { stickers: cloth }[p];
  const pre = pics ? '<script>shirtFile=fetch("shirt.bin.gz")</script>' + [...pics, ...JSON.parse(fs.readFileSync(at('stickers/source/list.json'))).stickers.map((s) => `${s.id}.webp`)].map((f) => `<link rel="preload" as="image" href="${f}">`).join('') : '';
  const h = fs.readFileSync(at(`${p}/source/page.html`), 'utf8').replaceAll('__V__', mark).replace('__PRE__', pre).replace('__JS__', () => js); fs.writeFileSync(at(`${p}/index.html`), h); console.log(p, kb(h.length), r.warnings.length, 'warnings');
}
