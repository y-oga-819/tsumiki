import { newTaskId } from '../src/domain/task-id'
import { addTask } from '../src/server/tasks'
import { scene } from './shoot.mjs'

const ago = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

// 作り物の手順
const BODY = `古い写真を外付けのディスクに写し、数が合うのを確かめてから、元の写真を消します。

## 写す

1. ディスクをつなぐ
2. 次のコマンドを実行する

\`\`\`bash
rsync -av --progress ~/Pictures/2019 /Volumes/PhotoBackup/2019
\`\`\`

## 確かめる

| 見るもの | うまくいったとき |
|---|---|
| 枚数 | 元のフォルダーと同じ |
| 最後の1枚 | 開いて、絵が出る |

- [ ] 2019年
- [ ] 2020年

くわしくは[作り物のページ](https://example.com/steps)にあります。`

const ID = newTaskId()
const TASKS = [
  {
    id: ID,
    title: '古い写真を外付けのディスクに移す',
    memo: '元の写真を消す前に、枚数を確かめる。',
    body: BODY,
    needsMac: true,
    addedAt: ago(3),
  },
  {
    id: newTaskId(),
    title: '自転車の空気を入れる',
    memo: null,
    body: null,
    needsMac: false,
    addedAt: ago(12),
  },
]

const fill = (env) =>
  TASKS.reduce(
    (before, task) =>
      before.then(() => addTask(env.DB, { dueOn: null, finishedAt: null, ...task })),
    Promise.resolve(),
  )

const shot = (name, path, colorScheme) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.getByText('古い写真を外付けのディスクに移す').first().waitFor()
    console.log('WIDTH', name, await page.evaluate(() => document.documentElement.scrollWidth))
    await show(name)
  })

await shot('1_一覧_本文があるものは題名がリンク', '/tasks', 'light')
await shot('2_本文を読む', `/tasks/${ID}`, 'light')
await shot('3_本文を読む_暗い画面', `/tasks/${ID}`, 'dark')
