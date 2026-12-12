import { chromium } from 'playwright'
import { createServer } from 'vite'
import { writeFileSync, appendFileSync, mkdirSync } from 'node:fs'
mkdirSync('study', { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5321, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  page.on('console', (m) => console.log(m.text()))
  page.on('pageerror', (m) => console.log(m))
  await page.route('**/export/*', async (r) => {
    const req = r.request()
    ;(req.url().endsWith('/0') ? writeFileSync : appendFileSync)('study/office.bin', req.postDataBuffer())
    await r.fulfill({ status: 200, body: 'OK' })
  })
  await page.goto(server.resolvedUrls.local[0] + '?bake')
  await page.waitForFunction(() => window.exported)
} finally {
  await browser.close()
  await server.close()
}
