import { createArticle } from '../src/domain/article'
import { addArticle } from '../src/server/articles'
import { scene } from './shoot.mjs'

const SAMPLES = [
  ['子どもの作品を、写真に撮ってから手放す', 'kids.example.com', '家族', '作った日と、そのときの言葉を一緒に残すと、手放しやすくなったという話。'],
  ['ヘックスの盤面で、次の一手を見せる工夫', 'game.example.org', 'ゲーム', '選べるマスを先に光らせるだけで、遊ぶ人の迷う時間が半分になった。'],
  ['レビューの返事が遅いのは、PRが大きいから', 'dev.example.com', '開発', '300行を超えると、最初の返事までの時間が2倍になっていた。'],
  ['Building a Reading Habit With Very Small Steps and a Very Long Title', 'reading.example.org', '学習', '毎日5分だけ読むことを、半年続けた記録。読めない日があっても、次の日に2回分を読まないことが、続いた理由だという。'],
  ['朝の会議を、週に1回へ減らした結果', 'work.example.net', '仕事', 'チームの相談の回数と、返事までの時間がどう変わったか。'],
  ['小さな関数に分けると、テストの準備が短くなる', 'a-very-long-name-of-a-blog.example.net', '開発', 'データベースの読み書きを端に寄せて、計算だけを試せる形にした話。'],
]
// 本物と同じ本数: あとで読む62本(自分24、Claude38)、読んだ29本(自分17、Claude12)
const RATINGS = [...Array(13).fill('人に勧めたい'), ...Array(13).fill('読んでよかった'), ...Array(3).fill('合わなかった')]
const article = (index) => {
  const [title, host, genre, summary] = SAMPLES[index % 6]
  const finished = index % 3 === 1 && index < 87
  const nth = Math.floor(index / 3)
  const foundBy = finished ? (nth < 17 ? '自分' : 'Claude') : index % 5 < 2 ? '自分' : 'Claude'
  return {
    ...createArticle(crypto.randomUUID(), new Date(Date.UTC(2027, 0, 2, 1) - index * 9 * 3600_000), {
      url: `https://${host}/${index}`, title: index < 6 ? title : `${title} その${Math.floor(index / 6) + 1}`, genre, foundBy, summary, guide: '作り物のガイドです。\n\n- **著者が伝えたいこと**: 作り物\n- **論点**: 作り物',
    }),
    ...(finished ? { reading: { state: '読んだ', thoughts: '作り物の感想', uses: '作り物の場面', rating: RATINGS[(nth * 7) % 29], readOn: '2027-01-01', wantsReread: false } } : {}),
  }
}
const fill = (env) =>
  Array.from({ length: 91 }, (_, index) => article(index)).reduce((before, each) => before.then(() => addArticle(env.DB, each)), Promise.resolve())
const shot = (name, path, colorScheme, then = async () => {}) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.locator('.cards li').first().waitFor()
    await then(page)
    await show(name)
  })

const openFirst = async (page) => {
  await page.locator('.cards a').first().click()
  await page.getByText('読む前のガイド').waitFor()
}
await shot('1_記事の一覧_暗い画面', '/articles/later', 'dark')
await shot('2_ホーム', '/', 'light')
await shot('3_少し下へ送ったとき', '/articles', 'light', (page) => page.evaluate(() => window.scrollTo(0, 420)))
await shot('4_記事を開いたとき', '/articles', 'light', openFirst)
