import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import { newDigestId } from '../../src/domain/digest-id'
import { addDigest, listDigests } from '../../src/server/digests'

const ids = { 古い: newDigestId(), 直した: newDigestId(), 新しい: newDigestId() }

const add = (title: keyof typeof ids, createdAt: string, updatedAt: string) =>
  addDigest(env.DB, {
    id: ids[title],
    title,
    genre: '学習',
    summary: '作り物の概要',
    body: '作り物の本文',
    claudePage: null,
    createdAt,
    updatedAt,
  })

// 作った順ではなく、直した順に並ぶことを見るため、最初に作ったものを最後に直す
beforeAll(async () => {
  await add('直した', '2026-12-01T00:00:00.000Z', '2026-12-31T00:00:00.000Z')
  await add('古い', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z')
  await add('新しい', '2026-12-20T00:00:00.000Z', '2026-12-20T00:00:00.000Z')
})

test('最後に直したのが新しい順に読む', async () => {
  // Act
  const found = await listDigests(env.DB, 10)

  // Assert
  expect(found.digests.map((digest) => digest.title)).toEqual(['直した', '新しい', '古い'])
})

test('一覧には、概要までを入れ、長い本文は入れない', async () => {
  // Act
  const found = await listDigests(env.DB, 1)

  // Assert
  expect(found.digests).toEqual([
    {
      id: ids['直した'],
      title: '直した',
      genre: '学習',
      summary: '作り物の概要',
      claudePage: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-31T00:00:00.000Z',
    },
  ])
})

test.each([
  [2, true],
  [3, false],
])('3本あるうちの%d本を読むと、続きがあるかは %s', async (limit, hasMore) => {
  // Act
  const found = await listDigests(env.DB, limit)

  // Assert
  expect(found.digests).toHaveLength(limit)
  expect(found.hasMore).toBe(hasMore)
})
