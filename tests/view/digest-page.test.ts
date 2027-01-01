import { expect, test } from 'vitest'
import type { Digest } from '../../src/domain/digest'
import { newDigestId } from '../../src/domain/digest-id'
import { digestPage } from '../../src/view/digest-page'

const digest: Digest = {
  id: newDigestId(),
  title: '作り物の題名',
  genre: '学習',
  summary: '作り物の概要',
  body: '## 見出し\n\n- **太字**の行',
  claudePage: 'https://claude.ai/artifact/made-up',
  createdAt: '2026-12-30T00:00:00.000Z',
  updatedAt: '2026-12-31T00:00:00.000Z',
}

test('題名と概要を出し、本文はMarkdownとして読む', () => {
  // Act
  const page = digestPage(digest).html

  // Assert
  expect(page).toContain('<h1>作り物の題名</h1>')
  expect(page).toContain('作り物の概要')
  expect(page).toContain('<h2>見出し</h2>')
  expect(page).toContain('<strong>太字</strong>')
})

test.each([
  [
    '別の日に直したまとめには、両方の日付',
    digest,
    'まとめ、学習、2026年12月30日に作成、2026年12月31日に更新',
  ],
  [
    'その日のうちに直したまとめには、作った日だけ',
    { ...digest, updatedAt: '2026-12-30T09:00:00.000Z' },
    'まとめ、学習、2026年12月30日に作成',
  ],
  [
    'ジャンルがないまとめには、ジャンルを飛ばした日付',
    { ...digest, genre: null, updatedAt: digest.createdAt },
    'まとめ、2026年12月30日に作成',
  ],
])('%sを出す', (_, shown, expected) => {
  // Act
  const page = digestPage(shown).html

  // Assert
  expect(page).toContain(`>${expected}<`)
})

test('Claudeのページがあれば、そこへのリンクを出す', () => {
  // Act
  const page = digestPage(digest).html

  // Assert
  expect(page).toContain('<a href="https://claude.ai/artifact/made-up">')
})

test('文章だけのまとめには、Claudeのページへのリンクを出さない', () => {
  // Act
  const page = digestPage({ ...digest, claudePage: null }).html

  // Assert
  expect(page).not.toContain('claude.ai')
})

test('本文に混ざったタグは、ただの文字にする', () => {
  // Act
  const page = digestPage({ ...digest, body: '<script>alert(1)</script>' }).html

  // Assert
  expect(page).not.toContain('<script>')
})
