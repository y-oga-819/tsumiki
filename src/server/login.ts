import { html } from '../html'
import { Result } from '../result'
import { cookie, readCookie } from './cookie'
import { askWhoLoggedIn, loginUrl } from './github'
import { ownerCookie } from './owner'
import { page } from './page'

type Env = Cloudflare.Env

const github = (request: Request, env: Env) => ({
  id: env.GITHUB_CLIENT_ID,
  secret: env.GITHUB_CLIENT_SECRET,
  callback: new URL('/callback', request.url).href,
})

const redirect = (location: string, cookies: string[]) =>
  new Response(null, {
    status: 302,
    headers: [['location', location], ...cookies.map((value) => ['set-cookie', value])],
  })

// GitHubのログインへ送る。戻ってきたら、今開こうとしたページを開き直す
export const sendToGitHub = async (request: Request, env: Env) => {
  // cookieとGitHubの両方に同じ値を渡すので、つながずに名前を付けて持つ
  const state = crypto.randomUUID()
  const verifier = crypto.randomUUID() + crypto.randomUUID()
  const url = new URL(request.url)
  const started = new URLSearchParams({ state, verifier, backTo: url.pathname + url.search })
  return redirect(await loginUrl(github(request, env), state, verifier), [
    cookie('login', started.toString(), 10 * 60),
  ])
}

// ログインを断る理由ごとに、見せるページ
const REFUSALS = {
  startedElsewhere: {
    status: 400,
    text: '時間が過ぎたか、別のブラウザで始めたログインです。はじめからやり直してください。',
  },
  cancelled: { status: 400, text: 'ログインをやめました。' },
  notOwner: { status: 403, text: 'このアカウントでは、使えません。' },
} as const

type Refusal = keyof typeof REFUSALS

// sendToGitHub で覚えさせたことと、GitHubがくれた引換券
type Returned = { code: string; verifier: string; backTo: string }

const queryOf = (request: Request) => new URL(request.url).searchParams

// このブラウザで始めたログインの続きか
const findStarted = (request: Request): Result<URLSearchParams, Refusal> => {
  // どちらも2回使うので、つながずに名前を付けて持つ
  const started = new URLSearchParams(readCookie(request, 'login'))
  const state = started.get('state')
  return state && state === queryOf(request).get('state')
    ? Result.ok(started)
    : Result.fail('startedElsewhere')
}

// GitHubの画面で、許可されたか
const readReturned =
  (request: Request) =>
  (started: URLSearchParams): Result<Returned, Refusal> => {
    const code = queryOf(request).get('code')
    return code
      ? Result.ok({
          code,
          verifier: started.get('verifier') ?? '',
          backTo: started.get('backTo') ?? '/',
        })
      : Result.fail('cancelled')
  }

// ログインしたのは本人か。本人なら、次に開くページを返す
const checkOwner =
  (request: Request, env: Env) =>
  (returned: Returned): Promise<Result<string, Refusal>> =>
    askWhoLoggedIn(github(request, env), returned.code, returned.verifier).then((id) =>
      id === env.OWNER_GITHUB_ID ? Result.ok(returned.backTo) : Result.fail('notOwner'),
    )

// 本人だということをブラウザに覚えさせて、開こうとしていたページへ戻す
const welcome = (env: Env, backTo: string) =>
  ownerCookie(env, new Date()).then((session) =>
    redirect(backTo, [session, cookie('login', '', 0)]),
  )

const refuse = (refusal: Refusal) => page(html`${REFUSALS[refusal].text}`, REFUSALS[refusal].status)

// GitHubから戻ってきた人が、本人かを確かめる
export const callback = (request: Request, env: Env) =>
  Result.chain(findStarted(request))
    .andThen(readReturned(request))
    .andThen(checkOwner(request, env))
    .value.then((done) => (done.ok ? welcome(env, done.value) : refuse(done.reason)))
