import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { some } from '../../src/option'
import { addTask, editTaskBody, findTask, listTasks } from '../../src/server/tasks'
import { callFromClaude, connectAsOwner } from './claude'

// Claudeとしてつなぎ、ツールを1つ呼んで、返事の文字を受け取る
const call = (name: string, asked: object) =>
  connectAsOwner()
    .then((tokens) => callFromClaude(tokens.access_token, 'tools/call', { name, arguments: asked }))
    .then((response) => response.text())

const written = {
  title: '作り物のタスク',
  memo: '作り物のメモ',
  body: null,
  dueOn: null,
  needsMac: false,
}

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

test('長い本文は、一覧には出ず、1つを読むと出る', async () => {
  // Arrange
  const task = { ...madeUpTask('本文のあるタスク'), body: '作り物の長い手順' }
  await addTask(env.DB, task)

  // Act
  const [list, one] = await Promise.all([
    call('list_tasks', {}),
    call('read_task', { id: task.id }),
  ])

  // Assert
  expect(list).toContain('本文のあるタスク')
  expect(list).not.toContain('作り物の長い手順')
  expect(one).toContain('作り物の長い手順')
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

test.each(['read_task', 'finish_task'])('%s は、ないタスクには、ないと答える', async (name) => {
  // Arrange
  const id = newTaskId()

  // Act
  const text = await call(name, { id })

  // Assert
  expect(text).toContain(`${id} のタスクはありません`)
  expect(text).toContain('"isError":true')
})

test.each([
  ['空の題名', { title: ' ' }],
  ['空のメモ', { memo: '' }],
  ['空の本文', { body: ' ' }],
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
  ['本文を足す', { body: '作り物の手順' }],
  ['題名と印を直す', { title: '直したあとの題名', needsMac: true }],
])('%sと、ほかの項目は変わらない', async (title, change) => {
  // Arrange
  const task: Task = { ...madeUpTask(title), dueOn: '2027-01-10' }
  await addTask(env.DB, task)

  // Act
  await call('edit_task', { id: task.id, change })

  // Assert
  expect(await findTask(env.DB, task.id)).toEqual(some({ ...task, ...change }))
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
  expect(await findTask(env.DB, task.id)).toEqual(some(task))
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

test('Claudeから本文に書き足すと、前の文章は変わらない', async () => {
  // Arrange
  const task = { ...madeUpTask('書き足すタスク'), body: '- [ ] 1つ目\n\n## これから' }
  await addTask(env.DB, task)

  // Act
  await call('edit_task_body', {
    id: task.id,
    before: '- [ ] 1つ目',
    after: '- [ ] 1つ目\n- [ ] 2つ目',
  })

  // Assert
  expect(await findTask(env.DB, task.id)).toEqual(
    some({ ...task, body: '- [ ] 1つ目\n- [ ] 2つ目\n\n## これから' }),
  )
})

test.each<[string, Partial<Pick<Task, 'memo'>>]>([
  ['メモも一緒に直す', { memo: '本文に合わせて直したメモ' }],
  ['メモを一緒に消す', { memo: null }],
])('Claudeから本文を直すときに、%s', async (title, change) => {
  // Arrange
  const task = { ...madeUpTask(title), memo: '前のメモ', body: '前の手順' }
  await addTask(env.DB, task)

  // Act
  await call('edit_task_body', { id: task.id, before: '前の', after: '新しい', ...change })

  // Assert
  expect(await findTask(env.DB, task.id)).toEqual(some({ ...task, ...change, body: '新しい手順' }))
})

test('2つの作業が同時に書き足しても、どちらも残る', async () => {
  // Arrange
  const task = { ...madeUpTask('同時に書き足すタスク'), body: '甲\n\n乙' }
  await addTask(env.DB, task)

  // Act
  await Promise.all([
    editTaskBody(env.DB, task.id, {
      before: '甲',
      after: '甲、足した分',
      memo: { how: '更新しない' },
    }),
    editTaskBody(env.DB, task.id, {
      before: '乙',
      after: '乙、足した分',
      memo: { how: '更新しない' },
    }),
  ])

  // Assert
  expect((await findTask(env.DB, task.id)).map((found) => found.body)).toEqual(
    some('甲、足した分\n\n乙、足した分'),
  )
})

test('別の項目を同時に直しても、どちらも残る', async () => {
  // Arrange
  const task = { ...madeUpTask('別の項目を同時に直すタスク'), body: '前の手順' }
  await addTask(env.DB, task)

  // Act
  await Promise.all([
    call('edit_task', { id: task.id, change: { memo: '直したメモ' } }),
    call('edit_task', { id: task.id, change: { dueOn: '2027-01-20' } }),
    call('edit_task_body', { id: task.id, before: '前の', after: '新しい' }),
  ])

  // Assert
  expect(await findTask(env.DB, task.id)).toEqual(
    some({ ...task, memo: '直したメモ', dueOn: '2027-01-20', body: '新しい手順' }),
  )
})

test.each([
  ['本文にない文章', '本文', { before: 'ない文章' }, '本文にありません'],
  ['2か所にある文章', '同じ、同じ', { before: '同じ' }, '前後の文章も含めて'],
  ['本文がないタスク', null, { before: '本文' }, '本文にありません'],
])('%sは、直さずに断る', async (title, body, change, expected) => {
  // Arrange
  const task = { ...madeUpTask(title), body }
  await addTask(env.DB, task)

  // Act
  const text = await call('edit_task_body', { id: task.id, ...change, after: '直したあと' })

  // Assert
  expect(text).toContain(expected)
  expect(text).toContain('"isError":true')
})
