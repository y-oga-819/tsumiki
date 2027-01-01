import { createArticle } from '../src/domain/article'
import { addArticle } from '../src/server/articles'
import { scene } from './shoot.mjs'

const article = (title, url, genre, summary, day, rating) => ({
  ...createArticle(crypto.randomUUID(), new Date(`${day}T03:00:00Z`), {
    url, title, genre, foundBy: '自分', summary, guide: '作り物のガイド',
  }),
  ...(rating === undefined
    ? {}
    : { reading: { state: '読んだ', thoughts: '作り物の感想', uses: '作り物の場面', rating, readOn: '2027-01-01', wantsReread: false } }),
})

const samples = (rating) => [
  article('家の写真を、季節ごとに1冊のアルバムにする', 'https://photo.example.com/f', '家族', '1年分をまとめて選ばず、3か月ごとに20枚だけ選ぶと続いた、という話。', '2026-12-20', rating),
  article('朝の会議を、週に1回へ減らした結果', 'https://work.example.net/c', '仕事', 'チームの相談の回数と、返事までの時間がどう変わったか。', '2026-12-28', rating),
  article('ジャンルを決めていない記事の例', 'https://memo.example.net/g', null, '作り物の概要です。', '2026-12-29', rating && null),
  article('Building a Reading Habit With Very Small Steps and a Very Long Title', 'https://reading.example.org/b', '学習', '毎日5分だけ読むことを、半年続けた記録。読めない日があっても、次の日に2回分を読まないことが、続いた理由だという。', '2026-12-30', rating),
  article('小さな関数に分けると、テストの準備が短くなる', 'https://blog.example.com/a', '開発', 'データベースの読み書きを端に寄せて、計算だけを試せる形にした話。', '2027-01-01', rating),
]

const fill = (env) =>
  [...samples(), ...samples('人に勧めたい').map((each) => ({ ...each, url: each.url + '/read', title: each.title + '(読んだ)' }))]
    .reduce((before, each) => before.then(() => addArticle(env.DB, each)), Promise.resolve())

const COLORS = [
  ['仕事', '#1d4b8a', '#a9cbf7', '#dbe8fb', '#1f3a5c'],
  ['開発', '#17603c', '#9adbb5', '#d5efdf', '#1b4030'],
  ['ゲーム', '#5b35a0', '#cdb6f5', '#e8defa', '#3b2c5c'],
  ['家族', '#8f4309', '#f5bd92', '#fde3cf', '#55311a'],
  ['学習', '#6e5600', '#ecd57e', '#fbedb8', '#4a3e12'],
]
const TAGS = COLORS.map(
  ([genre, text, darkText, back, darkBack]) => `
  li:has([data-genre='${genre}']) .details span:first-child {
    color: light-dark(${text}, ${darkText}); background: light-dark(${back}, ${darkBack});
    padding: 0 .5rem; border-radius: 6px; font-weight: 600;
  }`,
).join('')
const ONE_COLUMN = `
  .articles li { grid-template-columns: minmax(0, 1fr); }
  .articles li > * { grid-column: 1; }
  .articles .block { display: none; }
  .articles .details { order: -1; margin: 0 0 .5rem; align-items: center; }
  ${TAGS}`

const CARDS = ONE_COLUMN
const LINES = `${ONE_COLUMN}
  body:has(.articles) { background: var(--page); }
  .articles { gap: 0; }
  .articles li { padding: 1.25rem 0; border-radius: 0; background: none; border-bottom: 1px solid var(--line); }`

const shot = (name, path, { dark = false, style = '/**/', wait = '.articles .block' } = {}) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' })
    await logIn()
    await open(path)
    await page.locator(wait).first().waitFor({ state: 'attached' })
    await page.addStyleTag({ content: style })
    await show(name)
  })

await shot('1_案1_積み木', '/', { wait: '.articles' })
await shot('2_案2_カード', '/', { style: CARDS })
await shot('3_案3_線で区切る', '/', { style: LINES })
await shot('4_案1_暗い画面', '/finished', { dark: true })
await shot('5_案2_暗い画面', '/finished', { dark: true, style: CARDS })
