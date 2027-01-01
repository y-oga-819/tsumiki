import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { addTask, listTasks, type TaskConditions } from '../../src/server/tasks'

const add = (title: string, changed: Partial<Task>) =>
  addTask(env.DB, {
    id: newTaskId(),
    title,
    memo: null,
    body: null,
    dueOn: null,
    needsMac: false,
    addedAt: '2026-12-01T00:00:00.000Z',
    finishedAt: null,
    ...changed,
  })

// 足した順に読んでも正しく並ばないように、順番を入れ替えて足す
beforeAll(async () => {
  await add('期限なし、先に足した', { addedAt: '2026-12-01T00:00:00.000Z' })
  await add('期限が遠い', { dueOn: '2027-02-01', addedAt: '2026-12-31T00:00:00.000Z' })
  await add('期限なし、あとで足した', { addedAt: '2026-12-20T00:00:00.000Z', needsMac: true })
  await add('期限が近い', { dueOn: '2027-01-05', addedAt: '2026-12-02T00:00:00.000Z' })
  await add('先に終わった', {
    dueOn: '2027-03-01',
    finishedAt: '2026-12-30T00:00:00.000Z',
    needsMac: true,
  })
  await add('あとで終わった', { finishedAt: '2026-12-31T00:00:00.000Z' })
})

test.each<[string, TaskConditions, string[]]>([
  [
    '残っているタスクは、期限が近い順。期限のないものは、そのあとに、足したのが新しい順',
    { state: '残っている', onlyNeedsMac: false },
    ['期限が近い', '期限が遠い', '期限なし、あとで足した', '期限なし、先に足した'],
  ],
  [
    '終わったタスクは、終わらせたのが新しい順',
    { state: '終わった', onlyNeedsMac: false },
    ['あとで終わった', '先に終わった'],
  ],
  [
    'Macが要る、残っているタスクだけ',
    { state: '残っている', onlyNeedsMac: true },
    ['期限なし、あとで足した'],
  ],
  ['Macが要る、終わったタスクだけ', { state: '終わった', onlyNeedsMac: true }, ['先に終わった']],
])('%s', async (_, conditions, titles) => {
  // Act
  const found = await listTasks(env.DB, conditions, 10)

  // Assert
  expect(found.tasks.map((task) => task.title)).toEqual(titles)
})

test.each([
  [3, true],
  [4, false],
])('残っている4つのうちの%dつを読むと、続きがあるかは %s', async (limit, hasMore) => {
  // Act
  const found = await listTasks(env.DB, { state: '残っている', onlyNeedsMac: false }, limit)

  // Assert
  expect(found.tasks).toHaveLength(limit)
  expect(found.hasMore).toBe(hasMore)
})
