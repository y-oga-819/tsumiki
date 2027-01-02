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
const normal = (index) => {
  const [title, host, genre, summary] = SAMPLES[index]
  return createArticle(crypto.randomUUID(), new Date(Date.UTC(2027, 0, 1) - index * 20 * 3600_000), { url: `https://${host}/${index}`, title: `${title}。`, genre, foundBy: index % 2 ? 'Claude' : '自分', summary, guide: '作り物のガイド' })
}
const fill = (env) => inOrder(env, [normal(0), normal(1), ...Array.from({ length: 12 }, (_, index) => fromX(index))])
const shot = (name, path, colorScheme, then = async () => {}) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.locator('.cards li').first().waitFor()
    await then(page)
    await show(name)
  })

await shot('1_Xで紹介済み', '/articles/x', 'light')
await shot('2_あとで読むに混ざった所', '/articles/later', 'light')
await shot('3_記事を開いた所', '/articles/later', 'light', async (page) => {
  await page.getByRole('link', { name: 'レビューの返事が遅いのは、PRが大きいから', exact: true }).first().click()
  await page.locator('article h1').waitFor()
})
await shot('4_Xで紹介済み_暗い画面', '/articles/x', 'dark')
