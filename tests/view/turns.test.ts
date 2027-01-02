import { expect, test } from 'vitest'
import { anotherPath, turnsIn } from '../../src/view/turns'

test.each([
  ['何も書いていなければ、どれも飛ばさない', '', 0],
  ['書いてある数だけ飛ばす', 'self=3', 3],
  ['数でなければ、飛ばさない', 'self=-1', 0],
  ['大きすぎる数は、飛ばさない', 'self=999999', 0],
])('%s', (_, written, turn) => {
  // Act
  const turns = turnsIn(new URLSearchParams(written))

  // Assert
  expect(turns).toEqual({ 自分: turn, Claude: 0, Xで紹介済み: 0 })
})

test('次の1本へのURLを開くと、その印だけが1つ進み、ほかの印は変わらない', () => {
  // Arrange
  const now = { 自分: 1, Claude: 2, Xで紹介済み: 3 }

  // Act
  const next = turnsIn(
    new URL(anotherPath(now, 'Xで紹介済み'), 'https://tsumiki.example').searchParams,
  )

  // Assert
  expect(next).toEqual({ 自分: 1, Claude: 2, Xで紹介済み: 4 })
})
