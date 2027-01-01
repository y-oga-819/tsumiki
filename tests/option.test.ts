import { expect, test, vi } from 'vitest'
import { andThen, orElse } from '../src/option'

const double = andThen((value: number) => value * 2)

test.each([
  ['値があれば、次の関数へ渡す', 2, 4],
  ['nullなら、次の関数を呼ばずにnullのまま返す', null, null],
  ['0は、値があるとみなす', 0, 0],
])('andThen: %s', (_, value, expected) => {
  // Act & Assert
  expect(double(value)).toBe(expected)
})

test.each([
  ['nullなら、次の関数の結果を返す', null, 1],
  ['値があれば、その値を返す', 2, 2],
  ['0は、値があるとみなす', 0, 0],
])('orElse: %s', (_, value, expected) => {
  // Act & Assert
  expect(orElse(() => 1)(value)).toBe(expected)
})

test('orElse: 値があれば、次の関数を呼ばない', () => {
  // Arrange
  const next = vi.fn(() => 1)

  // Act
  orElse(next)(2)

  // Assert
  expect(next).not.toHaveBeenCalled()
})
