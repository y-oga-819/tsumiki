import { newTaskId } from '../src/domain/task-id'
import { addTask } from '../src/server/tasks'
import { scene } from './shoot.mjs'

const DAY = 24 * 60 * 60 * 1000
const ago = (days) => new Date(Date.now() - days * DAY).toISOString()
const dayAfter = (days) =>
  new Date(Date.now() + 9 * 60 * 60 * 1000 + days * DAY).toISOString().slice(0, 10)

// 作り物のタスク
const TASKS = [
  ['図書館の本を返す', '3冊。玄関の棚に置いてある。', dayAfter(4), false, 6, null],
  ['電子レンジの保証書を探す', null, dayAfter(20), false, 0, null],
  [
    '古い写真を外付けのディスクに移す',
    '手順は[このページ](https://example.com/steps)にある。終わったら、元の写真を消してよいかを確かめる。',
    null,
    true,
    3,
    null,
  ],
  ['自転車の空気を入れる', null, null, false, 12, null],
  [
    '使っていないアプリを消す',
    '`アプリケーション` のフォルダーを、大きい順に並べて見る。',
    null,
    true,
    45,
    null,
  ],
  ['カーテンを洗う', null, null, false, 9, 2],
  ['プリンターの設定を直す', '紙の大きさが、A4になっていなかった。', null, true, 20, 5],
]

export const fill = (env) =>
  TASKS.reduce(
    (before, [title, memo, dueOn, needsMac, added, finished]) =>
      before.then(() =>
        addTask(env.DB, {
          id: newTaskId(),
          title,
          memo,
          dueOn,
          needsMac,
          addedAt: ago(added),
          finishedAt: finished === null ? null : ago(finished),
        }),
      ),
    Promise.resolve(),
  )

// 名前のボタンを、実際に押す。直す前の画面にはないので、あれば押す
const press = async (page, name) => {
  const button = page.getByRole('button', { name })
  const found = await button.count()
  if (found === 0) return
  await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'POST'),
    button.click(),
  ]).then(([response]) =>
    console.log('PRESS', name, response.status(), response.request().headers()['sec-fetch-site']),
  )
  await page.waitForLoadState()
}

const shot = (name, path, colorScheme, buttons) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.getByText('使っていないアプリを消す').waitFor()
    for (const button of buttons) await press(page, button)
    await page.getByText('使っていないアプリを消す').waitFor()
    await show(name)
  })

await shot('1_押す前', '/tasks', 'light', [])
await shot('2_自転車の丸を押したあと', '/tasks', 'light', ['「自転車の空気を入れる」を終わらせる'])
await shot('3_もう1度押して戻したあと', '/tasks', 'light', [
  '「自転車の空気を入れる」を終わらせる',
  '「自転車の空気を入れる」を、残っているタスクに戻す',
])
await shot('4_Macが要る分で押したあと_暗い画面', '/tasks/mac', 'dark', [
  '「古い写真を外付けのディスクに移す」を終わらせる',
])
