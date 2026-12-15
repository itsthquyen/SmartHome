import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const mqtt = require('mqtt')
process.env.WEB_PORT = '18083'
process.env.MQTT_PORT = '18886'
const { client, env, sleep, until, save, base } = await import('./client.mjs')
const docker = (...args) =>
  execFileSync('docker', ['compose', '-p', 'smartnestqa', ...args], { encoding: 'utf8' }).trim()
const sql = (q) => docker('exec', '-T', 'db', 'psql', '-U', 'smartnest', '-Atc', q)
const results = {}
function pass(k) {
  console.log(k, 'PASS')
  results[k] = 'PASS'
  save('mqtt-tests.json', results)
}
let api = await client(),
  seq = 0,
  power = false,
  replies = true,
  log = []
const bootId = crypto.randomUUID()
const m = await mqtt.connectAsync('mqtt://127.0.0.1:18886', {
  username: 'simulator',
  password: env.SIM_PASS,
})
const send = (t, p) => m.publishAsync(t, JSON.stringify(p), { qos: 1 })
const root = 'smartnest/v1/home-a/'
const state = () => send(root + 'd5/state', { bootId, seq: ++seq, reported: { power, level: 2 } })
const pulse = setInterval(() => {
  if (m.connected) send('smartnest/lab/online', true)
}, 3000)
async function online() {
  await send('smartnest/lab/online', true)
  await state()
  await until(async () => (await api('/devices')).find((d) => d.id === 'd5' && d.online), 10000)
}
await m.subscribeAsync(root + 'd5/cmd', { qos: 1 })
m.on('message', async (t, p) => {
  const { commandId, params } = JSON.parse(p.toString())
  log.push(commandId)
  if (!replies) return
  power = params.power
  await state()
  await send(root + 'd5/ack', {
    bootId,
    seq: ++seq,
    schemaVersion: 1,
    result: 'APPLIED',
    reported: params,
    commandId,
  })
})
const sensor = (value, n = ++seq) =>
  send(root + 'd23/telemetry', { metric: 'temperature', bootId, seq: n, value })
const path = '/automation/rules/fan-bedroom'
const rule = async () => (await api('/automation')).rules.find((r) => r.id === 'fan-bedroom')
const patch = async (data) => api(path, 'PATCH', { version: (await rule()).version, ...data })
const global = (enabled) => api('/automation', 'PATCH', { enabled })
const runs = () => api(path + '/runs')
async function sample(v) {
  await sensor(v)
  const num = seq
  const r = await until(async () => (await runs()).find((r) => r.seq === num), 3000, 40)
  if (r.command && replies) assert.equal((await api.wait(r.command)).status, 'CONFIRMED')
  return r.reason
}
const many = async (n, v, expected) => {
  for (let i = 0; i < n; i++) {
    const r = await sample(v)
    if (expected) assert.equal(r, expected)
  }
}
async function restart() {
  docker('restart', 'backend')
  await until(
    async () => {
      try {
        return (await fetch(base + '/actuator/health')).ok
      } catch {
        return false
      }
    },
    60000,
    900,
  )
  api = await client()
  await online()
}
try {
  await online()
  await api('/devices/d5', 'PATCH', { enabled: true })
  await patch({ enabled: true, manualPauseMin: 15, onAbove: 32, offBelow: 27, samples: 3, fanLevel: 2 })
  sql("update rules set paused_until=null where id='fan-bedroom'")
  await global(false)
  await sample(28)
  const first = seq
  await sensor(32, first)
  await sensor(42, first - 1)
  await sensor(300)
  await sleep(350)
  const last = (await api('/devices/d23/readings'))[0]
  assert.equal(last.seq, first)
  assert.equal(last.value, 28)
  pass('T04')
  await global(true)
  const actions = []
  for (const v of [31, 33, 33, 33, 34, 30, 26, 26, 26]) actions.push(await sample(v))
  assert.deepEqual(actions, [
    'IN_RANGE',
    'COUNTING',
    'COUNTING',
    'HOT',
    'ALREADY_IN_STATE',
    'IN_RANGE',
    'COUNTING',
    'COUNTING',
    'COLD',
  ])
  assert.equal(log.length, 2)
  assert.equal(power, false)
  pass('T17.1')
  await many(3, 35)
  assert(power)
  await many(20, 35, 'ALREADY_IN_STATE')
  assert.equal(log.length, 3)
  pass('T17.2')
  await many(3, 24)
  assert(!power)
  await global(false)
  await many(5, 35, 'HOME_OFF')
  await global(true)
  await many(2, 35, 'COUNTING')
  assert.equal(await sample(35), 'HOT')
  pass('T17.3')
  await patch({ enabled: false })
  await many(5, 25, 'RULE_OFF')
  assert(power)
  await patch({ enabled: true })
  await many(3, 25)
  assert(!power)
  pass('T17.4')
  await many(3, 35)
  await api.wait(await api.command('d5', false))
  assert.equal(await sample(35), 'PAUSED')
  sql("update rules set paused_until=paused_until-interval '14 minutes'")
  assert.equal(await sample(35), 'PAUSED')
  sql("update rules set paused_until=paused_until-interval '2 minutes'")
  await many(2, 35, 'COUNTING')
  assert.equal(await sample(35), 'HOT')
  pass('T17.6')
  await many(2, 25)
  await until(async () => (await rule()).status === 'STALE_DATA', 23000, 750)
  await many(2, 25, 'COUNTING')
  assert.equal(await sample(25), 'COLD')
  pass('T17.7')
  await many(2, 35, 'COUNTING')
  await restart()
  assert((await rule()).enabled)
  await many(2, 35, 'COUNTING')
  assert.equal(await sample(35), 'HOT')
  await api('/devices/d5', 'PATCH', { enabled: false })
  assert.equal(await sample(35), 'DEVICE_UNAVAILABLE')
  await api('/devices/d5', 'PATCH', { enabled: true })
  await many(3, 23)
  assert(!power)
  pass('T17.10')
  replies = false
  for (let i = 1; i <= 3; i++) {
    await many(2, 35, 'COUNTING')
    assert.equal(await sample(35), 'HOT')
    await until(async () => (await rule()).failures === i, 8000)
    assert.equal(await sample(35), i === 3 ? 'ERROR' : 'COOLDOWN')
    sql("update rules set cooldown=cooldown-interval '61 seconds'")
  }
  pass('T17.9')
  const owner = 'owner@nest.local'
  const member = await client('member')
  await member('/automation', 'PATCH', { enabled: true }, 403)
  await (
    await client('viewer')
  )('/automation', 'PATCH', { enabled: true }, 403)
  await (
    await client('other', 'home-b')
  )('!/homes/home-a/automation', 'GET', undefined, 404)
  await api('/members', 'PATCH', { email: 'member@nest.local', role: 'OWNER' })
  try {
    await member('/members', 'PATCH', { email: owner, role: 'MEMBER' })
    assert.equal(await sample(35), 'OWNER_REVOKED')
    assert.equal((await rule()).enabled, false)
  } finally {
    await member('/members', 'PATCH', { email: owner, role: 'OWNER' })
    await api('/members', 'PATCH', { email: 'member@nest.local', role: 'MEMBER' })
  }
  pass('T17.8')
  await global(false)
  const before = await api.command('d5', true)
  await until(() => log.includes(before))
  const n = log.length
  docker('stop', 'broker')
  await sleep(5300)
  docker('start', 'broker')
  await until(() => m.connected)
  await restart()
  assert.equal((await api.wait(before)).status, 'TIMED_OUT')
  await sleep(600)
  assert.equal(log.length, n)
  pass('T10')
} finally {
  clearInterval(pulse)
  await m.endAsync(true)
}
