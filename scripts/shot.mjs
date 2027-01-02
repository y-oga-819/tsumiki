import { deflateSync, crc32 } from 'node:zlib'
import { createArticle, createArticleFromX } from '../src/domain/article'
import { newArticleId } from '../src/domain/article-id'
import { createBook } from '../src/domain/book'
import { newBookId } from '../src/domain/book-id'
import { newImageId } from '../src/domain/image-id'
import { addArticle } from '../src/server/articles'
import { addBook } from '../src/server/books'
import { saveImage } from '../src/server/images'
import { newTaskId } from '../src/domain/task-id'
import { addJournalEntry } from '../src/server/journal'
import { addTask } from '../src/server/tasks'
import { scene } from './shoot.mjs'

const DAY = 24 * 60 * 60 * 1000
const ago = (days) => new Date(Date.now() - days * DAY)
const dayAgo = (days) =>
  new Date(Date.now() - days * DAY + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)

// 作り物の書影。1色で塗ったPNGと、その上の明るい帯
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const size = Buffer.alloc(4)
  size.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([size, body, crc])
}
const paint = ([r, g, b]) => {
  const head = Buffer.alloc(13)
  head.writeUInt32BE(120, 0)
  head.writeUInt32BE(170, 4)
  head.set([8, 2, 0, 0, 0], 8)
  const rows = Array.from({ length: 170 }, (_, y) =>
    Buffer.from([
      0,
      ...Array.from({ length: 120 }, () => (y > 30 && y < 62 ? [240, 236, 226] : [r, g, b])).flat(),
    ]),
  )
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ])
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.length)
}

const article = (title, foundBy, days) =>
  createArticle(newArticleId(), ago(days), {
    url: `https://blog.example.com/${encodeURIComponent(title)}`,
    title,
    genre: '開発',
    foundBy,
    summary: '作り物の概要',
    guide: '作り物のガイド',
  })

const onX = (title, day) =>
  createArticleFromX(
    newArticleId(),
    { postedOn: day, comment: '作り物のひとこと' },
    {
      url: `https://note.example.org/${encodeURIComponent(title)}`,
      title,
      genre: '学習',
      summary: '作り物の概要',
      guide: '作り物のガイド',
    },
  )

const finished = (title, days) => ({
  ...article(title, '自分', 30),
  reading: {
    state: '読んだ',
    thoughts: '作り物の感想',
    uses: '作り物の場面',
    rating: null,
    readOn: dayAgo(days),
    wantsReread: false,
  },
})

const task = (title, added, finishedDaysAgo, dueIn) => ({
  id: newTaskId(),
  title,
  memo: null,
  body: null,
  needsMac: false,
  addedAt: ago(added).toISOString(),
  finishedAt: finishedDaysAgo === null ? null : ago(finishedDaysAgo).toISOString(),
  dueOn: dueIn === null ? null : dayAgo(-dueIn),
})

const entry = (kind, day, title) => ({
  kind,
  day,
  title,
  headline: '作り物のひとこと',
  body: '作り物の本文',
  writtenAt: ago(0).toISOString(),
})

const addCoveredBook = async (env, title, color, state, chapters, finished, days) => {
  const cover = color && newImageId()
  if (cover) await saveImage(env.IMAGES, cover, 'image/png', paint(color))
  const made = createBook(newBookId(), ago(days), {
    title,
    genre: '開発',
    summary: null,
    url: null,
    guide: null,
    boughtAt: null,
    boughtOn: null,
    format: null,
    contentsFrom: null,
    state,
    chapters: Array.from({ length: chapters }, (_, index) => ({
      title: `${index + 1}章`,
      summary: null,
    })),
  })
  await addBook(env.DB, {
    ...made,
    cover,
    chapters: made.chapters.map((each, index) =>
      index < finished ? { ...each, readOn: dayAgo(1) } : each,
    ),
  })
}

const fill = (reading) => async (env) => {
  for (const [index, days] of [6, 5, 5, 5, 4, 4, 3, 2, 2, 1, 1, 1, 0].entries())
    await addArticle(env.DB, finished(`読み終えた記事${index}`, days))
  for (const each of [
    task('プリンターのインクを買う', 2, null, null),
    task('写真を外付けのディスクに写す', 5, null, null),
    task('自転車の空気を入れる', 8, 1, null),
    task('年賀状の住所を直す', 9, 0, null),
    ...(reading
      ? [
          task('図書館の本を返す', 5, null, 0),
          task('歯医者の予約を、電話で別の日に変えてもらう', 4, null, 2),
        ]
      : []),
  ])
    await addTask(env.DB, each)
  for (const each of [
    article(
      '小さなアプリを、作り直さずに育てる。部品を足す前に、いらないものを1つ減らす話',
      '自分',
      0.1,
    ),
    article('図書館の棚を1枚の図にする', '自分', 1),
    article('長いログを半分にしてみた。減らしたものと、残したものの見分け方', 'Claude', 0.2),
    article('短い周回の面白さを数字で確かめる', 'Claude', 0.3),
    onX('毎朝の記録が続いた3か月。続けられた工夫を、月ごとにまとめている', dayAgo(14)),
    onX('地図の色で、つまずいた所の全部', dayAgo(17)),
  ])
    await addArticle(env.DB, each)
  await addJournalEntry(
    env.DB,
    entry('日記', dayAgo(1), '棚を1段だけ片付けて、早く寝た日の長い題名の日記'),
  )
  await addJournalEntry(env.DB, entry('週報', dayAgo(6), '道具をそろえた1週間'))
  if (reading) {
    await addCoveredBook(env, '小さな設計', [47, 93, 80], '読んでいる', 10, 4, 3)
    await addCoveredBook(
      env,
      '引き出しの片付けの原則──大きい箱を確実に空にするための「順番の決めやすさ」と「置き場所の見つけやすさ」の両立',
      null,
      '読んでいる',
      8,
      2,
      4,
    )
  }
  await addCoveredBook(env, '遊びの骨組み', [44, 74, 120], 'あとで読む', 7, 0, 5)
  await addCoveredBook(env, '夜の観測', [122, 59, 46], 'あとで読む', 9, 0, 6)
  await addCoveredBook(env, '伝わる図', null, 'あとで読む', 6, 0, 7)
  await addCoveredBook(env, '森の地図', [107, 90, 30], 'あとで読む', 0, 0, 8)
}

const shot = (name, reading, colorScheme, bottom) =>
  scene(fill(reading), async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open('/')
    await page.getByText('小さなアプリを').waitFor()
    if (bottom) await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(300)
    await show(name)
  })

await shot('1_ホーム', true, 'light')
await shot('2_読んでいる本がないとき', false, 'light', true)
await shot('3_暗い画面', true, 'dark')
