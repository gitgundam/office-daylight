import { chromium } from 'playwright'
import { mkdirSync, statSync } from 'node:fs'
import { strict as assert } from 'node:assert'

mkdirSync('study', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true })
const base = process.env.URL || new URL('../Office.html', import.meta.url).href
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
p.on('console', (m) => {
  if (m.type() === 'error' || m.text().includes('Rebake lighting') || m.text().includes('Lights false'))
    errors.push(m.text())
  console.log(m.text().slice(0, 500))
})
p.on('pageerror', (e) => errors.push(e.message))
const state = () => p.evaluate(() => player.state)
try {
  await p.goto(base)
  await p.waitForFunction(() => window.ready)
  await p.waitForTimeout(620)
  await p.screenshot({ path: 'study/open.jpg', quality: 95 })
  const start = await state()
  assert.equal(
    await p
      .locator('canvas')
      .first()
      .evaluate((el) => getComputedStyle(el).cursor),
    'none'
  )
  await p.mouse.move(500, 350)
  await p.mouse.move(740, 350, { steps: 8 })
  await p.waitForTimeout(220)
  assert.ok((await state()).yaw - start.yaw > 0.35, 'look without clicking')
  await p.keyboard.press('Escape')
  const pausedYaw = (await state()).yaw
  await p.mouse.move(100, 200)
  await p.waitForTimeout(150)
  assert.ok(Math.abs((await state()).yaw - pausedYaw) < 0.01)
  await p.keyboard.press('1')
  await p.keyboard.down('w')
  await p.waitForTimeout(1200)
  await p.keyboard.up('w')
  assert.ok((await state()).x - start.x > 0.8)
  await p.mouse.move(400, 450)
  await p.mouse.click(400, 450)
  await p.waitForFunction(() => !!document.pointerLockElement)
  await p.mouse.move(770, 340, { steps: 18 })

  await p.waitForTimeout(250)
  assert.ok((await state()).yaw - start.yaw > 0.35)
  await p.keyboard.press('h')
  await p.screenshot({ path: 'study/controls.jpg', quality: 93 })
  const download = p.waitForEvent('download', { timeout: 12000 })
  await p.click('#save')
  await (await download).saveAs('study/Office.exr')
  assert.ok(statSync('study/Office.exr').size > 100000)
  await p.click('#window')
  assert.equal((await state()).x, 8.189)
  await p.keyboard.press('1')
  assert.equal((await state()).x, start.x)
  await p.click('#tour')
  await p.waitForTimeout(1200)
  assert.ok((await state()).moving)
  await p.keyboard.press('t')
  const paused = await state()
  assert.ok(!paused.moving && paused.playTime > 0)
  await p.keyboard.press('t')
  await p.waitForTimeout(200)
  assert.ok((await state()).playTime > paused.playTime)
  await p.keyboard.press('5')
  await p.waitForTimeout(400)
  assert.ok(!(await state()).moving)
  await p.screenshot({ path: 'study/jump.jpg', quality: 95 })
  await p.keyboard.down('w')
  await p.waitForTimeout(3400)
  await p.keyboard.up('w')
  const stopped = await state()
  console.log('First row stop', stopped)
  // The front edge is 66 cm from the row axis. A 21.2 cm radius
  // camera can pass the chair but cannot cross that edge.
  assert.ok(
    stopped.x > 2.41 && stopped.x < 9.41 && stopped.z >= 0.66 + 0.212 - 1e-5 && stopped.z < 1.55,
    'desk collision'
  )
  await p.keyboard.press('r')
  assert.equal((await state()).x, start.x)
  await p.goto(base + '?test&hdr')
  await p.waitForFunction(() => window.ready)
  await p.waitForTimeout(500)
  const result = await p.evaluate(() => {
    const gl = app.renderer.getContext(),
      meter = app.post.uniforms
    app.draw()
    const bits = gl.getParameter(gl.RED_BITS)
    if (!meter.floatBuffer.value) return { extended: meter.extended.value, bits }
    const data = new Float32Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.FLOAT, data)
    let max = 0
    for (let i = 0; i < data.length; i += 4) max = Math.max(max, data[i], data[i + 1], data[i + 2])
    return { extended: meter.extended.value, bits, max }
  })
  console.log('Extended display test', result)
  if (result.bits === 16) assert.ok(result.max > 1 && result.max <= 4)
  await p.setViewportSize({ width: 1100, height: 770 })
  await p.evaluate(() => app.draw())
  if (result.bits === 16) assert.ok(await p.evaluate(() => app.post.uniforms.floatBuffer.value))
  await p.screenshot({ path: 'study/extended.jpg', quality: 95 })
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
