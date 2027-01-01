import { expect, test } from 'vitest'
import { html } from '../src/html'

test.each([
  ['文字の中のタグは、ただの文字になる', html`<p>${'<script>'}</p>`, '<p>&lt;script&gt;</p>'],
  [
    '属性の中の引用符は、属性を終わらせない',
    html`<a title="${'"x'}"></a>`,
    '<a title="&quot;x"></a>',
  ],
  ['html`…` で作った部品は、タグのまま入る', html`<b>${html`<i></i>`}</b>`, '<b><i></i></b>'],
  ['並びは、順につなぐ', html`<p>${['a', html`<i></i>`, 'b']}</p>`, '<p>a<i></i>b</p>'],
  ['nullは、何も出さない', html`<p>${null}</p>`, '<p></p>'],
  ['0は、0と出す', html`<p>${0}</p>`, '<p>0</p>'],
])('%s', (_, made, expected) => {
  // Act & Assert
  expect(made.html).toBe(expected)
})
