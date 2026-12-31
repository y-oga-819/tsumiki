import { expect, test } from 'vitest'
import { articleKey } from '../../src/domain/article-key'

const article = 'https://example.com/posts/1'

test.each([
  ['末尾の / がある', 'https://example.com/posts/1/'],
  ['http で始まる', 'http://example.com/posts/1'],
  ['どこから来たかの目印が付いている', 'https://example.com/posts/1?utm_source=x&fbclid=abc'],
  ['記事の途中を指している', 'https://example.com/posts/1#まとめ'],
  ['ホストが大文字', 'https://EXAMPLE.com/posts/1'],
])('%s だけの違いなら、同じ記事とみなす', (_, url) => {
  // Act & Assert
  expect(articleKey(url)).toBe(articleKey(article))
})

test.each([
  ['道の番号', 'https://example.com/posts/1', 'https://example.com/posts/2'],
  ['? の後ろの番号', 'https://example.com/watch?v=1', 'https://example.com/watch?v=2'],
  ['ホスト', 'https://a.example.com/posts/1', 'https://b.example.com/posts/1'],
  ['道の大文字と小文字', 'https://example.com/aB', 'https://example.com/ab'],
])('%s が違えば、別の記事とみなす', (_, one, other) => {
  // Act & Assert
  expect(articleKey(one)).not.toBe(articleKey(other))
})

test('? の後ろの並び順が違うだけなら、同じ記事とみなす', () => {
  // Act & Assert
  expect(articleKey('https://example.com/?b=2&a=1')).toBe(
    articleKey('https://example.com/?a=1&b=2'),
  )
})
