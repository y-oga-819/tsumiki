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
  const state = crypto.randomUUID()
  const verifier = crypto.randomUUID() + crypto.randomUUID()
  const url = new URL(request.url)
  const started = new URLSearchParams({ state, verifier, backTo: url.pathname + url.search })
  return redirect(await loginUrl(github(request, env), state, verifier), [
    cookie('login', started.toString(), 10 * 60),
  ])
}

// GitHubから戻ってきた人が本人なら、そのことをブラウザに覚えさせる
export const callback = async (request: Request, env: Env) => {
  const back = new URL(request.url).searchParams
  const started = new URLSearchParams(readCookie(request, 'login'))
  const state = started.get('state')
  if (!state || state !== back.get('state'))
    return page(
      '時間が過ぎたか、別のブラウザで始めたログインです。はじめからやり直してください。',
      400,
    )

  const code = back.get('code')
  if (!code) return page('ログインをやめました。', 400)

  const userId = await askWhoLoggedIn(github(request, env), code, started.get('verifier') ?? '')
  if (userId !== env.OWNER_GITHUB_ID) return page('このアカウントでは、使えません。', 403)

  return redirect(started.get('backTo') ?? '/', [
    await ownerCookie(env, new Date()),
    cookie('login', '', 0),
  ])
}
