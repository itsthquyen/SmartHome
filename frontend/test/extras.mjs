import { client, env, base, until, save } from '../../scripts/client.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const api = await client(),
  schedule = (seconds) =>
    api('/schedules', 'POST', {
      device: 'd3',
      power: false,
      due: new Date(Date.now() + seconds * 1000).toISOString(),
    })
const job = await schedule(4)
const cancelled = await schedule(60)
await api('/schedules/' + cancelled.id, 'DELETE')
const sent = await until(async () => (await api('/schedules')).find((j) => j.id === job.id && j.command))
assert.equal((await api.wait(sent.command)).status, 'CONFIRMED')
assert.equal((await api('/schedules')).find((j) => j.id === cancelled.id).status, 'CANCELLED')
assert((await api('/devices/d23/hourly')).length)
console.log('Schedules, readings OK')
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } })
  p.setDefaultTimeout(8500)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await p.goto(base)
  await p.fill('[name=password]', env.DEMO_PASSWORD)
  await p.click('form button')
  await p.getByText('Tiện ích', { exact: true }).click()
  await p.waitForSelector('.bars i')
  await p.getByText('Nhà 3D', { exact: true }).click()
  await p.waitForSelector('canvas')
  await p.waitForTimeout(1300)
  await p.locator('canvas').screenshot({ path: 'evaluation/results/3d.png' })
  await p.getByText('Sơ đồ nhà', { exact: true }).first().click()
  await p.waitForSelector('#pind3')
  await p.click('#pind3')
  await p.waitForSelector('#deviceStatus:text-matches("Đã xác nhận")')
  await p.click('#more')
  await p.waitForSelector('#deviceStatus:text-matches("Đã xác nhận")')
  assert.deepEqual(errors, [])
  save('extras.json', { schedule: true, cancel: true, hourly: true, webgl: true, slider: true, errors })
  console.log('WebGL & slider OK')
} finally {
  await b.close()
}
