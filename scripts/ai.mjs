import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const model = 'work/qwen.gguf'
const expected = '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e'
const source =
  'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf'
fs.mkdirSync('work', { recursive: true })
if (!fs.existsSync(model) || fs.statSync(model).size < 1117320736) {
  execFileSync('curl', ['-fL', '--retry', '3', '-C', '-', '-o', model, source], { stdio: 'inherit' })
}
const hash = createHash('sha256')
for await (const chunk of fs.createReadStream(model)) hash.update(chunk)
if (hash.digest('hex') !== expected) throw Error('Model hash mismatch. Verify the download before use.')
const compose = (...args) =>
  execFileSync('docker', ['compose', '--profile', 'ai', ...args], { stdio: 'inherit' })
compose('create', 'inference')
compose('cp', model, 'inference:/models/nest.gguf')
compose('start', 'inference')
let ready = false
for (let i = 0; i < 90 && !ready; i++) {
  try {
    ready = (await fetch('http://127.0.0.1:18084/health')).ok
  } catch {}
  if (!ready) await new Promise((r) => setTimeout(r, 2000))
}
if (!ready) throw Error('Model server not ready. See docker compose logs inference.')
console.log('Local inference ready. SHA256 ' + expected)
