import { chromium } from 'playwright-core'
import { env, base } from '../../scripts/client.mjs'
import fs from 'node:fs'
const b = await chromium.launch({ channel: env.BROWSER || 'chrome', args: ['--enable-unsafe-swiftshader'] })
const c = await b.newContext({
  viewport: { width: 1470, height: 1140 },
  recordVideo: { dir: 'work/record', size: { width: 1470, height: 1140 } },
})
const { csrf } = await (await c.request.get(base + '/api/v1/csrf')).json()
const result = await c.request.post(base + '/api/v1/auth/login', {
  headers: { 'X-CSRF-Token': csrf },
  data: { email: 'owner@nest.local', password: env.DEMO_PASSWORD },
})
if (!result.ok()) throw Error('Unable to sign in')
const p = await c.newPage(),
  video = p.video()
const pause = (ms) => p.waitForTimeout(ms)
const nav = (name) => p.locator('#sections').getByText(name, { exact: true }).click()
async function note(text, ms = 4200) {
  await p.evaluate((t) => {
    let n = document.querySelector('#caption')
    if (!n) {
      n = document.createElement('div')
      n.id = 'caption'
      n.style.cssText =
        'position:fixed;bottom:4px;left:50%;transform:translateX(-50%);background:#113e32;color:white;font:600 24px Segoe UI,sans-serif;padding:12px 25px;border-radius:12px;max-width:90vw;width:max-content;pointer-events:none;z-index:99'
      document.body.append(n)
    }
    n.innerText = t
  }, text)
  await pause(ms)
}
let ok = false
try {
  p.setDefaultTimeout(10000)
  await p.goto(base)
  await p.waitForSelector('#pind3')
  await note('SmartNest AI · Bản chạy Docker với 94 mục trong 10 khu vực')
  await p.hover('#pind2')
  await note('Rê chuột để xem tên. Bấm vào biểu tượng để điều khiển tivi.', 2500)
  await p.click('#pind2')
  await pause(3000)
  await p.click('#hideInfo')
  await nav('Nhà 3D')
  await p.waitForSelector('canvas')
  await note('Mô hình 3D dùng chung trạng thái với sơ đồ nhà.', 2000)
  const r = await p.locator('canvas').boundingBox()
  await p.mouse.move(r.x + 300, r.y + 200)
  await p.mouse.down()
  await p.mouse.move(r.x + 385, r.y + 203, { steps: 28 })
  await p.mouse.up()
  await pause(2100)
  await nav('Sơ đồ nhà')
  await note('Trợ lý dùng bộ luật tiếng Việt. Khi có nhiều đèn, hệ thống hỏi lại.', 2600)
  await p.fill('#chat input', 'Bật đèn')
  await pause(900)
  await p.click('#chat form button')
  for (const text of ['Phòng ngủ', 'Đèn học']) {
    await pause(1900)
    await p.locator('#choices').getByText(text, { exact: true }).click()
  }
  await pause(2500)
  await note('“Tắt nó đi” chỉ tác động tới đèn học vừa chọn.', 1700)
  await p.locator('#choices').getByText('Tắt nó đi').click()
  await p.waitForSelector('#pind3[aria-pressed="false"]')
  await pause(2600)
  await nav('Tự động hóa')
  await note('Chủ nhà có thể chỉnh ngưỡng, số mẫu liên tiếp và thời gian ưu tiên thao tác tay.')
  await p.getByText('Xem 20 lần xét gần nhất').click()
  await pause(2200)
  await nav('Thử sự cố')
  await note('Kiểm tra tình huống đèn đã đổi trạng thái nhưng ACK bị mất.', 2200)
  await p.getByText('Mất ACK', { exact: true }).click()
  await note('Hệ thống chờ 5 giây. Không tự phát lại lệnh.', 6000)
  await nav('Nhật ký')
  await p.locator('.record').first().click()
  await p.waitForSelector('#details h2')
  await note('So sánh PUBACK, sổ giả lập và kết luận “Chưa xác nhận”.', 5000)
  await p.getByText('Giải thích trong chat').click()
  await note('Trợ lý đọc sự kiện của lệnh và nêu giới hạn của bằng chứng.', 4200)
  await nav('Tiện ích')
  await p.evaluate(() => scrollTo(0, 0))
  await note('Lịch một lần và số đo cảm biến được lưu trong PostgreSQL.', 3600)
  await nav('Sơ đồ nhà')
  await note('SmartNest · Chưa đo trên phần cứng ESP32 thật.', 3200)
  ok = true
} finally {
  await c.close()
  if (ok) await video.saveAs('docs/demo/smartnest.webm')
  await b.close()
}
