import { newTaskId } from '../src/domain/task-id'
import { addTask, findTask } from '../src/server/tasks'
import { scene } from './shoot.mjs'

// 作り物の手順
const BODY = `古い写真を外付けのディスクに写し、数が合うのを確かめてから、元の写真を消します。

## 写す

1. [x] ディスクをつなぐ
2. [x] 次のコマンドを実行する

   \`\`\`bash
   rsync -av --progress ~/Pictures/2019 /Volumes/PhotoBackup/2019
   \`\`\`

3. [ ] 終わったら、ディスクのランプが消えるまで待つ

## 確かめる

- [x] 2019年
  - [x] 枚数が、元のフォルダーと同じ
  - [x] 最後の1枚が開いて、絵が出る
- [ ] 2020年
  - [x] 枚数が、元のフォルダーと同じ
  - [ ] 最後の1枚が開いて、絵が出る。開けないときは、[作り物のページ](https://example.com/steps)の手順でもう1度写す
- [ ] 2021年
- 2022年の分は、もう写してある

\`\`\`
- [ ] コードの囲みの中は、文字のまま
\`\`\``

const MANY = Array.from({ length: 7 }, (_, part) =>
  [`## ${part + 1}つ目の確認`, '', ...Array.from({ length: 10 }, (_, n) => `- [ ] 作り物の確認 ${n + 1}`), ''].join('\n'),
).join('\n')

const ID = newTaskId()
let db
const fill = (body) => (env) => {
  db = env.DB
  return addTask(env.DB, {
    id: ID, title: '古い写真を外付けのディスクに移す', memo: '元の写真を消す前に、枚数を確かめる。',
    body, dueOn: null, needsMac: true, addedAt: '2026-12-28T00:00:00.000Z', finishedAt: null,
  })
}
const start = async ({ page, logIn, open }, colorScheme = 'light') => {
  await page.emulateMedia({ colorScheme })
  await logIn()
  await open(`/tasks/${ID}`)
  await page.getByText('古い写真を外付けのディスクに移す').first().waitFor()
  console.log('WIDTH', await page.evaluate(() => document.documentElement.scrollWidth))
}

await scene(fill(BODY), async (on) => {
  await start(on)
  await on.show('1_本文のチェック欄')
  for (const box of await on.page.locator('button.check').all()) console.log('BOX', JSON.stringify(await box.boundingBox()))
  await on.page.evaluate(() => scrollTo(0, 700))
  await on.show('2_本文のチェック欄_続き')
})
await scene(fill(BODY), async (on) => {
  await start(on, 'dark')
  await on.show('3_本文のチェック欄_暗い画面')
})
await scene(fill(MANY), async (on) => {
  await start(on)
  const box = on.page.locator('button.check').nth(45)
  if (await box.count()) {
    await box.click()
    await on.page.waitForURL(/#line-/)
    console.log('E2E 付いた数', await on.page.locator('button[name=uncheck]').count(), 'URL', on.page.url().split('#')[1], '位置', await on.page.evaluate(() => scrollY))
    const body = (await findTask(db, ID)).value.body
    console.log('E2E 変わった行', body.split('\n').map((l, i) => [i, l]).filter(([, l]) => l.includes('[x]')).join(' / '))
  }
  await on.show('4_70個ある本文で46個目を押したあと')
})
