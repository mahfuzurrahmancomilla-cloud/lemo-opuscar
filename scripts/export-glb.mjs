// Export the model to public/model/sabeel-mosque-complex.glb (binary glTF).
// Usage: npm run build && node scripts/export-glb.mjs
// Each building is a top-level node named by its slug (see src/data.ts), with
// name/zone/description in its glTF "extras". Requires Playwright.
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const server = spawn('npx', ['vite', 'preview', '--port', '4321', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.goto('http://localhost:4321/?export');
  await page.waitForFunction(() => window.__glb || window.__glbError, null, { timeout: 600000 });
  const err = await page.evaluate(() => window.__glbError);
  if (err) throw new Error(err);
  const b64 = await page.evaluate(() => window.__glb);
  mkdirSync('public/model', { recursive: true });
  const buf = Buffer.from(b64, 'base64');
  writeFileSync('public/model/sabeel-mosque-complex.glb', buf);
  console.log(`wrote public/model/sabeel-mosque-complex.glb (${(buf.length / 1e6).toFixed(1)} MB)`);
} finally {
  await browser.close();
  server.kill();
}
