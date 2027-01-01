import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { articleList } from '../../src/view/article-list'

const item = {
  id: newArticleId(),
  title: '作り物の記事',
  url: 'https://example.com/posts/1',
  genre: '開発',
  summary: '作り物の概要',
  // 日本では、もう1月2日
  addedAt: '2027-01-01T15:00:00.000Z',
  rating: null,
} as const

test('記事の題名、概要、サイト、ジャンル、日本の日付を出す', () => {
  // Act
  const list = articleList('あとで読む', { articles: [item], hasMore: false }).html

  // Assert
  expect(list).toContain(`<a href="/articles/${item.id}">作り物の記事</a>`)
  expect(list).toContain('作り物の概要')
  expect(list).toContain('>開発</span>')
  expect(list).toContain('>example.com</span>')
  expect(list).toContain('>2027/1/2</span>')
})

test('ジャンルがなければ飛ばし、評価があれば出す', () => {
  // Arrange
  const rated = { ...item, genre: null, rating: '人に勧めたい' } as const

  // Act
  const list = articleList('読んだ', { articles: [rated], hasMore: false }).html

  // Assert
  expect(list).not.toContain('class="genre"')
  expect(list).toContain('>人に勧めたい</span>')
})

test('今の一覧にだけ、印を付ける', () => {
  // Act
  const list = articleList('読んだ', { articles: [], hasMore: false }).html

  // Assert
  expect(list).toContain('<a href="/finished" aria-current="page">読んだ</a>')
  expect(list).toContain('<a href="/">あとで読む</a>')
})

test('記事がなければ、ないと書く', () => {
  // Act
  const list = articleList('あとで読む', { articles: [], hasMore: false }).html

  // Assert
  expect(list).toContain('「あとで読む」の記事はありません。')
})

test('続きがあるときは、全部ではないと書く', () => {
  // Act
  const list = articleList('あとで読む', { articles: [item], hasMore: true }).html

  // Assert
  expect(list).toContain('新しい1本だけを出しています。')
})
