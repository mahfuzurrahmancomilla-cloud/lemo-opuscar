// Render the commercial frame by frame in headless Chromium and encode it with ffmpeg.
//   node render.mjs --stills 2,8,14,22,28     write JPEG stills to build/stills/
//   node render.mjs                            render the full video to build/video.mp4
//   node render.mjs --from 0 --to 5            render part of it
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
const FPS = Number(args.fps || 30);

const types = { '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(`http://localhost:${port}/index.html?capture`);
await page.waitForFunction('window.ready === true || window.failed', null, { timeout: 180000 });
const failed = await page.evaluate('window.failed'); if (failed) { console.log('PAGE FAILED', failed); process.exit(1); }
const duration = await page.evaluate('window.TOTAL');
console.log('total', duration.toFixed(1), 's');
fs.mkdirSync(path.join(root, 'build'), { recursive: true });

const grab = async (t, q = 0.93) => Buffer.from((await page.evaluate(([t, q]) => window.renderFrame(t, q), [t, q])).split(',')[1], 'base64');

if (args.segs) {
  const segs = await page.evaluate('window.SEGS');
  args.stills = segs.map((s) => Math.min(s.end - 0.6, s.start + 2.2).toFixed(2)).join(',');
}
if (args.stills) {
  const dir = path.join(root, 'build', 'stills'); fs.mkdirSync(dir, { recursive: true });
  for (const t of String(args.stills).split(',').map(Number)) {
    const t0 = Date.now();
    fs.writeFileSync(path.join(dir, `t${String(t).padStart(5, '0')}.jpg`), await grab(t));
    console.log(`still ${t}s in ${Date.now() - t0} ms`);
  }
} else {
  const from = Number(args.from || 0), to = Number(args.to || duration);
  const out = path.join(root, 'build', args.out || 'video.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS), start = Date.now();
  for (let n = n0; n < n1; n++) {
    const buf = await grab(n / FPS, 0.95);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if ((n - n0) % 30 === 0) {
      const done = n - n0 + 1, el = (Date.now() - start) / 1000;
      console.log(`frame ${n}/${n1}  ${(el / done).toFixed(2)} s/frame  eta ${Math.round((el / done) * (n1 - n))} s`);
    }
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('wrote', out);
}
await browser.close();
server.close();
