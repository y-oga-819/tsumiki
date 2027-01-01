import { expect, test } from 'vitest'
import { withHeader } from '../../src/server/headers'

test('ヘッダーを足しても、元のヘッダーは変わらない', () => {
  // Arrange
  const before = new Headers({ 'x-before': '1' })

  // Act
  const after = withHeader(before, 'location', '/next')

  // Assert
  expect([...after]).toEqual([
    ['location', '/next'],
    ['x-before', '1'],
  ])
  expect([...before]).toEqual([['x-before', '1']])
})

test('同じ名前のヘッダーがあれば、新しい値に入れ替える', () => {
  // Arrange
  const before = new Headers({ 'Content-Type': 'text/plain' })

  // Act
  const after = withHeader(before, 'content-type', 'text/html')

  // Assert
  expect(after.get('content-type')).toBe('text/html')
})

test('cookieが2つあっても、1つにまとめない', () => {
  // Arrange
  const before = new Headers([
    ['set-cookie', 'a=1'],
    ['set-cookie', 'b=2'],
  ])

  // Act
  const after = withHeader(before, 'location', '/next')

  // Assert
  expect(after.getSetCookie()).toEqual(['a=1', 'b=2'])
})
