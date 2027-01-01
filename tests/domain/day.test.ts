import { expect, test } from 'vitest'
import { dayInJapan } from '../../src/domain/day'

test.each([
  ['日本の午前0時', '2027-01-01T15:00:00.000Z', '2027-01-02'],
  ['日本の午前0時の直前', '2027-01-01T14:59:59.999Z', '2027-01-01'],
])('%sの日付を、日本の時間で決める', (_, now, expected) => {
  // Act & Assert
  expect(dayInJapan(new Date(now))).toBe(expected)
})
