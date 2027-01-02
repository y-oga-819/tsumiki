import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { addArticle, ALL, countArticles, listArticles } from '../../src/server/articles'

const everything = { state: ALL, genre: ALL, foundBy: ALL, onlyOnX: false } as const

const add = (
  title: string,
  genre: '開発' | '家族',
  foundBy: '自分' | 'Claude',
  addedAt: `2026-12-${number}`,
  state: 'あとで読む' | '見送り',
) =>
  addArticle(env.DB, {
    id: newArticleId(),
    url: `https://example.com/${title}`,
    title,
    genre,
    foundBy,
    summary: '作り物の概要',
    guide: '作り物のガイド',
    addedAt,
    // 「間」だけを、Xで紹介した記事にする
    xPost: title === '間' ? { postedOn: '2026-12-30', comment: null } : null,
    reading: { state },
  })

beforeAll(async () => {
  await add('古い', '開発', '自分', '2026-12-29', 'あとで読む')
  await add('新しい', '開発', 'Claude', '2026-12-31', 'あとで読む')
  await add('間', '家族', 'Claude', '2026-12-30', '見送り')
})

test.each([
  ['条件がなければ、新しい順に全部', {}, ['新しい', '間', '古い']],
  ['状態で絞る', { state: '見送り' }, ['間']],
  ['Xで紹介した記事だけに絞る', { onlyOnX: true }, ['間']],
  [
    'Xで紹介していても、ほかの条件に合わなければ出さない',
    { onlyOnX: true, state: 'あとで読む' },
    [],
  ],
  ['ジャンルで絞る', { genre: '開発' }, ['新しい', '古い']],
  ['条件が2つなら、両方に合うものだけ', { genre: '開発', foundBy: 'Claude' }, ['新しい']],
] as const)('%s', async (_, conditions, titles) => {
  // Act
  const found = await listArticles(env.DB, { ...everything, ...conditions }, 10)

  // Assert
  expect(found.articles.map((article) => article.title)).toEqual(titles)
})

test.each([
  [2, true],
  [3, false],
])('3本あるうちの%d本を読むと、続きがあるかは %s', async (limit, hasMore) => {
  // Act
  const found = await listArticles(env.DB, everything, limit)

  // Assert
  expect(found.articles).toHaveLength(limit)
  expect(found.hasMore).toBe(hasMore)
})

test('途中から読むと、飛ばした分のあとに続く', async () => {
  // Act
  const found = await listArticles(env.DB, everything, 1, 1)

  // Assert
  expect(found.articles.map((article) => article.title)).toEqual(['間'])
  expect(found.hasMore).toBe(true)
})

test('印、状態、評価が同じ記事ごとに、本数を数える', async () => {
  // Act
  const counts = await countArticles(env.DB)

  // Assert
  expect(new Set(counts)).toEqual(
    new Set([
      { mark: '自分', state: 'あとで読む', rating: null, count: 1 },
      { mark: 'Claude', state: 'あとで読む', rating: null, count: 1 },
      { mark: 'Xで紹介済み', state: '見送り', rating: null, count: 1 },
    ]),
  )
})
