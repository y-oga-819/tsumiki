import { createArticle } from '../src/domain/article'
import { addArticle, listArticles } from '../src/server/articles'
import { scene } from './shoot.mjs'

await scene(
  async (env) => {
    await addArticle(
      env.DB,
      createArticle(crypto.randomUUID(), new Date('2027-01-01'), {
        url: 'https://example.com/posts/1',
        title: '作り物の記事',
        genre: '開発',
        foundBy: '自分',
        summary: '作り物の概要',
        guide: '作り物のガイド',
      }),
    )
    console.log(
      '入れた記事:',
      JSON.stringify(
        await listArticles(env.DB, { state: 'すべて', genre: 'すべて', foundBy: 'すべて' }, 20),
      ),
    )
  },
  async ({ page, open, show }) => {
    await open('/callback')
    await page.getByText('はじめからやり直してください').waitFor()
    await show('1_ログインをやり直すページ')
  },
)
