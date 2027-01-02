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

for (const hash of ['', '#home', '#later', '#journal', '#tasks', '#books', '#i0', '#i13'])
  for (const width of [420, 360])
    test(`はみ出さず、字は12px以上、押す所は44px以上 ${hash || '説明'} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 760 })
      await open(page, hash)
      const bad = await page.evaluate(() => {
        const seen = (e: Element) => (e as HTMLElement).offsetParent !== null || getComputedStyle(e).position === 'fixed'
        const all = [...document.querySelectorAll('body *')].filter((e) => seen(e) && !e.closest('.under,svg,script'))
        return {
          wide: document.documentElement.scrollWidth - innerWidth,
          small: all.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className),
          tiny: all
            .filter((e) => e.matches('button:not(.card)'))
            .filter((e) => e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5)
            .map((e) => e.textContent),
          cut: all
            .filter((e) => e.matches('.tab,.demo,.nums button,.door,.flow li,.details') && e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.textContent),
        }
      })
      expect(bad).toEqual({ wide: 0, small: [], tiny: [], cut: [] })
    })

test('「試す」と下のメニューと、ホームの入り口が全部開く', async ({ page }) => {
  await open(page)
  const tries = await page.locator('.ucfoot [data-go]').count()
  for (let i = 0; i < tries; i++) {
    await page.locator('.ucfoot [data-go]').nth(i).tap()
    await expect(page.locator('#mock .row').first()).toBeVisible()
    await page.goBack()
    await expect(page.locator('#doc')).toBeVisible()
  }
  await open(page, '#home')
  await page.reload()
  for (const tab of ['あとで読む', '日記', 'タスク', 'ホーム']) {
    await page.locator('.tab', { hasText: tab }).tap()
    await expect(page.locator('.tab', { hasText: tab })).toHaveAttribute('aria-current', 'page')
  }
  const doors = await page.locator('#mock [data-to]').count()
  for (let i = 0; i < doors; i++) {
    await page.locator('#mock [data-to]').nth(i).tap()
    await expect(page.locator('#mock .row, #mock .page').first()).toBeVisible()
    await expect(page.locator('.bar')).toBeVisible()
    await page.goBack()
    await expect(page.locator('.nums')).toBeVisible()
  }
})

test('読んでいる本が0冊のとき、選んで「読み始める」を押すとホームに出る', async ({ page }) => {
  await open(page, '#home')
  await page.locator('[data-books]').tap()
  await expect(page.locator('.pickbook')).toBeVisible()
  await shot(page, '5-zero')
  await page.locator('.shelf button').nth(1).tap()
  await page.getByRole('button', { name: '読み始める' }).tap()
  await page.locator('.tab', { hasText: 'ホーム' }).tap()
  await expect(page.locator('.pickbook')).toHaveCount(0)
  await expect(page.locator('.shelf button')).toHaveCount(1)
})

test('右へ振り切ると終わり、ホームの数字も増え、「元に戻す」で戻る', async ({ page }) => {
  await open(page, '#tasks')
  await drag(page, 'インク', 120, 250)
  await expect(row(page, 'インク')).toHaveCount(0)
  await page.locator('.tab', { hasText: 'ホーム' }).tap()
  await expect(page.locator('.nums')).toContainText('終わったタスク1昨日1今日')
  await page.locator('.tab', { hasText: 'タスク' }).tap()
  await drag(page, '写真を', 120, 250)
  await page.getByRole('button', { name: '元に戻す' }).tap()
  await expect(row(page, '写真を')).toHaveCount(1)
})

test('左は振り切っても消えず、ボタンで消える', async ({ page }) => {
  await open(page, '#tasks')
  await drag(page, 'インク', 380, -340)
  expect(await shift(page, 'インク')).toBe(-92)
  await row(page, 'インク').locator('[data-act=l]').tap()
  await expect(row(page, 'インク')).toHaveCount(0)
})

test('画面の端から始めた動きと、縦の動きでは、行が動かない', async ({ page }) => {
  await open(page, '#tasks')
  await drag(page, 'インク', 18, 300)
  await drag(page, 'インク', 400, -300)
  await drag(page, 'インク', 200, 25, 120)
  await expect(row(page, 'インク')).toHaveCount(1)
  expect(await shift(page, 'インク')).toBe(0)
})

test('横に動かして離しても、記事は開かない。押せば開く', async ({ page }) => {
  await open(page, '#later')
  await drag(page, '小さなアプリ', 200, 40)
  await expect(page.locator('.page')).toHaveCount(0)
  await row(page, '小さなアプリ').tap()
  await expect(page.locator('.page')).toContainText('読む前のガイド')
})

test('写真', async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 760 })
  await open(page)
  await page.waitForTimeout(200)
  await shot(page, '0-doc', true)
  await open(page, '#home')
  await page.reload()
  await shot(page, '1-home')
  await shot(page, '2-home-all', true)
  await open(page, '#i13')
  await page.reload()
  await shot(page, '3-book')
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page, '#home')
  await page.reload()
  await page.evaluate(() => scrollTo(0, 700))
  await shot(page, '4-dark')
})

test('指でなぞる: 縦はページが動き、横は行だけが動く @touch', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', '指の動きを作れるのはChromiumだけ')
  await open(page, '#later')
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
  await open(page, '#home')
  await page.reload()
  await page.locator('[data-books]').tap()
  await page.evaluate(() => document.querySelector('.shelf')?.append(...[...document.querySelectorAll('.shelf button')].map((e) => e.cloneNode(true))))
  const shelf = await page.locator('.shelf').boundingBox()
  await swipe(300, (shelf?.y ?? 0) + 40, -150, 0)
  expect(await page.locator('.shelf').evaluate((e) => e.scrollLeft)).toBeGreaterThan(20)
})
