// Bundle the built viewer (dist/) into ONE self-contained HTML file.
// Usage: npm run build && node scripts/single-html.mjs [out.html]
import { readFileSync, writeFileSync, readdirSync } from 'fs';
const out = process.argv[2] || 'sabeel-mosque-complex-3d.html';
const GLB_URL = 'https://github.com/mahfuzurrahmancomilla-cloud/lemo-opuscar/raw/main/public/model/sabeel-mosque-complex.glb';
let html = readFileSync('dist/index.html', 'utf8');
const assets = readdirSync('dist/assets');
for (const f of assets.filter((f) => f.endsWith('.css'))) {
  const css = readFileSync(`dist/assets/${f}`, 'utf8').replace(/<\/style/gi, '<\\/style');
  html = html.replace(new RegExp(`<link rel="stylesheet"[^>]*${f}[^>]*>`), `<style>${css}</style>`);
}
for (const f of assets.filter((f) => f.endsWith('.js'))) {
  const js = readFileSync(`dist/assets/${f}`, 'utf8').replace(/<\/script/gi, '<\\/script');
  html = html.replace(new RegExp(`<script type="module"[^>]*${f}[^>]*></script>`), () => `<script type="module">${js}</script>`);
}
html = html.replace('href="./model/sabeel-mosque-complex.glb"', `href="${GLB_URL}"`);
writeFileSync(out, html);
console.log(`wrote ${out} (${(html.length / 1e6).toFixed(2)} MB)`);
