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

const samples = (rated) =>
  [
    ['子どもの作品を、写真に撮ってから手放す', 'https://kids.example.com/h', '家族', '作った日と、そのときの言葉を一緒に残すと、手放しやすくなったという話。', '2026-12-12'],
    ['ヘックスの盤面で、次の一手を見せる工夫', 'https://game.example.org/i', 'ゲーム', '選べるマスを先に光らせるだけで、遊ぶ人の迷う時間が半分になった。', '2026-12-15'],
    ['レビューの返事が遅いのは、PRが大きいから', 'https://dev.example.com/j', '開発', '300行を超えると、最初の返事までの時間が2倍になっていた。', '2026-12-18'],
    ['家の写真を、季節ごとに1冊のアルバムにする', 'https://photo.example.com/f', '家族', '1年分をまとめて選ばず、3か月ごとに20枚だけ選ぶと続いた、という話。', '2026-12-20'],
    ['朝の会議を、週に1回へ減らした結果', 'https://work.example.net/c', '仕事', 'チームの相談の回数と、返事までの時間がどう変わったか。', '2026-12-28'],
    ['ジャンルを決めていない記事の例', 'https://a-very-long-name-of-a-blog.example.net/g', null, '作り物の概要です。', '2026-12-29'],
    ['Building a Reading Habit With Very Small Steps and a Very Long Title', 'https://reading.example.org/b', '学習', '毎日5分だけ読むことを、半年続けた記録。読めない日があっても、次の日に2回分を読まないことが、続いた理由だという。', '2026-12-30'],
    ['小さな関数に分けると、テストの準備が短くなる', 'https://blog.example.com/a', '開発', 'データベースの読み書きを端に寄せて、計算だけを試せる形にした話。', '2027-01-01'],
  ].map(([title, url, ...rest], index) =>
    article(title, rated ? `${url}/read` : url, ...rest, rated ? ['人に勧めたい', '読んでよかった', null][index % 3] : undefined),
  )

const fill = (env) =>
  [...samples(false), ...samples(true).map((each) => ({ ...each, title: `${each.title}。` }))].reduce(
    (before, each) => before.then(() => addArticle(env.DB, each)),
    Promise.resolve(),
  )

const shot = (name, path, colorScheme) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.locator('.articles li').first().waitFor()
    await show(name)
    // 全体が見えているカードの数。664は、Safariの上下の帯を除いた高さ
    const bottoms = await page
      .locator('.articles li')
      .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().bottom))
    console.log('COUNT', name, [844, 664].map((height) => bottoms.filter((y) => y <= height).length))
  })

await shot('1_あとで読む', '/', 'light')
await shot('2_読んだ_暗い画面', '/finished', 'dark')
