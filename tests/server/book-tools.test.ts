import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newBookId, toBookId } from '../../src/domain/book-id'
import { newImageId } from '../../src/domain/image-id'
import { some } from '../../src/option'
import { findBook } from '../../src/server/books'
import { callFromClaude, connectAsOwner } from './claude'

const book = {
  title: '作り物の本',
  genre: '開発',
  summary: '作り物の概要',
  url: null,
  guide: null,
  boughtAt: '作り物の即売会',
  boughtOn: '2026-11-29',
  format: '電子のみ',
  contentsFrom: '作り物の目次',
  addedAt: '2026-12-28T22:36:48.727Z',
  reading: {
    state: '読んだ',
    thoughts: ' 全体の感想\n',
    rating: '人に勧めたい',
    readOn: '2026-12-30',
  },
  chapters: [
    {
      title: '第1章 作り物の題名',
      summary: '作り物の要約',
      thoughts: '- 章の感想\n',
      readOn: '2026-12-28',
      pages: '39〜48',
    },
  ],
}

// Claudeとしてつなぎ、ツールを1つ呼んで、返事の文字を受け取る
const call = (name: string, asked: object) =>
  connectAsOwner()
    .then((tokens) => callFromClaude(tokens.access_token, 'tools/call', { name, arguments: asked }))
    .then((response) => response.text())

// 返事の中から、画面で開くURLの最後にある識別子を取り出す
const idIn = (text: string) => /tsumiki\.example\/books\/([\da-f-]+)/.exec(text)?.[1] ?? ''

// 新しい本を足すときに、Claudeが渡すもの
const newBook = {
  title: '新しく足す本',
  genre: '開発',
  summary: '作り物の概要',
  url: 'https://example.com/books/1',
  guide: null,
  boughtAt: '作り物の店',
  boughtOn: '2026-12-31',
  format: '紙のみ',
  contentsFrom: '作り物の目次',
  chapters: [{ title: 'はじめに' }, { title: '第1章', summary: '作り物の要約' }],
}

test('新しい本は、状態を渡さなければ「あとで読む」で、感想のない章と一緒に入る', async () => {
  // Arrange
  const unread = { thoughts: null, readOn: null, pages: null }

  // Act
  const id = idIn(await call('add_book', newBook))

  // Assert
  expect(await toBookId(id).asyncAndThen((known) => findBook(env.DB, known))).toEqual(
    some({
      ...newBook,
      id,
      addedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      cover: null,
      reading: { state: 'あとで読む' },
      chapters: [
        { title: 'はじめに', summary: null, ...unread },
        { title: '第1章', summary: '作り物の要約', ...unread },
      ],
    }),
  )
})

test('題名が同じ本を足すと、足さずに、前の本を感想ごと返す', async () => {
  // Arrange
  await call('import_book', { ...book, title: '前からある本' })

  // Act
  const text = await call('add_book', { ...newBook, title: '前からある本' })

  // Assert
  expect(text).toContain(String.raw`\"added\":false`)
  expect(text).toContain('章の感想')
})

test.each([
  ['読んだ', { state: '読んだ' }],
  ['暦にない日付', { boughtOn: '2026-02-30' }],
])('%sの新しい本は、足さずに断る', async (_, broken) => {
  // Act
  const text = await call('add_book', { ...newBook, title: crypto.randomUUID(), ...broken })

  // Assert
  expect(text).toContain('"isError":true')
})

test('目次が分からないまま足した本に、あとから目次を足せる', async () => {
  // Arrange
  const unknown = { ...newBook, title: '目次があとから分かる本', contentsFrom: null, chapters: [] }
  const bookId = idIn(await call('add_book', unknown))

  // Act
  const text = await call('add_chapters', {
    id: bookId,
    contentsFrom: '作り物の目次',
    chapters: [{ title: 'はじめに' }],
  })

  // Assert
  expect(text).toContain(String.raw`\"added\":true`)
  expect(text).toContain('はじめに')
})

test('読み終えた本に感想を書くと、書いたあとの感想を返す', async () => {
  // Arrange
  const bookId = idIn(await call('add_book', { ...newBook, title: '読み終える本' }))
  const written = { id: bookId, thoughts: '作り物の感想', readOn: '2027-01-01' }

  // Act
  const text = await call('add_book_thoughts', written)

  // Assert
  expect(text).toContain(String.raw`\"state\":\"読んだ\"`)
  expect(text).toContain('作り物の感想')
})

test('読んだ本に、評価を付けられる', async () => {
  // Arrange
  const bookId = idIn(await call('import_book', { ...book, title: '評価を変える本', chapters: [] }))

  // Act
  const text = await call('rate_book', { id: bookId, rating: '合わなかった' })

  // Assert
  expect(text).toContain('合わなかった')
})

test('本に書影を付けると、前の書影と入れ替わる', async () => {
  // Arrange
  const bookId = idIn(await call('add_book', { ...newBook, title: '書影を付け直す本' }))
  const cover = newImageId()
  await call('set_book_cover', { id: bookId, cover: `/images/${newImageId()}` })

  // Act
  const text = await call('set_book_cover', { id: bookId, cover: `/images/${cover}` })

  // Assert
  expect(text).toContain(String.raw`\"cover\":\"${cover}\"`)
})

test.each([
  ['ない本', { id: newBookId(), cover: `/images/${newImageId()}` }, 'の本はありません'],
  [
    'ほかのサイトの画像',
    { id: newBookId(), cover: 'https://example.com/cover.jpg' },
    'prepare_image_uploads が返した image',
  ],
])('%sに書影を付けようとすると、理由を返して断る', async (_, asked, reason) => {
  // Act
  const text = await call('set_book_cover', asked)

  // Assert
  expect(text).toContain('"isError":true')
  expect(text).toContain(reason)
})

test('読み終えていない本に評価を付けると、断る', async () => {
  // Arrange
  const bookId = idIn(await call('add_book', { ...newBook, title: '途中の本' }))

  // Act
  const text = await call('rate_book', { id: bookId, rating: '人に勧めたい' })

  // Assert
  expect(text).toContain(`${bookId} の、読み終えた本はありません`)
})

test('読むのをやめた本を、「見送り」にできる', async () => {
  // Arrange
  const bookId = idIn(await call('add_book', { ...newBook, title: '見送る本' }))

  // Act
  const text = await call('change_book_state', { id: bookId, state: '見送り' })

  // Assert
  expect(text).toContain(String.raw`\"state\":\"見送り\"`)
})

test('読んだ本を「あとで読む」に戻そうとすると、断る', async () => {
  // Arrange
  const bookId = idIn(await call('import_book', { ...book, title: '戻せない本' }))

  // Act
  const text = await call('change_book_state', { id: bookId, state: 'あとで読む' })

  // Assert
  expect(text).toContain('読んだ本は、ほかの状態に戻せません')
})

test('Notionから移した本は、足した日も、章と全体の感想も、元のまま入る', async () => {
  // Arrange
  const id = idIn(await call('import_book', book))

  // Act
  const found = await toBookId(id).asyncAndThen((known) => findBook(env.DB, known))

  // Assert
  expect(found).toEqual(some({ id, cover: null, ...book }))
})

test('題名だけを渡した章は、要約も感想もない章になる', async () => {
  // Arrange
  const asked = { ...book, title: '目次だけの本', chapters: [{ title: 'はじめに' }] }

  // Act
  const text = await call('import_book', asked)

  // Assert
  expect(text).toContain(
    String.raw`\"chapters\":[{\"title\":\"はじめに\",\"summary\":null,\"thoughts\":null`,
  )
})

test('移した本は、一覧に出て、章までは出ない', async () => {
  // Arrange
  await call('import_book', { ...book, title: '一覧に出す本' })

  // Act
  const text = await call('list_books', { state: '読んだ' })

  // Assert
  expect(text).toContain('一覧に出す本')
  expect(text).not.toContain('章の感想')
})

test('1冊読むと、章の感想まで読める', async () => {
  // Arrange
  const bookId = idIn(await call('import_book', { ...book, title: '1冊で読む本' }))

  // Act
  const text = await call('read_book', { id: bookId })

  // Assert
  expect(text).toContain('章の感想')
})

test('ない識別子を読むと、ないと答える', async () => {
  // Arrange
  const bookId = newBookId()

  // Act
  const text = await call('read_book', { id: bookId })

  // Assert
  expect(text).toContain(`${bookId} の本はありません`)
})

test.each([
  ['暦にない日付', { boughtOn: '2026-02-30' }],
  ['空の感想', { chapters: [{ title: '第1章', thoughts: ' ' }] }],
  ['決めていない状態', { reading: { state: '積んでいる' } }],
])('%sの本は、移さずに断る', async (_, broken) => {
  // Act
  const text = await call('import_book', { ...book, title: crypto.randomUUID(), ...broken })

  // Assert
  expect(text).toContain('"isError":true')
})
