import { env, exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { fingerprintOf } from '../../src/domain/check'
import { newTaskId, type TaskId } from '../../src/domain/task-id'
import { ownerCookie } from '../../src/server/owner'
import { addTask, editTaskBody, findTask } from '../../src/server/tasks'

const BODY = '- [ ] 写す\n- [ ] 数える\n- [x] 開く'

const addMadeUpTask = async (title: string) => {
  const id = newTaskId()
  await addTask(env.DB, {
    id,
    title,
    memo: '作り物のメモ',
    body: BODY,
    dueOn: null,
    needsMac: false,
    addedAt: '2026-12-20T00:00:00.000Z',
    finishedAt: null,
  })
  return id
}

const bodyOf = (id: TaskId) =>
  findTask(env.DB, id)
    .map((task) => task.body)
    .unwrapOrElse(() => null)

const FROM_TSUMIKI = { 'sec-fetch-site': 'same-origin' }

const loggedIn = async () => ({ cookie: await ownerCookie(env, new Date()) })

// BODY を開いた画面でチェック欄を押したときに、ブラウザが送るもの
const press = async (id: string, button: Record<string, string>, headers: Record<string, string>) =>
  exports.default.fetch(
    new Request(`https://tsumiki.example/tasks/${id}`, {
      method: 'POST',
      body: new URLSearchParams({ ...button, fingerprint: await fingerprintOf(BODY) }),
      headers,
      redirect: 'manual',
    }),
  )

test.each([
  ['付ける', { check: '1' }, '- [ ] 写す\n- [x] 数える\n- [x] 開く', '#line-1'],
  ['外す', { uncheck: '2' }, '- [ ] 写す\n- [ ] 数える\n- [ ] 開く', '#line-2'],
])(
  '本人が本文のチェックを%sと、その行だけが変わり、押した所に戻る',
  async (name, button, body, place) => {
    // Arrange
    const id = await addMadeUpTask(`本文のチェックを${name}タスク`)

    // Act
    const response = await press(id, button as Record<string, string>, {
      ...(await loggedIn()),
      ...FROM_TSUMIKI,
    })

    // Assert
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(`/tasks/${id}${place}`)
    expect(await bodyOf(id)).toBe(body)
  },
)

test('画面を開いたあとに、会話から手順が足されていたら、チェックを付けずに、開き直すよう伝える', async () => {
  // Arrange
  const id = await addMadeUpTask('先に手順が足されたタスク')
  await editTaskBody(env.DB, id, {
    before: '- [ ] 写す',
    after: '- [ ] つなぐ\n- [ ] 写す',
    memo: { how: '更新しない' },
  })

  // Act
  const response = await press(id, { check: '1' }, { ...(await loggedIn()), ...FROM_TSUMIKI })

  // Assert
  expect(response.status).toBe(409)
  expect(await response.text()).toContain(`<a href="/tasks/${id}">新しい本文を開く</a>`)
  expect(await bodyOf(id)).toBe(`- [ ] つなぐ\n${BODY}`)
})

test('ないタスクのチェック欄には、ないと答える', async () => {
  // Act
  const response = await press(
    newTaskId(),
    { check: '0' },
    { ...(await loggedIn()), ...FROM_TSUMIKI },
  )

  // Assert
  expect(response.status).toBe(404)
})

test('ほかのサイトから届いたチェックは、本人のcookieが付いていても断る', async () => {
  // Arrange
  const id = await addMadeUpTask('ほかのサイトからチェックされそうなタスク')

  // Act
  const response = await press(
    id,
    { check: '0' },
    { ...(await loggedIn()), 'sec-fetch-site': 'cross-site' },
  )

  // Assert
  expect(response.status).toBe(403)
  expect(await bodyOf(id)).toBe(BODY)
})

test('ログインしていない人のチェックは、書かずに、ログインへ送る', async () => {
  // Arrange
  const id = await addMadeUpTask('ほかの人にチェックされそうなタスク')

  // Act
  const response = await press(id, { check: '0' }, FROM_TSUMIKI)

  // Assert
  expect(response.headers.get('location')).toMatch('https://github.com/login/oauth/authorize?')
  expect(await bodyOf(id)).toBe(BODY)
})

test('画面のスクリプトから届いたときは、開き直させずに、付いたことだけを返す', async () => {
  // Arrange
  const id = await addMadeUpTask('開き直さずにチェックするタスク')

  // Act
  const response = await press(
    id,
    { check: '0' },
    { ...(await loggedIn()), ...FROM_TSUMIKI, 'sec-fetch-mode': 'cors' },
  )

  // Assert
  expect(response.status).toBe(204)
  expect(await bodyOf(id)).toBe('- [x] 写す\n- [ ] 数える\n- [x] 開く')
})
