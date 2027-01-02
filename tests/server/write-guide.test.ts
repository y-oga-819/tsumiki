import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { createArticleFromX } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { some } from '../../src/option'
import { addArticle, findArticle } from '../../src/server/articles'
import { callFromClaude, connectAsOwner } from './claude'

const guide = { genre: '開発', summary: '作り物の概要', guide: '**論点**: 作り物のガイド' } as const

const write = (id: string, written: object) =>
  connectAsOwner()
    .then((tokens) =>
      callFromClaude(tokens.access_token, 'tools/call', {
        name: 'write_guide',
        arguments: { id, ...written },
      }),
    )
    .then((response) => response.text())

const addFromX = () =>
  addArticle(
    env.DB,
    createArticleFromX(newArticleId(), {
      url: `https://example.com/${crypto.randomUUID()}`,
      title: crypto.randomUUID(),
      postedOn: '2026-03-05',
      comment: '作り物のひとこと',
    }),
  ).then((result) => result.article)

test('ガイドがまだない記事に書くと、ほかは変わらない', async () => {
  // Arrange
  const before = await addFromX()

  // Act
  const text = await write(before.id, guide)

  // Assert
  expect(text).toContain(`https://tsumiki.example/articles/${before.id}`)
  expect(await findArticle(env.DB, before.id)).toEqual(some({ ...before, ...guide }))
})

test('もうガイドがある記事には、書かずに断る', async () => {
  // Arrange
  const before = await addFromX()
  await write(before.id, guide)

  // Act
  const text = await write(before.id, { ...guide, guide: '違うガイド' })

  // Assert
  expect(text).toContain('"isError":true')
  expect(await findArticle(env.DB, before.id)).toEqual(some({ ...before, ...guide }))
})

test.each([
  ['ない記事', crypto.randomUUID(), guide],
  ['空のガイド', newArticleId(), { ...guide, guide: ' ' }],
])('%sなら、断る', async (_, id, written) => {
  // Act
  const text = await write(id, written)

  // Assert
  expect(text).toContain('"isError":true')
})
