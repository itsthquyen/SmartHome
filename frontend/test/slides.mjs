import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.42 })
  await p.goto(pathToFileURL('docs/demo/slides.html').href)
  mkdirSync('work/slides', { recursive: true })
  for (let i = 1; i <= 10; i++) {
    const valid = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          'section.show h1,section.show p,section.show small,section.show img,section.show table',
        ),
      ].every((el) => {
        const r = el.getBoundingClientRect()
        return r.top >= 0 && r.bottom < 685 && r.right < 1280
      }),
    )
    console.log(i, valid)
    await p.screenshot({ path: 'work/slides/' + i + '.png' })
    await p.keyboard.press('ArrowRight')
  }
  assert.equal(await p.locator('section').count(), 10)
  await p.pdf({ path: 'docs/demo/slides.pdf', printBackground: true, preferCSSPageSize: true })
} finally {
  await b.close()
}
