import { expect, test } from 'vitest'
import type { Book } from '../../src/domain/book'
import { newBookId } from '../../src/domain/book-id'
import { newImageId } from '../../src/domain/image-id'
import { bookPage } from '../../src/view/book-page'

const unread: Book = {
  id: newBookId(),
  title: '作り物の本',
  genre: null,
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
}

const finished: Book = {
  ...unread,
  genre: '開発',
  url: 'https://example.com/books/1',
  boughtAt: '作り物の即売会',
  boughtOn: '2026-11-29',
  format: '電子のみ',
  reading: {
    state: '読んだ',
    thoughts: '1行目\n**そのまま**',
    rating: '人に勧めたい',
    readOn: '2027-01-02',
  },
  chapters: [
    { title: 'はじめに', summary: null, thoughts: null, readOn: null, pages: null },
    {
      title: '第1章 作り物の題名',
      summary: '**要約**の文章',
      thoughts: '- 章の感想\n- **そのまま**',
      readOn: '2027-01-01',
      pages: '39〜48',
    },
  ],
}

test('書影がある本は、題名のすぐ前にその画像を出す', () => {
  // Arrange
  const cover = newImageId()

  // Act
  const page = bookPage({ ...unread, cover }).html

  // Assert
  expect(page).toMatch(
    new RegExp(`<img class="cover" src="/images/${cover}"[^>]*>\\s*<div>\\s*<h1>作り物の本</h1>`),
  )
})

test('書影がまだない本は、枠に「No Image」と出す', () => {
  // Act
  const page = bookPage(unread).html

  // Assert
  expect(page).toContain('<div class="cover" aria-hidden="true">No<br />Image</div>')
  expect(page).not.toContain('<img')
})

test('買った所、買った日、紙か電子かを出し、本の紹介へのリンクを付ける', () => {
  // Act
  const page = bookPage(finished).html

  // Assert
  expect(page).toContain('読んだ、開発、電子のみ、作り物の即売会、2026年11月29日に購入')
  expect(page).toContain('<a href="https://example.com/books/1">')
})

test('全体の感想と章の感想は本人の言葉なので、改行も記号も変えずに出す', () => {
  // Act
  const page = bookPage(finished).html

  // Assert
  expect(page).toContain('人に勧めたい、2027年1月2日に読了')
  expect(page).toContain('<p class="as-written">1行目\n**そのまま**</p>')
  expect(page).toContain('2027年1月1日に読了、39〜48ページ')
  expect(page).toContain('<p class="as-written">- 章の感想\n- **そのまま**</p>')
})

test('章の要約は閉じておき、要約のない章には、開く所を出さない', () => {
  // Act
  const page = bookPage(finished).html

  // Assert
  expect(page.match(/<details>/g)).toHaveLength(1)
  expect(page).toContain('<strong>要約</strong>の文章')
})

test.each([
  ['まだ読んでいない本', unread],
  [
    '読んだことだけが分かる本',
    { ...unread, reading: { state: '読んだ', thoughts: null, rating: null, readOn: null } } as Book,
  ],
])('%sには、感想の見出しを出さず、目次がないことを書く', (_, book) => {
  // Act
  const page = bookPage(book).html

  // Assert
  expect(page).not.toContain('全体の感想')
  expect(page).not.toContain('読む前のガイド')
  expect(page).toContain('目次は、まだありません。')
})
