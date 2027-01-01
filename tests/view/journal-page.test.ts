import { expect, test } from 'vitest'
import type { JournalEntry } from '../../src/domain/journal'
import { journalPage } from '../../src/view/journal-page'

const diary: JournalEntry = {
  kind: '日記',
  day: '2027-01-03',
  title: '作り物の題名',
  headline: '作り物のひとこと',
  body: '# 見出し\n\n- **太字**の行',
  // 日本では、もう1月4日
  writtenAt: '2027-01-03T18:47:00.000Z',
}

test('題名とひとことを出し、本文はMarkdownとして読む', () => {
  // Act
  const page = journalPage(diary).html

  // Assert
  expect(page).toContain('<h1>作り物の題名</h1>')
  expect(page).toContain('作り物のひとこと')
  expect(page).toContain('<h1>見出し</h1>')
  expect(page).toContain('<strong>太字</strong>')
})

test.each([
  ['日記', '日記、2027年1月3日'],
  ['週報', '週報、2027年1月3日までの1週間'],
] as const)('%sには、書いた日ではなく、ふり返った日を出す', (kind, expected) => {
  // Act
  const page = journalPage({ ...diary, kind }).html

  // Assert
  expect(page).toContain(`>${expected}<`)
})

test('本文に混ざったタグは、ただの文字にする', () => {
  // Act
  const page = journalPage({ ...diary, body: '<script>alert(1)</script>' }).html

  // Assert
  expect(page).not.toContain('<script>')
})
