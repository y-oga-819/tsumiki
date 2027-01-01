import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newBookId, toBookId } from '../../src/domain/book-id'
import { Option } from '../../src/option'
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

test('Notionから移した本は、足した日も、章と全体の感想も、元のまま入る', async () => {
  // Arrange
  const bookId = toBookId(idIn(await call('import_book', book)))

  // Act
  const found = await Option.chain(bookId).andThen((known) => findBook(env.DB, known)).value

  // Assert
  expect(found).toEqual({ id: bookId, ...book })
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
