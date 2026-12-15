import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { base, env, client, save, sleep } from '../../scripts/client.mjs'
const browser = await chromium.launch({ channel: env.BROWSER || 'chrome' })
async function open(name) {
  const p = await browser.newPage()
  p.setDefaultTimeout(9000)
  const frames = []
  p.on('websocket', (ws) => ws.on('framereceived', (ev) => frames.push(JSON.parse(ev.payload))))
  await p.goto(base)
  await p.fill('[name=email]', name + '@nest.local')
  await p.fill('[name=password]', env.DEMO_PASSWORD)
  await p.click('form button')
  await p.getByText('WebSocket', { exact: true }).waitFor()
  await p.waitForSelector('#sections button')
  return { p, frames }
}
try {
  const admin = await client()
  const { p, frames } = await open('viewer')
  const other = await open('other')
  await p.waitForSelector('#pind1')
  await p.click('#pind1')
  assert.equal(await p.isVisible('#mapPower'), false)
  assert.equal(await p.locator('#sections').getByText('Quản lý').count(), 0)
  assert.equal(await other.p.locator('#pind1').count(), 0)
  const result = await admin.wait(await admin.command('d1', true))
  assert.equal(result.status, 'CONFIRMED')
  await sleep(900)
  assert(frames.some((f) => f.home === 'home-a'))
  assert(!other.frames.some((f) => f.home === 'home-a'))
  await admin('/members', 'PATCH', { email: 'viewer@nest.local', role: 'REMOVE' })
  await sleep(500)
  const current = frames.length
  try {
    await admin.wait(await admin.command('d1', false))
    await sleep(600)
    assert.equal(frames.length, current)
    const own = await p.request.get(base + '/api/v1/homes/home-a/devices')
    assert.equal(own.status(), 404)
  } finally {
    await admin('/members', 'PATCH', { email: 'viewer@nest.local', role: 'VIEWER' })
  }
  save('permissions.json', { crossHomeSocketLeak: false, revocation: true, viewerWrite: false })
  console.log('Roles OK')
} finally {
  await browser.close()
}
