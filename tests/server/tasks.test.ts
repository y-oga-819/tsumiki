import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { none, some } from '../../src/option'
import { addTask, listTasks, reopenTask } from '../../src/server/tasks'

const madeUpTask = (title: string, changed: Partial<Task> = {}): Task => ({
  id: newTaskId(),
  title,
  memo: null,
  dueOn: null,
  needsMac: false,
  addedAt: '2027-01-02T00:00:00.000Z',
  finishedAt: null,
  ...changed,
})

test('足したタスクは、メモも期限も印も、渡したまま読める', async () => {
  // Arrange
  const task = madeUpTask('自転車の空気を入れる', {
    memo: '空気入れは、物置の左の棚にある。',
    dueOn: '2020-01-10',
    needsMac: true,
  })
  await addTask(env.DB, task)

  // Act
  const found = await listTasks(env.DB, { state: '残っている', onlyNeedsMac: true }, 1)

  // Assert
  expect(found.tasks).toEqual([task])
})

test('同じ題名のタスクが残っていれば、足さずに、前のタスクを返す', async () => {
  // Arrange
  const before = madeUpTask('電池を買う', { memo: '前のメモ' })
  await addTask(env.DB, before)

  // Act
  const result = await addTask(env.DB, madeUpTask('電池を買う', { memo: '新しいメモ' }))

  // Assert
  expect(result).toEqual({ added: false, task: before })
})

test('同じ題名のタスクが終わっていれば、もう1度足す', async () => {
  // Arrange
  await addTask(env.DB, madeUpTask('牛乳を買う', { finishedAt: '2027-01-01T00:00:00.000Z' }))

  // Act
  const result = await addTask(env.DB, madeUpTask('牛乳を買う'))

  // Assert
  expect(result.added).toBe(true)
})

test('終わったタスクを戻すと、登録日は変わらずに、残っているタスクになる', async () => {
  // Arrange
  const task = madeUpTask('窓を拭く', { finishedAt: '2027-01-01T00:00:00.000Z' })
  await addTask(env.DB, task)

  // Act
  const reopened = await reopenTask(env.DB, task.id)

  // Assert
  expect(reopened).toEqual(some({ ...task, finishedAt: null }))
})

test('同じ題名のタスクがもう残っていれば、戻さない', async () => {
  // Arrange
  const finished = madeUpTask('花に水をやる', { finishedAt: '2027-01-01T00:00:00.000Z' })
  await addTask(env.DB, finished)
  await addTask(env.DB, madeUpTask('花に水をやる'))

  // Act
  const reopened = await reopenTask(env.DB, finished.id)

  // Assert
  expect(reopened).toEqual(none)
})
