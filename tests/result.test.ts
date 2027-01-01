import { expect, test, vi } from 'vitest'
import { fail, ifOk, ok } from '../src/result'

test('うまくいっていれば、値を次の関数へ渡す', async () => {
  // Act
  const result = await ifOk((value: number) => ok(value * 2))(ok(2))

  // Assert
  expect(result).toEqual(ok(4))
})

test('うまくいかなかったら、次の関数を呼ばずに、理由をそのまま運ぶ', async () => {
  // Arrange
  const next = vi.fn(() => ok(1))

  // Act
  const result = await ifOk<number, number, string>(next)(fail('やめた'))

  // Assert
  expect(result).toEqual(fail('やめた'))
  expect(next).not.toHaveBeenCalled()
})
