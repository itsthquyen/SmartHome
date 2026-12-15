import { randomBytes } from 'node:crypto'
import { writeFileSync, existsSync } from 'node:fs'
if (existsSync('.env')) {
  console.log('Giữ nguyên .env')
  process.exit(0)
}
const keys = ['DB_PASSWORD', 'API_PASS', 'SIM_PASS', 'BOARD_PASS', 'DEMO_PASSWORD']
const content = keys.map((k) => k + '=' + randomBytes(18).toString('base64url')).join('\n')
writeFileSync('.env', content + '\nWEB_PORT=18080\nDEMO_MODE=true\n', { flag: 'wx', mode: 0o600 })
console.log('Đã tạo .env. Tìm DEMO_PASSWORD để đăng nhập.')
