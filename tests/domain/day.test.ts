import { expect, test } from 'vitest'
import { dayInJapan, isSunday } from '../../src/domain/day'

test.each([
  ['日本の午前0時', '2027-01-01T15:00:00.000Z', '2027-01-02'],
  ['日本の午前0時の直前', '2027-01-01T14:59:59.999Z', '2027-01-01'],
])('%sの日付を、日本の時間で決める', (_, now, expected) => {
  // Act & Assert
  expect(dayInJapan(new Date(now))).toBe(expected)
})

test.each([
  ['2027-01-02', false],
  ['2027-01-03', true],
  ['2027-01-04', false],
])('%s が日曜日かは %s', (day, expected) => {
  // Act & Assert
  expect(isSunday(day)).toBe(expected)
})
