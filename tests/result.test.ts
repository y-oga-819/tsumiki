import { expect, test, vi } from 'vitest'
import { fail, ok, Result } from '../src/result'

test('うまくいっていれば、値を次の関数へ渡す', async () => {
  // Act
  const doubled = await Result.chain(ok(2)).andThen((value) => ok(value * 2)).value

  // Assert
  expect(doubled).toEqual(ok(4))
})

test('うまくいかなかったら、次の関数を呼ばずに、理由をそのまま運ぶ', async () => {
  // Arrange
  const next = vi.fn(() => ok(1))

  // Act
  const stopped = await Result.chain<number, string>(fail('やめた')).andThen(next).value

  // Assert
  expect(stopped).toEqual(fail('やめた'))
  expect(next).not.toHaveBeenCalled()
})
