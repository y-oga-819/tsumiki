import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { none, some } from '../../src/option'
import type { Digest } from '../../src/domain/digest'
import { newDigestId } from '../../src/domain/digest-id'
import { addDigest, editDigest, findDigest } from '../../src/server/digests'

const NOW = new Date('2027-01-01T00:00:00.000Z')

const digest = (changes: Partial<Digest>): Digest => ({
  id: newDigestId(),
  title: crypto.randomUUID(),
  genre: '開発',
  summary: '作り物の概要',
  body: '作り物の本文\n\n- 1行目\n- 2行目',
  claudePage: null,
  createdAt: '2026-12-30T00:00:00.000Z',
  updatedAt: '2026-12-31T00:00:00.000Z',
  ...changes,
})

test.each([
  ['Claudeのページがあるまとめ', digest({ claudePage: 'https://claude.ai/artifact/page-1' })],
  ['文章だけで、ジャンルも決めていないまとめ', digest({ genre: null })],
])('%sを足すと、そのまま読める', async (_, added) => {
  // Act
  const result = await addDigest(env.DB, added)

  // Assert
  expect(result).toEqual({ added: true, digest: added })
  expect(await findDigest(env.DB, added.id)).toEqual(some(added))
})

test('ない識別子を読むと、none になる', async () => {
  // Act
  const found = await findDigest(env.DB, newDigestId())

  // Assert
  expect(found).toEqual(none)
})

test.each([
  ['題名', { title: '同じ題名' }, { title: '同じ題名' }],
  [
    'Claudeのページ',
    { claudePage: 'https://claude.ai/artifact/page-2' },
    { claudePage: 'https://claude.ai/artifact/page-2' },
  ],
])('%sが同じまとめがもうあれば、書き換えずに、前の1本を返す', async (_, first, second) => {
  // Arrange
  const before = digest(first)
  await addDigest(env.DB, before)

  // Act
  const result = await addDigest(env.DB, digest({ ...second, body: '2度目の本文' }))

  // Assert
  expect(result).toEqual({ added: false, digest: before })
})

test('文章だけのまとめは、題名が違えば、いくつでも入る', async () => {
  // Arrange
  await addDigest(env.DB, digest({ claudePage: null }))

  // Act
  const result = await addDigest(env.DB, digest({ claudePage: null }))

  // Assert
  expect(result.added).toBe(true)
})

test('本文を直すと、直したあとの本文と日時が残る', async () => {
  // Arrange
  const before = digest({ body: '1行目\n2行目' })
  await addDigest(env.DB, before)

  // Act
  await editDigest(env.DB, before.id, { before: '2行目', after: '直した行' }, NOW)

  // Assert
  expect(await findDigest(env.DB, before.id)).toEqual(
    some({
      ...before,
      body: '1行目\n直した行',
      updatedAt: NOW.toISOString(),
    }),
  )
})

test('2つの書き足しが同時に届いても、両方が残る', async () => {
  // Arrange
  const before = digest({ body: '1つ目の表\n\n2つ目の表' })
  await addDigest(env.DB, before)

  // Act
  await Promise.all([
    editDigest(env.DB, before.id, { before: '1つ目の表', after: '1つ目の表\n足した行' }, NOW),
    editDigest(env.DB, before.id, { before: '2つ目の表', after: '2つ目の表\n足した行' }, NOW),
  ])

  // Assert
  expect(await findDigest(env.DB, before.id).map((found) => found.body)).toEqual(
    some('1つ目の表\n足した行\n\n2つ目の表\n足した行'),
  )
})

test('ないまとめを直そうとすると、理由を返す', async () => {
  // Act
  const edited = await editDigest(env.DB, newDigestId(), { before: '前', after: '後' }, NOW)

  // Assert
  expect(edited).toEqual({ ok: false, reason: 'まとめがない' })
})
