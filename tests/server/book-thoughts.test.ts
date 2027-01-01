import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { none, some } from '../../src/option'
import { createBook } from '../../src/domain/book'
import { newBookId } from '../../src/domain/book-id'
import { addBook, addBookThoughts, findBook, rateBook } from '../../src/server/books'

const addReading = () =>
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
      state: '読んでいる',
      chapters: [{ title: '第1章', summary: null }],
    }),
  ).then((result) => result.book)

const written = { thoughts: ' 作り物の感想\n\n2行目。\n', readOn: '2027-01-01' } as const

test('全体の感想を書くと、空白や改行もそのままで、「読んだ」になる', async () => {
  // Arrange
  const book = await addReading()

  // Act
  const result = await addBookThoughts(env.DB, book.id, written)

  // Assert
  expect(result).toMatchObject({ value: { id: book.id, state: '読んだ', ...written } })
  expect(await findBook(env.DB, book.id)).toEqual(
    some({
      ...book,
      reading: { state: '読んだ', rating: null, ...written },
    }),
  )
})

test('感想も日も渡さなくても、「読んだ」にできる', async () => {
  // Arrange
  const book = await addReading()

  // Act
  await addBookThoughts(env.DB, book.id, { thoughts: null, readOn: null })

  // Assert
  expect(await findBook(env.DB, book.id).map((found) => found.reading)).toEqual(
    some({
      state: '読んだ',
      thoughts: null,
      rating: null,
      readOn: null,
    }),
  )
})

test('感想を足すと、前の感想の下に入り、評価と読了日は残る', async () => {
  // Arrange
  const book = await addReading()
  await addBookThoughts(env.DB, book.id, { thoughts: '1つ目', readOn: '2027-01-01' })
  await rateBook(env.DB, book.id, '人に勧めたい')

  // Act
  await addBookThoughts(env.DB, book.id, { thoughts: '2つ目', readOn: null })

  // Assert
  expect(await findBook(env.DB, book.id).map((found) => found.reading)).toEqual(
    some({
      state: '読んだ',
      thoughts: '1つ目\n\n2つ目',
      rating: '人に勧めたい',
      readOn: '2027-01-01',
    }),
  )
})

test('評価を付け直すと、置き換わる', async () => {
  // Arrange
  const book = await addReading()
  await addBookThoughts(env.DB, book.id, written)
  await rateBook(env.DB, book.id, '合わなかった')

  // Act
  const result = await rateBook(env.DB, book.id, '読んでよかった')

  // Assert
  expect(result).toMatchObject({ value: { id: book.id, rating: '読んでよかった' } })
})

test('まだ読み終えていない本に、評価は付けられない', async () => {
  // Arrange
  const book = await addReading()

  // Act
  const result = await rateBook(env.DB, book.id, '人に勧めたい')

  // Assert
  expect(result).toEqual(none)
  expect(await findBook(env.DB, book.id)).toEqual(some(book))
})

test('ない本に感想を書くと、none を返す', async () => {
  // Act
  const result = await addBookThoughts(env.DB, newBookId(), written)

  // Assert
  expect(result).toEqual(none)
})
