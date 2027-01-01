import { createArticle } from '../src/domain/article'
import { newArticleId } from '../src/domain/article-id'
import { newDigestId } from '../src/domain/digest-id'
import { addArticle } from '../src/server/articles'
import { addDigest } from '../src/server/digests'
import { scene } from './shoot.mjs'

const map = {
  id: newDigestId(),
  title: '紙の地図で、道に迷わない歩き方',
  genre: '学習',
  summary:
    '作り物のまとめです。目印の選び方と、向きの合わせ方を並べた。知らない町を歩く前に見返す。',
  claudePage: 'https://claude.ai/artifact/made-up-map',
  createdAt: '2026-12-28T03:00:00.000Z',
  updatedAt: '2027-01-01T03:00:00.000Z',
  body: `## 要点

- **目印は3つ**: 橋、大きな木、時計台のように、遠くから見えるものを選ぶ
- **向きは足元で合わせる**: 地図を回して、進む道を上にする

## 決めたこと

| 決めたこと | 理由 |
| --- | --- |
| 10分ごとに地図を見る | 間違えても、戻る道が短く済む |
| 近道はしない | 目印が1つも見えなくなる |

## きっかけ

> 「駅を出て、最初の角でもう迷ってた」`,
}

const digests = [
  map,
  {
    ...map,
    id: newDigestId(),
    title: '台所の道具を、半分に減らすときの分け方',
    genre: null,
    summary: '作り物のまとめです。1か月使わなかった道具から箱に入れる。引っ越しの前に見返す。',
    claudePage: null,
    createdAt: '2026-12-30T03:00:00.000Z',
    updatedAt: '2026-12-30T03:00:00.000Z',
  },
  {
    ...map,
    id: newDigestId(),
    title: 'すごろくを、もう1回遊びたくなる形にする7つの工夫',
    genre: 'ゲーム',
    summary:
      '作り物のまとめです。振り出しに戻るマスを減らし、選べる道を増やす。次の試作の前に見返す。',
    claudePage: 'https://claude.ai/artifact/made-up-sugoroku',
    createdAt: '2026-12-21T03:00:00.000Z',
    updatedAt: '2026-12-29T03:00:00.000Z',
  },
]

const article = (env) =>
  addArticle(
    env.DB,
    createArticle(newArticleId(), new Date('2027-01-01'), {
      url: 'https://example.com/posts/1',
      title: '小さな関数に分けると、テストの準備が短くなる',
      genre: '開発',
      foundBy: '自分',
      summary: '作り物の記事です。計算だけを試せる形にした話。',
      guide: '作り物のガイド',
    }),
  )

const shot = (name, prepare, path, text, colorScheme) =>
  scene(prepare, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.getByText(text).first().waitFor()
    await show(name)
  })

const addAll = (env) => Promise.all(digests.map((digest) => addDigest(env.DB, digest)))

await shot('1_まとめの一覧', addAll, '/digests', map.title, 'light')
await shot('2_まとめを読む', addAll, `/digests/${map.id}`, map.title, 'light')
await shot('3_まとめを読む_暗い画面', addAll, `/digests/${map.id}`, map.title, 'dark')
await shot('4_あとで読むのタブ', article, '/', '作り物の記事です', 'light')
