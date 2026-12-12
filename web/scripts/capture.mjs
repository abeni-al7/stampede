// Captures the states the finish review looks at:
//   node scripts/capture.mjs [url] [out-dir]

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5185/'
const out = process.argv[3] ?? '../.impeccable/review'
const errors = []
const browser = await chromium.launch()

async function page(width, height) {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(url)
  await p.locator('.run-state', { hasText: 'Same users' }).waitFor({ timeout: 60000 })
  await p.waitForTimeout(300)
  return p
}

const d = await page(1440, 900)
await d.screenshot({ path: `${out}/desktop.png` })
await d.screenshot({ path: `${out}/desktop-full.png`, fullPage: true })

const hit = await d.locator('.crush .hit').first().boundingBox()
await d.mouse.move(hit.x + hit.width * 0.4, hit.y + 40)
await d.waitForTimeout(150)
await d.screenshot({ path: `${out}/desktop-hover.png` })

await d.locator('.crush-name').nth(3).click()
await d.waitForTimeout(300)
await d.screenshot({ path: `${out}/desktop-policy.png` })

await d.getByRole('button', { name: 'Newest first' }).click()
await d.locator('.run-state', { hasText: 'Simulating' }).waitFor({ timeout: 5000 }).catch(() => {})
await d.locator('.run-state', { hasText: 'Same users' }).waitFor({ timeout: 60000 })
await d.waitForTimeout(300)
await d.screenshot({ path: `${out}/desktop-lifo.png` })

await d.getByRole('button', { name: 'Share a link' }).click()
await d.waitForTimeout(200)
await d.screenshot({ path: `${out}/desktop-share.png` })
await d.getByRole('button', { name: 'Explain with Gemini' }).click()
await d.waitForTimeout(200)
await d.screenshot({ path: `${out}/desktop-explain.png` })

const t = await page(1024, 800)
await t.screenshot({ path: `${out}/tablet.png`, fullPage: true })
await t.locator('.crush-name').first().click()
await t.waitForTimeout(300)
await t.screenshot({ path: `${out}/tablet-policy.png` })

const m = await page(390, 844)
await m.screenshot({ path: `${out}/mobile.png` })
await m.screenshot({ path: `${out}/mobile-full.png`, fullPage: true })
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

await browser.close()
console.log(JSON.stringify({ errors, mobileOverflow: overflow }))
