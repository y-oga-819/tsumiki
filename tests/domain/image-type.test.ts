import { expect, test } from 'vitest'
import { imageTypeOf } from '../../src/domain/image-type'

const bytes = (text: string) => Uint8Array.from([...text], (letter) => letter.charCodeAt(0)).buffer

test.each([
  ['PNG', '\x89PNG\r\n\x1a\n\0\0\0\r', 'image/png'],
  ['JPEG', '\xff\xd8\xff\xe0\0\x10JFIF\0\x01', 'image/jpeg'],
  ['WebP', 'RIFF\x24\0\0\0WEBP', 'image/webp'],
  ['SVG', '<svg xmlns="http://www.w3.org/2000/svg">', null],
  ['短すぎるもの', '\x89PNG', null],
])('%s の種類は、中身の始まりから分かる', (_, beginning, expected) => {
  // Act & Assert
  expect(imageTypeOf(bytes(beginning))).toBe(expected)
})
