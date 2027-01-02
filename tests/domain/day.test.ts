import { expect, test } from 'vitest'
import {
  addDays,
  dayInJapan,
  daysBetween,
  isSunday,
  startOfDayInJapan,
  toDay,
} from '../../src/domain/day'
import { none, some } from '../../src/option'

test.each([
  ['日本の午前0時', '2027-01-01T15:00:00.000Z', '2027-01-02'],
  ['日本の午前0時の直前', '2027-01-01T14:59:59.999Z', '2027-01-01'],
])('%sの日付を、日本の時間で決める', (_, now, expected) => {
  // Act & Assert
  expect(dayInJapan(new Date(now))).toBe(expected)
})

test('日本で、その日が始まる時刻は、世界標準時では前の日の15時', () => {
  // Act
  const start = startOfDayInJapan('2026-03-01')

  // Assert
  expect(start).toBe('2026-02-28T15:00:00.000Z')
})

test.each([
  ['2027-01-02', false],
  ['2027-01-03', true],
  ['2027-01-04', false],
])('%s が日曜日かは %s', (day, expected) => {
  // Act & Assert
  expect(isSunday(day)).toBe(expected)
})

test.each([
  ['暦にある日付', '2027-01-03', some('2027-01-03')],
  ['うるう日', '2028-02-29', some('2028-02-29')],
  ['暦にない日付', '2027-02-30', none],
  ['0を省いた日付', '2027-1-3', none],
  ['時刻の付いた日付', '2027-01-03T00:00:00Z', none],
  ['日付ではない文字', 'no-such-day', none],
  ['空の文字', '', none],
])('%sを読む: %s', (_, text, expected) => {
  // Act & Assert
  expect(toDay(text)).toEqual(expected)
})

test.each([
  ['同じ日', '2027-01-02', '2027-01-02', 0],
  ['次の日', '2027-01-02', '2027-01-03', 1],
  ['年をまたぐとき', '2026-12-21', '2027-01-02', 12],
  ['うるう日をまたぐとき', '2028-02-28', '2028-03-01', 2],
] as const)('何日たったかを数える: %s', (_, from, to, expected) => {
  // Act & Assert
  expect(daysBetween(from, to)).toBe(expected)
})

test.each([
  ['前の日', '2027-01-01', -1, '2026-12-31'],
  ['6日あと', '2026-12-28', 6, '2027-01-03'],
] as const)('日付をずらす: %s', (_, day, days, expected) => {
  // Act & Assert
  expect(addDays(day, days)).toBe(expected)
})
