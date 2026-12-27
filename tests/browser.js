import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 720 } })
  page.setDefaultTimeout(180000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const target = process.env.TARGET || 'http://127.0.0.1:5173'
  await page.goto(target, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#loading.hidden', { state: 'attached' })
  const shot = async (name) => {
    if (process.env.CAPTURES) {
      await mkdir(process.env.CAPTURES, { recursive: true })
      await page.screenshot({ path: process.env.CAPTURES + '/' + name + '.jpg', quality: 94 })
    }
    console.log(name)
  }
  await page.waitForTimeout(850)
  assert.equal(await page.textContent('h1'), '오목천교회')
  await shot('church')
  await page.keyboard.press('t')
  await page.waitForSelector('#period:text("저녁")')
  await shot('evening')
  await page.keyboard.press('v')
  await page.waitForSelector('body.walking', { state: 'attached' })
  const radar = () => page.evaluate(() => document.getElementById('radar').toDataURL())
  const before = await radar()
  await page.keyboard.down('w')
  await page.waitForFunction((old) => document.getElementById('radar').toDataURL() !== old, before)
  await page.keyboard.up('w')
  console.log('walk')
  await page.keyboard.press('m')
  await page.locator('#places button').nth(2).click()
  assert.equal(await page.textContent('h1'), '대예배실')
  await page.keyboard.press('t')
  await shot('sanctuary')
  await page.keyboard.press('r')
  await page.waitForSelector('h1:text("교회 로비")')
  await page.keyboard.press('7')
  await page.waitForSelector('h1:text("오목천동")')
  await shot('district')
  assert.deepEqual(errors, [])
  console.log(target, 'OK')
} finally {
  await browser.close()
}
