import { chromium } from 'playwright'
import { newBookId } from '../src/domain/book-id'
import { newImageId } from '../src/domain/image-id'
import { addBook } from '../src/server/books'
import { saveImage } from '../src/server/images'
import { scene } from './shoot.mjs'

// 作り物の絵を、ブラウザで描いて画像にする
const draw = async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 540, height: 620 }, deviceScaleFactor: 2 })
  await page.setContent(`<body style="margin:0;padding:28px;background:#fbf7ee;font:22px/1.6 'Noto Sans CJK JP';color:#2b2b2b">
    <p style="margin:0;font-size:17px;color:#8a6d2f">作り物の絵</p>
    <h1 style="font-size:30px;margin:4px 0 20px">道に迷わない3つの目印</h1>
    ${[['橋', '川を渡ったかが、あとから分かる'], ['大きな木', '遠くからでも見つけられる'], ['時計台', '向きと時間が、一度に分かる']]
      .map(([name, why], index) => `<div style="display:flex;gap:16px;align-items:center;background:#fff;border:2px solid #e3d9c0;border-radius:14px;padding:14px 18px;margin-bottom:14px"><b style="background:#2f6f5e;color:#fff;border-radius:50%;width:44px;height:44px;display:grid;place-items:center">${index + 1}</b><div><b>${name}</b><br><span style="font-size:19px">${why}</span></div></div>`)
      .join('')}
  </body>`)
  const png = await page.screenshot()
  await browser.close()
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength)
}


const png = await draw()
const imageId = newImageId()

const chapter = (title, changes = {}) => ({ title, summary: null, thoughts: null, readOn: null, pages: null, ...changes })

const base = {
  genre: '学習', summary: null, url: null, guide: null, boughtAt: null, boughtOn: null, format: null,
  contentsFrom: null, addedAt: '2026-12-28T03:00:00.000Z', reading: { state: 'あとで読む' }, chapters: [],
}

const map = {
  ...base,
  id: newBookId(),
  title: '紙の地図で歩く、はじめての町',
  summary: '作り物の本です。目印の選び方と、向きの合わせ方を、5つの町を歩きながら覚える入門書。',
  boughtAt: '作り物の本の市21', boughtOn: '2026-11-29', format: '電子のみ',
  contentsFrom: '作り物の本の目次',
  reading: { state: '読んだ', thoughts: '迷ったときに戻る場所を決めておく、が一番役に立った。\n次の旅行で試したい。', rating: '人に勧めたい', readOn: '2026-12-30' },
  chapters: [
    chapter('はじめに'),
    chapter('第1章 目印を3つ選ぶ', {
      summary: `![第1章の要約](/images/${imageId})`,
      thoughts: '- 橋を目印にするの、なるほどと思った。\n- 遠くから見えるもの、というのがポイントなんだね。',
      readOn: '2026-12-28', pages: '12〜25',
    }),
    chapter('第2章 地図の向きを、足元で合わせる', {
      summary: `![第2章の要約](/images/${imageId})`,
      thoughts: '- いつも地図を回さずに見て、逆に歩いてた。', readOn: '2026-12-30', pages: '26〜40',
    }),
    chapter('付録 地図の記号', { summary: `![付録の要約](/images/${imageId})` }),
  ],
}

const prepare = (env) => saveImage(env.IMAGES, imageId, 'image/png', png).then(() => addBook(env.DB, map))

const shot = (name, colorScheme, move) =>
  scene(prepare, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(`/books/${map.id}`)
    await page.getByText('章ごとのメモ').waitFor()
    await move(page)
    await show(name)
  })

const openFirst = async (page) => {
  await page.getByText('要約を見る').first().click()
  await page.getByText('第1章').scrollIntoViewIfNeeded()
  await page.locator('.chapter').nth(1).evaluate((chapter) => chapter.scrollIntoView())
  await page.waitForTimeout(1000)
}

await shot('1_本を開いたところ', 'light', async () => {})
await shot('2_要約を開いたところ', 'light', openFirst)
await shot('3_要約を開いたところ_暗い画面', 'dark', openFirst)

// 画像を、いつ読みに行くかを数える
await scene(prepare, async ({ page, logIn, open }) => {
  const sent = []
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  const images = new Set()
  const cached = new Set()
  cdp.on('Network.requestWillBeSent', (e) => e.request.url.includes('/images/') && images.add(e.requestId))
  cdp.on('Network.requestServedFromCache', (e) => cached.add(e.requestId))
  cdp.on('Network.responseReceived', (e) => e.response.fromDiskCache && cached.add(e.requestId))
  const count = (name) => console.log('COUNT', name, '要求', images.size, 'うちブラウザの中から', [...images].filter((id) => cached.has(id)).length)
  await logIn()
  await open(`/books/${map.id}`)
  await page.waitForTimeout(1500)
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(1500)
  count('閉じたまま下まで見る')
  await page.getByText('要約を見る').first().click()
  await page.waitForTimeout(1500)
  count('1つ開く')
  await page.locator('.chapter img').first().click()
  await page.waitForTimeout(1500)
  count('押して大きく開く')
  await open(`/books/${map.id}`)
  await page.getByText('要約を見る').first().click()
  await page.waitForTimeout(1500)
  count('本を開き直して、また開く')
})
