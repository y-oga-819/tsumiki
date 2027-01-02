import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { home } from '../../src/view/home'

test('あとで読む記事と、「まとめ」へのリンクを出す', () => {
  // Arrange
  const id = newArticleId()

  // Act
  const page = home([
    {
      id,
      title: '作り物の記事',
      url: 'https://example.com/posts/1',
      genre: null,
      foundBy: '自分',
      summary: '作り物の概要',
      addedAt: '2027-01-01T00:00:00.000Z',
      xPost: null,
      state: 'あとで読む',
      rating: null,
    },
  ]).html

  // Assert
  expect(page).toContain(`<a href="/articles/${id}">作り物の記事</a>`)
  expect(page).toContain('<a href="/digests">まとめ</a>')
})

test('あとで読む記事がなければ、ないと書く', () => {
  // Act
  const page = home([]).html

  // Assert
  expect(page).toContain('あとで読む記事はありません。')
})
