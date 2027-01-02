import { expect, test } from 'vitest'
import { articleFlow } from '../../src/view/article-flow'

const counts = [
  { mark: '自分', state: '読んだ', rating: '人に勧めたい', count: 3 },
  { mark: '自分', state: 'あとで読む', rating: null, count: 10 },
  { mark: 'Claude', state: '読んだ', rating: '人に勧めたい', count: 1 },
  { mark: 'Claude', state: '読んだ', rating: null, count: 2 },
] as const

// 帯の、左端の上のyと、太さ
const bands = (shown: string) =>
  [
    ...shown.matchAll(
      /<path\s+data-label="(.+?)"\s+data-to="(.+?)"\s+d="M\S+ (\S+)C.*? (\S+)V(\S+)C/gs,
    ),
  ].map(([, from, to, fromY, toY, bottom]) => ({
    from,
    to,
    fromY: Number(fromY),
    height: Number(bottom) - Number(toY),
  }))

test('印、状態、評価ごとの本数を、読み上げられる文にする', () => {
  // Act
  const shown = articleFlow(counts)?.html

  // Assert
  expect(shown).toContain(
    'aria-label="全部で16本。自分13本、Claude3本、読んだ6本、あとで読む10本、人に勧めたい4本"',
  )
})

test('帯の太さは、本数に比例する', () => {
  // Act
  const shown = bands(articleFlow(counts)?.html ?? '')

  // Assert
  // 全部の16本で64pxなので、1本が4px
  expect(shown.map((band) => [band.from, band.to, band.height])).toEqual([
    ['自分', '読んだ', 12],
    ['自分', 'あとで読む', 40],
    ['Claude', '読んだ', 12],
    ['読んだ', '人に勧めたい', 16],
  ])
})

test('同じ柱から出る2本の帯は、重ならずに、すき間なく並ぶ', () => {
  // Act
  const fromSelf = bands(articleFlow(counts)?.html ?? '').filter((band) => band.from === '自分')

  // Assert
  expect(fromSelf[1]?.fromY).toBe((fromSelf[0]?.fromY ?? 0) + (fromSelf[0]?.height ?? 0))
})

test('1本もない状態と評価は、出さない', () => {
  // Act
  const shown = articleFlow(counts)?.html

  // Assert
  expect(shown).not.toMatch(/見送り|合わ|よかった/)
})

test('Xで紹介した記事があれば、3本目の流れを出し、柱の横には「X」と短く書く', () => {
  // Act
  const shown =
    articleFlow([...counts, { mark: 'Xで紹介済み', state: 'あとで読む', rating: null, count: 16 }])
      ?.html ?? ''

  // Assert
  // 全部の32本で64pxなので、1本が2px
  expect(bands(shown).find((band) => band.from === 'Xで紹介済み')).toMatchObject({
    to: 'あとで読む',
    height: 32,
  })
  expect(shown).toContain('>X <tspan>16</tspan>')
  expect(shown).toContain('Xで紹介済み16本')
})

test('記事がなければ、図を出さない', () => {
  // Act
  const shown = articleFlow([])

  // Assert
  expect(shown).toBeNull()
})
