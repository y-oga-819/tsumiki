import { toArticleId } from '../domain/article-id'
import { toBookId } from '../domain/book-id'
import { toDay } from '../domain/day'
import { toDigestId } from '../domain/digest-id'
import { toImageId } from '../domain/image-id'
import type { BookReading } from '../domain/book'
import type { JournalEntry } from '../domain/journal'
import { html, type Html } from '../html'
import { Option } from '../option'
import { articleList } from '../view/article-list'
import { articlePage } from '../view/article-page'
import { bookList } from '../view/book-list'
import { bookPage } from '../view/book-page'
import { digestList } from '../view/digest-list'
import { digestPage } from '../view/digest-page'
import { journalList } from '../view/journal-list'
import { journalPage } from '../view/journal-page'
import { ALL, findArticle, listArticles } from './articles'
import { findBook, listBooks } from './books'
import { findDigest, listDigests } from './digests'
import { findImage } from './images'
import { findJournalEntry, listJournal } from './journal'
import { sendToGitHub } from './login'
import { isOwner, ownerCookie } from './owner'
import { page } from './page'

type Env = Cloudflare.Env

// 記事の文章には、ほかのサイトから来た文字が混ざる。タグが紛れ込んでも、
// スクリプトを動かせず、ほかのサイトから何も読み込めないように、ブラウザに止めさせる
const ONLY_TEXT = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  // 画像は、tsumikiにしまったものだけを出す
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

type Screen = { body: Html; status: number }

// 開くたびにセッションの期限を延ばすので、使い続けている間は、ログインが切れない
const show = (env: Env) => (screen: Screen) =>
  ownerCookie(env, new Date()).then((session) =>
    page(
      screen.body,
      screen.status,
      new Headers({
        'set-cookie': session,
        'content-security-policy': ONLY_TEXT,
        // ブラウザに中身を残さない
        'cache-control': 'no-store',
        // 元の記事へ進むとき、どこから来たかを伝えない
        'referrer-policy': 'no-referrer',
      }),
    ),
  )

// 本人だけに返す。ほかの人は、先にGitHubのログインへ送る
const onlyForOwner =
  (respond: (request: Request, env: Env) => Promise<Response>) => (request: Request, env: Env) =>
    isOwner(request, env, new Date()).then((owner) =>
      owner ? respond(request, env) : sendToGitHub(request, env),
    )

// 渡した関数が作ったHTMLを、ページの形にして、本人だけに見せる。開くたびに、ログインの期限も延ばす
const pageForOwner = (open: (request: Request, env: Env) => Promise<Screen>) =>
  onlyForOwner((request, env) => open(request, env).then(show(env)))

// 1回で出す本数。Notionから移す記事は86本なので、どちらの一覧も1回で全部出る。日記は、およそ3か月分になる
const LIMIT = 100

const list = (state: 'あとで読む' | '読んだ') =>
  pageForOwner((_, env) =>
    listArticles(env.DB, { state, genre: ALL, foundBy: ALL }, LIMIT).then((found) => ({
      body: articleList(state, found),
      status: 200,
    })),
  )

export const readLater = list('あとで読む')

export const finished = list('読んだ')

// URLの最後の部分。例: /articles/<識別子> なら識別子、/journal/daily/2027-01-01 なら日付
const lastPart = (request: Request) => new URL(request.url).pathname.split('/').at(-1) ?? ''

export const article = pageForOwner(
  (request, env) =>
    Option.chain(toArticleId(lastPart(request)))
      .andThen((id) => findArticle(env.DB, id).value)
      .andThen((found) => ({ body: articlePage(found), status: 200 }))
      .orElse(() => ({ body: html`<p>この記事はありません。</p>`, status: 404 })).value,
)

const journalOf = (kind: JournalEntry['kind'] | typeof ALL) =>
  pageForOwner((_, env) =>
    listJournal(env.DB, kind, LIMIT).then((found) => ({
      body: journalList(kind, found),
      status: 200,
    })),
  )

export const journal = journalOf(ALL)

export const diaries = journalOf('日記')

export const weeklyReviews = journalOf('週報')

const journalEntry = (kind: JournalEntry['kind']) =>
  pageForOwner(
    (request, env) =>
      Option.chain(toDay(lastPart(request)))
        .andThen((day) => findJournalEntry(env.DB, kind, day))
        .andThen((found) => ({ body: journalPage(found), status: 200 }))
        .orElse(() => ({ body: html`<p>この${kind}はありません。</p>`, status: 404 })).value,
  )

export const diary = journalEntry('日記')

export const weeklyReview = journalEntry('週報')

export const digests = pageForOwner((_, env) =>
  listDigests(env.DB, LIMIT).then((found) => ({ body: digestList(found), status: 200 })),
)

export const digest = pageForOwner(
  (request, env) =>
    Option.chain(toDigestId(lastPart(request)))
      .andThen((id) => findDigest(env.DB, id))
      .andThen((found) => ({ body: digestPage(found), status: 200 }))
      .orElse(() => ({ body: html`<p>このまとめはありません。</p>`, status: 404 })).value,
)

const booksOf = (state: Exclude<BookReading['state'], '見送り'> | typeof ALL) =>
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

export const book = pageForOwner(
  (request, env) =>
    Option.chain(toBookId(lastPart(request)))
      .andThen((id) => findBook(env.DB, id))
      .andThen((found) => ({ body: bookPage(found), status: 200 }))
      .orElse(() => ({ body: html`<p>この本はありません。</p>`, status: 404 })).value,
)

// 文章の中に出す画像
export const image = onlyForOwner(
  (request, env) =>
    Option.chain(toImageId(lastPart(request)))
      .andThen((id) => findImage(env.IMAGES, id))
      .andThen(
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
      .orElse(() => new Response('この画像はありません', { status: 404 })).value,
)
