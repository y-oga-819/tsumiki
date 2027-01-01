import { env, exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import type { Task } from '../../src/domain/task'
import { newTaskId } from '../../src/domain/task-id'
import { ownerCookie } from '../../src/server/owner'
import { addTask, listTasks } from '../../src/server/tasks'

const addMadeUpTask = (title: string, finishedAt: string | null = null) =>
  addTask(env.DB, {
    id: newTaskId(),
    title,
    memo: null,
    dueOn: null,
    needsMac: false,
    addedAt: '2026-12-20T00:00:00.000Z',
    finishedAt,
  }).then((result) => result.task)

const isFinished = (task: Task) =>
  listTasks(env.DB, { state: '終わった', onlyNeedsMac: false }, 100).then((found) =>
    found.tasks.some((each) => each.id === task.id),
  )

const loggedIn = async () => ({ cookie: await ownerCookie(env, new Date()) })

// 画面のボタンを押したときに、ブラウザが送るもの
const press = (path: string, button: Record<string, string>, headers: Record<string, string>) =>
  exports.default.fetch(
    new Request(`https://tsumiki.example${path}`, {
      method: 'POST',
      body: new URLSearchParams(button),
      headers,
      redirect: 'manual',
    }),
  )

test.each(['/tasks', '/tasks/mac'])(
  '本人が %s でチェックを付けると、タスクが終わり、同じ一覧に戻る',
  async (path) => {
    // Arrange
    const task = await addMadeUpTask(`${path} で終わらせるタスク`)

    // Act
    const response = await press(
      path,
      { finish: task.id },
      { ...(await loggedIn()), 'sec-fetch-site': 'same-origin' },
    )

    // Assert
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(path)
    expect(await isFinished(task)).toBe(true)
  },
)

test('チェックを外すと、残っているタスクに戻る', async () => {
  // Arrange
  const task = await addMadeUpTask('戻すタスク', new Date().toISOString())

  // Act
  await press(
    '/tasks',
    { reopen: task.id },
    { ...(await loggedIn()), 'sec-fetch-site': 'same-origin' },
  )

  // Assert
  expect(await isFinished(task)).toBe(false)
})

test('終わらせたばかりのタスクは、同じ一覧の下に出るので、すぐに戻せる', async () => {
  // Arrange
  const task = await addMadeUpTask('押し間違えたタスク', new Date().toISOString())

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/tasks', {
    headers: await loggedIn(),
  })

  // Assert
  expect(await response.text()).toMatch(new RegExp(`name="reopen"\\s+value="${task.id}"`))
})

test('前の日までに終わらせたタスクは、残っているタスクの一覧には出ない', async () => {
  // Arrange
  const task = await addMadeUpTask('前に終わらせたタスク', '2026-12-21T00:00:00.000Z')

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/tasks', {
    headers: await loggedIn(),
  })

  // Assert
  expect(await response.text()).not.toContain(task.title)
})

test.each([
  ['ほかのサイト', { 'sec-fetch-site': 'cross-site' }],
  ['同じ持ち主の、ほかのサブドメイン', { 'sec-fetch-site': 'same-site' }],
  ['送り元を書かないもの', {}],
])('%sから届いたチェックは、本人のcookieが付いていても断る', async (from, sent) => {
  // Arrange
  const task = await addMadeUpTask(`${from}から終わらせられそうなタスク`)

  // Act
  const response = await press(
    '/tasks',
    { finish: task.id },
    { ...(await loggedIn()), ...(sent as Record<string, string>) },
  )

  // Assert
  expect(response.status).toBe(403)
  expect(await isFinished(task)).toBe(false)
})

test('ログインしていない人のチェックは、書かずに、ログインへ送る', async () => {
  // Arrange
  const task = await addMadeUpTask('ほかの人が終わらせられそうなタスク')

  // Act
  const response = await press('/tasks', { finish: task.id }, { 'sec-fetch-site': 'same-origin' })

  // Assert
  expect(response.headers.get('location')).toMatch('https://github.com/login/oauth/authorize?')
  expect(await isFinished(task)).toBe(false)
})
