// タスクの本文のチェック欄を、ブラウザで押して確かめる。スクリプトは public/check-body.js
import { expect, type Page, test } from '@playwright/test'
import { createTestHarness, experimental_readRawConfig } from 'wrangler'
import { newTaskId, type TaskId } from '../../src/domain/task-id'
import { ownerCookie } from '../../src/server/owner'
import { addTask, findTask } from '../../src/server/tasks'

// 本番と同じ設定のサーバーを、空のデータベースで動かす
// httpsにするのは、ログインのcookieが、httpsのときだけ送られるものだから
const site = createTestHarness({
  workers: [
    {
      config: {
        ...experimental_readRawConfig({ config: 'wrangler.jsonc' }).rawConfig,
        dev: { local_protocol: 'https' },
      },
      secrets: { GITHUB_CLIENT_ID: 'テストのID', GITHUB_CLIENT_SECRET: 'テストの鍵' },
    },
  ],
})
const server = site.getWorker<Cloudflare.Env>()

test.beforeAll(async () => {
  await site.listen()
  await server.applyD1Migrations('DB')
})
test.afterAll(() => site.close())

// 作り物のタスクを足し、ログインしたあとと同じ状態で開く
const openTask = async (page: Page, body: string): Promise<TaskId> => {
  const id = newTaskId()
  const env = await server.getEnv()
  await addTask(env.DB, {
    id,
    // 題名が同じタスクは足されないので、テストごとに変える
    title: `作り物のタスク ${id}`,
    memo: null,
    body,
    dueOn: null,
    needsMac: false,
    addedAt: '2026-12-20T00:00:00.000Z',
    finishedAt: null,
  })
  const url = (await site.listen()).url.href
  // 「__Host-owner=値; Path=/; …」の、値の所だけを取り出す
  const session = (await ownerCookie(env, new Date())).replace(/^.*?=|;.*$/g, '')
  await page.context().addCookies([{ name: '__Host-owner', value: session, url }])
  await page.goto(`${url}tasks/${id}`)
  return id
}

const savedBody = async (id: TaskId): Promise<string | null> =>
  findTask((await server.getEnv()).DB, id)
    .map((task) => task.body)
    .unwrapOrElse(() => null)

test('返事を待たずに続けて押すと、全部にチェックが付いて保存される', async ({ page }) => {
  // Arrange
  const id = await openTask(page, '- [ ] 写す\n- [ ] 数える\n- [ ] 開く')
  const allPressed = Promise.withResolvers<void>()
  // 全部押し終わるまで、サーバーに届かないようにする
  await page.route(`**/tasks/${id}`, (route) => allPressed.promise.then(() => route.continue()))

  // Act
  await page.getByRole('checkbox', { name: '写す' }).tap()
  await page.getByRole('checkbox', { name: '数える' }).tap()
  await page.getByRole('checkbox', { name: '開く' }).tap()
  const checkedBeforeSaved = await page.getByRole('checkbox', { checked: true }).count()
  allPressed.resolve()

  // Assert
  expect(checkedBeforeSaved).toBe(3)
  await expect.poll(() => savedBody(id)).toBe('- [x] 写す\n- [x] 数える\n- [x] 開く')
})

test('保存できなければ、チェックが元に戻り、知らせが出る', async ({ page }) => {
  // Arrange
  const id = await openTask(page, '- [ ] 写す\n- [x] 数える')
  await page.context().setOffline(true)

  // Act
  await page.getByRole('checkbox', { name: '写す' }).tap()

  // Assert
  await expect(page.getByRole('alert')).toContainText('チェックを保存できませんでした。')
  await expect(page.getByRole('checkbox', { name: '写す' })).not.toBeChecked()
  expect(await savedBody(id)).toBe('- [ ] 写す\n- [x] 数える')
})

test('スクリプトを読めなくても、開き直す形でチェックが付く', async ({ page }) => {
  // Arrange
  await page.route('**/check-body.js', (route) => route.abort())
  const id = await openTask(page, '- [ ] 写す\n- [ ] 数える')

  // Act
  await page.getByRole('checkbox', { name: '数える' }).tap()

  // Assert
  await expect(page).toHaveURL(/#line-1$/)
  await expect(page.getByRole('checkbox', { name: '数える' })).toBeChecked()
  expect(await savedBody(id)).toBe('- [ ] 写す\n- [x] 数える')
})
