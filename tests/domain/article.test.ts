import { expect, test } from 'vitest'
import { createArticle } from '../../src/domain/article'

test('新しい記事は、「あとで読む」から始まる', () => {
  // Arrange
  const written = {
    url: 'https://example.com/posts/1',
    title: '作り物の記事',
    genre: '開発',
    foundBy: '自分',
    summary: '作り物の概要',
    guide: '作り物のガイド',
  } as const

  // Act
  const article = createArticle('作り物の識別子', new Date('2026-12-31T00:00:00.000Z'), written)

  // Assert
  expect(article).toEqual({
    ...written,
    id: '作り物の識別子',
    addedAt: '2026-12-31T00:00:00.000Z',
    reading: { state: 'あとで読む' },
  })
})
