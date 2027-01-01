import { expect, test } from 'vitest'
import { newBookId } from '../../src/domain/book-id'
import { newImageId } from '../../src/domain/image-id'
import { bookList } from '../../src/view/book-list'

const book = {
  id: newBookId(),
  title: '作り物の本',
  genre: '開発',
  summary: null,
  boughtAt: '作り物の即売会',
  boughtOn: '2026-11-29',
  cover: null,
  state: '読んだ',
  rating: '人に勧めたい',
} as const

test('本のジャンル、買った所、評価、題名を出す', () => {
  // Act
  const list = bookList('すべて', { books: [book], hasMore: false }).html

  // Assert
  expect(list).toContain('>開発</span>')
  expect(list).toContain('<span>作り物の即売会</span>')
  expect(list).toContain('>人に勧めたい</span>')
  expect(list).toContain(`<a href="/books/${book.id}">作り物の本</a>`)
})

test('概要がない本には、概要の行を出さない', () => {
  // Act
  const list = bookList('すべて', { books: [book], hasMore: false }).html

  // Assert
  expect(list).not.toContain('class="summary"')
})

test.each([
  ['評価がない本には、状態', { ...book, state: '読んでいる', rating: null }, '>読んでいる</span>'],
  ['買った所が分からない本には、買った日', { ...book, boughtAt: null }, '<span>2026/11/29</span>'],
] as const)('%sを代わりに出す', (_, shown, expected) => {
  // Act
  const list = bookList('すべて', { books: [shown], hasMore: false }).html

  // Assert
  expect(list).toContain(expected)
})

test('書影がある本は、その画像を出す', () => {
  // Arrange
  const cover = newImageId()

  // Act
  const list = bookList('すべて', { books: [{ ...book, cover }], hasMore: false }).html

  // Assert
  expect(list).toContain(`<img class="cover" src="/images/${cover}" alt="" loading="lazy" />`)
})

test('書影がまだない本は、枠に「No Image」と出す', () => {
  // Act
  const list = bookList('すべて', { books: [book], hasMore: false }).html

  // Assert
  expect(list).toContain('<div class="cover" aria-hidden="true">No<br />Image</div>')
  expect(list).not.toContain('<img')
})

test('今の絞り込みと、本のタブに印を付ける', () => {
  // Act
  const list = bookList('読んでいる', { books: [], hasMore: false }).html

  // Assert
  expect(list).toContain('<a href="/books" aria-current="page">本</a>')
  expect(list).toContain('<a href="/books/reading" aria-current="page">読んでいる</a>')
  expect(list).toContain('「読んでいる」の本はありません。')
})
