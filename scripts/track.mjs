// Update only the RQ3 section in the local checklist while the full experiment is running.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const file = 'CHECKLIST.md',
  summary = 'evaluation/results/rq3-full/summary.json'
const begin = '<!-- rq3:start -->',
  end = '<!-- rq3:end -->'
let previous = -1
for (let attempt = 0; attempt < 260; attempt++) {
  const data = fs.existsSync(summary) ? JSON.parse(fs.readFileSync(summary, 'utf8')) : []
  if (data.length !== previous) {
    const lines = [begin, '### Theo dõi 9 lượt đo RQ3', '']
    for (const n of [10, 50, 100])
      for (let round = 1; round <= 3; round++) {
        const hit = data.find((r) => r.n === n && r.round === round && r.seconds === 600)
        lines.push(
          '- [' +
            (hit ? 'x' : ' ') +
            '] ' +
            n +
            ' thiết bị · lượt ' +
            round +
            (hit
              ? ' · ' +
                hit.saved +
                '/' +
                hit.sent +
                ' gói · ' +
                hit.confirmed +
                '/' +
                hit.commands +
                ' ACK · p95 ' +
                hit.p95 +
                ' ms'
              : ''),
        )
      }
    const block = lines.join('\n') + '\n' + end
    let text = fs.readFileSync(file, 'utf8')
    if (text.includes(begin) && text.includes(end))
      text = text.slice(0, text.indexOf(begin)) + block + text.slice(text.indexOf(end) + end.length)
    else text = text.replace('## Bằng chứng', block + '\n\n## Bằng chứng')
    if (data.length === 9) text = text.replace('- [ ] RQ3 đủ', '- [x] RQ3 đủ')
    fs.writeFileSync(file, text)
    execFileSync(process.execPath, ['scripts/report.mjs'])
    previous = data.length
  }
  if (previous === 9 || !process.argv.includes('--watch')) break
  await new Promise((resolve) => setTimeout(resolve, 30000))
}
