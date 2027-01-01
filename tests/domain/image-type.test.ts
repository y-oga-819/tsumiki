import { expect, test } from 'vitest'
import { imageTypeOf } from '../../src/domain/image-type'
import { none, some } from '../../src/option'

const bytes = (text: string) => Uint8Array.from([...text], (letter) => letter.charCodeAt(0)).buffer

test.each([
  ['PNG', '\x89PNG\r\n\x1a\n\0\0\0\r', some('image/png')],
  ['JPEG', '\xff\xd8\xff\xe0\0\x10JFIF\0\x01', some('image/jpeg')],
  ['WebP', 'RIFF\x24\0\0\0WEBP', some('image/webp')],
  ['SVG', '<svg xmlns="http://www.w3.org/2000/svg">', none],
  ['短すぎるもの', '\x89PNG', none],
])('%s の種類は、中身の始まりから分かる', (_, beginning, expected) => {
  // Act & Assert
  expect(imageTypeOf(bytes(beginning))).toEqual(expected)
})
