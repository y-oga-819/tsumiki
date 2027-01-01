import { expect, test } from 'vitest'
import { journalList } from '../../src/view/journal-list'

const diary = {
  kind: '日記',
  day: '2027-01-03',
  title: '作り物の題名',
  headline: '作り物のひとこと',
} as const

test('日記の種類、日付、題名、ひとことを出す', () => {
  // Act
  const list = journalList({ entries: [diary], hasMore: false }).html

  // Assert
  expect(list).toContain('>日記</span>')
  expect(list).toContain('>2027/1/3</span>')
  expect(list).toContain('<a href="/journal/daily/2027-01-03">作り物の題名</a>')
  expect(list).toContain('作り物のひとこと')
})

test('同じ日曜日の週報は、日記とは別のURLを開く', () => {
  // Act
  const list = journalList({ entries: [{ ...diary, kind: '週報' }], hasMore: false }).html

  // Assert
  expect(list).toContain('<a href="/journal/weekly/2027-01-03">')
})

test('1本もなければ、まだないと書く', () => {
  // Act
  const list = journalList({ entries: [], hasMore: false }).html

  // Assert
  expect(list).toContain('日記と週報は、まだありません。')
})
