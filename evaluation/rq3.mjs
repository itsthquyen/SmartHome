// Independent MQTT load generator. Never targets the main Compose database.
import { execFileSync, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createRequire } from 'node:module'
import { writeFileSync, appendFileSync, mkdirSync } from 'node:fs'
const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const mqtt = require('mqtt')
process.env.WEB_PORT = '18082'
process.env.MQTT_PORT = '18885'
const { client, sleep, env, until, save } = await import('../scripts/client.mjs')
const pilot = process.argv.includes('--pilot')
const prefix = pilot ? 'pilot' : 'full'
const sql = (q) =>
  execFileSync(
    'docker',
    [
      'compose',
      '-p',
      'smartnestbench',
      'exec',
      '-T',
      'db',
      'psql',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'smartnest',
      '-Atc',
      q,
    ],
    { encoding: 'utf8' },
  ).trim()
const api = await client()
sql(
  "insert into devices(home,id,room,name,kind,power,level,reading,metric) select 'home-a','load'||i,'Phòng khách','Đo tải '||i,'fan',false,1,'28°C','temperature' from generate_series(1,100) i on conflict do nothing",
)
const m = await mqtt.connectAsync('mqtt://127.0.0.1:18885', {
  clientId: 'load-test',
  username: 'simulator',
  password: env.SIM_PASS,
})
const topic = (i) => 'smartnest/v1/home-a/load' + i + '/'
await m.subscribeAsync('smartnest/v1/home-a/+/cmd', { qos: 1 })
const send = (t, p, qos = 1) => m.publishAsync(t, JSON.stringify(p), { qos })
let seq = 0,
  bootId = crypto.randomUUID()
const applied = new Map()
m.on('message', (t, p) => {
  const { commandId, params } = JSON.parse(p.toString())
  if (applied.has(commandId)) return
  applied.set(commandId, Date.now())
  const msg = { schemaVersion: 1, bootId, seq: ++seq, reported: params, result: 'APPLIED', commandId }
  send(t.slice(0, -3) + 'state', msg)
  send(t.slice(0, -3) + 'ack', msg)
})
const metrics = []
const dir = 'evaluation/results/rq3-' + prefix
mkdirSync(dir, { recursive: true })
const pulse = setInterval(() => send('smartnest/lab/online', true), 4000)
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.ceil(p * a.length) - 1]
const files = (key, name) => dir + '/' + key + '-' + name + '.csv'
try {
  await send('smartnest/lab/online', true)
  for (const n of [10, 50, 100])
    for (let round = 1; round <= (pilot ? 1 : 3); round++) {
      const key = n + 'x' + round,
        warm = pilot ? 5 : 60,
        seconds = pilot ? 15 : 600
      bootId = crypto.randomUUID()
      const ids = Array.from({ length: n }, (_, i) => i + 1)
      await Promise.all(
        ids.map((i) =>
          send(topic(i) + 'state', { bootId, seq: ++seq, reported: { power: false, level: 1 } }),
        ),
      )
      await until(
        async () => (await api('/devices')).filter((d) => d.online && d.id.startsWith('load')).length >= n,
      )
      let sent = 0,
        startSeq = 0,
        last = 0,
        commands = [],
        cpu = []
      const start = Date.now()
      console.log('Start', key, new Date().toISOString())
      writeFileSync(files(key, 'commands'), 'id,issued,acknowledged,status,latencyMs\n')
      for (let second = -warm; second < seconds; second++) {
        await sleep(Math.max(0, start + 1000 * (second + warm) - Date.now()))
        if (second === 0) startSeq = seq
        if (second % 5 === 0) {
          await Promise.all(
            ids.map(async (i) => {
              const idSeq = ++seq
              await send(
                topic(i) + 'telemetry',
                { bootId, seq: idSeq, metric: 'temperature', value: 25 + (i % 8) },
                0,
              )
              if (second >= 0) sent++
            }),
          )
        }
        if (second % 2 === 0) {
          const device = 'load' + (1 + (Math.abs(second / 2) % n))
          const id = await api.command(device, Math.floor(Math.abs(second) / 2 / n) % 2 === 0)
          if (second >= 0) commands.push(id)
        }
        if (second >= 0 && second % 30 === 0)
          cpu.push(
            promisify(execFile)('docker', [
              'stats',
              '--no-stream',
              '--format',
              '{{.CPUPerc}},{{.MemUsage}}',
              'smartnestbench-backend-1',
            ]).then((r) => second + ',' + r.stdout.trim()),
          )
      }
      await sleep(Math.max(0, start + 1000 * (warm + seconds) - Date.now()))
      last = seq
      const saved = Number(
        sql(
          "select count(*) from readings where boot='" +
            bootId +
            "' and seq>" +
            startSeq +
            ' and seq<=' +
            last,
        ),
      )
      const latency = []
      for (const id of commands) {
        const c = await api.wait(id)
        const ms = c.acknowledged ? Date.parse(c.acknowledged) - Date.parse(c.issued) : null
        if (c.status === 'CONFIRMED') latency.push(ms)
        appendFileSync(
          files(key, 'commands'),
          [id, c.issued, c.acknowledged, c.status, ms].join(',') + '\n',
        )
      }
      writeFileSync(
        files(key, 'resources'),
        'second,cpu,memory\n' + (await Promise.all(cpu)).join('\n') + '\n',
      )
      metrics.push({
        n,
        round,
        seconds,
        sent,
        saved,
        commands: commands.length,
        confirmed: latency.length,
        p50: pct(latency, 0.5),
        p95: pct(latency, 0.95),
      })
      save('rq3-' + prefix + '/summary.json', metrics)
      console.log(metrics.at(-1))
    }
} finally {
  clearInterval(pulse)
  await m.endAsync()
}
