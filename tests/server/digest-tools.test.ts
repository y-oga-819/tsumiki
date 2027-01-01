import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newDigestId, toDigestId } from '../../src/domain/digest-id'
import { Option } from '../../src/option'
import { findDigest } from '../../src/server/digests'
import { callFromClaude, connectAsOwner } from './claude'

const digest = {
  title: '作り物の題名',
  genre: '開発',
  summary: '作り物の概要',
  body: '作り物の本文',
  claudePage: 'https://claude.ai/artifact/made-up',
}

// Claudeとしてつなぎ、ツールを1つ呼んで、返事の文字を受け取る
const call = (name: string, asked: object) =>
  connectAsOwner()
    .then((tokens) => callFromClaude(tokens.access_token, 'tools/call', { name, arguments: asked }))
    .then((response) => response.text())

// 返事の中から、画面で開くURLの最後にある識別子を取り出す
const idIn = (text: string) => /tsumiki\.example\/digests\/([\da-f-]+)/.exec(text)?.[1]

test('Claudeからまとめを足すと、本文まで読める', async () => {
  // Arrange
  const digestId = idIn(await call('add_digest', digest))

  // Act
  const text = await call('read_digest', { id: digestId })

  // Assert
  expect(text).toContain('作り物の本文')
})

test('足したまとめは、一覧に概要まで出る', async () => {
  // Arrange
  await call('add_digest', { ...digest, title: '一覧に出すまとめ', claudePage: null })

  // Act
  const text = await call('list_digests', {})

  // Assert
  expect(text).toContain('一覧に出すまとめ')
  expect(text).toContain('作り物の概要')
  expect(text).not.toContain('作り物の本文')
})

test('同じClaudeのページのまとめをもう1度足すと、足さずに、前のまとめを返す', async () => {
  // Arrange
  const claudePage = 'https://claude.ai/artifact/twice'
  await call('add_digest', { ...digest, title: '1度目', claudePage })

  // Act
  const text = await call('add_digest', { ...digest, title: '2度目', claudePage })

  // Assert
  expect(text).toContain(String.raw`\"added\":false`)
  expect(text).toContain('1度目')
})

const fromNotion = {
  ...digest,
  title: 'Notionにあるまとめ',
  claudePage: null,
  createdAt: '2026-12-23T02:08:08.212Z',
  updatedAt: '2026-12-31T04:09:54.743Z',
}

test('Notionから移したまとめは、作った日と直した日が元のまま入る', async () => {
  // Arrange
  const digestId = toDigestId(idIn(await call('import_digest', fromNotion)) ?? '')

  // Act
  const found = await Option.chain(digestId).andThen((known) => findDigest(env.DB, known)).value

  // Assert
  expect(found).toEqual({ id: digestId, ...fromNotion })
})

test('Claudeからまとめの1か所を直すと、ほかの所は変わらない', async () => {
  // Arrange
  const added = { ...digest, title: '直すまとめ', body: '残す文章\n\n直す文章', claudePage: null }
  const digestId = idIn(await call('add_digest', added))
  await call('edit_digest', { id: digestId, before: '直す文章', after: '直した文章' })

  // Act
  const text = await call('read_digest', { id: digestId })

  // Assert
  expect(text).toContain(String.raw`残す文章\\n\\n直した文章`)
})

test('直す所が2つ以上あると、直さずに、前後の文章も含めるように答える', async () => {
  // Arrange
  const added = { ...digest, title: '同じ文章があるまとめ', body: '同じ、同じ', claudePage: null }
  const digestId = idIn(await call('add_digest', added))

  // Act
  const text = await call('edit_digest', { id: digestId, before: '同じ', after: '違う' })

  // Assert
  expect(text).toContain('前後の文章も含めて')
  expect(text).toContain('"isError":true')
})

test('ない識別子を読むと、ないと答える', async () => {
  // Arrange
  const digestId = newDigestId()

  // Act
  const text = await call('read_digest', { id: digestId })

  // Assert
  expect(text).toContain(`${digestId} のまとめはありません`)
})

test.each([
  ['空の本文', { body: ' ' }],
  ['決めていないジャンル', { genre: '趣味' }],
  ['claude.aiではないページ', { claudePage: 'https://example.com/artifact/made-up' }],
])('%sは、足さずに断る', async (_, broken) => {
  // Act
  const text = await call('add_digest', { ...digest, ...broken })

  // Assert
  expect(text).toContain('"isError":true')
})

test('時刻のない日付のまとめは、移さずに断る', async () => {
  // Act
  const text = await call('import_digest', { ...fromNotion, createdAt: '2026-12-23' })

  // Assert
  expect(text).toContain('"isError":true')
})
