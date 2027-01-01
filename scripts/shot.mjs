import { newTaskId } from '../src/domain/task-id'
import { addTask, editTaskBody, findTask } from '../src/server/tasks'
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


const boxes = (page) => page.locator('button.check')
const state = (page) => page.evaluate(() => [...document.querySelectorAll('button.check')].flatMap((b, i) => (b.getAttribute('aria-checked') === 'true' ? [i] : [])).join(','))
const saved = async () => (await findTask(db, ID)).value.body.split('\n').filter((l) => l.startsWith('- [')).flatMap((l, i) => (l.startsWith('- [x]') ? [i] : [])).join(',')

await scene(fill(MANY), async (on) => {
  const { page } = on
  page.on('console', (m) => console.log('E2E コンソール', m.text().slice(0, 200)))
  page.on('response', (r) => r.request().method() === 'POST' && console.log('E2E 返事', r.status()))
  await start(on)
  const scripted = await page.locator('script[src="/check-body.js"]').count()
  if (scripted) {
    await page.evaluate(() => { window.same = true })
    await boxes(page).nth(40).scrollIntoViewIfNeeded()
    const y = await page.evaluate(() => scrollY)
    // 返事を待たずに、続けて押す
    await page.evaluate(() => [38, 39, 40, 41, 42].forEach((n) => document.querySelectorAll('button.check')[n].click()))
    console.log('E2E 押した直後の見た目', await state(page))
    await page.waitForFunction(() => !document.querySelector('button.check:disabled'))
    console.log('E2E 保存された番号', await saved(), '画面は同じまま', await page.evaluate(() => window.same === true), '位置', y, await page.evaluate(() => scrollY))
    await on.show('1_70個ある本文の途中で5つ続けて押したあと')
    await boxes(page).nth(40).click()
    await page.waitForFunction(() => !document.querySelector('button.check:disabled'))
    console.log('E2E 1つ外したあと', await state(page), '保存', await saved())
    // HTMLの中に直接書いたスクリプトと、ほかのサイトへの送信は、止まるか
    console.log('E2E 直接書いたスクリプト', await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.bad = true'; document.body.append(s); return window.bad === true ? '動いた' : '止まった' }))
    console.log('E2E ほかのサイトへの送信', await page.evaluate(() => fetch('https://example.com/').then(() => '届いた', () => '止まった')))
    await page.context().setOffline(true)
    await boxes(page).nth(0).click()
    await page.locator('.notice').waitFor()
    console.log('E2E 電波なし', await page.locator('.notice').innerText(), '見た目', await state(page), '保存', await saved())
    await page.context().setOffline(false)
    await page.setExtraHTTPHeaders({})
    await page.context().clearCookies()
    await boxes(page).nth(1).click()
    await page.waitForFunction(() => !document.querySelector('button.check:disabled'))
    console.log('E2E ログイン切れ', await page.locator('.notice').innerText(), '見た目', await state(page), '保存', await saved())
    // ログインへ送られかけたときに付いたcookieが、写真用のログインのcookieより先に使われるので、消す
    await page.context().clearCookies()
    await on.logIn()
    await boxes(page).nth(1).click()
    await page.waitForFunction(() => !document.querySelector('button.check:disabled'))
    console.log('E2E もう1度押す 知らせ', await page.locator('.notice').isVisible(), '保存', await saved())
  } else {
    for (const n of [38, 39, 40, 41, 42]) {
      await boxes(page).nth(n).click()
      await page.waitForURL(new RegExp(`#line-`))
      await page.waitForLoadState()
    }
    await page.waitForURL(/#line-/)
    await on.show('1_70個ある本文の途中で5つ続けて押したあと')
  }
})
const changedMeanwhile = (colorScheme, name) =>
  scene(fill(MANY), async (on) => {
    const { page } = on
    await start(on, colorScheme)
    await boxes(page).nth(25).scrollIntoViewIfNeeded()
    await editTaskBody(db, ID, { before: '## 1つ目の確認\n', after: '## 1つ目の確認\n\n- [ ] 会話から足した手順', memo: { how: '更新しない' } })
    await boxes(page).nth(25).click()
    await page.getByText('本文が変わったので').waitFor()
    console.log('E2E 本文が変わっていたとき', await saved(), '件')
    await on.show(name)
  })
await changedMeanwhile('light', '2_本文が先に変わっていたとき')
await changedMeanwhile('dark', '3_本文が先に変わっていたとき_暗い画面')
// スクリプトが読めないとき
await scene(fill(MANY), async (on) => {
  const { page } = on
  await page.route('**/check-body.js', (route) => route.abort())
  await start(on)
  await boxes(page).nth(5).click()
  await page.waitForURL(/#line-/)
  console.log('E2E スクリプトなし', await state(page), '保存', await saved())
})
