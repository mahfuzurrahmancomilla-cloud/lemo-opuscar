// Photographs the live 3D scenes to make the still pictures shown on devices without 3D. Needs a running server and Playwright.
import { createRequire } from 'node:module'
import sharp from 'sharp'
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright')
const base = process.env.BASE_URL ?? 'http://localhost:3000'
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
await Promise.all([['0', 'public/brand/emblem-3d.webp', 5200], ['1', 'public/models/fragrance-poster.webp', 7000]].map(async ([i, out, wait]) => {
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 })
  await p.goto(base); await p.addStyleTag({ content: 'h1,header,.recede>div:last-child,a[aria-label*=WhatsApp]{visibility:hidden!important}.recede{animation:none!important}' })
  const el = p.locator('[data-3d]').nth(+i)
  await el.scrollIntoViewIfNeeded(); await p.waitForFunction((n) => document.querySelectorAll('[data-3d]')[n].dataset['3d'] === 'ready', +i, { timeout: 40000 }); await p.waitForTimeout(wait)
  const shot = sharp(await el.screenshot()), { width, height } = await shot.metadata()
  // the outermost pixels blend with the page behind the canvas
  await shot.extract({ left: 4, top: 4, width: width - 8, height: height - 8 }).webp({ quality: 84 }).toFile(out); console.log(out)
}))
await b.close()
