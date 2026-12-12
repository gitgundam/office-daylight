import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2
})
p.on('console', (m) => console.log(m.text().slice(0, 550)))
p.on('pageerror', console.error)
try {
  mkdirSync('study', { recursive: true })
  const client = await p.context().newCDPSession(p)
  await p.goto(process.env.URL || new URL('../Office.html', import.meta.url).href)
  await p.waitForFunction(() => window.ready)
  await p.waitForTimeout(550)
  await p.screenshot({ path: 'study/phone.jpg', quality: 93 })
  const s = await p.evaluate(() => player.state)
  const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [{ id: 1, x: 92, y: 566 }])
  await touch('touchMove', [{ id: 1, x: 92, y: 478 }])
  await p.waitForTimeout(720)
  await touch('touchEnd', [])
  await touch('touchStart', [{ id: 2, x: 252, y: 546 }])
  await touch('touchMove', [{ id: 2, x: 339, y: 565 }])
  await touch('touchEnd', [])
  await p.waitForTimeout(325)
  const end = await p.evaluate(() => player.state)
  console.log({ s, end })
  assert.ok(end.x > s.x + 0.4 && end.yaw > s.yaw + 0.1)
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(400)
  await p.screenshot({ path: 'study/landscape.jpg', quality: 93 })
  await p.tap('#tour')
  await p.waitForTimeout(350)
  assert.ok(await p.evaluate(() => player.state.moving))
} finally {
  await b.close()
}
