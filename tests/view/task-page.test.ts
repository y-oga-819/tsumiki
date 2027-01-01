import { expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { taskPage } from '../../src/view/task-page'

const task: Task = {
  id: newTaskId(),
  title: '作り物の題名',
  memo: '作り物のメモ',
  body: '手順は[このページ](https://example.com/steps)にある。',
  dueOn: '2027-01-10',
  needsMac: true,
  addedAt: '2026-12-21T00:00:00.000Z',
  finishedAt: null,
}

test('題名、印、日付、メモを出し、本文はMarkdownとして読む', () => {
  // Act
  const page = taskPage(task, '作り物の指紋').html

  // Assert
  expect(page).toContain('<h1>作り物の題名</h1>')
  expect(page).toContain('タスク、Macが要る、期限は2027年1月10日、2026年12月21日に登録')
  expect(page).toContain('作り物のメモ')
  expect(page).toContain('<a href="https://example.com/steps">このページ</a>')
})

test('終わったタスクには、終わらせた日も出す', () => {
  // Act
  const page = taskPage({ ...task, finishedAt: '2026-12-31T00:00:00.000Z' }, '作り物の指紋').html

  // Assert
  expect(page).toContain('2026年12月31日に終わった')
})

test('本文がなければ、ないと書く', () => {
  // Act
  const page = taskPage({ ...task, body: null }, '作り物の指紋').html

  // Assert
  expect(page).toContain('本文はありません。')
})

test('本文のチェック欄は、押せるボタンにして、何行目かと、本文の指紋を送る', () => {
  // Act
  const page = taskPage({ ...task, body: '- [ ] 枚数を数える\n- [x] 写す' }, '作り物の指紋').html

  // Assert
  expect(page).toContain('name="fingerprint" value="作り物の指紋"')
  expect(page).toMatch(/name="check"\s+value="0"[^>]*aria-checked="false"[^>]*"枚数を数える"/)
  expect(page).toMatch(/name="uncheck"\s+value="1"[^>]*aria-checked="true"[^>]*"写す"/)
  expect(page).not.toMatch(/\[[ x]\]/)
})
