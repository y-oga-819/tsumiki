import { expect, test } from 'vitest'
import { callFromClaude, connectAsOwner } from './claude'

const diary = {
  kind: '日記',
  day: '2027-01-01',
  title: '作り物の題名',
  headline: '作り物のひとこと',
  body: '作り物の本文',
}

// Claudeとしてつなぎ、ツールを1つ呼んで、返事の文字を受け取る
const call = (name: string, asked: object) =>
  connectAsOwner()
    .then((tokens) => callFromClaude(tokens.access_token, 'tools/call', { name, arguments: asked }))
    .then((response) => response.text())

test('Claudeから日記を足すと、本文まで読める', async () => {
  // Arrange
  await call('add_journal_entry', diary)

  // Act
  const text = await call('read_journal_entry', { kind: '日記', day: '2027-01-01' })

  // Assert
  expect(text).toContain('作り物の本文')
})

test('足した日記は、一覧にひとことまで出る', async () => {
  // Arrange
  await call('add_journal_entry', { ...diary, day: '2027-01-02', title: '一覧に出す日記' })

  // Act
  const text = await call('list_journal', {})

  // Assert
  expect(text).toContain('一覧に出す日記')
  expect(text).toContain('作り物のひとこと')
  expect(text).not.toContain('作り物の本文')
})

test('同じ日の日記をもう1度足すと、足さずに、前の日記を返す', async () => {
  // Arrange
  await call('add_journal_entry', { ...diary, day: '2027-02-01', body: '先に書いた本文' })

  // Act
  const text = await call('add_journal_entry', { ...diary, day: '2027-02-01' })

  // Assert
  expect(text).toContain(String.raw`\"added\":false`)
  expect(text).toContain('先に書いた本文')
})

test('日曜日の週報は、足せる', async () => {
  // Act
  const text = await call('add_journal_entry', { ...diary, kind: '週報', day: '2027-01-03' })

  // Assert
  expect(text).toContain(String.raw`\"added\":true`)
})

test.each([
  ['月曜日の週報', { kind: '週報', day: '2027-01-04' }, 'その週の終わりの日曜日にしてください'],
  ['暦にない日の日記', { day: '2027-02-30' }, 'day'],
  ['空の本文', { body: ' \n' }, 'body'],
])('%sは、足さずに、どこが違うかを返す', async (_, broken, reason) => {
  // Act
  const text = await call('add_journal_entry', { ...diary, ...broken })

  // Assert
  expect(text).toContain('"isError":true')
  expect(text).toContain(reason)
})

test('ない日の日記を読むと、ないと答える', async () => {
  // Act
  const text = await call('read_journal_entry', { kind: '日記', day: '2020-01-01' })

  // Assert
  expect(text).toContain('2020-01-01 の日記はありません')
})

test.each([
  ['日記', '2027-04-03', 'https://tsumiki.example/journal/daily/2027-04-03'],
  ['週報', '2027-04-04', 'https://tsumiki.example/journal/weekly/2027-04-04'],
])('%sに、画面で開くURLを付ける', async (kind, day, page) => {
  // Arrange
  await call('add_journal_entry', { ...diary, kind, day })

  // Act
  const text = await call('read_journal_entry', { kind, day })

  // Assert
  expect(text).toContain(page)
})
