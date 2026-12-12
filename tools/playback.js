import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({ channel: 'chrome' })
const url = process.env.URL || new URL('../Office.html', import.meta.url).href
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
p.on('request', (r) => {
  if (r.url().startsWith('http') && !process.env.URL) errors.push(r.url())
})
try {
  mkdirSync('study/playback', { recursive: true })
  await p.goto(url)
  await p.waitForFunction(() => window.ready)
  await p.waitForTimeout(520)
  await p.evaluate(() => {
    const stats = (window.stats = { frames: 0, longest: 0, maxSpeed: 0 })
    let t = 0,
      last = null
    function count(time) {
      const state = player.state
      if (state.moving && last) {
        const elapsed = (time - t) * 0.001
        stats.frames++
        stats.maxSpeed = Math.max(
          stats.maxSpeed,
          Math.hypot(last.x - state.x, last.z - state.z) / Math.max(elapsed, 0.001)
        )
        stats.longest = Math.max(stats.longest, time - t)
      }
      last = state.moving ? state : null
      t = time
      requestAnimationFrame(count)
    }
    requestAnimationFrame(count)
  })
  await p.keyboard.press('t')
  for (let t = 0; t <= 56; t += 2) {
    await p.waitForFunction((t) => player.state.playTime >= t, t, { timeout: 15000 })
    await p.screenshot({ path: 'study/playback/' + t + '.jpg', quality: 89 })
  }
  await p.waitForFunction(() => !player.state.moving)
  const stats = await p.evaluate(() => ({ ...stats, ...player.state }))
  console.log('End of guided walk', stats)
  assert.equal(stats.playTime, 56.6)
  assert.ok(Math.abs(stats.x - 8.189) < 0.02 && Math.abs(stats.z + 2.7488) < 0.02)
  assert.ok(stats.maxSpeed < 3.8)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
