// npm i three@0.188 esbuild, then: node build.mjs   (writes ../index.html)
import { build } from 'esbuild'; import fs from 'fs';
const at = (f) => new URL(f, import.meta.url), r = await build({ entryPoints: [at('main.js').pathname], bundle: true, minify: true, format: 'esm', write: false, target: 'es2022' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), h = fs.readFileSync(at('page.html'), 'utf8').replace('__FONT__', () => fs.readFileSync(at('../../idcards/source/font.b64'), 'utf8').trim()).replace('__JS__', () => js);
fs.writeFileSync(at('../index.html'), h); console.log('page MB', (h.length / 1e6).toFixed(2));
