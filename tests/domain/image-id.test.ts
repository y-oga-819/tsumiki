import { expect, test } from 'vitest'
import { imageIdIn, imagePath, newImageId } from '../../src/domain/image-id'
import { none, some } from '../../src/option'

test('画像のURLから、もとの識別子を取り出せる', () => {
  // Arrange
  const id = newImageId()

  // Act & Assert
  expect(imageIdIn(imagePath(id))).toEqual(some(id))
})

test.each([
  ['識別子だけ', newImageId()],
  ['ほかのサイトのURL', `https://example.com/images/${newImageId()}`],
  ['識別子の形でない名前', '/images/cover.jpg'],
])('%sは、画像のURLとして読まない', (_, text) => {
  // Act & Assert
  expect(imageIdIn(text)).toEqual(none)
})
