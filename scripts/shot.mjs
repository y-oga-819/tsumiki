import { chromium } from 'playwright'
import { newBookId } from '../src/domain/book-id'
import { newImageId } from '../src/domain/image-id'
import { addBook } from '../src/server/books'
import { saveImage } from '../src/server/images'
import { scene } from './shoot.mjs'

// 題名、ジャンル、概要、買った所、状態、評価、表紙の[幅, 色, 字の色]。表紙が null の本は、書影なし
const BOOKS = [
  ['朝の15分で読む、作り物の設計入門', '開発', '作り物の著者。小さな例を1つずつ直しながら、設計の考え方を学ぶ入門書。', '作り物の書店', 'あとで読む', null, [300, 'linear-gradient(160deg,#1f4e79,#62a8d8)', '#fff']],
  ['積み木のようにつなぐプログラム', '開発', null, '作り物の即売会3', '読んでいる', null, [300, '#f6f1e4', '#b4441f']],
  ['はじめての家計簿と、その読み方', '学習', null, '作り物の即売会3', 'あとで読む', null, [300, 'linear-gradient(#ffe08a 55%,#3a7d5c 55%)', '#2b2b2b']],
  ['会議を半分にした小さなチームの記録', '仕事', null, '作り物の即売会3', '読んだ', '人に勧めたい', null],
  ['A Very Long Made-up Title About Testing Small Programs Again and Again', '開発', null, '作り物の即売会2', 'あとで読む', null, [300, '#15171c', '#7be0a4']],
  ['正方形に近い表紙の本', 'ゲーム', null, '作り物の即売会2', '読んだ', '読んでよかった', [400, 'repeating-linear-gradient(45deg,#5b35a0 0 24px,#7b55c0 24px 48px)', '#fff']],
  ['夜に読む、ログの物語', '開発', null, '作り物の即売会2', 'あとで読む', null, [300, 'radial-gradient(circle at 70% 25%,#f7e9a0 0 12%,#24305e 13%)', '#fff']],
  ['子どもと作る、紙の街', '家族', null, '作り物の即売会1', 'あとで読む', null, [300, 'linear-gradient(#bfe3f5 60%,#f3b27a 60%)', '#333']],
  ['作り物の用語をひく本', '学習', null, '作り物の即売会1', 'あとで読む', null, [300, '#ffffff', '#1d4b8a']],
]

const draw = (browser, title, [width, background, color]) =>
  browser.newPage({ viewport: { width, height: 424 } }).then(async (page) => {
    await page.setContent(
      `<body style="margin:0;height:424px;box-sizing:border-box;padding:36px 24px;background:${background};color:${color};font:700 34px/1.35 'Noto Sans CJK JP'">${title}</body>`,
    )
    return page.screenshot({ type: 'jpeg', quality: 85 })
  })

const fill = async (env) => {
  const browser = await chromium.launch()
  for (const [index, [title, genre, summary, boughtAt, state, rating, look]] of BOOKS.entries()) {
    const cover = look && newImageId()
    if (look) {
      const drawn = await draw(browser, title, look)
      await saveImage(env.IMAGES, cover, 'image/jpeg', new Uint8Array(drawn).buffer)
    }
    await addBook(env.DB, {
      id: newBookId(), title, genre, summary, url: null, guide: null, boughtAt, boughtOn: null,
      format: '紙と電子', contentsFrom: null, cover, chapters: [],
      addedAt: new Date(Date.UTC(2026, 11, 28 - index)).toISOString(),
      reading: state === '読んだ' ? { state, thoughts: null, rating, readOn: null } : { state },
    })
  }
  await browser.close()
}

const shot = (name, colorScheme) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open('/books')
    await page.locator('.cards li').first().waitFor()
    await page.waitForLoadState('networkidle')
    await show(name)
    const cards = await page.locator('.cards li').evaluateAll((all) => all.map((card) => card.getBoundingClientRect()).map(({ bottom, height }) => ({ bottom, height })))
    console.log('COUNT', name, [844, 664].map((height) => cards.filter(({ bottom }) => bottom <= height).length), cards.map(({ height }) => Math.round(height)))
  })

await shot('1_本の一覧', 'light')
await shot('2_本の一覧_暗い画面', 'dark')
