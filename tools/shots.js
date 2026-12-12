import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome', headless: true })
const w = +(process.env.WIDTH || 1280)
const p = await b.newPage({ viewport: { width: w, height: Math.round((w * 9) / 16) } })
p.on('console', (m) => console.log(m.text().slice(0, 1600)))
p.on('pageerror', (m) => console.log(m))
const views = {
  hall: [1.04, 0.49, 17, -9],
  across: [1.04, -14.66, 143, -9],
  row: [2.15, -1.83, 90, -13],
  first: [6.86, 3.47, -12, -11],
  hero: [1.12, -4.95, 44, -9],
  glass: [0.73, -20.53, -102, -11],
  corner: [1, -18.46, 14, -10],
  food: [6.98, 4.86, 151, -15],
  start: [6.88, 6.67, 113, -16],
  door: [2.94, 1.83, -83, -9],
  desk: [8.07, -1.98, 23, -27],
  sun: [6.32, -9.15, 73, -16],
  end: [1.36, -20.01, 30, -9]
}
try {
  await p.goto(process.env.URL || 'http://localhost:5173/?test')
  await p.waitForFunction(() => window.ready, null, { timeout: 20000 })
  for (let name of process.argv.slice(2)) {
    await p.evaluate((v) => window.shot(...v), views[name] || name.split(',').map(Number))
    await p.screenshot({ path: 'study/' + name + '.jpg', quality: 95 })
  }
} finally {
  await b.close()
}
