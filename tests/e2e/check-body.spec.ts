// タスクの本文のチェック欄を、ブラウザで押して確かめる。スクリプトは public/check-body.js
import { expect, type Page, test } from '@playwright/test'
import { newTaskId, type TaskId } from '../../src/domain/task-id'
import { addTask, findTask } from '../../src/server/tasks'
import { startSite } from './site'

const site = startSite()

// 作り物のタスクを足し、ログインしたあとと同じ状態で開く
const openTask = async (page: Page, body: string): Promise<TaskId> => {
  const id = newTaskId()
  await addTask((await site.env()).DB, {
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
  await site.open(page, `/tasks/${id}`)
  return id
}

const savedBody = async (id: TaskId): Promise<string | null> =>
  findTask((await site.env()).DB, id)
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
