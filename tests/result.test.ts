import { expect, test, vi } from 'vitest'
import { fail, ok, Result } from '../src/result'

test('chain: うまくいっていれば、値を次の関数へ渡す', async () => {
  // Act
  const doubled = await Result.chain(ok(2)).andThen((value) => ok(value * 2)).value

  // Assert
  expect(doubled).toEqual(ok(4))
})

test('chain: うまくいかなかったら、次の関数を呼ばずに、理由をそのまま運ぶ', async () => {
  // Arrange
  const next = vi.fn(() => ok(1))

  // Act
  const stopped = await Result.chain<number, string>(fail('やめた')).andThen(next).value

  // Assert
  expect(stopped).toEqual(fail('やめた'))
  expect(next).not.toHaveBeenCalled()
})

test('chainSync: 止める理由に当てはまらなければ、値を次の関数へ通す', () => {
  // Act
  const doubled = Result.chainSync(ok(2))
    .refuseIf((value) => value > 2, '大きすぎる')
    .map((value) => value * 2).value

  // Assert
  expect(doubled).toEqual(ok(4))
})

test('chainSync: 当てはまったら、初めの理由で止まり、そのあとの関数を呼ばない', () => {
  // Arrange
  const bad = vi.fn(() => true)
  const next = vi.fn(() => 1)

  // Act
  const stopped = Result.chainSync(ok(3))
    .refuseIf((value) => value > 2, '大きすぎる')
    .refuseIf(bad, '次の理由')
    .map(next).value

  // Assert
  expect(stopped).toEqual(fail('大きすぎる'))
  expect(bad).not.toHaveBeenCalled()
  expect(next).not.toHaveBeenCalled()
})

test('chainSync: うまくいかなかった結果から始めたら、理由をそのまま運ぶ', () => {
  // Arrange
  const bad = vi.fn(() => true)

  // Act
  const stopped = Result.chainSync<number, string>(fail('やめた')).refuseIf(bad, '次の理由').value

  // Assert
  expect(stopped).toEqual(fail('やめた'))
  expect(bad).not.toHaveBeenCalled()
})
