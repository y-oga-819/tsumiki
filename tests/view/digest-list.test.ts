import { expect, test } from 'vitest'
import { newDigestId } from '../../src/domain/digest-id'
import { digestList } from '../../src/view/digest-list'

const digest = {
  id: newDigestId(),
  title: '作り物の題名',
  genre: '学習',
  summary: '作り物の概要',
  updatedAt: '2026-12-31T00:00:00.000Z',
} as const

test('まとめのジャンル、最後に直した日、題名、概要を出す', () => {
  // Act
  const list = digestList({ digests: [digest], hasMore: false }).html

  // Assert
  expect(list).toContain('>学習</span>')
  expect(list).toContain('>2026/12/31</span>')
  expect(list).toContain(`<a href="/digests/${digest.id}">作り物の題名</a>`)
  expect(list).toContain('作り物の概要')
})

test('1本もなければ、まだないと書き、まとめのタブに印を付ける', () => {
  // Act
  const list = digestList({ digests: [], hasMore: false }).html

  // Assert
  expect(list).toContain('まとめは、まだありません。')
  expect(list).toContain('<a href="/digests" aria-current="page">まとめ</a>')
})
