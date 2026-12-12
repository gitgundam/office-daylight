import { aisleView, windowView } from '../src/photoViews.js'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const width = +(process.env.WIDTH || 1440)
const chrome = await chromium.launch({ channel: 'chrome' })
const p = await chrome.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
const dir = 'study/v2'
mkdirSync(dir, { recursive: true })
let errors = []
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
  if (errors.length < 3) console.log(m.text().slice(0, 1900))
})
p.on('pageerror', (e) => {
  console.log(e)
  errors.push(e.message)
})
const views = {
  wide: aisleView,
  detail: windowView,
  toward: [5.71, -1.84, 90, -17, 1.46, 0, 61],
  chair: [6.12, -1.75, 115, -23, 1.46, 0, 61],
  aisle: [2.64, -9.17, 86, -13],
  cook: [7.37, 8.17, -14, -12],
  entry: [7.43, 4.07, -5, -14],
  hall: [1.05, 0.46, 16, -12],
  stone: [6.7, -1.93, 89, -46],
  paper: [8.53, -2.59, 17, -44, 1.3, 0, 48],
  shade: [9.69, -1.7, 88, -7, 1.51, 0, 62],
  bag: [9.5, -2.45, 60, -53, 1.225],
  mesh: [6.12, -1.94, 56, -24, 1.19, 0, 54],
  back: [1.1, -15.78, 128, -10],
  glass: [0.82, -20.36, -65, -14],
  end: [1.2, -19, 20, -12]
}
try {
  await p.goto(process.env.URL || 'http://localhost:5173/?test')
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 })
  for (const name of process.argv.slice(2)) {
    const pose = views[name] ?? name.split(',').map(Number)
    await p.evaluate((pose) => window.shot(...pose), pose)
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 97 })
  }
  if (errors.length) throw Error('Rendering errors ' + errors.length)
} finally {
  await chrome.close()
}
