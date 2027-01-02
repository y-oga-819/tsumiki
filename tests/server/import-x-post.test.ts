import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { type Article, createArticle } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { some } from '../../src/option'
import { addArticle, findArticle } from '../../src/server/articles'
import { callFromClaude, connectAsOwner } from './claude'

// テストごとに、URLと題名が重ならない投稿を作る
const post = (comment: string | null = null) => {
  const name = crypto.randomUUID()
  return {
    url: `https://example.com/${name}`,
    title: `作り物の記事 ${name}`,
    genre: '開発',
    summary: '作り物の概要',
    guide: '作り物のガイド',
    postedOn: '2026-03-05',
    comment,
  } as const
}

const importPost = (shared: object) =>
  connectAsOwner()
    .then((tokens) =>
      callFromClaude(tokens.access_token, 'tools/call', {
        name: 'import_x_post',
        arguments: shared,
      }),
    )
    .then((response) => response.text())

const findByUrl = (url: string) =>
  env.DB.prepare('SELECT id FROM articles WHERE url = ?')
    .bind(url)
    .first<Pick<Article, 'id'>>()
    .then((row) => (row === null ? null : findArticle(env.DB, row.id)))

test.each([
  ['ひとことのある投稿', '1行目\n作り物のひとこと '],
  ['リンクだけの投稿', null],
])('Xで紹介した記事を、投稿した日を登録日にして移す: %s', async (_, comment) => {
  // Arrange
  const shared = post(comment)

  // Act
  const text = await importPost(shared)

  // Assert
  expect(text).toContain(String.raw`\"added\":true`)
  expect(await findByUrl(shared.url)).toEqual(
    some({
      id: expect.any(String),
      url: shared.url,
      title: shared.title,
      genre: '開発',
      foundBy: '自分',
      summary: '作り物の概要',
      guide: '作り物のガイド',
      // 日本の、3月5日の午前0時
      addedAt: '2026-03-04T15:00:00.000Z',
      xPost: { postedOn: '2026-03-05', comment },
      reading: { state: 'あとで読む' },
    }),
  )
})

test('同じURLの記事がもうあれば、移さずに前の記事を残す', async () => {
  // Arrange
  const shared = post('作り物のひとこと')
  const known = await addArticle(
    env.DB,
    createArticle(newArticleId(), new Date(), {
      url: `${shared.url}/?utm_source=x`,
      title: '前からある記事',
      genre: null,
      foundBy: 'Claude',
      summary: '前の概要',
      guide: '前のガイド',
    }),
  )

  // Act
  const text = await importPost(shared)

  // Assert
  expect(text).toContain(String.raw`\"added\":false`)
  expect(await findArticle(env.DB, known.article.id)).toEqual(some(known.article))
})

test.each([
  ['暦にない日', { postedOn: '2026-02-30' }],
  ['空のひとこと', { comment: ' ' }],
  ['空のガイド', { guide: '' }],
])('%sがあれば、移さずに断る', async (_, broken) => {
  // Arrange
  const shared = post()

  // Act
  const text = await importPost({ ...shared, ...broken })

  // Assert
  expect(text).toContain('"isError":true')
  expect(await findByUrl(shared.url)).toBeNull()
})
