import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { some } from '../../src/option'
import type { Article } from '../../src/domain/article'
import { addArticle, ALL, findArticle, listArticles } from '../../src/server/articles'

const article = (changes: Partial<Omit<Article, 'summary' | 'guide' | 'xPost'>>): Article => ({
  id: newArticleId(),
  url: `https://example.com/${crypto.randomUUID()}`,
  title: crypto.randomUUID(),
  genre: '開発',
  foundBy: '自分',
  summary: '作り物の概要',
  guide: '作り物のガイド',
  addedAt: '2026-12-31T00:00:00.000Z',
  xPost: null,
  reading: { state: 'あとで読む' },
  ...changes,
})

test('新しい記事は、そのまま足される', async () => {
  // Arrange
  const added = article({})

  // Act
  const result = await addArticle(env.DB, added)

  // Assert
  expect(result).toEqual({ added: true, article: added })
})

test('同じ記事がもうあれば、足さずに、前の感想と評価を返す', async () => {
  // Arrange
  const before = article({
    url: 'https://example.com/posts/read',
    reading: {
      state: '読んだ',
      thoughts: '作り物の感想',
      uses: '特になし',
      rating: '読んでよかった',
      readOn: '2026-12-31',
      wantsReread: true,
    },
  })
  await addArticle(env.DB, before)

  // Act
  const result = await addArticle(
    env.DB,
    article({ url: 'https://example.com/posts/read/?utm_source=x' }),
  )

  // Assert
  expect(result).toEqual({ added: false, because: '同じURL', article: before })
})

test('同じ記事を同時に足しても、1本だけ入る', async () => {
  // Arrange
  const url = 'https://example.com/posts/race'

  // Act
  const results = await Promise.all(
    [1, 2, 3].map(() => addArticle(env.DB, article({ url, title: '同時に足す記事' }))),
  )

  // Assert
  expect(results.filter((result) => result.added)).toHaveLength(1)
  expect(new Set(results.map((result) => result.article.id)).size).toBe(1)
})

test('URLが違っても題名が同じなら、足さずに前の記事を返す', async () => {
  // Arrange
  const before = article({ title: 'Same Title' })
  await addArticle(env.DB, before)

  // Act
  const result = await addArticle(env.DB, article({ title: 'same title' }))

  // Assert
  expect(result).toEqual({ added: false, because: '同じ題名', article: before })
})

test('題名が同じでも、別の記事だと分かっていれば足せる', async () => {
  // Arrange
  await addArticle(env.DB, article({ title: 'ふりかえり' }))

  // Act
  const result = await addArticle(env.DB, article({ title: 'ふりかえり' }), true)

  // Assert
  expect(result.added).toBe(true)
})

test.each([
  ['ひとことのある投稿', { postedOn: '2026-03-05', comment: '1行目\n作り物のひとこと ' }],
  ['リンクだけの投稿', { postedOn: '2026-03-06', comment: null }],
] as const)('概要とガイドがまだない、Xで紹介した記事を、%sのまま読める', async (_, xPost) => {
  // Arrange
  const added = { ...article({}), summary: null, guide: null, xPost }

  // Act
  await addArticle(env.DB, added)

  // Assert
  expect(await findArticle(env.DB, added.id)).toEqual(some(added))
  const listed = await listArticles(
    env.DB,
    { state: ALL, genre: ALL, foundBy: ALL, onlyOnX: false },
    100,
  )
  expect(listed.articles.find((each) => each.id === added.id)).toMatchObject({
    summary: null,
    hasGuide: false,
    xPost,
  })
})
