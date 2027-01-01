import { createArticle } from '../src/domain/article'
import { addArticle } from '../src/server/articles'
import { scene } from './shoot.mjs'

const guide = `出典: 作り物の著者、作り物のブログ、2026年12月30日

### 著者が伝えたいこと

> 小さな関数に分けるのは、行数を減らすためではない。試したい所だけを試すためだ。

### 論点と結論

1. **データベースの読み書きは、どこに置くか**: 計算と混ぜずに、端に寄せる
   - 計算だけなら、準備なしで試せる
   - 寄せたあとは、\`addArticle\` のような入り口だけを、本物のデータベースで試す
2. **どこまで分けるか**: 名前を付けられる所まで

### 用語解説

| 用語 | 意味 |
|---|---|
| 副作用 | 計算の外にある、読み書きや通信のこと |
| 合成 | 小さな関数をつないで、大きな関数を作ること |

\`\`\`ts
const same = findSameArticle(db, article, allowSameTitle).then(orElse(() => insertArticle(db, article)))
\`\`\`
`

const article = {
  ...createArticle(crypto.randomUUID(), new Date('2027-01-01T03:00:00Z'), {
    url: 'https://blog.example.com/a',
    title: '小さな関数に分けると、テストの準備が短くなる',
    genre: '開発',
    foundBy: '自分',
    summary: 'データベースの読み書きを端に寄せて、計算だけを試せる形にした話。',
    guide,
  }),
}

const finished = {
  ...article,
  reading: {
    state: '読んだ',
    thoughts: 'これは作り物の感想です。\n改行も、そのまま出ます。\n\n読み書きを端に寄せるのは、今の仕事でも試せそう。',
    uses: '- **レビューのとき**: 計算と読み書きが混ざっていないかを、先に見る',
    rating: '人に勧めたい',
    readOn: '2027-01-02',
    wantsReread: true,
  },
}

await scene(
  (env) => addArticle(env.DB, article),
  async ({ page, logIn, open, show }) => {
    await logIn()
    await open('/')
    await page.getByRole('link', { name: '小さな関数に分けると' }).click()
    await page.getByText('論点と結論').waitFor()
    await show('1_あとで読む記事')
    await page.getByText('用語解説').scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await show('2_ガイドの下のほう')
  },
)

await scene(
  (env) => addArticle(env.DB, finished),
  async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await logIn()
    await open(`/articles/${finished.id}`)
    await page.getByText('これは作り物の感想です').waitFor()
    await show('3_読んだ記事_暗い画面')
  },
)
