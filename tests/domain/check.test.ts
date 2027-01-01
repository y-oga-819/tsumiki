import { expect, test } from 'vitest'
import { fingerprintOf, pressCheck } from '../../src/domain/check'
import { fail, ok } from '../../src/result'

const press = async (text: string, line: number, checked: boolean) =>
  pressCheck(text, { line, checked, fingerprint: await fingerprintOf(text) })

test.each([
  ['付ける', '- [ ] 開く\n- [ ] 閉じる\n', 1, true, '- [ ] 開く\n- [x] 閉じる\n'],
  ['外す', '- [x] 開く\n- [x] 閉じる\n', 0, false, '- [ ] 開く\n- [x] 閉じる\n'],
  ['もう付いている', '- [x] 開く', 0, true, '- [x] 開く'],
  ['入れ子', '- [ ] 親\n  1. [ ] 子', 1, true, '- [ ] 親\n  1. [x] 子'],
  ['引用の中', '> - [ ] 開く', 0, true, '> - [x] 開く'],
  ['項目の文にも [ ] がある', '- [ ] [ ] と書く', 0, true, '- [x] [ ] と書く'],
  ['改行の書き方が混ざる', 'a\r\n- [ ] b\r- [ ] c\n', 2, true, 'a\r\n- [ ] b\r- [x] c\n'],
])('%sとき、押した行の1文字だけが変わる', async (_, text, line, checked, expected) => {
  // Act
  const pressed = await press(text, line, checked)

  // Assert
  expect(pressed).toEqual(ok(expected))
})

test('同じ文の行が70個あっても、押した1行だけに付く', async () => {
  // Arrange
  const lines = Array.from({ length: 70 }, () => '- [ ] 動くことを見る')

  // Act
  const pressed = await press(lines.join('\n'), 41, true)

  // Assert
  expect(pressed).toEqual(ok(lines.with(41, '- [x] 動くことを見る').join('\n')))
})

test('画面を開いたあとに、ほかのチェックが付いていても、押した行に付き、ほかのチェックも残る', async () => {
  // Arrange
  const fingerprint = await fingerprintOf('- [ ] 開く\n- [ ] 閉じる')

  // Act
  const pressed = await pressCheck('- [x] 開く\n- [ ] 閉じる', {
    line: 1,
    checked: true,
    fingerprint,
  })

  // Assert
  expect(pressed).toEqual(ok('- [x] 開く\n- [x] 閉じる'))
})

test('上に同じ文の行が足されて、行がずれていたら、変えずに止まる', async () => {
  // Arrange
  const fingerprint = await fingerprintOf('- [ ] 見る\n- [ ] 見る')

  // Act
  const pressed = await pressCheck('- [ ] 見る\n- [ ] 見る\n- [ ] 見る', {
    line: 1,
    checked: true,
    fingerprint,
  })

  // Assert
  expect(pressed).toEqual(fail('本文が変わっていた'))
})

test.each([
  ['チェック欄ではない行', 0],
  ['ない行', 9],
  ['数字ではないもの', NaN],
])('%sを押したことになっていたら、変えずに止まる', async (_, line) => {
  // Act
  const pressed = await press('手順\n- [ ] 開く', line, true)

  // Assert
  expect(pressed).toEqual(fail('本文が変わっていた'))
})
