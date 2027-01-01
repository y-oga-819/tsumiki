import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { none, some } from '../../src/option'
import type { JournalEntry } from '../../src/domain/journal'
import { addJournalEntry, findJournalEntry } from '../../src/server/journal'

const entry = (changes: Partial<JournalEntry>): JournalEntry => ({
  kind: '日記',
  day: '2027-01-01',
  title: '作り物の題名',
  headline: '作り物のひとこと',
  body: '作り物の本文\n\n- 1行目\n- 2行目',
  writtenAt: '2027-01-01T18:47:00.000Z',
  ...changes,
})

test('新しい日記は、そのまま足される', async () => {
  // Arrange
  const added = entry({ day: '2027-03-01' })

  // Act
  const result = await addJournalEntry(env.DB, added)

  // Assert
  expect(result).toEqual({ added: true, entry: added })
})

test('足した日記を、種類と日付で読める', async () => {
  // Arrange
  const added = entry({ day: '2027-03-02' })
  await addJournalEntry(env.DB, added)

  // Act
  const found = await findJournalEntry(env.DB, '日記', '2027-03-02')

  // Assert
  expect(found).toEqual(some(added))
})

test('ない日記を読むと、none になる', async () => {
  // Act
  const found = await findJournalEntry(env.DB, '日記', '2020-01-01')

  // Assert
  expect(found).toEqual(none)
})

test('同じ日の日記がもうあれば、書き換えずに、前の1本を返す', async () => {
  // Arrange
  const before = entry({ day: '2027-03-03', body: '先に書いた本文' })
  await addJournalEntry(env.DB, before)

  // Act
  const result = await addJournalEntry(env.DB, entry({ day: '2027-03-03', body: '2度目の本文' }))

  // Assert
  expect(result).toEqual({ added: false, entry: before })
  expect(await findJournalEntry(env.DB, '日記', '2027-03-03')).toEqual(some(before))
})

test('同じ日曜日の日記と週報は、どちらも入る', async () => {
  // Arrange
  await addJournalEntry(env.DB, entry({ day: '2027-03-07' }))

  // Act
  const result = await addJournalEntry(env.DB, entry({ day: '2027-03-07', kind: '週報' }))

  // Assert
  expect(result.added).toBe(true)
})
