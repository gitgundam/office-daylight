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
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 })
  const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  for (const portrait of [true, false]) {
    if (!portrait) await p.setViewportSize({ width: 844, height: 390 })
    await p.waitForTimeout(550)
    const name = portrait ? 'phone' : 'landscape'
    const canvas = await p
      .locator('canvas')
      .first()
      .evaluate((c) => [c.width, c.height, c.getBoundingClientRect().toJSON()])
    const zone = await p.locator('#stick').boundingBox()
    const menu = await p.locator('#tour').boundingBox()
    console.log(name, canvas, zone, menu)
    await p.screenshot({ path: 'study/' + name + '.jpg', quality: 93 })
    assert.ok(canvas[0] > canvas[1])
    assert.ok(menu.x >= 0 && menu.x + menu.width <= canvas[2].width)
    assert.ok(await p.locator('#stick .front').isVisible())
    const s = await p.evaluate(() => player.state)
    const pad = { id: 1, x: zone.x + zone.width / 2, y: zone.y + zone.height / 2 }
    const held = { id: 1, x: pad.x + (portrait ? 50 : 0), y: pad.y - (portrait ? 0 : 50) }
    const eye = { id: 2, x: portrait ? 180 : 510, y: portrait ? 510 : 185 }
    await touch('touchStart', [pad])
    await touch('touchMove', [held])
    await p.waitForTimeout(440)
    await touch('touchStart', [held, eye])
    await touch('touchMove', [
      held,
      { id: 2, x: eye.x + (portrait ? 0 : 64), y: eye.y + (portrait ? 64 : 0) }
    ])
    await p.waitForTimeout(230)
    await touch('touchEnd', [])
    await p.waitForTimeout(280)
    const end = await p.evaluate(() => player.state)
    console.log({ s, end })
    assert.ok(end.x > s.x + 0.29 && end.yaw > s.yaw + 0.1)
    await p.keyboard.press('1')
    await p.tap('#tour')
    await p.waitForTimeout(350)
    assert.ok(await p.evaluate(() => player.state.moving))
    await p.keyboard.press('1')
  }
} finally {
  await b.close()
}
