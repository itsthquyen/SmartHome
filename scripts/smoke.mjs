import { client, base } from './client.mjs'
const api = await client()
console.log('Devices', (await api('/devices')).length)
const result = await api.wait(await api.command('d2', true))
console.log(
  result.status,
  result.events.map((e) => e.kind),
)
const open = await fetch(base + '/api/openapi')
console.log('OpenAPI', open.status)
if (open.ok) {
  const fs = await import('node:fs')
  fs.mkdirSync('contracts', { recursive: true })
  fs.writeFileSync('contracts/openapi.json', JSON.stringify(await open.json(), null, 2))
}
