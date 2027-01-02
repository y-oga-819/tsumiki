import { OAuthProvider } from '@cloudflare/workers-oauth-provider'
import { authorize } from './authorize'
import { answerClaude } from './connector'
import { callback } from './login'
import {
  article,
  articles,
  articlesToRead,
  book,
  books,
  booksInProgress,
  booksToRead,
  diaries,
  diary,
  digest,
  digests,
  finishedArticles,
  finishedBooks,
  finishedTasks,
  image,
  journal,
  task,
  tasks,
  tasksOnMac,
  weeklyReview,
  weeklyReviews,
} from './screens'
import { receiveUpload } from './upload'

const DAY = 24 * 60 * 60

// URLの後ろの部分で、どの1つを開くかが決まるもの。例: /journal/daily/2027-01-01
const PAGES = [
  { start: '/articles/', open: article },
  { start: '/journal/daily/', open: diary },
  { start: '/journal/weekly/', open: weeklyReview },
  { start: '/digests/', open: digest },
  { start: '/books/', open: book },
  { start: '/tasks/', open: task },
  { start: '/images/', open: image },
  { start: '/uploads/', open: receiveUpload },
]

// ログインしていない人の呼び出しも届く。記事や感想を返すのは、screens.ts の画面だけにする
// /uploads/ は、本人のClaudeだけが知っている、10分で切れるURLのときだけ受け取る
const open = {
  fetch(request, env) {
    const pathname = new URL(request.url).pathname
    switch (pathname) {
      case '/':
      case '/articles/later':
        return articlesToRead(request, env)
      case '/articles':
        return articles(request, env)
      case '/articles/finished':
        return finishedArticles(request, env)
      case '/finished':
        // 前の版のURL。iPhoneで開いたままのページを読み直しても、行き止まりにならないようにする
        return Response.redirect(new URL('/articles/finished', request.url).href, 301)
      case '/journal':
        return journal(request, env)
      case '/journal/daily':
        return diaries(request, env)
      case '/journal/weekly':
        return weeklyReviews(request, env)
      case '/books':
        return books(request, env)
      case '/books/reading':
        return booksInProgress(request, env)
      case '/books/later':
        return booksToRead(request, env)
      case '/books/finished':
        return finishedBooks(request, env)
      case '/digests':
        return digests(request, env)
      case '/tasks':
        return tasks(request, env)
      case '/tasks/mac':
        return tasksOnMac(request, env)
      case '/tasks/finished':
        return finishedTasks(request, env)
      case '/health':
        return new Response('tsumikiは動いています')
      case '/authorize':
        return authorize(request, env)
      case '/callback':
        return callback(request, env)
      default:
        return (
          PAGES.find((page) => pathname.startsWith(page.start))?.open(request, env) ??
          new Response('見つかりません', { status: 404 })
        )
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>

const withLogin = (origin: string): OAuthProvider<Cloudflare.Env> =>
  new OAuthProvider<Cloudflare.Env>({
    // トークンがない呼び出しは、connector.ts まで届かない
    apiRoute: '/mcp',
    apiHandler: { fetch: answerClaude },
    defaultHandler: open,
    authorizeEndpoint: '/authorize',
    tokenEndpoint: '/oauth/token',
    clientIdMetadataDocumentEnabled: true,
    // Claudeの名乗りだけを控える。ほかの名乗りまで控えると、他人がKVに書ける
    clientIdMetadataDocumentFallback: {
      eligible: (clientId) => clientId.startsWith('https://claude.ai/'),
    },
    // 使い続けている間は切れない。90日使わなければ切れる
    refreshTokenTTL: 90 * DAY,
    refreshTokenIdleTTL: 90 * DAY,
    resourceMetadata: { resource: `${origin}/mcp`, authorization_servers: [origin] },
  })

export default {
  fetch: (request, env, ctx) => withLogin(new URL(request.url).origin).fetch(request, env, ctx),
} satisfies ExportedHandler<Cloudflare.Env>
