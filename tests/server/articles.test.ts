import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { addToReadLater } from '../../src/server/articles'

const now = new Date('2026-12-31T00:00:00.000Z')

const article = {
  url: 'https://example.com/posts/1',
  title: '作り物の記事',
  field: '開発',
  foundBy: '自分',
  summary: '作り物の概要',
  guide: '作り物のガイド',
} as const

test('足した記事は、「あとで読む」になる', async () => {
  // Act
  const result = await addToReadLater(env.SHELF, article, now)

  // Assert
  expect(result).toEqual({
    added: true,
    article: {
      ...article,
      id: expect.any(Number),
      addedAt: '2026-12-31T00:00:00.000Z',
      reading: { state: 'あとで読む' },
    },
  })
})

test('同じ記事がもうあれば、足さずに、前の感想と評価を返す', async () => {
  // Arrange
  const url = 'https://example.com/posts/read'
  await addToReadLater(env.SHELF, { ...article, url, title: '読んだ記事' }, now)
  await env.SHELF.prepare(
    `UPDATE articles
     SET state = '読んだ', thoughts = '作り物の感想', uses = '特になし',
         rating = '読んでよかった', read_on = '2026-12-31', wants_reread = 1
     WHERE url = ?`,
  )
    .bind(url)
    .run()

  // Act
  const result = await addToReadLater(
    env.SHELF,
    { ...article, url: `${url}/?utm_source=x`, title: '別の題名' },
    now,
  )

  // Assert
  expect(result).toMatchObject({
    added: false,
    because: '同じURL',
    article: {
      title: '読んだ記事',
      reading: {
        state: '読んだ',
        thoughts: '作り物の感想',
        uses: '特になし',
        rating: '読んでよかった',
        readOn: '2026-12-31',
        wantsReread: true,
      },
    },
  })
})

test('同じ記事を同時に足しても、1本だけ入る', async () => {
  // Arrange
  const same = { ...article, url: 'https://example.com/posts/race', title: '同時に足す記事' }

  // Act
  const results = await Promise.all([1, 2, 3].map(() => addToReadLater(env.SHELF, same, now)))

  // Assert
  expect(results.filter((result) => result.added)).toHaveLength(1)
  expect(new Set(results.map((result) => result.article.id)).size).toBe(1)
})

test('URLが違っても題名が同じなら、足さずに前の記事を返す', async () => {
  // Arrange
  const before = await addToReadLater(
    env.SHELF,
    { ...article, url: 'https://example.com/posts/title', title: 'Same Title' },
    now,
  )

  // Act
  const result = await addToReadLater(
    env.SHELF,
    { ...article, url: 'https://short.example/abc', title: 'same title' },
    now,
  )

  // Assert
  expect(result).toEqual({ added: false, because: '同じ題名', article: before.article })
})

test('題名が同じでも、別の記事だと分かっていれば足せる', async () => {
  // Arrange
  const title = 'ふりかえり'
  await addToReadLater(env.SHELF, { ...article, url: 'https://a.example/1', title }, now)

  // Act
  const result = await addToReadLater(
    env.SHELF,
    { ...article, url: 'https://b.example/1', title },
    now,
    true,
  )

  // Assert
  expect(result.added).toBe(true)
})
