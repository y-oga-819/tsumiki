import { html } from '../html'
import { type AsyncResult, fail, ok, type Result } from '../result'
import { cookie, readCookie } from './cookie'
import { askWhoLoggedIn, loginUrl } from './github'
import { ownerCookie } from './owner'
import { page } from './page'

type Env = Cloudflare.Env

const github = (request: Request, env: Env): { id: string; secret: string; callback: string } => ({
  id: env.GITHUB_CLIENT_ID,
  secret: env.GITHUB_CLIENT_SECRET,
  callback: new URL('/callback', request.url).href,
})

const redirect = (location: string, cookies: string[]): Response =>
  new Response(null, {
    status: 302,
    headers: [['location', location], ...cookies.map((value) => ['set-cookie', value])],
  })

// GitHubのログインへ送る。戻ってきたら、今開こうとしたページを開き直す
export const sendToGitHub = async (request: Request, env: Env): Promise<Response> => {
  // cookieとGitHubの両方に同じ値を渡すので、つながずに名前を付けて持つ
  const state = crypto.randomUUID()
  const verifier = crypto.randomUUID() + crypto.randomUUID()
  const url = new URL(request.url)
  const started = new URLSearchParams({ state, verifier, backTo: url.pathname + url.search })
  return redirect(await loginUrl(github(request, env), state, verifier), [
    cookie('login', started.toString(), 10 * 60),
  ])
}

// sendToGitHub で覚えさせたことと、GitHubがくれた引換券
type Returned = { code: string; verifier: string; backTo: string }

const queryOf = (request: Request): URLSearchParams => new URL(request.url).searchParams

// このブラウザで始めたログインの続きか
const findStarted = (request: Request): Result<URLSearchParams, 'startedElsewhere'> => {
  // どちらも2回使うので、つながずに名前を付けて持つ
  const started = new URLSearchParams(readCookie(request, 'login'))
  const state = started.get('state')
  return state && state === queryOf(request).get('state') ? ok(started) : fail('startedElsewhere')
}

// GitHubの画面で、許可されたか
const readReturned =
  (request: Request) =>
  (started: URLSearchParams): Result<Returned, 'cancelled'> => {
    const code = queryOf(request).get('code')
    return code
      ? ok({
          code,
          verifier: started.get('verifier') ?? '',
          backTo: started.get('backTo') ?? '/',
        })
      : fail('cancelled')
  }

// ログインしたのは本人か。本人なら、次に開くページを返す
const checkOwner =
  (request: Request, env: Env) =>
  (returned: Returned): AsyncResult<string, 'notOwner'> =>
    askWhoLoggedIn(github(request, env), returned.code, returned.verifier)
      .okOr('notOwner')
      .andThen((id) => (id === env.OWNER_GITHUB_ID ? ok(returned.backTo) : fail('notOwner')))

// 本人だということをブラウザに覚えさせて、開こうとしていたページへ戻す
const welcome = (env: Env, backTo: string): Promise<Response> =>
  ownerCookie(env, new Date()).then((session) =>
    redirect(backTo, [session, cookie('login', '', 0)]),
  )

const refuse = (status: number, text: string): Response => page(html`${text}`, status)

// GitHubから戻ってきた人が、本人かを確かめる
export const callback = (request: Request, env: Env): Promise<Response> =>
  findStarted(request)
    .andThen(readReturned(request))
    .asyncAndThen(checkOwner(request, env))
    .match({
      ok: (backTo) => welcome(env, backTo),
      startedElsewhere: () => refuse(400, '時間切れか、別のブラウザです。やり直してください。'),
      cancelled: () => refuse(400, 'ログインをやめました。'),
      notOwner: () => refuse(403, 'このアカウントでは、使えません。'),
    })
