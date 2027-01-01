import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { none, some } from '../../src/option'
import { newArticleId } from '../../src/domain/article-id'
import { createArticle } from '../../src/domain/article'
import { addArticle, addThoughts, findArticle, rateArticle } from '../../src/server/articles'

const addUnread = () =>
  addArticle(
    env.DB,
    createArticle(newArticleId(), new Date('2026-12-31'), {
      url: `https://example.com/${crypto.randomUUID()}`,
      title: crypto.randomUUID(),
      genre: null,
      foundBy: '自分',
      summary: '作り物の概要',
      guide: '作り物のガイド',
    }),
  ).then((result) => result.article)

const written = { thoughts: '作り物の感想', uses: '特になし', wantsReread: false }

test('感想を書くと、その日に読んだ記事になる', async () => {
  // Arrange
  const article = await addUnread()

  // Act
  const result = await addThoughts(env.DB, article.id, written, '2027-01-01')

  // Assert
  expect(result).toEqual(
    some({
      ...article,
      reading: { state: '読んだ', ...written, rating: null, readOn: '2027-01-01' },
    }),
  )
})

test('感想の空白や改行は、そのまま残す', async () => {
  // Arrange
  const article = await addUnread()
  const thoughts = '  1行目\n\n\n2行目。 \n'

  // Act
  const result = await addThoughts(env.DB, article.id, { ...written, thoughts }, '2027-01-01')

  // Assert
  expect(result).toMatchObject({ value: { reading: { thoughts } } })
})

test('感想を足すと、前の感想の下に入り、評価と読了日と読み返したいは残る', async () => {
  // Arrange
  const article = await addUnread()
  const first = { ...written, thoughts: '1つ目', wantsReread: true }
  await addThoughts(env.DB, article.id, first, '2027-01-01')
  await rateArticle(env.DB, article.id, '人に勧めたい')
  const second = { thoughts: '2つ目', uses: '作り物の場面', wantsReread: false }

  // Act
  const result = await addThoughts(env.DB, article.id, second, '2027-01-02')

  // Assert
  expect(result.map((article) => article.reading)).toEqual(
    some({
      state: '読んだ',
      thoughts: '1つ目\n\n2つ目',
      uses: '作り物の場面',
      rating: '人に勧めたい',
      readOn: '2027-01-01',
      wantsReread: true,
    }),
  )
})

test.each([
  ['1つ目の感想', ['同じ感想', '同じ感想'], '同じ感想'],
  ['足した感想', ['前の感想', '同じ感想', '同じ感想'], '前の感想\n\n同じ感想'],
])('%sがもう1度届いても、2つにしない', async (_, arrived, expected) => {
  // Arrange
  const article = await addUnread()

  // Act
  await arrived.reduce(
    (before, thoughts) =>
      before.then(() => addThoughts(env.DB, article.id, { ...written, thoughts }, '2027-01-01')),
    Promise.resolve<unknown>(null),
  )

  // Assert
  expect(await findArticle(env.DB, article.id).map((found) => found.reading)).toMatchObject({
    value: {
      thoughts: expected,
    },
  })
})

test('前の感想の終わりと同じ言葉でも、別の感想なら足す', async () => {
  // Arrange
  const article = await addUnread()
  await addThoughts(env.DB, article.id, { ...written, thoughts: '面白かった' }, '2027-01-01')

  // Act
  const result = await addThoughts(
    env.DB,
    article.id,
    { ...written, thoughts: 'かった' },
    '2027-01-01',
  )

  // Assert
  expect(result).toMatchObject({ value: { reading: { thoughts: '面白かった\n\nかった' } } })
})

test('同時に届いた感想は、どちらも残る', async () => {
  // Arrange
  const article = await addUnread()

  // Act
  await Promise.all(
    ['朝の感想', '夜の感想'].map((thoughts) =>
      addThoughts(env.DB, article.id, { ...written, thoughts }, '2027-01-01'),
    ),
  )

  // Assert
  const reading = await findArticle(env.DB, article.id).map((found) => found.reading)
  expect(reading).toMatchObject({ value: { thoughts: expect.stringContaining('朝の感想') } })
  expect(reading).toMatchObject({ value: { thoughts: expect.stringContaining('夜の感想') } })
})

test('まだ読んでいない記事に、評価は付けられない', async () => {
  // Arrange
  const article = await addUnread()

  // Act
  const result = await rateArticle(env.DB, article.id, '人に勧めたい')

  // Assert
  expect(result).toEqual(none)
  expect(await findArticle(env.DB, article.id)).toEqual(some(article))
})

test('ない記事に感想を書くと、none を返す', async () => {
  // Act
  const result = await addThoughts(env.DB, newArticleId(), written, '2027-01-01')

  // Assert
  expect(result).toEqual(none)
})
