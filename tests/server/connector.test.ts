import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { addArticle } from '../../src/server/articles'
import { createArticle } from '../../src/domain/article'
import { callFromClaude, connectAsOwner } from './claude'

test('Claudeがつなぐと、tsumikiだと名乗る', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'テスト', version: '1' },
  })

  // Assert
  expect(await response.text()).toContain('"name":"tsumiki"')
})

test('Claudeに、MCPで使えるツールの一覧を返す', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/list', {})

  // Assert
  expect((await response.text()).match(/"name":"[^"]+"/g)).toEqual([
    '"name":"check_connection"',
    '"name":"add_article"',
    '"name":"list_articles"',
    '"name":"read_article"',
  ])
})

test('check_connection を呼ぶと、つながったと答える', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'check_connection',
    arguments: {},
  })

  // Assert
  expect(await response.text()).toContain('tsumikiにつながりました')
})

const article = {
  url: 'https://example.com/posts/from-claude',
  title: '作り物の記事',
  genre: null,
  foundBy: 'Claude',
  summary: '作り物の概要',
  guide: '作り物のガイド',
}

test('Claudeから記事を足すと、足した記事が返る', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'add_article',
    arguments: article,
  })

  // Assert
  expect(await response.text()).toContain(String.raw`\"added\":true`)
})

test.each([
  ['URLではないもの', { ...article, url: '作り物の記事' }],
  ['空の題名', { ...article, title: ' ' }],
  ['決めていないジャンル', { ...article, genre: '趣味' }],
])('%s は、足さずに断る', async (_, broken) => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'add_article',
    arguments: broken,
  })

  // Assert
  expect(await response.text()).toContain('"isError":true')
})

test('足した記事を、一覧と識別子のどちらからも読める', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const added = await addArticle(
    env.DB,
    createArticle(crypto.randomUUID(), new Date(), {
      ...article,
      genre: '学習',
      foundBy: 'Claude',
    }),
  )

  // Act
  const [list, one] = await Promise.all([
    callFromClaude(tokens.access_token, 'tools/call', {
      name: 'list_articles',
      arguments: { state: 'あとで読む' },
    }),
    callFromClaude(tokens.access_token, 'tools/call', {
      name: 'read_article',
      arguments: { id: added.article.id },
    }),
  ])

  // Assert
  expect(await list.text()).toContain('作り物の記事')
  expect(await one.text()).toContain('作り物のガイド')
})

test('ない識別子を読むと、ないと答える', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const id = crypto.randomUUID()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'read_article',
    arguments: { id },
  })

  // Assert
  expect(await response.text()).toContain(`${id} の記事はありません`)
})
