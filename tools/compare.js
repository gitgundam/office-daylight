import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1024, height: 576 } })
p.on('console', (m) => console.log(m.text().slice(0, 800)))
p.on('pageerror', console.error)
try {
  await p.goto('http://localhost:5173/?test')
  await p.waitForFunction(() => window.ready)
  for (let i of process.argv.slice(2)) {
    const pose = await p.evaluate(async (t) => {
      const { route } = await import('/src/walk.js')
      const v = route(+t / 4)
      window.shot(...v)
      return v
    }, i)
    console.log(i, ...pose.map((x) => x.toFixed(2)))
    await p.screenshot({ path: 'study/t' + i + '.jpg', quality: 96 })
  }
} finally {
  await b.close()
}
