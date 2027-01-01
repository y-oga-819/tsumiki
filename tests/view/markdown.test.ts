import { expect, test } from 'vitest'
import { fingerprintOf, pressCheck } from '../../src/domain/check'
import { newImageId } from '../../src/domain/image-id'
import { html } from '../../src/html'
import { fromMarkdown, fromMarkdownWithChecks } from '../../src/view/markdown'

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

// 見つけたチェック欄を、画面の代わりに短い文字で出す
const showChecks = (text: string) =>
  fromMarkdownWithChecks(text, (check) => html`〔${check.line}:${check.checked ? '付' : '外'}〕`)
    .html

const checksIn = (text: string) => showChecks(text).match(/〔\d+:[付外]〕/g) ?? []

test('チェック欄だけを替え、後ろの文は、コードもリンクもそのまま出す', () => {
  // Act
  const shown = showChecks('- [ ] `ls` を[見る](https://example.com) & 閉じる')

  // Assert
  expect(shown).toContain(
    '<li>〔0:外〕<code>ls</code> を<a href="https://example.com">見る</a> &amp; 閉じる</li>',
  )
})

test.each([
  ['入れ子', '- [x] 親\n  - [ ] 子\n    - [x] 孫', ['〔0:付〕', '〔1:外〕', '〔2:付〕']],
  ['番号の付いた手順', '1. [ ] 開く\n2. [X] 閉じる', ['〔0:外〕', '〔1:付〕']],
  ['間を空けた箇条書き', '- [ ] 開く\n\n- [ ] 閉じる', ['〔0:外〕', '〔2:外〕']],
  ['引用の中', '> - [ ] 開く', ['〔0:外〕']],
  [
    '見出しと、同じ文のくり返し',
    '## A\n\n- [ ] 見る\n\n## B\n\n- [ ] 見る',
    ['〔2:外〕', '〔6:外〕'],
  ],
])('%sのチェック欄を、何行目かと一緒に見つける', (_, text, expected) => {
  // Act
  const found = checksIn(text)

  // Assert
  expect(found).toEqual(expected)
})

test.each([
  ['コードの囲みの中', '```\n- [ ] 例\n```'],
  ['箇条書きの中の、コードの囲みの中', '- 例\n\n  ```\n  - [ ] 例\n  ```'],
  ['字下げしたコード', '文\n\n    - [ ] 例'],
  ['文の途中', '- 例えば [ ] と書く'],
  ['箇条書きではない行', '[ ] 例'],
  ['文字として書いたもの', '- \\[ ] 例'],
  ['リンク', '- [x](https://example.com) 例'],
])('%sの [ ] は、チェック欄にしない', (_, text) => {
  // Act
  const found = checksIn(text)

  // Assert
  expect(found).toEqual([])
})

// 画面が数えた行と、書き換える側が見る行がずれると、違う手順にチェックが付く
test('画面に出したどのチェック欄を押しても、その欄だけが変わる', async () => {
  // Arrange
  const text = [
    '# 手順\r\n',
    '- [ ] 同じ文\n- [ ] 同じ文\n  1. [ ] 子\n     > - [ ] 引用\n\n',
    '```\n- [ ] 例\n```\n\n',
    '* [ ] 星\r+ [ ] 足す\n\n  続きの段落 [ ]\n\n- - [ ] 重ねた箇条書き\n',
  ].join('')
  const lines = checksIn(text).map((found) => Number(/\d+/.exec(found)?.[0]))
  const fingerprint = await fingerprintOf(text)

  // Act
  const pressed = await Promise.all(
    lines.map((line) => pressCheck(text, { line, checked: true, fingerprint })),
  )

  // Assert
  expect(lines).toHaveLength(7)
  expect(pressed.map((result) => (result.ok ? checksIn(result.value) : result.reason))).toEqual(
    lines.map((line) => lines.map((each) => `〔${each}:${each === line ? '付' : '外'}〕`)),
  )
})
