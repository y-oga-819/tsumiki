import { expect, test } from 'vitest'
import { newImageId } from '../../src/domain/image-id'
import { fromMarkdown } from '../../src/view/markdown'

test('tsumikiにしまった画像は、その場に絵として出し、押すと画像だけを開く', () => {
  // Arrange
  const url = `/images/${newImageId()}`

  // Act
  const shown = fromMarkdown(`![1章の"要約"](${url})`).html

  // Assert
  expect(shown).toContain(
    `<a href="${url}"><img src="${url}" alt="1章の&quot;要約&quot;" loading="lazy" /></a>`,
  )
})

test.each([
  ['ほかのサイトの画像', 'https://example.com/a.png'],
  ['識別子の形ではないURL', '/images/../journal'],
])('%sは、読みに行かずに、リンクにする', (_, url) => {
  // Act
  const shown = fromMarkdown(`![作り物の絵](${url})`).html

  // Assert
  expect(shown).not.toContain('<img')
  expect(shown).toContain(`<a href="${url}">作り物の絵</a>`)
})
