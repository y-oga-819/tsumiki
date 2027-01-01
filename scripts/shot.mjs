import { chromium } from 'playwright'
import { newBookId } from '../src/domain/book-id'
import { newImageId } from '../src/domain/image-id'
import { addBook } from '../src/server/books'
import { saveImage } from '../src/server/images'
import { scene } from './shoot.mjs'

// 題名と、表紙の[幅, 高さ, 色, 字の色]。表紙が null の本は、書影なし
const SHORT = { title: '朝の15分で読む、作り物の設計入門', look: [440, 622, 'linear-gradient(160deg,#1f4e79,#62a8d8)', '#fff'] }
const LONG = { title: '作り物アプリケーション設計の原則──小さな処理を、毎晩まちがえずに動かし続けるために', look: [440, 622, '#f6f1e4', '#b4441f'] }
const NONE = { title: '会議を半分にした小さなチームの記録', look: null }
const WIDE = { title: '横長の表紙の、作り物の本', look: [560, 452, 'repeating-linear-gradient(45deg,#5b35a0 0 24px,#7b55c0 24px 48px)', '#fff'] }

const draw = async (title, [width, height, background, color]) => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(
    `<body style="margin:0;height:${height}px;box-sizing:border-box;padding:56px 36px;background:${background};color:${color};font:700 46px/1.35 'Noto Sans CJK JP'">${title}</body>`,
  )
  const drawn = await page.screenshot({ type: 'jpeg', quality: 85 })
  await browser.close()
  return new Uint8Array(drawn).buffer
}

const id = newBookId()

const fill = (book) => async (env) => {
  const cover = book.look && newImageId()
  if (book.look) await saveImage(env.IMAGES, cover, 'image/jpeg', await draw(book.title, book.look))
  await addBook(env.DB, {
    id, title: book.title, genre: '開発', url: 'https://example.com/books/1', cover,
    summary: '作り物の著者。小さな例を1つずつ直しながら、設計の考え方を学ぶ入門書。題名も中身も、写真のための作り物です。',
    guide: '## 先に知っておくこと\n\n- この本の例は、どれも作り物\n- 1章から順に読むと、前の章の例が次の章で大きくなっていく',
    boughtAt: '作り物の即売会3', boughtOn: '2026-11-29', format: '紙と電子', contentsFrom: null,
    chapters: [{ title: '第1章 小さく始める', summary: null, thoughts: null, readOn: null, pages: null }],
    addedAt: '2026-12-28T00:00:00.000Z', reading: { state: 'あとで読む' },
  })
}

// 比べるための、題名の下に大きめに置く並べ方
const BELOW = `
.book { display: flex; flex-direction: column; gap: 0; }
.book > div:not(.cover) { display: contents; }
.book h1 { font-size: 1.5rem; margin: 0 0 1rem; }
.book .cover { order: 1; width: 160px; }
.book .details { order: 2; margin: .75rem 0 0; }`

const shot = (name, book, { colorScheme = 'light', style } = {}) =>
  scene(fill(book), async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(`/books/${id}`)
    await page.locator('h1').waitFor()
    if (style) await page.addStyleTag({ content: style })
    await page.waitForLoadState('networkidle')
    await show(name)
    const boxes = await page.evaluate(() => ({
      ...Object.fromEntries(['.cover', 'h1', 'article > p'].map((each) => {
        const box = document.querySelector(each)?.getBoundingClientRect()
        return [each, box && [box.left, box.top, box.width, box.height].map(Math.round)]
      })),
      overflow: document.documentElement.scrollWidth,
    }))
    console.log('BOX', name, JSON.stringify(boxes))
  })

await shot('1_題名の左_このPR', SHORT)
await shot('2_題名の下_別の案', SHORT, { style: BELOW })
await shot('3_長い題名', LONG)
await shot('4_書影のない本', NONE)
await shot('5_横長の表紙_暗い画面', WIDE, { colorScheme: 'dark' })
