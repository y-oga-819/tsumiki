import { expect, test } from 'vitest'
import { topBar } from '../../src/view/top-bar'

test('アイコンと題名を出し、アイコンは読み上げない', () => {
  // Act
  const shown = topBar.html

  // Assert
  expect(shown).toContain('<img src="/apple-touch-icon.png" alt=""')
  expect(shown).toContain('tsumiki')
})
