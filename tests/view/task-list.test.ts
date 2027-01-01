import { expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { taskList } from '../../src/view/task-list'

const TODAY = '2027-01-02'

const task: Omit<Task, 'body'> & { hasBody: boolean } = {
  id: newTaskId(),
  title: '作り物の題名',
  memo: null,
  hasBody: false,
  dueOn: null,
  needsMac: false,
  addedAt: '2026-12-21T00:00:00.000Z',
  finishedAt: null,
}

const shown = (changed: Partial<typeof task>) =>
  taskList('すべて', { tasks: [{ ...task, ...changed }], hasMore: false }, [], TODAY).html

test('題名と、登録してからの日数を出す', () => {
  // Act
  const list = shown({})

  // Assert
  expect(list).toContain('<h2>作り物の題名</h2>')
  expect(list).toContain('12日前に登録')
  expect(list).not.toContain('期限')
  expect(list).not.toContain('>Macが要る</span>')
})

test('期限、Macが要る印、メモのリンクを出す', () => {
  // Act
  const list = shown({
    dueOn: '2027-01-10',
    needsMac: true,
    memo: '手順は[このページ](https://example.com/steps)にある。',
  })

  // Assert
  expect(list).toContain('期限 2027/1/10')
  expect(list).toContain('>Macが要る</span>')
  expect(list).toContain('<a href="https://example.com/steps">このページ</a>')
})

test.each([
  ['今日の午前0時(日本)に足したタスク', '2027-01-01T15:00:00.000Z', '今日登録'],
  ['その直前に足したタスク', '2027-01-01T14:59:59.999Z', '1日前に登録'],
])('日数は、日本の日付で数える: %s', (_, addedAt, expected) => {
  // Act & Assert
  expect(shown({ addedAt })).toContain(expected)
})

test('期限を過ぎていても、何日たっていても、印や言葉を足さない', () => {
  // Act
  const list = shown({ dueOn: '2026-12-01', addedAt: '2026-01-02T00:00:00.000Z' })

  // Assert
  expect(list).toContain('<span class="date" data-label="期限 2026/12/1">期限 2026/12/1</span>')
  expect(list).toContain('<span class="age">365日前に登録</span>')
})

test('終わったタスクには、終わらせた日と、登録から何日かかったかを出す', () => {
  // Act
  const list = shown({ dueOn: '2027-01-10', finishedAt: '2026-12-31T00:00:00.000Z' })

  // Assert
  expect(list).toContain('2026/12/31に終わった')
  expect(list).toContain('登録から10日')
  expect(list).not.toContain('期限')
})

test.each([
  ['すべて', '残っているタスクはありません。'],
  ['Macが要る', 'Macが要るタスクは、残っていません。'],
  ['終わった', '終わったタスクは、まだありません。'],
] as const)('「%s」に1つもなければ、ないと書く', (chosen, expected) => {
  // Act
  const list = taskList(chosen, { tasks: [], hasMore: false }, [], TODAY).html

  // Assert
  expect(list).toContain(expected)
  expect(list).toContain('<a href="/tasks" aria-current="page">タスク</a>')
  expect(list).toMatch(new RegExp(`aria-current="page">${chosen}</a>`))
})

test('本文があるタスクだけ、題名を押すと開ける', () => {
  // Act
  const list = shown({ hasBody: true })

  // Assert
  expect(list).toContain(`<h2><a href="/tasks/${task.id}">作り物の題名</a></h2>`)
})

test('残っているタスクには、終わらせるボタンを付ける', () => {
  // Act
  const list = shown({})

  // Assert
  expect(list).toMatch(new RegExp(`name="finish"\\s+value="${task.id}"`))
  expect(list).toContain('aria-label="「作り物の題名」を終わらせる"')
  expect(list).not.toContain('name="reopen"')
})

test('今日終わらせたタスクは、一覧の下に、戻すボタンを付けて並べる', () => {
  // Arrange
  const finished = { ...task, title: '今日終わった題名', finishedAt: '2027-01-02T00:00:00.000Z' }

  // Act
  const list = taskList('すべて', { tasks: [], hasMore: false }, [finished], TODAY).html

  // Assert
  expect(list).toContain('残っているタスクはありません。')
  expect(list).toContain('<h2>今日終わらせた</h2>')
  expect(list).toMatch(new RegExp(`name="reopen"\\s+value="${task.id}"`))
})
