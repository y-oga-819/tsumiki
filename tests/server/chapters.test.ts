import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { none, some } from '../../src/option'
import { createBook, type NewBook } from '../../src/domain/book'
import { newBookId } from '../../src/domain/book-id'
import { addBook, findBook } from '../../src/server/books'
import { addChapterThoughts, writeChapterSummary } from '../../src/server/chapters'

// 「第1章」が目次の2番目にあり、「まとめ」が2つある本
const addBookWith = (state: NewBook['state'] = 'あとで読む') =>
  addBook(
    env.DB,
    createBook(newBookId(), new Date('2026-12-31'), {
      title: crypto.randomUUID(),
      genre: null,
      summary: null,
      url: null,
      guide: null,
      boughtAt: null,
      boughtOn: null,
      format: null,
      contentsFrom: null,
      state,
      chapters: ['はじめに', '第1章', 'まとめ', 'まとめ'].map((title) => ({
        title,
        summary: '作り物の要約',
      })),
    }),
  ).then((result) => result.book)

const FIRST = { position: 2, title: '第1章' }

const notes = { thoughts: '作り物の感想', readOn: '2027-01-01', pages: '1〜10' } as const

test('章の感想を書くと、その章だけに入り、本は「読んでいる」になる', async () => {
  // Arrange
  const book = await addBookWith()

  // Act
  const written = await addChapterThoughts(env.DB, book.id, { ...notes, chapter: FIRST })

  // Assert
  expect(written).toEqual(some({ id: book.id, chapter: { ...FIRST, ...notes } }))
  expect(await findBook(env.DB, book.id)).toEqual(
    some({
      ...book,
      reading: { state: '読んでいる' },
      chapters: book.chapters.map((chapter, index) =>
        index === 1 ? { ...chapter, ...notes } : chapter,
      ),
    }),
  )
})

test('感想の空白や改行は、そのまま残す', async () => {
  // Arrange
  const book = await addBookWith()
  const thoughts = '  - 1行目\n\n\n2行目。 \n'

  // Act
  const written = await addChapterThoughts(env.DB, book.id, { ...notes, chapter: FIRST, thoughts })

  // Assert
  expect(written).toMatchObject({ value: { chapter: { thoughts } } })
})

test.each([
  [
    '感想だけを足すと、前の感想の下に入り、読み終えた日とページは残る',
    { thoughts: '2つ目', readOn: null, pages: null },
    { ...notes, thoughts: '作り物の感想\n\n2つ目' },
  ],
  [
    '日とページだけを書くと、前の感想は残る',
    { thoughts: null, readOn: '2027-01-02', pages: '1〜12' } as const,
    { thoughts: '作り物の感想', readOn: '2027-01-02', pages: '1〜12' },
  ],
  ['同じ呼び出しがもう1度届いても、感想を2つにしない', notes, notes],
])('%s', async (_, arrived, expected) => {
  // Arrange
  const book = await addBookWith()
  await addChapterThoughts(env.DB, book.id, { ...notes, chapter: FIRST })

  // Act
  const written = await addChapterThoughts(env.DB, book.id, { ...arrived, chapter: FIRST })

  // Assert
  expect(written).toEqual(some({ id: book.id, chapter: { ...FIRST, ...expected } }))
})

test('同時に届いた感想は、どちらも残る', async () => {
  // Arrange
  const book = await addBookWith()

  // Act
  await Promise.all(
    ['朝の感想', '夜の感想'].map((thoughts) =>
      addChapterThoughts(env.DB, book.id, { ...notes, chapter: FIRST, thoughts }),
    ),
  )

  // Assert
  const thoughts = await findBook(env.DB, book.id).map((found) => found.chapters[1]?.thoughts)
  expect(thoughts).toEqual(some(expect.stringContaining('朝の感想')))
  expect(thoughts).toEqual(some(expect.stringContaining('夜の感想')))
})

test('同じ題名の章が2つあっても、番号の合うほうだけに書く', async () => {
  // Arrange
  const book = await addBookWith()

  // Act
  await addChapterThoughts(env.DB, book.id, { ...notes, chapter: { position: 4, title: 'まとめ' } })

  // Assert
  const found = await findBook(env.DB, book.id).map((read) =>
    read.chapters.map((chapter) => chapter.thoughts),
  )
  expect(found).toEqual(some([null, null, null, '作り物の感想']))
})

test('番号と題名が違う章を指していれば、章にも本にも何も書かない', async () => {
  // Arrange
  const book = await addBookWith()

  // Act
  const written = await addChapterThoughts(env.DB, book.id, {
    ...notes,
    chapter: { ...FIRST, position: 1 },
  })

  // Assert
  expect(written).toEqual(none)
  expect(await findBook(env.DB, book.id)).toEqual(some(book))
})

test('見送った本でも、章の感想を書くと「読んでいる」に戻る', async () => {
  // Arrange
  const book = await addBookWith('見送り')

  // Act
  await addChapterThoughts(env.DB, book.id, { ...notes, chapter: FIRST })

  // Assert
  expect(await findBook(env.DB, book.id).map((found) => found.reading)).toEqual(
    some({ state: '読んでいる' }),
  )
})

test('読んだ本の章に感想を足しても、「読んだ」と全体の感想は変わらない', async () => {
  // Arrange
  const reading = {
    state: '読んだ',
    thoughts: '全体の感想',
    rating: '人に勧めたい',
    readOn: '2026-12-30',
  } as const
  const book = { ...(await addBookWith()), id: newBookId(), title: crypto.randomUUID(), reading }
  await addBook(env.DB, book)

  // Act
  await addChapterThoughts(env.DB, book.id, { ...notes, chapter: FIRST })

  // Assert
  expect(await findBook(env.DB, book.id).map((found) => found.reading)).toEqual(some(reading))
})

test('要約を書くと、その章の前の要約だけが置き換わり、感想と本の状態は変わらない', async () => {
  // Arrange
  const added = await addBookWith()
  await addChapterThoughts(env.DB, added.id, { ...notes, chapter: FIRST })
  const before = await findBook(env.DB, added.id)

  // Act
  const written = await writeChapterSummary(env.DB, added.id, {
    chapter: FIRST,
    summary: '新しい要約',
  })

  // Assert
  expect(written).toEqual(some({ id: added.id, chapter: { ...FIRST, summary: '新しい要約' } }))
  expect(await findBook(env.DB, added.id)).toEqual(
    before.map((book) => ({
      ...book,
      chapters: book.chapters.map((chapter, index) =>
        index === 1 ? { ...chapter, summary: '新しい要約' } : chapter,
      ),
    })),
  )
})

test('番号と題名が違う章を指していれば、要約も書かない', async () => {
  // Arrange
  const book = await addBookWith()

  // Act
  const written = await writeChapterSummary(env.DB, book.id, {
    chapter: { ...FIRST, position: 1 },
    summary: '新しい要約',
  })

  // Assert
  expect(written).toEqual(none)
  expect(await findBook(env.DB, book.id)).toEqual(some(book))
})
