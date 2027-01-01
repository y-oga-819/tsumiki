# PRに画面の写真を貼る

見た目が変わるPRには、直す前と直したあとの写真を貼ります。撮る手順を `shots/<PRの番号>` というブランチにpushすると、GitHub Actions(`screenshots.yml`)が両方を撮り、PRの説明の「スクリーンショット」の下に、左右に並べて貼ります。写真のためのPRは作りません。

## 撮る

1. `main` から `shots/123` を作り、`scripts/shot.mjs` だけを足してpushする。場面ごとに `scene` を1つ書く。

   ```js
   import { createArticle } from '../src/domain/article'
   import { newArticleId } from '../src/domain/article-id'
   import { addArticle } from '../src/server/articles'
   import { scene } from './shoot.mjs'

   await scene(
     (env) =>
       addArticle(
         env.DB,
         createArticle(newArticleId(), new Date('2027-01-01'), {
           url: 'https://example.com/posts/1',
           title: '作り物の記事',
           genre: '開発',
           foundBy: '自分',
           summary: '作り物の概要',
           guide: '作り物のガイド',
         }),
       ),
     async ({ page, logIn, open, show }) => {
       await logIn()
       await open('/')
       await page.getByText('作り物の記事').waitFor()
       await show('1_記事が1本あるとき')
     },
   )
   ```

2. 終わったら写真を見て、見せたい所が写っているかを確かめる。Claudeの環境からは、貼った写真を開けない。`shoot` のjobのログから取り出す。

   ```bash
   gh api repos/y-oga-819/tsumiki/actions/jobs/<shootのjobのID>/logs | awk '$2 == "SHOT" { print $4 > ($3 ".b64") }'
   for f in *.b64; do base64 -d "$f" > "${f%.b64}"; done
   ```

## 決まり

- 場面は、空のデータベースで始まる。1つ目の関数で、作り物の記事を入れる。リポジトリも写真も公開されるので、本物の記事や感想は使わない。
- 幅390pxで、iPhoneと同じ細さにして撮る。ブラウザはChromiumなので、iPhoneのSafariとは少し違って見えることがある。
- 写真の名前は `<1〜9の番号>_<画面の名前>`。使えるのは、文字、数字、`_`、`-` だけ。5場面(10枚)まで。
- 同じ手順を、直す前と直したあとの両方で動かす。`show` の前に、撮りたいものが出るまで `waitFor` で待つ。待たないと、直す前にはない画面の代わりに、別の画面が「直す前」として貼られることがある。
- 撮り直すときは、同じworkflowをもう一度動かす(Re-run all jobs)。写真だけが入れ替わる。
- 撮る手順のブランチは、PRにもマージもしない。
