import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { addTask, listTasks } from '../../src/server/tasks'
import { callFromClaude, connectAsOwner } from './claude'

// Claudeとしてつなぎ、ツールを1つ呼んで、返事の文字を受け取る
const call = (name: string, asked: object) =>
  connectAsOwner()
    .then((tokens) => callFromClaude(tokens.access_token, 'tools/call', { name, arguments: asked }))
    .then((response) => response.text())

const written = { title: '作り物のタスク', memo: '作り物のメモ', dueOn: null, needsMac: false }

const findByTitle = (title: string, state: '残っている' | '終わった' = '残っている') =>
  listTasks(env.DB, { state, onlyNeedsMac: false }, 100).then((found) =>
    found.tasks.find((task) => task.title === title),
  )

const madeUpTask = (title: string, finishedAt: string | null = null): Task => ({
  ...written,
  id: newTaskId(),
  title,
  addedAt: '2026-12-20T00:00:00.000Z',
  finishedAt,
})

test('Claudeからタスクを足すと、登録日が自動で入る', async () => {
  // Arrange
  const before = new Date().toISOString()

  // Act
  const text = await call('add_task', { ...written, title: '今日足すタスク' })

  // Assert
  expect(text).toContain(String.raw`\"added\":true`)
  const added = await findByTitle('今日足すタスク')
  expect(added?.addedAt && added.addedAt >= before).toBe(true)
  expect(added?.finishedAt).toBe(null)
})

test('Notionの作成日時を渡すと、その日に登録したことになる', async () => {
  // Act
  await call('add_task', {
    ...written,
    title: 'Notionにあるタスク',
    addedAt: '2026-12-20T23:53:02.948Z',
  })

  // Assert
  expect((await findByTitle('Notionにあるタスク'))?.addedAt).toBe('2026-12-20T23:53:02.948Z')
})

test('足したタスクは、一覧にメモまで出る', async () => {
  // Arrange
  await call('add_task', { ...written, title: '一覧に出すタスク', memo: '一覧に出すメモ' })

  // Act
  const text = await call('list_tasks', {})

  // Assert
  expect(text).toContain('一覧に出すタスク')
  expect(text).toContain('一覧に出すメモ')
})

test('Claudeからタスクを終わらせると、終わった一覧へ移る', async () => {
  // Arrange
  const task = madeUpTask('終わらせるタスク')
  await addTask(env.DB, task)

  // Act
  await call('finish_task', { id: task.id })

  // Assert
  expect(await findByTitle(task.title)).toBe(undefined)
  expect((await findByTitle(task.title, '終わった'))?.finishedAt).toEqual(expect.any(String))
})

test.each([
  [
    '前の日に終わらせていたタスクは、渡した日時で終わらせる',
    null,
    { finishedAt: '2026-12-24T22:38:31.000Z' },
    '2026-12-24T22:38:31.000Z',
  ],
  [
    'もう終わっているタスクは、前に終わらせた日時のまま変えない',
    '2026-12-21T00:00:00.000Z',
    {},
    '2026-12-21T00:00:00.000Z',
  ],
])('%s', async (title, finishedAt, asked, expected) => {
  // Arrange
  const task = madeUpTask(title, finishedAt)
  await addTask(env.DB, task)

  // Act
  await call('finish_task', { id: task.id, ...asked })

  // Assert
  expect((await findByTitle(title, '終わった'))?.finishedAt).toBe(expected)
})

test('ないタスクを終わらせようとすると、ないと答える', async () => {
  // Arrange
  const id = newTaskId()

  // Act
  const text = await call('finish_task', { id })

  // Assert
  expect(text).toContain(`${id} のタスクはありません`)
  expect(text).toContain('"isError":true')
})

test.each([
  ['空の題名', { title: ' ' }],
  ['空のメモ', { memo: '' }],
  ['暦にない期限', { dueOn: '2027-02-30' }],
  ['時刻のない登録日', { addedAt: '2026-12-20' }],
])('%sのタスクは、足さずに断る', async (_, broken) => {
  // Act
  const text = await call('add_task', { ...written, ...broken })

  // Assert
  expect(text).toContain('"isError":true')
})

test.each([
  ['期限を延ばす', { dueOn: '2027-01-31' }],
  ['期限を消す', { dueOn: null }],
  ['メモを書き換える', { memo: '新しいメモ' }],
  ['題名と印を直す', { title: '直したあとの題名', needsMac: true }],
])('%sと、ほかの項目は変わらない', async (title, change) => {
  // Arrange
  const task: Task = { ...madeUpTask(title), dueOn: '2027-01-10' }
  await addTask(env.DB, task)

  // Act
  await call('edit_task', { id: task.id, change })

  // Assert
  const found = await listTasks(env.DB, { state: '残っている', onlyNeedsMac: false }, 100)
  expect(found.tasks).toContainEqual({ ...task, ...change })
})

test('ほかに残っているタスクと同じ題名には、直さずに断る', async () => {
  // Arrange
  const task = madeUpTask('題名を直すタスク')
  await addTask(env.DB, task)
  await addTask(env.DB, madeUpTask('もう使っている題名'))

  // Act
  const text = await call('edit_task', { id: task.id, change: { title: 'もう使っている題名' } })

  // Assert
  expect(text).toContain('同じ題名のタスクがほかに残っています')
  expect(await findByTitle('題名を直すタスク')).toEqual(task)
})

test.each([
  ['ないタスク', { memo: '新しいメモ' }],
  ['暦にない期限', { dueOn: '2027-02-30' }],
  ['空の題名', { title: ' ' }],
])('%sは、直さずに断る', async (_, change) => {
  // Act
  const text = await call('edit_task', { id: newTaskId(), change })

  // Assert
  expect(text).toContain('"isError":true')
})
