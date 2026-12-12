import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
p.on('console', (m) => console.log(m.text().slice(0, 800)))
p.on('pageerror', console.error)
try {
  await p.goto(process.env.URL || 'http://localhost:5173/?test')
  await p.waitForFunction(() => window.ready)
  console.log('ready')
  console.log(
    await p.evaluate(async () => {
      const data = []
      for (let i = 0; i < 100; i++) {
        await new Promise(requestAnimationFrame)
        const now = performance.now()
        window.shot(1.1, -i * 0.03, 26)
        data.push([now, performance.now() - now])
      }
      const avg = (data.at(-1)[0] - data[10][0]) / 89
      return [data[0], avg, 1000 / avg, data.filter((x, i) => i % 20 === 0)]
    })
  )
} finally {
  await b.close()
}
