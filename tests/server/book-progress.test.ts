import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import { type Book, createChapter } from '../../src/domain/book'
import { newBookId } from '../../src/domain/book-id'
import { addBook, listBookProgress } from '../../src/server/books'

const add = (
  title: string,
  addedAt: string,
  state: 'あとで読む' | '読んでいる',
  chapters: Book['chapters'],
) =>
  addBook(env.DB, {
    id: newBookId(),
    title,
    genre: null,
    summary: null,
    url: null,
    guide: null,
    boughtAt: null,
    boughtOn: null,
    format: null,
    contentsFrom: null,
    addedAt,
    cover: null,
    reading: { state },
    chapters,
  })

const unfinished = createChapter({ title: '読んでいない章', summary: null })
// 感想がなくても、読み終えた日があれば、読んだ章に数える
const finished = { ...unfinished, title: '読んだ章', readOn: '2027-01-01' } as const
// 読んでいる途中で、感想だけが先に入った章は、まだ数えない
const halfway = { ...unfinished, title: '途中の章', thoughts: '作り物の感想' }

beforeAll(async () => {
  await add('前から読んでいる', '2026-12-28', '読んでいる', [finished, halfway, unfinished])
  await add('目次がない', '2026-12-30', '読んでいる', [])
  await add('まだ読んでいない', '2026-12-29', 'あとで読む', [unfinished])
})

test('読んでいる本を、足したのが新しい順に、読んだ章の数を付けて読む', async () => {
  // Act
  const found = await listBookProgress(env.DB, '読んでいる', 10)

  // Assert
  expect(found).toEqual([
    { id: expect.any(String), title: '目次がない', cover: null, chapters: 0, finishedChapters: 0 },
    {
      id: expect.any(String),
      title: '前から読んでいる',
      cover: null,
      chapters: 3,
      finishedChapters: 1,
    },
  ])
})

test('決めた冊数までしか読まない', async () => {
  // Act
  const found = await listBookProgress(env.DB, '読んでいる', 1)

  // Assert
  expect(found.map((book) => book.title)).toEqual(['目次がない'])
})
