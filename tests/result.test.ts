import { expect, test, vi } from 'vitest'
import { Result } from '../src/result'

test('うまくいっていれば、値を次の関数へ渡す', async () => {
  // Act
  const doubled = await Result.chain(Result.ok(2)).andThen((value) => Result.ok(value * 2)).value

  // Assert
  expect(doubled).toEqual(Result.ok(4))
})

test('うまくいかなかったら、次の関数を呼ばずに、理由をそのまま運ぶ', async () => {
  // Arrange
  const next = vi.fn(() => Result.ok(1))

  // Act
  const stopped = await Result.chain<number, string>(Result.fail('やめた')).andThen(next).value

  // Assert
  expect(stopped).toEqual(Result.fail('やめた'))
  expect(next).not.toHaveBeenCalled()
})
