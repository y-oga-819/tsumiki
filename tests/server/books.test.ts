import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { none, some } from '../../src/option'
import type { Book, Chapter } from '../../src/domain/book'
import { newBookId } from '../../src/domain/book-id'
import { addBook, addChapters, changeBookState, findBook } from '../../src/server/books'

const chapter = (changes: Partial<Chapter>): Chapter => ({
  title: '作り物の章',
  summary: null,
  thoughts: null,
  readOn: null,
  pages: null,
  ...changes,
})

const book = (changes: Partial<Book>): Book => ({
  id: newBookId(),
  title: crypto.randomUUID(),
  genre: '開発',
  summary: null,
  url: null,
  guide: null,
  boughtAt: null,
  boughtOn: null,
  format: null,
  contentsFrom: null,
  addedAt: '2026-12-30T00:00:00.000Z',
  cover: null,
  reading: { state: 'あとで読む' },
  chapters: [],
  ...changes,
})

test.each([
  [
    '章の感想まである、読んだ本',
    book({
      summary: '作り物の概要',
      url: 'https://example.com/books/1',
      guide: '作り物のガイド',
      boughtAt: '作り物の即売会',
      boughtOn: '2026-11-29',
      format: '紙と電子',
      contentsFrom: '作り物の目次',
      reading: {
        state: '読んだ',
        thoughts: '- 1行目\n"そのまま"',
        rating: '人に勧めたい',
        readOn: '2026-12-30',
      },
      chapters: [
        chapter({ title: 'はじめに' }),
        chapter({
          title: '第1章 作り物の題名',
          summary: '![要約](/images/作り物)',
          thoughts: '- 1行目\n"そのまま"',
          readOn: '2026-12-28',
          pages: '39〜48',
        }),
      ],
    }),
  ],
  ['題名しか分からない本', book({ genre: null })],
  [
    '感想も評価もない、読んだ本',
    book({ reading: { state: '読んだ', thoughts: null, rating: null, readOn: null } }),
  ],
])('%sを足すと、そのまま読める', async (_, added) => {
  // Act
  const result = await addBook(env.DB, added)

  // Assert
  expect(result).toEqual({ added: true, book: added })
  expect(await findBook(env.DB, added.id)).toEqual(some(added))
})

test('章は、10を超えても、目次の順に読める', async () => {
  // Arrange
  const titles = Array.from({ length: 12 }, (_, index) => `第${index + 1}章`)
  const added = book({ chapters: titles.map((title) => chapter({ title })) })
  await addBook(env.DB, added)

  // Act
  const found = await findBook(env.DB, added.id).map((book) => book.chapters)

  // Assert
  expect(found.map((chapters) => chapters.map((each) => each.title))).toEqual(some(titles))
})

test('題名が同じ本がもうあれば、章も書き換えずに、前の1冊を返す', async () => {
  // Arrange
  const before = book({ title: '同じ題名', chapters: [chapter({ thoughts: '前の感想' })] })
  await addBook(env.DB, before)

  // Act
  const result = await addBook(env.DB, book({ title: '同じ題名', chapters: [chapter({})] }))

  // Assert
  expect(result).toEqual({ added: false, book: before })
  expect(await findBook(env.DB, before.id)).toEqual(some(before))
})

test('目次がない本に章を足すと、目次の順に入り、出典も残る', async () => {
  // Arrange
  const empty = book({ summary: '作り物の概要' })
  const chapters = [chapter({ title: 'はじめに' }), chapter({ title: '第1章' })]
  await addBook(env.DB, empty)

  // Act
  const result = await addChapters(env.DB, empty.id, chapters, '作り物の目次')

  // Assert
  const filled = { ...empty, chapters, contentsFrom: '作り物の目次' }
  expect(result).toEqual(some({ added: true, book: filled }))
  expect(await findBook(env.DB, empty.id)).toEqual(some(filled))
})

test('章がもうある本に足しても、章も出典も変わらない', async () => {
  // Arrange
  const before = book({ contentsFrom: '前の出典', chapters: [chapter({ thoughts: '前の感想' })] })
  await addBook(env.DB, before)

  // Act
  const result = await addChapters(env.DB, before.id, [chapter({}), chapter({})], '新しい出典')

  // Assert
  expect(result).toEqual(some({ added: false, book: before }))
})

test('ない本に章を足すと、none になる', async () => {
  // Act
  const result = await addChapters(env.DB, newBookId(), [chapter({})], null)

  // Assert
  expect(result).toEqual(none)
})

test.each(['あとで読む', '読んでいる', '見送り'] as const)(
  'まだ読み終えていない本は、「%s」に変えられる',
  async (state) => {
    // Arrange
    const unread = book({ chapters: [chapter({ thoughts: '章の感想' })] })
    await addBook(env.DB, unread)

    // Act
    const changed = await changeBookState(env.DB, unread.id, state)

    // Assert
    expect(changed).toMatchObject({ value: { id: unread.id, state } })
    expect(await findBook(env.DB, unread.id)).toEqual(some({ ...unread, reading: { state } }))
  },
)

test('読んだ本の状態は変えず、感想と評価を残す', async () => {
  // Arrange
  const finished = book({
    reading: {
      state: '読んだ',
      thoughts: '全体の感想',
      rating: '人に勧めたい',
      readOn: '2026-12-30',
    },
  })
  await addBook(env.DB, finished)

  // Act
  const changed = await changeBookState(env.DB, finished.id, 'あとで読む')

  // Assert
  expect(changed).toEqual(none)
  expect(await findBook(env.DB, finished.id)).toEqual(some(finished))
})

test('ない識別子を読むと、none になる', async () => {
  // Act
  const found = await findBook(env.DB, newBookId())

  // Assert
  expect(found).toEqual(none)
})

test.each([
  ['読んでいない本の評価', "state = 'あとで読む', rating = '人に勧めたい'"],
  ['暦にない読了日', "read_on = '2027-02-30'"],
  ['決めていない読む形', "format = '音声'"],
])('%sは、表に入らない', async (_, change) => {
  // Arrange
  const finished = { state: '読んだ', thoughts: null, rating: null, readOn: null } as const
  const added = book({ reading: finished })
  await addBook(env.DB, added)

  // Act
  const update = env.DB.prepare(`UPDATE books SET ${change} WHERE id = ?`).bind(added.id).run()

  // Assert
  await expect(update).rejects.toThrow('CHECK constraint failed')
})
