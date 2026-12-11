// Render still images of the model into renders/.
// Usage: npm run build && node scripts/render.mjs [view:preset ...]
// Requires Playwright (npm i -D playwright && npx playwright install chromium).
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const shots = process.argv.slice(2).length
  ? process.argv.slice(2).map((s) => s.split(':'))
  : [['aerial', 'day'], ['front', 'golden'], ['courtyard', 'golden'], ['aerial', 'night'], ['garden', 'day'], ['minaret', 'night']];
const W = +(process.env.W || 1600);
const H = +(process.env.H || 900);

const server = spawn('npx', ['vite', 'preview', '--port', '4319', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
mkdirSync('renders', { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const [view, preset] of shots) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    await page.goto(`http://localhost:4319/?render&quality=high&view=${view}&preset=${preset}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 600000 });
    const file = `renders/${view}-${preset}.jpg`;
    await page.screenshot({ path: file, type: 'jpeg', quality: 88, timeout: 600000 });
    console.log('rendered', file);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
