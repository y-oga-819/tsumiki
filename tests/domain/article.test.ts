import { expect, test } from 'vitest'
import { createArticle, markOf } from '../../src/domain/article'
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

const xPost = { postedOn: '2026-03-05', comment: null } as const

test.each([
  ['紹介していなければ、見つけた人', { xPost: null, state: 'あとで読む' }, 'Claude'],
  [
    '紹介していて、まだ読んでいなければ、Xで紹介済み',
    { xPost, state: 'あとで読む' },
    'Xで紹介済み',
  ],
  ['紹介していて、見送ったなら、Xで紹介済み', { xPost, state: '見送り' }, 'Xで紹介済み'],
  ['紹介していても、読んだあとは、見つけた人', { xPost, state: '読んだ' }, 'Claude'],
] as const)('記事の印は、%s', (_, article, expected) => {
  // Act & Assert
  expect(markOf({ foundBy: 'Claude', ...article })).toBe(expected)
})
