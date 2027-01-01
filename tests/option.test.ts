import { expect, test, vi } from 'vitest'
import { AsyncOption, none, type Option, optionOf, some } from '../src/option'
import { fail, ok } from '../src/result'

const half = (value: number) => (value % 2 === 0 ? some(value / 2) : none)

test.each([
  ['null', null, none],
  ['undefined', undefined, none],
  ['0', 0, some(0)],
  ['空の文字', '', some('')],
])('optionOf: %s を受け取る', (_, found, expected) => {
  // Act & Assert
  expect(optionOf<number | string>(found)).toEqual(expected)
})

test.each([
  ['値があれば、次の関数へ渡す', some(4), some(2)],
  ['次の関数が none を返したら、none になる', some(3), none],
  ['none なら、none のまま運ぶ', none, none],
])('andThen: %s', async (_, start: Option<number>, expected) => {
  // Act
  const halved = await AsyncOption.from(Promise.resolve(start)).andThen(half)

  // Assert
  expect(halved).toEqual(expected)
})

test('none なら、次の関数を呼ばない', async () => {
  // Arrange
  const next = vi.fn(() => some(1))
  const later = vi.fn(() => Promise.resolve(some(1)))

  // Act
  none.map(next)
  await none.asyncAndThen(later).andThen(next).asyncAndThen(later).map(next)

  // Assert
  expect(next).not.toHaveBeenCalled()
  expect(later).not.toHaveBeenCalled()
})

test('待たない所から始めても、待つ処理へつなげる', async () => {
  // Act
  const found = await some(2)
    .asyncAndThen((value) => Promise.resolve(some(value + 1)))
    .asyncAndThen((value) => Promise.resolve(some(value * 2)))
    .map((value) => value + 1)

  // Assert
  expect(found).toEqual(some(7))
})

test.each([
  ['値があれば、待って作り替えた値を some で包む', some(2), some(3)],
  ['none なら、none のまま運ぶ', none, none],
])('asyncMap: %s', async (_, start: Option<number>, expected) => {
  // Act
  const changed = await AsyncOption.from(Promise.resolve(start)).asyncMap((value) =>
    Promise.resolve(value + 1),
  )

  // Assert
  expect(changed).toEqual(expected)
})

test.each([
  ['値があれば、その値を返す', some(2), 2],
  ['0は、値があるとみなす', some(0), 0],
  ['none なら、次に探したものを返す', none, 1],
])('orElse: %s', async (_, start: Option<number>, expected) => {
  // Act
  const found = await AsyncOption.from(Promise.resolve(start)).orElse(() =>
    Promise.resolve(some(1)),
  )

  // Assert
  expect(found).toEqual(some(expected))
})

test.each([
  ['値があれば、その値で終える', some(2), 2],
  ['none なら、次の関数の答えで終える', none, 'ない'],
])('unwrapOrElse: %s', async (_, start: Option<number>, expected) => {
  // Act
  const shown = await AsyncOption.from(Promise.resolve(start)).unwrapOrElse(() => 'ない')

  // Assert
  expect(shown).toBe(expected)
})

test('okOr: 値があれば ok、none なら、渡した理由の fail になる', async () => {
  // Arrange
  const starts: Option<number>[] = [some(2), none]

  // Act
  const results = await Promise.all(
    starts.flatMap((start) => [
      start.okOr('ない'),
      AsyncOption.from(Promise.resolve(start)).okOr('ない'),
    ]),
  )

  // Assert
  expect(results).toEqual([ok(2), ok(2), fail('ない'), fail('ない')])
})
