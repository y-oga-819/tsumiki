import { createArticle, createArticleFromX } from '../src/domain/article'
import { addArticle } from '../src/server/articles'
import { scene } from './shoot.mjs'

const SAMPLES = [
  ['子どもの作品を、写真に撮ってから手放す', 'kids.example.com', '家族', '作った日と、そのときの言葉を一緒に残すと、手放しやすくなったという話。', '作った日も書いておくのはまねしたい'],
  ['ヘックスの盤面で、次の一手を見せる工夫', 'game.example.org', 'ゲーム', '選べるマスを先に光らせるだけで、遊ぶ人の迷う時間が半分になった。', null],
  ['レビューの返事が遅いのは、PRが大きいから', 'dev.example.com', '開発', '300行を超えると、最初の返事までの時間が2倍になっていた。', '小さく分けるのは、読む人のためだけじゃなくて、\n書いた自分があとで読み返すときにも効いてくるんだよなぁ。数字で見られるのがよかった。'],
  ['Building a Reading Habit With Very Small Steps and a Very Long Title', 'reading.example.org', '学習', '毎日5分だけ読むことを、半年続けた記録。', null],
  ['朝の会議を、週に1回へ減らした結果', 'work.example.net', '仕事', 'チームの相談の回数と、返事までの時間がどう変わったか。', null],
  ['小さな関数に分けると、テストの準備が短くなる', 'a-very-long-name-of-a-blog.example.net', '開発', 'データベースの読み書きを端に寄せて、計算だけを試せる形にした話。', 'わかる'],
]
const dayAt = (index) => new Date(Date.UTC(2026, 11, 19) - index * 30 * 3600_000).toISOString().slice(0, 10)
const fromX = (index) => {
  const [title, host, genre, summary, comment] = SAMPLES[(index + 2) % 6]
  return createArticleFromX(crypto.randomUUID(), { postedOn: dayAt(index), comment }, { url: `https://${host}/x/${index}`, title: `${title}${index < 6 ? '' : ` その${index}`}`, genre, summary, guide: '**著者が伝えたいこと**: 作り物のガイド' })
}
const inOrder = (env, articles) => articles.reduce((before, each) => before.then(() => addArticle(env.DB, each, true)), Promise.resolve())
// 本物に近い本数: 読んだ29本、あとで読む62本、Xで紹介済み292本
const RATINGS = [...Array(13).fill('人に勧めたい'), ...Array(13).fill('読んでよかった'), ...Array(3).fill('合わなかった')]
const normal = (index) => {
  const [title, host, genre, summary] = SAMPLES[index % 6]
  const finished = index % 3 === 1 && index < 87
  const nth = Math.floor(index / 3)
  const foundBy = finished ? (nth < 17 ? '自分' : 'Claude') : index % 5 < 2 ? '自分' : 'Claude'
  return {
    ...createArticle(crypto.randomUUID(), new Date(Date.UTC(2027, 0, 2, 1) - index * 3 * 3600_000), { url: `https://${host}/${index}`, title: index < 6 ? `${title}。` : `${title}。その${index}`, genre, foundBy, summary, guide: '作り物のガイド' }),
    ...(finished ? { reading: { state: '読んだ', thoughts: '作り物の感想', uses: '作り物の場面', rating: RATINGS[(nth * 7) % 29], readOn: '2027-01-01', wantsReread: false } } : {}),
  }
}
const fill = (count) => (env) => inOrder(env, [...Array.from({ length: 91 }, (_, index) => normal(index)), ...Array.from({ length: count }, (_, index) => fromX(index))])
const shot = (name, count, colorScheme) =>
  scene(fill(count), async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open('/articles/later')
    await page.locator('.cards li').first().waitFor()
    await show(name)
  })

await shot('1_移し始めた日', 5, 'light')
await shot('2_全部移したあと', 292, 'light')
await shot('3_全部移したあと_暗い画面', 292, 'dark')
