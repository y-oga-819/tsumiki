import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { some } from '../../src/option'
import { addTask, findTask, listTasks } from '../../src/server/tasks'

const madeUpTask = (title: string, changed: Partial<Task> = {}): Task => ({
  id: newTaskId(),
  title,
  memo: null,
  body: null,
  dueOn: null,
  needsMac: false,
  addedAt: '2027-01-02T00:00:00.000Z',
  finishedAt: null,
  ...changed,
})

// 一覧で返すのと同じように、本文を除く
const withoutBody = (task: Task) =>
  Object.fromEntries(Object.entries(task).filter(([name]) => name !== 'body'))

test('足したタスクは、メモも本文も期限も印も、渡したまま読める', async () => {
  // Arrange
  const task = madeUpTask('自転車の空気を入れる', {
    memo: '空気入れは、物置の左の棚にある。',
    body: '## 手順\n\n1. 後ろのタイヤから入れる\n2. 前のタイヤに入れる',
    dueOn: '2020-01-10',
    needsMac: true,
  })
  await addTask(env.DB, task)

  // Act
  const found = await findTask(env.DB, task.id)

  // Assert
  expect(found).toEqual(some(task))
})

test('一覧では、長い本文の代わりに、本文があるかどうかだけを返す', async () => {
  // Arrange
  const task = madeUpTask('棚を組み立てる', { body: '長い手順', dueOn: '2020-01-01' })
  await addTask(env.DB, task)

  // Act
  const found = await listTasks(env.DB, { state: '残っている', onlyNeedsMac: false }, 1)

  // Assert
  expect(found.tasks).toEqual([{ ...withoutBody(task), hasBody: true }])
})

test('同じ題名のタスクが残っていれば、足さずに、前のタスクを返す', async () => {
  // Arrange
  const before = madeUpTask('電池を買う', { memo: '前のメモ' })
  await addTask(env.DB, before)

  // Act
  const result = await addTask(env.DB, madeUpTask('電池を買う', { memo: '新しいメモ' }))

  // Assert
  expect(result).toEqual({ added: false, task: { ...withoutBody(before), hasBody: false } })
})

test('同じ題名のタスクが終わっていれば、もう1度足す', async () => {
  // Arrange
  await addTask(env.DB, madeUpTask('牛乳を買う', { finishedAt: '2027-01-01T00:00:00.000Z' }))

  // Act
  const result = await addTask(env.DB, madeUpTask('牛乳を買う'))

  // Assert
  expect(result.added).toBe(true)
})
