import { newBookId } from '../src/domain/book-id'
import { addBook } from '../src/server/books'
import { scene } from './shoot.mjs'

const book = (title, changes) => ({
  id: newBookId(), title, genre: '開発', summary: null, url: null, guide: null, boughtAt: null, boughtOn: null,
  format: null, contentsFrom: null, addedAt: '2026-12-28T03:00:00.000Z', reading: { state: 'あとで読む' }, chapters: [], ...changes,
})

const read = (rating) => ({ state: '読んだ', thoughts: '作り物の感想', rating, readOn: null })

const samples = [
  book('紙の地図で歩く、はじめての町', { genre: '学習', boughtAt: '作り物の本の市21', boughtOn: '2026-11-29', summary: '作り物の本です。目印の選び方と、向きの合わせ方を覚える入門書。', reading: read('人に勧めたい') }),
  book('小さな関数で組み立てる、大きなしくみ', { boughtAt: '作り物の本の市21', boughtOn: '2026-11-29', reading: { state: '読んでいる' } }),
  book('すごろくの作り方 マスを減らして、もう1回遊びたくなる形にするまでの、長い題名の記録', { genre: 'ゲーム', boughtAt: '作り物の本の市20', boughtOn: '2026-04-12' }),
  book('チームの朝を、15分だけ変える', { genre: '仕事', boughtAt: '作り物の本の市20', boughtOn: '2026-04-12', reading: read('読んでよかった') }),
  book('台所で学ぶ、段取りの基本', { genre: '家族', boughtAt: '作り物の本の市19', boughtOn: '2025-11-30' }),
  book('買った回が分からない本', { genre: null, boughtOn: '2026-10-01' }),
  book('夜に読む、データベースのしくみ', { boughtAt: '作り物の本の市15', boughtOn: '2023-11-12' }),
]

const prepare = (env) => Promise.all(samples.map((each) => addBook(env.DB, each)))

const shot = (name, path, colorScheme) =>
  scene(prepare, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.getByText('小さな関数で').waitFor()
    await show(name)
  })

await shot('1_本の一覧', '/books', 'light')
await shot('2_本の一覧_暗い画面', '/books', 'dark')
await scene(prepare, async ({ logIn, open, show }) => {
  await logIn()
  await open('/')
  await show('3_ほかのタブ')
})
