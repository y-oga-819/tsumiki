import { expect, test } from 'vitest'
import { andThen } from '../src/option'

const double = andThen((value: number) => value * 2)

test.each([
  ['値があれば、次の関数へ渡す', 2, 4],
  ['nullなら、次の関数を呼ばずにnullのまま返す', null, null],
  ['0は、値があるとみなす', 0, 0],
])('%s', (_, value, expected) => {
  // Act & Assert
  expect(double(value)).toBe(expected)
})
