import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { type Article, createArticle } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { some } from '../../src/option'
import { addArticle, addThoughts, findArticle } from '../../src/server/articles'
import { callFromClaude, connectAsOwner } from './claude'

// テストごとに、URLと題名が重ならない投稿を作る
const post = (comment: string | null = null) => {
  const name = crypto.randomUUID()
  return {
    url: `https://example.com/${name}`,
    title: `作り物の記事 ${name}`,
    postedOn: '2026-03-05',
    comment,
  }
}

const importPosts = (posts: object[], allowSameTitle = false) =>
  connectAsOwner()
    .then((tokens) =>
      callFromClaude(tokens.access_token, 'tools/call', {
        name: 'import_x_posts',
        arguments: { posts, allowSameTitle },
      }),
    )
    .then((response) => response.text())

const findByUrl = (url: string) =>
  env.DB.prepare('SELECT id FROM articles WHERE url = ?')
    .bind(url)
    .first<Pick<Article, 'id'>>()
    .then((row) => (row === null ? null : findArticle(env.DB, row.id)))

const addKnown = (title: string, url: string) =>
  addArticle(
    env.DB,
    createArticle(newArticleId(), new Date('2026-12-31T00:00:00.000Z'), {
      url,
      title,
      genre: '開発',
      foundBy: 'Claude',
      summary: '作り物の概要',
      guide: '作り物のガイド',
    }),
  ).then((result) => result.article)

test('Xで紹介した記事を、投稿した日を登録日にして、まとめて入れる', async () => {
  // Arrange
  const posts = [post('1行目\n作り物のひとこと '), post()]

  // Act
  const text = await importPosts(posts)

  // Assert
  expect(text).toContain(String.raw`\"added\":2`)
  expect(await findByUrl(posts[0]?.url ?? '')).toEqual(
    some({
      id: expect.any(String),
      url: posts[0]?.url,
      title: posts[0]?.title,
      genre: null,
      foundBy: '自分',
      summary: null,
      guide: null,
      // 日本の、3月5日の午前0時
      addedAt: '2026-03-04T15:00:00.000Z',
      xPost: { postedOn: '2026-03-05', comment: '1行目\n作り物のひとこと ' },
      reading: { state: 'あとで読む' },
    }),
  )
})

test('同じURLの記事がもうあれば、足さずに、Xの投稿だけを付ける', async () => {
  // Arrange
  const shared = post('作り物のひとこと')
  const known = await addKnown('前からある記事', `${shared.url}/?utm_source=x`)
  const finished = await addThoughts(
    env.DB,
    known.id,
    { thoughts: '作り物の感想', uses: '特になし', wantsReread: false },
    '2027-01-02',
  ).unwrapOrElse(() => known)

  // Act
  const text = await importPosts([shared])

  // Assert
  expect(text).toContain(String.raw`\"added\":0`)
  expect(text).toContain(`https://tsumiki.example/articles/${known.id}`)
  expect(await findArticle(env.DB, known.id)).toEqual(
    some({ ...finished, xPost: { postedOn: '2026-03-05', comment: '作り物のひとこと' } }),
  )
})

test('同じものをもう1度渡しても、増えず、前のひとことも変わらない', async () => {
  // Arrange
  const shared = post('作り物のひとこと')
  await importPosts([shared])

  // Act
  const text = await importPosts([{ ...shared, comment: '違うひとこと' }])

  // Assert
  expect(text).toContain(String.raw`\"added\":0,\"marked\":[],\"unchanged\":1`)
  expect(await findByUrl(shared.url)).toMatchObject(
    some({ xPost: { comment: '作り物のひとこと' } }),
  )
})

test('題名だけが同じ記事がもうあれば、その1本だけを入れずに返す', async () => {
  // Arrange
  const sameTitle = post()
  const known = await addKnown(sameTitle.title, 'https://example.com/another-place')

  // Act
  const text = await importPosts([sameTitle, post()])

  // Assert
  expect(text).toContain(String.raw`\"added\":1`)
  expect(text).toContain(String.raw`\"sameTitle\":[{\"url\":\"${sameTitle.url}\"`)
  expect(text).toContain(known.url)
  expect(await findByUrl(sameTitle.url)).toBeNull()
})

test('題名が同じでも、別の記事だと確かめてあれば入れる', async () => {
  // Arrange
  const sameTitle = post()
  await addKnown(sameTitle.title, 'https://example.com/different-article')

  // Act
  const text = await importPosts([sameTitle], true)

  // Assert
  expect(text).toContain(String.raw`\"added\":1`)
})

test.each([
  ['暦にない日', { ...post(), postedOn: '2026-02-30' }],
  ['時刻の付いた日', { ...post(), postedOn: '2026-03-05T00:00:00Z' }],
  ['空のひとこと', post(' ')],
  ['URLではないもの', { ...post(), url: '作り物の記事' }],
])('%sがあれば、1本も入れずに断る', async (_, broken) => {
  // Arrange
  const good = post()

  // Act
  const text = await importPosts([good, broken])

  // Assert
  expect(text).toContain('"isError":true')
  expect(await findByUrl(good.url)).toBeNull()
})
