import { client, save, sleep } from '../scripts/client.mjs'
import assert from 'node:assert/strict'
const api = await client()
const devices = (await api('/devices')).filter(
  (d) => d.enabled && d.online && !d.physical && d.kind !== 'read' && d.kind !== 'fan',
)
assert(devices.length >= 20)
const rows = []
const groups = ['NORMAL', 'DROP_CMD', 'REJECT', 'DROP_ACK', 'LATE']
for (const group of groups) {
  const sample = (await api('/devices')).filter((d) => devices.some((x) => x.id === d.id)).slice(0, 20)
  const ids = []
  for (const d of sample) ids.push(await api.command(d.id, !d.power, group === 'NORMAL' ? '' : group))
  await sleep(group === 'LATE' ? 6800 : group === 'NORMAL' || group === 'REJECT' ? 1000 : 5700)
  for (const id of ids) {
    const r = await api.wait(id)
    const event = (k) => r.events.find((e) => e.kind === k)
    const truth = JSON.parse(event('SIMULATOR')?.details || '{}')
    const broker = event('PUBACK')?.at
    const applied = truth.applied ? truth.at : null
    const ack = event('CONFIRMED')?.at || event('FAILED')?.at || event('LATE_ACK')?.at
    const diff = (a, b) => (a && b ? Date.parse(a) - Date.parse(b) : null)
    const score = (t) =>
      !t
        ? 'NO_SUCCESS'
        : !applied
          ? 'FALSE'
          : diff(applied, t) === 0
            ? 'TIE'
            : diff(applied, t) > 0
              ? 'FALSE'
              : 'TRUE'
    rows.push({
      group,
      id,
      status: r.status,
      issued: r.issued,
      broker,
      applied,
      ack,
      A: score(broker),
      B: score(r.status === 'CONFIRMED' ? ack : null),
      additionalMs: group === 'NORMAL' ? diff(ack, broker) : null,
    })
  }
  console.log(
    group,
    rows
      .filter((x) => x.group === group)
      .map((x) => x.status)
      .reduce((a, k) => ({ ...a, [k]: (a[k] || 0) + 1 }), {}),
  )
  save('rq2.json', rows)
}
const stat = (k) =>
  Object.fromEntries(
    ['TRUE', 'FALSE', 'TIE', 'NO_SUCCESS'].map((v) => [v, rows.filter((r) => r[k] === v).length]),
  )
save(
  'rq2.csv',
  [Object.keys(rows[0]).join(','), ...rows.map((row) => Object.values(row).join(','))].join('\n'),
)
const stats = { A: stat('A'), B: stat('B'), unknown: rows.filter((r) => r.status === 'TIMED_OUT').length }
save('rq2-summary.json', stats)
console.log(stats)
assert.equal(rows.length, 100)
assert.equal(stats.B.FALSE, 0)
assert.equal(stats.unknown, 60)
