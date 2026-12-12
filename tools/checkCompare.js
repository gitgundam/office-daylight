import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 840 } })
  await page.goto(new URL('../study/Compare.html', import.meta.url).href)
  for (let [i, key] of [1, 6].entries()) {
    await page.locator('nav button').nth(i).click()
    await page.waitForFunction(() =>
      [...document.images].every((im) => im.complete && im.naturalWidth >= 1920)
    )
    assert.ok((await page.locator('a').getAttribute('href')).endsWith('view=' + key))
    const slide = page.locator('#slider')
    await slide.focus()
    await page.keyboard.press('Home')
    assert.equal(await slide.inputValue(), '0')
    await page.keyboard.press('End')
    assert.equal(await slide.inputValue(), '100')
    const box = await slide.boundingBox()
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5)
    assert.ok(Math.abs(Number(await slide.inputValue()) - 50) < 0.5)
    await page.screenshot({ path: 'study/v2/proof' + key + '.jpg', quality: 95 })
  }
  await page.click('a')
  await page.waitForFunction(() => window.ready)
  assert.equal(await page.evaluate(() => player.state.x), 8.189)
  console.log('Loaded matched images, operated split controls, jumped to window view')
} finally {
  await browser.close()
}
