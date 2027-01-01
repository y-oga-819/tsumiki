import { expect, test } from 'vitest'
import { newBookId } from '../../src/domain/book-id'
import { callFromClaude, connectAsOwner } from './claude'

// Claudeとしてつなぎ、ツールを1つ呼んで、返事の文字を受け取る
const call = (name: string, asked: object) =>
  connectAsOwner()
    .then((tokens) => callFromClaude(tokens.access_token, 'tools/call', { name, arguments: asked }))
    .then((response) => response.text())

// 章が2つある本を足して、識別子を返す
const addBook = () =>
  call('add_book', {
    title: crypto.randomUUID(),
    genre: null,
    summary: null,
    url: null,
    guide: null,
    boughtAt: null,
    boughtOn: null,
    format: null,
    contentsFrom: null,
    chapters: [{ title: 'はじめに' }, { title: '第1章' }],
  }).then((text) => /tsumiki\.example\/books\/([\da-f-]+)/.exec(text)?.[1] ?? '')

const FIRST = { position: 2, title: '第1章' }

const thoughts = { thoughts: '作り物の感想', readOn: '2027-01-01', pages: null }

test('read_book が返した番号と題名で、章に感想を書ける', async () => {
  // Arrange
  const id = await addBook()
  const read = await call('read_book', { id })

  // Act
  const text = await call('add_chapter_thoughts', { id, chapter: FIRST, ...thoughts })

  // Assert
  expect(read).toContain(String.raw`\"position\":2,\"title\":\"第1章\"`)
  expect(text).toContain('作り物の感想')
  expect(text).toContain(`https://tsumiki.example/books/${id}`)
})

test.each([
  ['番号と題名が合わない章', { chapter: { ...FIRST, position: 1 } }],
  ['ない本の章', { id: newBookId(), chapter: FIRST }],
])('%sには書かず、確かめ方を返す', async (_, wrong) => {
  // Arrange
  const id = await addBook()

  // Act
  const text = await call('add_chapter_thoughts', { id, ...thoughts, ...wrong })

  // Assert
  expect(text).toContain('read_book で、章の番号と題名を確かめてください')
})

test('要約を書くと、書いたあとの章を返す', async () => {
  // Arrange
  const asked = { id: await addBook(), chapter: FIRST }

  // Act
  const text = await call('write_chapter_summary', { ...asked, summary: '作り物の要約' })

  // Assert
  expect(text).toContain(String.raw`\"title\":\"第1章\",\"summary\":\"作り物の要約\"`)
})

test('空の感想は、書かずに断る', async () => {
  // Arrange
  const asked = { id: await addBook(), chapter: FIRST, ...thoughts, thoughts: ' ' }

  // Act
  const text = await call('add_chapter_thoughts', asked)

  // Assert
  expect(text).toContain('"isError":true')
})
