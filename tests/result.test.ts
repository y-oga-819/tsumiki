import { expect, test, vi } from 'vitest'
import { AsyncResult, fail, ok, type Result } from '../src/result'

test('AsyncResult: うまくいっていれば、値を次の関数へ渡す', async () => {
  // Act
  const calculated = await AsyncResult.from(Promise.resolve(ok(2)))
    .andThen((value) => ok(value * 2))
    .asyncAndThen((value) => Promise.resolve(ok(value + 1)))

  // Assert
  expect(calculated).toEqual(ok(5))
})

test('AsyncResult: うまくいかなかったら、次の関数を呼ばずに、理由をそのまま運ぶ', async () => {
  // Arrange
  const next = vi.fn(() => ok(1))
  const later = vi.fn(() => Promise.resolve(ok(1)))

  // Act
  const stopped = await AsyncResult.from<number, string>(Promise.resolve(fail('やめた')))
    .andThen(next)
    .asyncAndThen(later)

  // Assert
  expect(stopped).toEqual(fail('やめた'))
  expect(next).not.toHaveBeenCalled()
  expect(later).not.toHaveBeenCalled()
})

test('Result: 止める理由に当てはまらなければ、値を次の関数へ通す', () => {
  // Act
  const doubled = ok(2)
    .failIf((value) => value > 2, '大きすぎる')
    .map((value) => value * 2)

  // Assert
  expect(doubled).toEqual(ok(4))
})

test('Result: 当てはまったら、初めの理由で止まり、そのあとの関数を呼ばない', () => {
  // Arrange
  const bad = vi.fn(() => true)
  const next = vi.fn(() => 1)

  // Act
  const stopped = ok(3)
    .failIf((value) => value > 2, '大きすぎる')
    .failIf(bad, '次の理由')
    .map(next)

  // Assert
  expect(stopped).toEqual(fail('大きすぎる'))
  expect(bad).not.toHaveBeenCalled()
  expect(next).not.toHaveBeenCalled()
})

test('Result: うまくいかなかった結果から始めたら、理由をそのまま運ぶ', () => {
  // Arrange
  const bad = vi.fn(() => true)

  const before: Result<number, string> = fail('やめた')

  // Act
  const stopped = before.failIf(bad, '次の理由')

  // Assert
  expect(stopped).toEqual(fail('やめた'))
  expect(bad).not.toHaveBeenCalled()
})

test('AsyncResult の orElse: うまくいかなければ、理由を受け取って、ほかのやり方を試す', async () => {
  // Act
  const retried = await AsyncResult.from<number, string>(Promise.resolve(fail('やめた'))).orElse(
    (reason) => Promise.resolve(fail(`${reason}、もう1度`)),
  )

  // Assert
  expect(retried).toEqual(fail('やめた、もう1度'))
})

test('AsyncResult の orElse: うまくいっていれば、ほかのやり方を試さない', async () => {
  // Arrange
  const next = vi.fn(() => Promise.resolve(ok(1)))

  // Act
  const kept = await AsyncResult.from(Promise.resolve(ok(2))).orElse(next)

  // Assert
  expect(kept).toEqual(ok(2))
  expect(next).not.toHaveBeenCalled()
})

test.each([
  ['うまくいっていれば、待って作り替えた値を ok で包む', ok(2), ok(3)],
  ['止まっていれば、理由をそのまま運ぶ', fail('やめた'), fail('やめた')],
])('AsyncResult の asyncMap: %s', async (_, start: Result<number, 'やめた'>, expected) => {
  // Act
  const changed = await AsyncResult.from(Promise.resolve(start)).asyncMap((value) =>
    Promise.resolve(value + 1),
  )

  // Assert
  expect(changed).toEqual(expected)
})

const shown = {
  ok: (value: number) => `${value}になった`,
  小さすぎる: () => '小さくて止めた',
  大きすぎる: () => '大きくて止めた',
}

test.each([
  ['うまくいったら、ok の行に値を渡す', 5, '5になった'],
  ['止まったら、その理由の行を使う', 1, '小さくて止めた'],
  ['別の理由なら、別の行を使う', 10, '大きくて止めた'],
])('match: %s', async (_, start: number, expected) => {
  // Arrange
  const checked = ok(start)
    .failIf((value) => value < 2, '小さすぎる')
    .asyncAndThen((value) => Promise.resolve(value > 9 ? fail('大きすぎる') : ok(value)))

  // Act
  const text = await checked.match(shown)

  // Assert
  expect(text).toBe(expected)
})
