import {
  AuthorizationError,
  authorizationErrorRedirect,
  CimdFetchError,
} from '@cloudflare/workers-oauth-provider'
import { askWhoLoggedIn, loginUrl } from './github'
import { page } from './page'

type Env = Cloudflare.Env

// トークンは、ここにだけ渡す。ほかのアプリがClaudeのふりをしても、トークンは届かない
const CLAUDE = 'https://claude.ai/api/mcp/auth_callback'

const github = (request: Request, env: Env) => ({
  id: env.GITHUB_CLIENT_ID,
  secret: env.GITHUB_CLIENT_SECRET,
  callback: new URL('/callback', request.url).href,
})

const redirect = (to: string, headers: Headers) => {
  headers.set('location', to)
  return new Response(null, { status: 302, headers })
}

// 1. Claudeから来た人に、つなぐかを聞く
const ask = async (request: Request, env: Env) => {
  const asked = await env.OAUTH_PROVIDER.parseAuthRequest(request)
  if (asked.redirectUri !== CLAUDE) return page('Claude以外からは、つなげません。', 403)

  const consent = await env.OAUTH_PROVIDER.beginConsent(asked)
  return page(
    `<h1>tsumikiを、Claudeにつなぎますか？</h1>
<p>つなぐ先は claude.ai です。Claudeが、tsumikiの中身を読み書きできるようになります。次の画面で、GitHubにログインします。</p>
<form method="post">
<input type="hidden" name="handle" value="${consent.handle}">
<button name="answer" value="yes">GitHubでログインする</button>
<button name="answer" value="no">やめる</button>
</form>`,
    200,
    consent.headers,
  )
}

// 2. つなぐと答えた人を、GitHubのログインへ送る
const sendToGitHub = async (request: Request, env: Env) => {
  const form = await request.formData()
  const handle = String(form.get('handle'))
  if (form.get('answer') !== 'yes') {
    const denied = await env.OAUTH_PROVIDER.denyConsent(request, handle)
    return new Response(null, { status: 302, headers: denied.headers })
  }

  const approved = await env.OAUTH_PROVIDER.approveConsent(request, handle)
  const verifier = crypto.randomUUID() + crypto.randomUUID()
  const upstream = await env.OAUTH_PROVIDER.beginUpstream(approved.request, {
    data: verifier,
    headers: approved.headers,
  })
  return redirect(await loginUrl(github(request, env), upstream.state, verifier), upstream.headers)
}

// 3. GitHubから戻った人が本人なら、Claudeにトークンを渡す
const finish = async (request: Request, env: Env) => {
  const back = await env.OAUTH_PROVIDER.finishUpstream<string>(request)
  const code = new URL(request.url).searchParams.get('code')
  if (!code)
    return redirect(authorizationErrorRedirect(back.request, 'access_denied'), back.headers)

  const userId = await askWhoLoggedIn(github(request, env), code, back.data)
  if (userId !== env.OWNER_GITHUB_ID) return page('このアカウントでは、つなげません。', 403)

  const completed = await env.OAUTH_PROVIDER.completeAuthorization({
    request: back.request,
    userId,
    metadata: {},
    scope: back.request.scope,
    props: { userId },
  })
  return redirect(completed.redirectTo, back.headers)
}

const orExplain = async (response: Promise<Response>) =>
  response.catch((error: unknown) => {
    if (error instanceof AuthorizationError || error instanceof CimdFetchError)
      return page('つなぎ直してください。時間が過ぎたか、途中の情報が合いません。', 400)
    throw error
  })

export const login = (request: Request, env: Env) =>
  orExplain(request.method === 'POST' ? sendToGitHub(request, env) : ask(request, env))

export const callback = (request: Request, env: Env) => orExplain(finish(request, env))
