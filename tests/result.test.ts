import { expect, test, vi } from 'vitest'
import { fail, ok, result } from '../src/result'

test('うまくいっていれば、値を次の関数へ渡す', async () => {
  // Act
  const doubled = await result(ok(2)).andThen((value) => ok(value * 2)).value

  // Assert
  expect(doubled).toEqual(ok(4))
})

test('うまくいかなかったら、次の関数を呼ばずに、理由をそのまま運ぶ', async () => {
  // Arrange
  const next = vi.fn(() => ok(1))

  // Act
  const stopped = await result<number, string>(fail('やめた')).andThen(next).value

  // Assert
  expect(stopped).toEqual(fail('やめた'))
  expect(next).not.toHaveBeenCalled()
})
