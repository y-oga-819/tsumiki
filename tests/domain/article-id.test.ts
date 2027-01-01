import { expect, test } from 'vitest'
import { newArticleId, toArticleId } from '../../src/domain/article-id'
import { none, some } from '../../src/option'

test('新しい識別子を文字にしても、もう1度識別子として読める', () => {
  // Arrange
  const id = newArticleId()

  // Act
  const read = toArticleId(String(id))

  // Assert
  expect(read).toEqual(some(id))
})

test.each([
  ['日付', '2027-01-01'],
  ['前に余分な文字があるもの', 'x79ade0e1-9dec-4dd4-bb2b-c2fea7f1acb4'],
  ['空の文字', ''],
])('%sは、識別子として読まない', (_, text) => {
  // Act & Assert
  expect(toArticleId(text)).toEqual(none)
})
