import { toArticleId } from '../domain/article-id'
import { toBookId } from '../domain/book-id'
import { fingerprintOf } from '../domain/check'
import { dayInJapan, toDay } from '../domain/day'
import { toDigestId } from '../domain/digest-id'
import { toImageId } from '../domain/image-id'
import { isDueSoon } from '../domain/task'
import { toTaskId } from '../domain/task-id'
import { type Day, MARKS } from '../domain/article'
import type { BookReading } from '../domain/book'
import type { JournalEntry } from '../domain/journal'
import { html, type Html } from '../html'
import { articleList, STEP } from '../view/article-list'
import { articlePage } from '../view/article-page'
import { bookList } from '../view/book-list'
import { bookPage } from '../view/book-page'
import { digestList } from '../view/digest-list'
import { digestPage } from '../view/digest-page'
import { home as homePage } from '../view/home'
import { journalList } from '../view/journal-list'
import { journalPage } from '../view/journal-page'
import { menu } from '../view/menu'
import { taskList } from '../view/task-list'
import { taskPage } from '../view/task-page'
import { topBar } from '../view/top-bar'
import { type Turns, turnsIn } from '../view/turns'
import {
  ALL,
  countArticles,
  findArticle,
  listArticles,
  type PickedArticle,
  pickUnread,
} from './articles'
import { findBook, listBookProgress, listBooks } from './books'
import { checkBody } from './check-body'
import { checkTask, onlyFromTsumiki } from './check-task'
import { countByDay } from './daily-counts'
import { findDigest, listDigests } from './digests'
import { findImage } from './images'
import { findJournalEntry, listJournal } from './journal'
import { sendToGitHub } from './login'
import { isOwner, ownerCookie } from './owner'
import { page } from './page'
import { findTask, listTasks, type TaskListItem } from './tasks'

type Env = Cloudflare.Env

// 記事の文章には、ほかのサイトから来た文字が混ざる。タグが紛れ込んでも、
// 動かせず、ほかのサイトから何も読み込めないように、ブラウザに止めさせる
const ONLY_OURS = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  // スクリプトは、public/ に置いたファイルだけを動かす。HTMLの中に直接書いたものは動かない
  "script-src 'self'",
  // スクリプトが送れる先も、tsumikiだけにする
  "connect-src 'self'",
  // 画像は、tsumikiにしまったものだけを出す
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

type Screen = { body: Html; status: number }

// 呼び出しを受け取って、ページを返す関数
type OpenPage = (request: Request, env: Env) => Promise<Response>

// 開くたびにセッションの期限を延ばすので、使い続けている間は、ログインが切れない
const show =
  (request: Request, env: Env) =>
  (screen: Screen): Promise<Response> =>
    ownerCookie(env, new Date()).then((session) =>
      page(
        html`${topBar}${screen.body}${menu(new URL(request.url).pathname)}`,
        screen.status,
        new Headers({
          'set-cookie': session,
          'content-security-policy': ONLY_OURS,
          // ブラウザに中身を残さない
          'cache-control': 'no-store',
          // 元の記事へ進むとき、どこから来たかを伝えない
          'referrer-policy': 'no-referrer',
        }),
      ),
    )

// 本人だけに返す。ほかの人は、先にGitHubのログインへ送る
const onlyForOwner =
  (respond: OpenPage) =>
  (request: Request, env: Env): Promise<Response> =>
    isOwner(request, env, new Date()).then((owner) =>
      owner ? respond(request, env) : sendToGitHub(request, env),
    )

// 渡した関数が作ったHTMLを、ページの形にして、本人だけに見せる。開くたびに、ログインの期限も延ばす
const pageForOwner = (open: (request: Request, env: Env) => Promise<Screen>): OpenPage =>
  onlyForOwner((request, env) => open(request, env).then(show(request, env)))

// 1回で出す本数。記事だけは、続きを読み込めるので、別に決める。日記は、およそ3か月分になる
const LIMIT = 100

// 条件を付けずに、全部の記事を読むとき
const EVERY_ARTICLE = { state: ALL, genre: ALL, foundBy: ALL, onlyOnX: false } as const

// 読んでいる本がないときに、代わりに出す、まだ読んでいない本の数。iPhoneの幅に、横に並べて入る数にする
const UNREAD_ON_HOME = 4

// 読む記事を、印ごとに1本ずつ選ぶ。まだ読んでいない記事がない印は、飛ばす
const pickArticles = (env: Env, turns: Turns): Promise<PickedArticle[]> =>
  Promise.all(
    MARKS.map((mark) =>
      pickUnread(env.DB, mark, turns[mark])
        .map((picked) => [picked])
        .unwrapOrElse(() => []),
    ),
  ).then((found) => found.flat())

// ホームに出す、期限が近いタスクの数
const DUE_ON_HOME = 2

// 残っているタスクは期限が近い順に並ぶので、先頭から決めた数だけを見る
const listDueTasks = (env: Env, today: Day): Promise<TaskListItem[]> =>
  listTasks(env.DB, { state: '残っている', onlyNeedsMac: false }, DUE_ON_HOME).then((found) =>
    found.tasks.filter((task) => isDueSoon(task, today)),
  )

export const home = pageForOwner((request, env) => {
  // 読むときと、画面を作るときに使うので、つながずに名前を付けて持つ
  const turns = turnsIn(new URL(request.url).searchParams)
  const today = dayInJapan(new Date())
  return Promise.all([
    countByDay(env.DB, today, 7),
    listDueTasks(env, today),
    listJournal(env.DB, '日記', 1),
    listJournal(env.DB, '週報', 1),
    pickArticles(env, turns),
    listBookProgress(env.DB, '読んでいる', LIMIT),
    listBookProgress(env.DB, 'あとで読む', UNREAD_ON_HOME),
  ]).then(([counts, due, diary, weekly, picked, reading, unread]) => ({
    body: homePage(
      {
        counts,
        due,
        journal: [...diary.entries, ...weekly.entries],
        picked,
        turns,
        reading,
        unread,
      },
      today,
    ),
    status: 200,
  }))
})

// 上から何本目まで出すか。例: /articles?shown=100 なら100本。書いていないか、数でなければ、最初の分だけ
const shownIn = (request: Request): number =>
  Math.max(
    STEP,
    Number(new URL(request.url).searchParams.get('shown')?.match(/^\d{1,5}$/)?.[0] ?? STEP),
  )

// 絞り込みの名前と、そこで読む記事
const ARTICLES_TO_READ = {
  すべて: EVERY_ARTICLE,
  あとで読む: { ...EVERY_ARTICLE, state: 'あとで読む' },
  読んだ: { ...EVERY_ARTICLE, state: '読んだ' },
  // 感想を書いたら「読んだ」へ移り、ここからは消える
  Xで紹介済み: { ...EVERY_ARTICLE, state: 'あとで読む', onlyOnX: true },
} as const

const articlesOf = (chosen: keyof typeof ARTICLES_TO_READ): OpenPage =>
  pageForOwner((request, env) =>
    Promise.all([
      listArticles(env.DB, ARTICLES_TO_READ[chosen], shownIn(request)),
      countArticles(env.DB),
    ]).then(([found, counts]) => ({ body: articleList(chosen, found, counts), status: 200 })),
  )

export const articles = articlesOf('すべて')

export const articlesToRead = articlesOf('あとで読む')

export const finishedArticles = articlesOf('読んだ')

export const articlesOnX = articlesOf('Xで紹介済み')

// URLの最後の部分。例: /articles/<識別子> なら識別子、/journal/daily/2027-01-01 なら日付
const lastPart = (request: Request): string => new URL(request.url).pathname.split('/').at(-1) ?? ''

export const article = pageForOwner((request, env) =>
  toArticleId(lastPart(request))
    .asyncAndThen((id) => findArticle(env.DB, id))
    .map((found) => ({ body: articlePage(found), status: 200 }))
    .unwrapOrElse(() => ({ body: html`<p>この記事はありません。</p>`, status: 404 })),
)

const journalOf = (kind: JournalEntry['kind'] | typeof ALL): OpenPage =>
  pageForOwner((_, env) =>
    listJournal(env.DB, kind, LIMIT).then((found) => ({
      body: journalList(kind, found),
      status: 200,
    })),
  )

export const journal = journalOf(ALL)

export const diaries = journalOf('日記')

export const weeklyReviews = journalOf('週報')

const journalEntry = (kind: JournalEntry['kind']): OpenPage =>
  pageForOwner((request, env) =>
    toDay(lastPart(request))
      .asyncAndThen((day) => findJournalEntry(env.DB, kind, day))
      .map((found) => ({ body: journalPage(found), status: 200 }))
      .unwrapOrElse(() => ({ body: html`<p>この${kind}はありません。</p>`, status: 404 })),
  )

export const diary = journalEntry('日記')

export const weeklyReview = journalEntry('週報')

export const digests = pageForOwner((_, env) =>
  listDigests(env.DB, LIMIT).then((found) => ({ body: digestList(found), status: 200 })),
)

export const digest = pageForOwner((request, env) =>
  toDigestId(lastPart(request))
    .asyncAndThen((id) => findDigest(env.DB, id))
    .map((found) => ({ body: digestPage(found), status: 200 }))
    .unwrapOrElse(() => ({ body: html`<p>このまとめはありません。</p>`, status: 404 })),
)

const booksOf = (state: Exclude<BookReading['state'], '見送り'> | typeof ALL): OpenPage =>
  pageForOwner((_, env) =>
    listBooks(env.DB, state, LIMIT).then((found) => ({
      body: bookList(state, found),
      status: 200,
    })),
  )

export const books = booksOf(ALL)

export const booksToRead = booksOf('あとで読む')

export const booksInProgress = booksOf('読んでいる')

export const finishedBooks = booksOf('読んだ')

export const book = pageForOwner((request, env) =>
  toBookId(lastPart(request))
    .asyncAndThen((id) => findBook(env.DB, id))
    .map((found) => ({ body: bookPage(found), status: 200 }))
    .unwrapOrElse(() => ({ body: html`<p>この本はありません。</p>`, status: 404 })),
)

// 画面の切り替えの名前と、そこで読むタスク
const TASKS_TO_READ = {
  すべて: { state: '残っている', onlyNeedsMac: false },
  Macが要る: { state: '残っている', onlyNeedsMac: true },
  終わった: { state: '終わった', onlyNeedsMac: false },
} as const

// 今日終わらせたタスク。押し間違えたときに、同じ画面ですぐに戻せるように出す
const listFinishedToday = (env: Env, onlyNeedsMac: boolean, today: Day): Promise<TaskListItem[]> =>
  listTasks(env.DB, { state: '終わった', onlyNeedsMac }, LIMIT).then((found) =>
    found.tasks.filter(
      (task) => task.finishedAt && dayInJapan(new Date(task.finishedAt)) === today,
    ),
  )

const readTasks = (chosen: keyof typeof TASKS_TO_READ): OpenPage =>
  pageForOwner((_, env) => {
    // 2つとも、あとで2回使うので、つながずに名前を付けて持つ
    const today = dayInJapan(new Date())
    const conditions = TASKS_TO_READ[chosen]
    return Promise.all([
      listTasks(env.DB, conditions, LIMIT),
      // 「終わった」の一覧には、もう入っている
      conditions.state === '終わった' ? [] : listFinishedToday(env, conditions.onlyNeedsMac, today),
    ]).then(([found, finishedToday]) => ({
      body: taskList(chosen, found, finishedToday, today),
      status: 200,
    }))
  })

// チェックのボタンは、開いているのと同じURLへ、POST で届く
const readOrCheck = (read: OpenPage, respond: OpenPage): OpenPage => {
  // 呼び出しのたびに作り直さないように、先に作って名前を付けて持つ
  const check = onlyForOwner(onlyFromTsumiki(respond))
  return (request, env) => (request.method === 'POST' ? check(request, env) : read(request, env))
}

const tasksOf = (chosen: keyof typeof TASKS_TO_READ): OpenPage =>
  readOrCheck(readTasks(chosen), checkTask)

export const tasks = tasksOf('すべて')

export const tasksOnMac = tasksOf('Macが要る')

export const finishedTasks = tasksOf('終わった')

const readTask = pageForOwner((request, env) =>
  toTaskId(lastPart(request))
    .asyncAndThen((id) => findTask(env.DB, id))
    .asyncMap((found) =>
      fingerprintOf(found.body ?? '').then((fingerprint) => ({
        body: taskPage(found, fingerprint),
        status: 200,
      })),
    )
    .unwrapOrElse(() => ({ body: html`<p>このタスクはありません。</p>`, status: 404 })),
)

export const task = readOrCheck(readTask, checkBody)

// 文章の中に出す画像
export const image = onlyForOwner((request, env) =>
  toImageId(lastPart(request))
    .asyncAndThen((id) => findImage(env.IMAGES, id))
    .map(
      (found) =>
        new Response(found.bytes, {
          headers: {
            'content-type': found.type,
            // 中身を見て、ほかの種類のファイルとして開き直させない
            'x-content-type-options': 'nosniff',
            // 同じURLの画像は変わらないので、1度読んだら、次からは本人のブラウザの中のものを使う
            'cache-control': 'private, max-age=31536000, immutable',
          },
        }),
    )
    .unwrapOrElse(() => new Response('この画像はありません', { status: 404 })),
)
