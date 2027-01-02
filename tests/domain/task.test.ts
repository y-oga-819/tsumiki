import { expect, test } from 'vitest'
import { isDueSoon } from '../../src/domain/task'

test.each([
  ['3日あと', '2027-01-05', true],
  ['4日あと', '2027-01-06', false],
  ['過ぎている', '2026-12-31', true],
  ['期限がない', null, false],
] as const)('期限が近いタスクか: %s', (_, dueOn, expected) => {
  // Act & Assert
  expect(isDueSoon({ dueOn }, '2027-01-02')).toBe(expected)
})
