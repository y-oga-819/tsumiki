import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import { addToReadLater, ALL, listArticles } from '../../src/server/articles'

const everything = { state: ALL, field: ALL, foundBy: ALL } as const

const add = (
  title: string,
  field: '開発' | '家族',
  foundBy: '自分' | 'Claude',
  addedAt: `2026-12-${number}`,
) =>
  addToReadLater(
    env.SHELF,
    {
      url: `https://example.com/${title}`,
      title,
      field,
      foundBy,
      summary: '作り物の概要',
      guide: '作り物のガイド',
    },
    new Date(addedAt),
  )

beforeAll(async () => {
  await add('古い', '開発', '自分', '2026-12-29')
  await add('新しい', '開発', 'Claude', '2026-12-31')
  await add('間', '家族', 'Claude', '2026-12-30')
  await env.SHELF.prepare(`UPDATE articles SET state = '見送り' WHERE title = '間'`).run()
})

test.each([
  ['条件がなければ、新しい順に全部', {}, ['新しい', '間', '古い']],
  ['状態で絞る', { state: '見送り' }, ['間']],
  ['分野で絞る', { field: '開発' }, ['新しい', '古い']],
  ['条件が2つなら、両方に合うものだけ', { field: '開発', foundBy: 'Claude' }, ['新しい']],
] as const)('%s', async (_, conditions, titles) => {
  // Act
  const found = await listArticles(env.SHELF, { ...everything, ...conditions }, 10)

  // Assert
  expect(found.articles.map((article) => article.title)).toEqual(titles)
})

test.each([
  [2, true],
  [3, false],
])('3本あるうちの%d本を読むと、続きがあるかは %s', async (limit, hasMore) => {
  // Act
  const found = await listArticles(env.SHELF, everything, limit)

  // Assert
  expect(found.articles).toHaveLength(limit)
  expect(found.hasMore).toBe(hasMore)
})
