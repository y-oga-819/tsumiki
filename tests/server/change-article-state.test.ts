import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { type Article, createArticle } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { some } from '../../src/option'
import { addArticle, findArticle } from '../../src/server/articles'
import { callFromClaude, connectAsOwner } from './claude'

const change = (id: string, state: string) =>
  connectAsOwner()
    .then((tokens) =>
      callFromClaude(tokens.access_token, 'tools/call', {
        name: 'change_article_state',
        arguments: { id, state },
      }),
    )
    .then((response) => response.text())

const add = (reading: Article['reading']) =>
  addArticle(env.DB, {
    ...createArticle(newArticleId(), new Date('2026-12-31T00:00:00.000Z'), {
      url: `https://example.com/${crypto.randomUUID()}`,
      title: crypto.randomUUID(),
      genre: '開発',
      foundBy: '自分',
      summary: '作り物の概要',
      guide: '作り物のガイド',
    }),
    reading,
  }).then((result) => result.article)

test.each([
  ['あとで読む', '見送り'],
  ['見送り', 'あとで読む'],
] as const)('「%s」の記事を、「%s」に変えられる', async (from, to) => {
  // Arrange
  const before = await add({ state: from })

  // Act
  const text = await change(before.id, to)

  // Assert
  expect(text).toContain(String.raw`\"state\":\"${to}\"`)
  expect(await findArticle(env.DB, before.id)).toEqual(some({ ...before, reading: { state: to } }))
})

test('読んだ記事は、変えずに断る', async () => {
  // Arrange
  const before = await add({
    state: '読んだ',
    thoughts: '作り物の感想',
    uses: '特になし',
    rating: null,
    readOn: '2027-01-01',
    wantsReread: false,
  })

  // Act
  const text = await change(before.id, '見送り')

  // Assert
  expect(text).toContain('"isError":true')
  expect(await findArticle(env.DB, before.id)).toEqual(some(before))
})

test.each([
  ['ない記事', '見送り'],
  ['「読んだ」への変更', '読んだ'],
])('%sは、断る', async (_, state) => {
  // Act
  const text = await change(newArticleId(), state)

  // Assert
  expect(text).toContain('"isError":true')
})
