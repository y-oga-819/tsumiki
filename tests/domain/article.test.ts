import { expect, test } from 'vitest'
import { createArticle } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'

test('新しい記事は、「あとで読む」から始まる', () => {
  // Arrange
  const id = newArticleId()
  const written = {
    url: 'https://example.com/posts/1',
    title: '作り物の記事',
    genre: '開発',
    foundBy: '自分',
    summary: '作り物の概要',
    guide: '作り物のガイド',
  } as const

  // Act
  const article = createArticle(id, new Date('2026-12-31T00:00:00.000Z'), written)

  // Assert
  expect(article).toEqual({
    ...written,
    id,
    addedAt: '2026-12-31T00:00:00.000Z',
    xPost: null,
    reading: { state: 'あとで読む' },
  })
})
