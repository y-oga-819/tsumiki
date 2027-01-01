import { expect, type Page, test } from '@playwright/test'

const open = async (page: Page, hash = '') => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.goto(`file://${process.cwd()}/trial/index.html${hash}`)
}
const row = (page: Page, text: string) => page.locator('#mock .row', { hasText: text })
const shot = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: `trial/shots/${name}.jpg`, type: 'jpeg', quality: 60, scale: 'css', fullPage })

// 行の上で、指の代わりにマウスを押したまま動かす
const drag = async (page: Page, text: string, from: number, dx: number, dy = 0) => {
  const box = await row(page, text).boundingBox()
  if (box === null) throw new Error('行がない')
  const y = box.y + box.height / 2
  await page.mouse.move(from, y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) await page.mouse.move(from + (dx * i) / 12, y + (dy * i) / 12)
  await page.mouse.up()
  await page.waitForTimeout(450)
}
const shift = (page: Page, text: string) =>
  row(page, text)
    .locator('.front')
    .evaluate((e) => Math.round(new DOMMatrix(getComputedStyle(e).transform).e))

for (const hash of ['', '#a', '#b', '#c'])
  for (const width of [420, 360])
    test(`横にはみ出さず、字は12px以上、押す所は44px以上 ${hash || 'くらべる'} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 760 })
      await open(page, hash)
      const bad = await page.evaluate(() => {
        const seen = (e: Element) => (e as HTMLElement).offsetParent !== null || getComputedStyle(e).position === 'fixed'
        const all = [...document.querySelectorAll('body *')].filter((e) => seen(e) && !e.closest('.under,svg,script'))
        return {
          wide: document.documentElement.scrollWidth - innerWidth,
          small: all.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className),
          tiny: all
            .filter((e) => e.matches('button'))
            .filter((e) => e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5)
            .map((e) => e.textContent),
          cut: all
            .filter((e) => e.matches('.tab,.dest,.panel button,.demo,.place') && e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.textContent),
        }
      })
      expect(bad).toEqual({ wide: 0, small: [], tiny: [], cut: [] })
    })

test('3案とも、全部のメニューを押しても止まらない', async ({ page }) => {
  for (const plan of ['a', 'b']) {
    await open(page, '#' + plan)
    await page.reload()
    for (let i = 0; i < (await page.locator('.tab').count()); i++) {
      await page.locator('.tab').nth(i).tap()
      await expect(page.locator('.tab').nth(i)).toHaveAttribute('aria-current', 'page')
      for (let j = 0; j < (await page.locator('#mock .choices button').count()); j++) {
        await page.locator('#mock .choices button').nth(j).tap()
        await expect(page.locator('#mock .row').first()).toBeVisible()
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    await page.locator('#mock .list button').nth(i).tap()
    await expect(page.locator('#mock .row').first()).toBeVisible()
    await page.locator('[data-up]').tap()
  }
  await open(page, '#c')
  await page.reload()
  for (let i = 0; i < 12; i++) {
    await page.locator('.place').tap()
    await page.locator('.panel button').nth(i).tap()
    await expect(page.locator('#mock .row').first()).toBeVisible()
  }
})

test('ほかのメニューへ行って戻っても、前の絞り込みのまま', async ({ page }) => {
  await open(page, '#a')
  await page.locator('.tab').nth(1).tap()
  await page.getByRole('button', { name: 'Xで紹介' }).tap()
  await page.locator('.tab').nth(3).tap()
  await page.locator('.tab').nth(1).tap()
  await expect(page.getByRole('button', { name: 'Xで紹介' })).toHaveAttribute('aria-pressed', 'true')
})

test('右へ振り切ると終わり、「元に戻す」で戻る', async ({ page }) => {
  await open(page, '#a')
  await page.locator('.tab').nth(3).tap()
  await drag(page, 'インク', 120, 250)
  await expect(row(page, 'インク')).toHaveCount(0)
  await page.getByRole('button', { name: '元に戻す' }).tap()
  await expect(row(page, 'インク')).toHaveCount(1)
})

test('1: 左は振り切っても消えず、ボタンで消える。2: 振り切りで消える', async ({ page }) => {
  await open(page, '#a')
  await page.locator('.tab').nth(3).tap()
  await drag(page, 'インク', 380, -340)
  await expect(row(page, 'インク')).toHaveCount(1)
  expect(await shift(page, 'インク')).toBe(-92)
  await shot(page, '5-flick')
  await row(page, 'インク').locator('[data-act=l]').tap()
  await expect(row(page, 'インク')).toHaveCount(0)
  await page.locator('.demo .f').tap()
  await drag(page, '写真を', 380, -300)
  await expect(row(page, '写真を')).toHaveCount(0)
})

test('画面の端から始めた動きと、縦の動きでは、行が動かない', async ({ page }) => {
  await open(page, '#a')
  await page.locator('.tab').nth(3).tap()
  await drag(page, 'インク', 18, 300)
  await drag(page, 'インク', 400, -300)
  await drag(page, 'インク', 200, 25, 120)
  await expect(row(page, 'インク')).toHaveCount(1)
  expect(await shift(page, 'インク')).toBe(0)
})

test('横に動かして離しても、記事は開かない。押せば開く', async ({ page }) => {
  await open(page, '#a')
  await drag(page, '小さなアプリ', 200, 40)
  await expect(page.locator('#toast')).toBeHidden()
  expect(await shift(page, '小さなアプリ')).toBe(0)
  await page.evaluate(() => {
    for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'mousedown', 'click'])
      addEventListener(k, (e) => console.log(k, (e.target as Element).className), true)
  })
  page.on('console', (m) => console.log('EV', m.text()))
  await row(page, '小さなアプリ').tap()
  await expect(page.locator('#toast')).toContainText('見本なので')
})

test('見本から、ブラウザの「戻る」でくらべるページへ戻る', async ({ page }) => {
  await open(page)
  await page.locator('#go').tap()
  await expect(page.locator('#mock')).toBeVisible()
  await page.goBack()
  await expect(page.locator('#compare')).toBeVisible()
})

test('写真', async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 760 })
  await open(page)
  await page.waitForTimeout(300)
  await shot(page, '0-compare', true)
  await page.locator('[data-plan=now]').tap()
  await page.waitForTimeout(700)
  await page.locator('#fig').screenshot({ path: 'trial/shots/1-now.jpg', type: 'jpeg', quality: 60, scale: 'css' })
  for (const [n, k] of [['2', 'a'], ['3', 'b'], ['4', 'c']]) {
    await open(page, '#' + k)
    await page.reload()
    if (k === 'c') await page.locator('.place').tap()
    await page.waitForTimeout(300)
    await shot(page, `${n}-${k}`)
  }
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page, '#a')
  await page.reload()
  await page.locator('.tab').nth(3).tap()
  await shot(page, '6-dark')
})

test('指でなぞる: 縦はページが動き、横は行だけが動く @touch', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', '指の動きを作れるのはChromiumだけ')
  await open(page, '#a')
  const cdp = await page.context().newCDPSession(page)
  const swipe = async (x: number, y: number, dx: number, dy: number) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 15; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + (dx * i) / 15, y: y + (dy * i) / 15 }],
      })
      await page.waitForTimeout(16)
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(500)
  }
  const center = async (text: string) => {
    const box = await row(page, text).boundingBox()
    if (box === null) throw new Error('行がない')
    return box.y + box.height / 2
  }
  // 横
  const y = await center('小さなアプリ')
  await swipe(150, y, 60, 6)
  expect(await shift(page, '小さなアプリ')).toBe(92)
  expect(await page.evaluate(() => scrollY)).toBe(0)
  // 縦に動かすと、開いていた行は閉じる
  await swipe(200, 500, 20, -250)
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100)
  expect(await shift(page, '小さなアプリ')).toBe(0)
  await expect(page.locator('#toast')).toBeHidden()
  // 書影の棚は、棚だけが動く
  await page.evaluate(() => scrollTo(0, 0))
  const shelf = await page.locator('.shelf').boundingBox()
  await swipe(300, (shelf?.y ?? 0) + 40, -150, 0)
  expect(await page.locator('.shelf').evaluate((e) => e.scrollLeft)).toBeGreaterThan(30)
})

test('開いた行は、もう一度押すと閉じる', async ({ page }) => {
  await open(page, '#a')
  await page.locator('.tab').nth(3).tap()
  await drag(page, 'インク', 120, 60)
  expect(await shift(page, 'インク')).toBe(92)
  await row(page, 'インク').locator('h3').tap()
  await page.waitForTimeout(300)
  expect(await shift(page, 'インク')).toBe(0)
  await expect(row(page, 'インク')).toHaveCount(1)
})
