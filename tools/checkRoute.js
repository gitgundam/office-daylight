import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { aisleView, windowView } from '../src/photoViews.js'
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage()
try {
  await p.goto('http://localhost:5173/?test')
  await p.waitForFunction(() => window.ready)
  const results = await p.evaluate(async () => {
    const { route, duration, resolve, spots } = await import('/src/walk.js')
    const test = ([x, z]) => {
      const v = { x, z }
      resolve(v)
      return Math.hypot(x - v.x, z - v.z)
    }
    const routeErrors = []
    for (let t = 0; t <= duration; t += 0.01) {
      const offset = test(route(t))
      if (offset > 0.001) routeErrors.push({ t, offset })
    }
    return { routeErrors, spotErrors: spots.map(test), a: route(51.4), b: route(duration) }
  })
  assert.deepEqual(results.routeErrors, [])
  assert.ok(results.spotErrors.every((v) => v < 0.001))
  for (let [a, pose] of [
    [results.a, aisleView],
    [results.b, windowView]
  ]) {
    assert.ok(a.every((value, i) => Math.abs(value + (i === 2 ? 360 : 0) - pose[i]) < 0.001))
  }
  console.log('All route samples and nine camera positions clear collision geometry')
} finally {
  await browser.close()
}
