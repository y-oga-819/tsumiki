import { expect, test, vi } from 'vitest'
import { Option } from '../src/option'

test.each([
  ['値があれば、次の関数へ渡す', 2, 4],
  ['nullなら、nullのまま返す', null, null],
  ['0は、値があるとみなす', 0, 0],
])('andThen: %s', async (_, start, expected) => {
  // Act
  const doubled = await Option.chain(start).andThen((value) => value * 2).value

  // Assert
  expect(doubled).toBe(expected)
})

test.each([
  ['nullなら、次の関数の結果を返す', null, 1],
  ['値があれば、その値を返す', 2, 2],
  ['0は、値があるとみなす', 0, 0],
])('orElse: %s', async (_, start, expected) => {
  // Act
  const found = await Option.chain(start).orElse(() => 1).value

  // Assert
  expect(found).toBe(expected)
})

test('andThen: nullなら、次の関数を呼ばない', async () => {
  // Arrange
  const next = vi.fn(() => 1)

  // Act
  await Option.chain<number | null>(null).andThen(next).value

  // Assert
  expect(next).not.toHaveBeenCalled()
})

test('orElse: 値があれば、次の関数を呼ばない', async () => {
  // Arrange
  const next = vi.fn(() => 1)

  // Act
  await Option.chain<number | null>(2).orElse(next).value

  // Assert
  expect(next).not.toHaveBeenCalled()
})

test('Promiseから始めても、途中の関数がPromiseを返しても、待ってからつなぐ', async () => {
  // Act
  const found = await Option.chain(Promise.resolve<number | null>(2))
    .andThen((value) => Promise.resolve(value === 2 ? null : value))
    .orElse(() => Promise.resolve(3)).value

  // Assert
  expect(found).toBe(3)
})
