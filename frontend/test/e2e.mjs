import { chromium } from 'playwright-core'
import { env, base, save } from '../../scripts/client.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
const errors = []
fs.mkdirSync('evaluation/results/videos', { recursive: true })
const context = await browser.newContext({
  recordVideo: { dir: 'evaluation/results/videos', size: { width: 1360, height: 980 } },
  viewport: { width: 1360, height: 980 },
})
try {
  const page = await context.newPage()
  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.log(error.message)
  })
  page.setDefaultTimeout(5500)
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 140))
  })
  await page.goto(base)
  await page.fill('[name=password]', env.DEMO_PASSWORD)
  await page.click('form button')
  await page.waitForSelector('#pind1')
  assert.equal(await page.locator('.zone .pin').count(), 94)
  await page.getByText('WebSocket', { exact: true }).waitFor()
  await page.screenshot({ path: 'evaluation/results/web.png', fullPage: true })
  const second = await context.newPage()
  await second.goto(base)
  await second.waitForSelector('#pind1')
  const state = await second.getAttribute('#pind1', 'aria-pressed')
  await page.click('#pind1')
  await second.waitForSelector('#pind1[aria-pressed="' + (state === 'true' ? 'false' : 'true') + '"]', {
    timeout: 4000,
  })
  await page.waitForSelector('#deviceStatus:text-matches("Đã xác nhận")')
  console.log('T06 two tabs OK')
  await page.click('#hideInfo')
  for (const text of ['Bật đèn', 'Phòng ngủ', 'Đèn học']) {
    await page.locator('#choices').getByText(text, { exact: true }).click()
  }
  await page
    .locator('.inspect')
    .last()
    .getByText('Đã xác nhận', { exact: false })
    .waitFor({ timeout: 4500 })
    .catch(() => {})
  await page.waitForSelector('#pind3[aria-pressed="true"]')
  await page.locator('#choices').getByText('Tắt nó đi').click()
  await page.waitForSelector('#pind3[aria-pressed="false"]')
  await page.locator('#sections').getByText('Tự động hóa').click()
  await page.waitForSelector('[name=onAbove]')
  await page.locator('#sections').getByText('Thử sự cố').click()
  await page.getByText('Mất ACK', { exact: true }).click()
  await page.waitForTimeout(5800)
  await page.locator('#sections').getByText('Nhật ký').click()
  await page.locator('.record').first().click()
  await page.waitForSelector('#details h2')
  console.log(await page.textContent('#details h2'))
  await page.locator('#sections').getByText('Sơ đồ nhà').click()
  await page.setViewportSize({ width: 390, height: 840 })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  assert.deepEqual(errors, [])
  save('e2e.json', { tabs: 2, points: 94, errors, passed: true })
  console.log('E2E OK')
} finally {
  await context.close()
  await browser.close()
}
