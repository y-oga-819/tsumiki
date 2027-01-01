import { createArticle } from '../src/domain/article'
import { addArticle } from '../src/server/articles'
import { scene } from './shoot.mjs'

const article = (title, url, genre, summary, day, reading) => ({
  ...createArticle(crypto.randomUUID(), new Date(`${day}T03:00:00Z`), {
    url,
    title,
    genre,
    foundBy: '自分',
    summary,
    guide: '作り物のガイド',
  }),
  ...(reading ? { reading } : {}),
})

const read = (rating) => ({
  state: '読んだ',
  thoughts: '作り物の感想',
  uses: '作り物の場面',
  rating,
  readOn: '2027-01-01',
  wantsReread: false,
})

const articles = [
  article('朝の会議を、週に1回へ減らした結果', 'https://work.example.net/c', null, 'チームの相談の回数と、返事までの時間がどう変わったか。', '2026-12-28'),
  article('Building a Reading Habit With Very Small Steps and a Very Long Title', 'https://reading.example.org/b', '学習', '毎日5分だけ読むことを、半年続けた記録。', '2026-12-30'),
  article('小さな関数に分けると、テストの準備が短くなる', 'https://blog.example.com/a', '開発', 'データベースの読み書きを端に寄せて、計算だけを試せる形にした話。', '2027-01-01'),
  article('読み終えた記事の例', 'https://blog.example.com/d', '開発', '作り物の概要です。', '2026-12-20', read('人に勧めたい')),
  article('評価をまだ付けていない記事の例', 'https://blog.example.com/e', '家族', '作り物の概要です。', '2026-12-18', read(null)),
]

const fill = (env) =>
  articles.reduce((before, each) => before.then(() => addArticle(env.DB, each)), Promise.resolve())

await scene(fill, async ({ page, logIn, open, show }) => {
  await logIn()
  await open('/')
  await page.getByText('小さな関数に分けると').waitFor()
  await show('1_あとで読む')
})

await scene(fill, async ({ page, logIn, open, show }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await logIn()
  await open('/finished')
  await page.getByText('読み終えた記事の例').waitFor()
  await show('2_読んだ_暗い画面')
})

await scene(
  () => {},
  async ({ page, logIn, open, show }) => {
    await logIn()
    await open('/')
    await page.getByText('記事はありません').waitFor()
    await show('3_記事がないとき')
  },
)
