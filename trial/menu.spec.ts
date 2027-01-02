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

for (const hash of ['', '#home', '#all', '#later', '#journal', '#tasks', '#books', '#a0', '#a354', '#b0', '#b2', '#b5', '#b6', '#n0', '#prs'])
  for (const width of [420, 360])
    test(`はみ出さず、字は12px以上、押す所は44px以上 ${hash || '説明'} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 760 })
      await open(page, hash)
      const bad = await page.evaluate(() => {
        const seen = (e: Element) => (e as HTMLElement).offsetParent !== null || getComputedStyle(e).position === 'fixed'
        const all = [...document.querySelectorAll('body *')].filter((e) => seen(e) && !e.closest('.under,svg,script,.mini'))
        return {
          wide: document.documentElement.scrollWidth - innerWidth,
          small: all.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className),
          tiny: all
            .filter((e) => e.matches('button:not(.card):not(.ttl)'))
            .filter((e) => e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5)
            .map((e) => e.textContent),
          cut: all
            .filter((e) => e.matches('.tab,.demo,.thumb button,.nextch small,.prs small span,.tiles div,.tiles button,.nowrow > *,.line .top,.prs button,.details') && e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.textContent),
        }
      })
      expect(bad).toEqual({ wide: 0, small: [], tiny: [], cut: [] })
    })

test('下のメニューと、ホームの入り口が全部開く', async ({ page }) => {
  await open(page, '#home')
  for (const tab of ['記事', '本', '日記', 'タスク', 'ホーム']) {
    await page.locator('.tab', { hasText: tab }).tap()
    await expect(page.locator('.tab', { hasText: tab })).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('#mock .row, #mock .line').first()).toBeVisible()
  }
  const doors = await page.locator('#mock [data-to]').count()
  for (let i = 0; i < doors; i++) {
    await page.locator('#mock [data-to]').nth(i).tap()
    await expect(page.locator('.tiles')).toHaveCount(0)
    await expect(page.locator('#mock .row, #mock .page').first()).toBeVisible()
    await page.goBack()
    await expect(page.locator('.tiles')).toBeVisible()
  }
})

test('1本読むと、同じ所に次の1本が出て、今日の数も図も増える', async ({ page }) => {
  await open(page, '#home')
  const titles = () => page.locator('#mock .ttl').allInnerTexts()
  const before = await titles()
  await page.locator('#mock .ttl').nth(1).tap()
  await page.locator('[data-read]').tap()
  await expect(page.locator('#toast')).toContainText('次の1本')
  const after = await titles()
  expect(after.map((title, i) => title === before[i])).toEqual([true, false, true])
  await expect(page.locator('#readToday')).toHaveText('1')
  await page.locator('.tab', { hasText: '記事' }).tap()
  await expect(page.locator('.stat svg')).toHaveAttribute('aria-label', /読んだ30本、あとで読む353本/)
})

test('ホームは決まった並びで、3本とも別の1本と一覧に行ける', async ({ page }) => {
  await open(page, '#home')
  const order = await page.evaluate(() =>
    ['.tiles', '.slim', '.nowcard', '#mock .lines', '.shelf', '#mock .list'].map((s) => document.querySelector(s)?.getBoundingClientRect().top ?? -1),
  )
  expect(order).toEqual([...order].sort((a, b) => a - b))
  await expect(page.locator('#mock .ttl')).toHaveCount(3)
  for (const i of [0, 1, 2]) {
    const title = page.locator('#mock .ttl').nth(i)
    const before = await title.innerText()
    await page.locator('#mock [data-skip]').nth(i).tap()
    expect(await title.innerText()).not.toBe(before)
    await page.locator('#mock .line').nth(i).locator('[data-to]').first().tap()
    await expect(page.locator('.choices [aria-pressed=true]')).toHaveText(i === 2 ? 'Xで紹介済み' : 'あとで読む')
    await page.goBack()
  }
  await expect(page.locator('.duerow')).toBeVisible()
  await page.locator('[data-near]').tap()
  await expect(page.locator('.duerow')).toHaveCount(0)
})

test('PRの一覧: 今日からは今日、昨日からは昨日が開き、更新すると数が合う', async ({ page }) => {
  await open(page, '#home')
  await page.locator('.nowrow .num').tap()
  await expect(page.locator('.choices [aria-pressed=true]')).toHaveText('今日')
  await expect(page.locator('#mock .prs button')).toHaveCount(3 + 7)
  await page.locator('[data-ask]').tap()
  await expect(page.locator('#mock')).toContainText('レビュー待ち 2本')
  await expect(page.locator('#mock')).toContainText('マージした 8本')
  await page.goBack()
  await expect(page.locator('#prs')).toHaveText('8')
  await page.locator('.tiles button').tap()
  await expect(page.locator('.choices [aria-pressed=true]')).toHaveText('昨日')
  await expect(page.locator('#mock .prs button')).toHaveCount(2 + 41)
})

test('383本の一覧: 50本ずつ足され、最後まで行け、戻ると同じ位置', async ({ page }) => {
  await open(page, '#all')
  const counts: number[] = []
  for (let i = 0; i < 40; i++) {
    counts.push(await page.locator('#list .row').count())
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(60)
  }
  expect(counts[0]).toBeLessThanOrEqual(100)
  await expect(page.locator('#list .row')).toHaveCount(383)
  await expect(page.locator('#list')).toContainText('ここまでで全部です(383本)')
  await page.evaluate(() => scrollTo(0, 9000))
  await page.waitForTimeout(100)
  const seen = page.locator('.card').nth(90)
  await seen.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(100)
  const before = await page.evaluate(() => scrollY)
  await seen.tap()
  await expect(page.locator('.page').first()).toBeVisible()
  await page.goBack()
  await page.waitForTimeout(200)
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3)
})

test('絞り込みの本数と、最後に選んだ絞り込みを覚えること', async ({ page }) => {
  await open(page, '#home')
  await page.locator('.tab', { hasText: '記事' }).tap()
  await expect(page.locator('.choices [aria-pressed=true]')).toHaveText('あとで読む')
  await page.locator('.choices button', { hasText: /^読んだ$/ }).tap()
  await expect(page.locator('#list .row')).toHaveCount(29)
  await page.locator('.tab', { hasText: 'ホーム' }).tap()
  await page.locator('.tab', { hasText: '記事' }).tap()
  await expect(page.locator('.choices [aria-pressed=true]')).toHaveText('読んだ')
})

test('読んでいる本が0冊のとき、選んで「読み始める」を押すとホームに出る', async ({ page }) => {
  await open(page, '#home')
  await page.locator('[data-books]').tap()
  await expect(page.locator('.pickbook')).toBeVisible()
  await page.locator('.shelf button').nth(1).tap()
  await page.getByRole('button', { name: '読み始める' }).tap()
  await page.locator('.tab', { hasText: 'ホーム' }).tap()
  await expect(page.locator('.pickbook')).toHaveCount(0)
  await expect(page.locator('.shelf button')).toHaveCount(1)
})

test('記事の詳細: 読む前だけ大きいボタンが出て、下のメニューと重ならない', async ({ page }) => {
  await open(page, '#a0')
  const gap = await page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
    return box('.tab.home span').top - box('.thumb button').bottom
  })
  expect(gap).toBeGreaterThanOrEqual(4)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const clear = await page.evaluate(() => {
    const pages = [...document.querySelectorAll('#mock .page')]
    return document.querySelector('.thumb button')!.getBoundingClientRect().top - pages.at(-1)!.getBoundingClientRect().bottom
  })
  expect(clear).toBeGreaterThanOrEqual(0)
  await open(page, '#a354')
  await expect(page.locator('.thumb')).toHaveCount(0)
  await expect(page.locator('.said')).toBeVisible()
  await expect(page.locator('#mock .textlink')).toContainText('元の記事を開く')
})

test('詳細の「戻る」は、開いた元の画面の、同じ位置に戻る', async ({ page }) => {
  await open(page, '#home')
  await page.locator('#mock .ttl').first().tap()
  await page.locator('#mock .cap button', { hasText: '‹ ホーム' }).tap()
  await expect(page.locator('.tiles')).toBeVisible()
  await open(page, '#done')
  const card = page.locator('#list .card').nth(20)
  await card.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(100)
  const before = await page.evaluate(() => scrollY)
  await card.tap()
  await page.locator('#mock .cap button', { hasText: '‹ 記事' }).tap()
  await expect(page.locator('.choices [aria-pressed=true]')).toHaveText('読んだ')
  await page.waitForTimeout(100)
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(3)
})

test('本の詳細: 次に読む章へ動き、要約は閉じていて、目次のない本も開く', async ({ page }) => {
  await open(page, '#b0')
  await expect(page.locator('.nextch')).toContainText('第5章')
  await expect(page.locator('.pic').first()).toBeHidden()
  await page.locator('.nextch').tap()
  await page.waitForTimeout(900)
  await expect(page.locator('#ch4')).toBeInViewport()
  await page.locator('#ch4 summary').tap()
  await expect(page.locator('#ch4 .pic')).toBeVisible()
  await open(page, '#b5')
  await expect(page.locator('#mock')).toContainText('目次は、まだありません')
  await page.getByRole('button', { name: '読み始める' }).tap()
  await expect(page.locator('.thumb')).toHaveCount(0)
})

test('右へ振り切ると終わり、左は振り切っても消えず、ボタンで消える', async ({ page }) => {
  await open(page, '#tasks')
  await drag(page, '写真を', 120, 250)
  await page.getByRole('button', { name: '元に戻す' }).tap()
  await expect(row(page, '写真を')).toHaveCount(1)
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

test('写真', async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 760 })
  await open(page)
  await page.waitForTimeout(200)
  await shot(page, '0-doc', true)
  for (const [name, hash, full] of [['1-home', '#home', true], ['2-all', '#all', false], ['5-diary', '#n0', false], ['7-article', '#a0', false], ['8-read', '#a354', true], ['9-book', '#b0', true], ['10-book-later', '#b2', false]] as const) {
    await open(page, hash)
    await page.reload()
    await shot(page, name, full)
  }
  await open(page, '#prs')
  await page.reload()
  await shot(page, '6-prs')
  await open(page, '#all')
  await page.reload()
  await page.evaluate(() => scrollTo(0, 2600))
  await page.waitForTimeout(200)
  await shot(page, '3-month')
  await page.setViewportSize({ width: 360, height: 760 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page, '#home')
  await page.reload()
  await shot(page, '4-dark-360')
})

test('指でなぞる: 縦はページが動き、横は行だけが動く @touch', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', '指の動きを作れるのはChromiumだけ')
  await open(page, '#later')
  const FIRST = await page.locator('#list .card').first().innerText()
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
  const y = await center(FIRST)
  await swipe(150, y, 60, 6)
  expect(await shift(page, FIRST)).toBe(92)
  expect(await page.evaluate(() => scrollY)).toBe(0)
  // 縦に動かすと、開いていた行は閉じる
  await swipe(200, 500, 20, -250)
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100)
  expect(await shift(page, FIRST)).toBe(0)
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
