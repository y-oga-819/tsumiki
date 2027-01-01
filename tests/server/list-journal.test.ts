import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import type { JournalEntry } from '../../src/domain/journal'
import { ALL } from '../../src/server/articles'
import { addJournalEntry, listJournal } from '../../src/server/journal'

const add = (kind: JournalEntry['kind'], day: JournalEntry['day']) =>
  addJournalEntry(env.DB, {
    kind,
    day,
    title: '作り物の題名',
    headline: '作り物のひとこと',
    body: '作り物の本文',
    writtenAt: '2027-01-01T00:00:00.000Z',
  })

// 足した順ではなく、日付の順に並ぶことを見るため、順番を混ぜて足す
beforeAll(async () => {
  await add('日記', '2026-12-27')
  await add('週報', '2026-12-27')
  await add('日記', '2026-12-28')
  await add('日記', '2026-12-26')
})

test.each([
  ['全部', ALL, ['12-28 日記', '12-27 週報', '12-27 日記', '12-26 日記']],
  ['日記だけ', '日記', ['12-28 日記', '12-27 日記', '12-26 日記']],
  ['週報だけ', '週報', ['12-27 週報']],
] as const)('%sを、新しい順に読む', async (_, kind, expected) => {
  // Act
  const found = await listJournal(env.DB, kind, 10)

  // Assert
  expect(found.entries.map((entry) => `${entry.day.slice(5)} ${entry.kind}`)).toEqual(expected)
})

test('一覧には、ひとことまでを入れ、長い本文は入れない', async () => {
  // Act
  const found = await listJournal(env.DB, '週報', 1)

  // Assert
  expect(found.entries).toEqual([
    {
      kind: '週報',
      day: '2026-12-27',
      title: '作り物の題名',
      headline: '作り物のひとこと',
      writtenAt: '2027-01-01T00:00:00.000Z',
    },
  ])
})

test.each([
  [3, true],
  [4, false],
])('4本あるうちの%d本を読むと、続きがあるかは %s', async (limit, hasMore) => {
  // Act
  const found = await listJournal(env.DB, ALL, limit)

  // Assert
  expect(found.entries).toHaveLength(limit)
  expect(found.hasMore).toBe(hasMore)
})
