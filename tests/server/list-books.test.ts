import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import type { Book } from '../../src/domain/book'
import { newBookId } from '../../src/domain/book-id'
import { ALL } from '../../src/server/articles'
import { addBook, listBooks } from '../../src/server/books'

const finished = {
  state: '読んだ',
  thoughts: '作り物の感想',
  rating: '読んでよかった',
  readOn: '2026-12-31',
} as const

const add = (
  title: string,
  addedAt: string,
  boughtOn: Book['boughtOn'],
  reading: Book['reading'],
) =>
  addBook(env.DB, {
    id: newBookId(),
    title,
    genre: '学習',
    summary: '作り物の概要',
    url: null,
    guide: '作り物のガイド',
    boughtAt: '作り物の即売会',
    boughtOn,
    format: '紙のみ',
    contentsFrom: null,
    addedAt,
    cover: null,
    reading,
    chapters: [],
  })

// 足した順ではなく、日時の順に並ぶことを見るため、順番を混ぜて足す
beforeAll(async () => {
  await add('春に買った', '2026-12-28T00:00:00.000Z', '2026-04-12', { state: 'あとで読む' })
  await add('あとから足した', '2026-12-30T00:00:00.000Z', null, { state: '読んでいる' })
  await add('秋に買った', '2026-12-28T00:00:00.000Z', '2026-11-29', finished)
})

test.each([
  ['全部', ALL, ['あとから足した', '秋に買った', '春に買った']],
  ['読んだ本だけ', '読んだ', ['秋に買った']],
  ['読んでいる本だけ', '読んでいる', ['あとから足した']],
] as const)('%sを、足したのが新しい順、買ったのが新しい順に読む', async (_, state, expected) => {
  // Act
  const found = await listBooks(env.DB, state, 10)

  // Assert
  expect(found.books.map((book) => book.title)).toEqual(expected)
})

test('一覧には、概要と評価までを入れ、長いガイドと感想は入れない', async () => {
  // Act
  const found = await listBooks(env.DB, '読んだ', 1)

  // Assert
  expect(found.books).toEqual([
    {
      id: expect.any(String),
      title: '秋に買った',
      genre: '学習',
      summary: '作り物の概要',
      boughtAt: '作り物の即売会',
      boughtOn: '2026-11-29',
      format: '紙のみ',
      addedAt: '2026-12-28T00:00:00.000Z',
      cover: null,
      state: '読んだ',
      rating: '読んでよかった',
      readOn: '2026-12-31',
    },
  ])
})

test.each([
  [2, true],
  [3, false],
])('3冊あるうちの%d冊を読むと、続きがあるかは %s', async (limit, hasMore) => {
  // Act
  const found = await listBooks(env.DB, ALL, limit)

  // Assert
  expect(found.books).toHaveLength(limit)
  expect(found.hasMore).toBe(hasMore)
})
