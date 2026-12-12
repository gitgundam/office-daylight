import { aisleView, windowView } from '../src/photoViews.js'
import { chromium } from 'playwright'
import { mkdirSync, copyFileSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'chrome' })
const base = new URL('../Office.html', import.meta.url).href
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
const views = {
  Aisle: aisleView,
  'Mesh chair': [6.12, -1.75, 56, -24, 1.19, 0, 54],
  Desktop: [8.53, -2.59, 17, -44, 1.3, 0, 48],
  Pantry: [7.37, 8.17, -14, -12],
  Daylight: [4.66, -12.8, 69, -13],
  Hall: [1.1, -0.41, 15, -11],
  'Window desk': windowView
}
mkdirSync('renders', { recursive: true })
try {
  await page.goto(base + '?test')
  await page.waitForFunction(() => window.ready)
  for (const [name, pose] of Object.entries(views)) {
    await page.evaluate((pose) => window.shot(...pose), pose)
    await page.screenshot({ path: 'renders/' + name + '.jpg', quality: 98 })
  }
  await page.goto(base)
  await page.waitForFunction(() => window.ready)
  for (const [key, name] of [
    ['1', 'Aisle'],
    ['6', 'Window desk']
  ]) {
    await page.keyboard.press(key)
    await page.waitForTimeout(350)
    await page.waitForFunction(() => !document.querySelector('#save').disabled)
    const download = page.waitForEvent('download')
    await page.keyboard.press('e')
    await (await download).saveAs('renders/' + name + '.exr')
  }
  mkdirSync('study', { recursive: true })
  copyFileSync('tools/compare.html', 'study/Compare.html')
} finally {
  await browser.close()
}
