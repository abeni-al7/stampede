// Records the demo video from a running site:
//   node scripts/record-demo.mjs [url] [out-dir]
// Writes a .webm; docs/media holds the mp4 and gif made from it with ffmpeg.

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'https://stampede-retries.vercel.app/'
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const settled = async (page) => {
  await page.locator('.run-state', { hasText: 'Simulating' }).waitFor({ timeout: 3000 }).catch(() => {})
  await page.locator('.run-state', { hasText: 'Same users' }).waitFor({ timeout: 60000 })
}

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: out, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(url)
await settled(page)
await pause(2800)

// Run the cursor across a stuck panel: the queue keeps growing after the fault.
const hit = await page.locator('.crush .hit').nth(1).boundingBox()
await page.mouse.move(hit.x + 10, hit.y + 40)
await page.mouse.move(hit.x + hit.width - 10, hit.y + 40, { steps: 70 })
await pause(900)

// Open the jittered backoff policy: still stuck.
await page.locator('.crush-name').nth(3).click()
await pause(2600)

// Give it a retry budget and watch it come back.
const budget = page.getByLabel('Retry budget in %')
await budget.fill('10')
await budget.press('Enter')
await settled(page)
await pause(2600)
await page.getByRole('button', { name: 'Close panel' }).click()
await pause(800)

// Server side: serve the newest request first and every policy recovers.
await page.getByRole('button', { name: 'Newest first' }).click()
await settled(page)
await pause(3000)

// Back to oldest first, and with less traffic the retries can drain the queue.
await page.getByRole('button', { name: 'Oldest first' }).click()
await settled(page)
await pause(1200)
const users = page.getByLabel('Users in req/s')
await users.fill('')
await users.pressSequentially('220', { delay: 160 })
await users.press('Enter')
await settled(page)
await pause(2800)

// The board.
await page.locator('.board-wrap').scrollIntoViewIfNeeded()
await pause(3000)

await context.close()
await browser.close()
console.log(`video written to ${out}`)
