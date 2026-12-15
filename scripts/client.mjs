import fs from 'node:fs'
import assert from 'node:assert/strict'
export const env = process.loadEnvFile('.env') || process.env
export const base = 'http://127.0.0.1:' + env.WEB_PORT
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
export async function until(test, ms = 8500, step = 180) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    const result = await test()
    if (result) return result
    await sleep(step)
  }
  throw Error('Timeout ' + String(test).slice(0, 150))
}
export async function client(user = 'owner', home = 'home-a') {
  let cookie = '',
    csrf = ''
  async function call(path, method = 'GET', body = undefined, status = 200, key = crypto.randomUUID()) {
    const response = await fetch(
      base + '/api/v1' + (path.startsWith('!') ? path.slice(1) : '/homes/' + home + path),
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrf,
          'Idempotency-Key': key,
          Cookie: cookie,
        },
        body: JSON.stringify(body),
      },
    )
    const raw = await response.text()
    assert.equal(response.status, status, method + ' ' + path + ' ' + raw.slice(0, 240))
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0]
    const result = raw ? JSON.parse(raw) : {}
    if (result.csrf) csrf = result.csrf
    return result
  }
  await call('!/csrf')
  if (user) await call('!/auth/login', 'POST', { email: user + '@nest.local', password: env.DEMO_PASSWORD })
  call.command = async (d, power, fault = '', key) =>
    (await call('/devices/' + d + '/commands', 'POST', { power, fault }, 202, key)).commandId
  call.wait = (id) =>
    until(async () => {
      const r = await call('/commands/' + id)
      return !['PENDING', 'SENT'].includes(r.status) && r
    })
  return call
}
export function save(name, content) {
  fs.mkdirSync('evaluation/results', { recursive: true })
  fs.writeFileSync(
    'evaluation/results/' + name,
    typeof content === 'string' ? content : JSON.stringify(content, null, 2) + '\n',
  )
}
