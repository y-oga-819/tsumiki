import { AuthorizationError, CimdFetchError } from '@cloudflare/workers-oauth-provider'
import { withHeader } from './headers'
import { sendToGitHub } from './login'
import { isOwner } from './owner'
import { page } from './page'

type Env = Cloudflare.Env

// トークンは、ここにだけ渡す。ほかのアプリがClaudeのふりをしても、トークンは届かない
const CLAUDE = 'https://claude.ai/api/mcp/auth_callback'

const ask = async (request: Request, env: Env) => {
  const asked = await env.OAUTH_PROVIDER.parseAuthRequest(request)
  if (asked.redirectUri !== CLAUDE) return page('Claude以外からは、つなげません。', 403)

  const consent = await env.OAUTH_PROVIDER.beginConsent(asked)
  return page(
    `<h1>tsumikiを、Claudeにつなぎますか？</h1>
<p>つなぐ先は claude.ai です。Claudeが、tsumikiの中身を読み書きできるようになります。</p>
<form method="post">
<input type="hidden" name="handle" value="${consent.handle}">
<button name="answer" value="yes">つなぐ</button>
<button name="answer" value="no">やめる</button>
</form>`,
    200,
    consent.headers,
  )
}

// 「つなぐ」なら、トークンと引き換える文字を持たせて、Claudeへ戻す
const approve = async (request: Request, env: Env, handle: string) => {
  const approved = await env.OAUTH_PROVIDER.approveConsent(request, handle)
  const completed = await env.OAUTH_PROVIDER.completeAuthorization({
    request: approved.request,
    userId: env.OWNER_GITHUB_ID,
    metadata: {},
    scope: approved.request.scope,
    props: {},
  })
  return withHeader(approved.headers, 'location', completed.redirectTo)
}

// 「やめる」なら、断ったことだけを伝えて、Claudeへ戻す
const deny = async (request: Request, env: Env, handle: string) =>
  (await env.OAUTH_PROVIDER.denyConsent(request, handle)).headers

const answer = async (request: Request, env: Env) => {
  const form = await request.formData()
  const decide = form.get('answer') === 'yes' ? approve : deny
  const headers = await decide(request, env, String(form.get('handle')))
  return new Response(null, { status: 302, headers })
}

// 先に本人かを確かめる。本人だと分かるまで、KVには何も書かない。
// 誰でも書かせると、1日の書き込みの枠を他人に使い切られる
export const authorize = async (request: Request, env: Env) => {
  if (!(await isOwner(request, env, new Date()))) return sendToGitHub(request, env)

  return (request.method === 'POST' ? answer(request, env) : ask(request, env)).catch(
    (error: unknown) => {
      if (error instanceof AuthorizationError || error instanceof CimdFetchError)
        return page('つなぎ直してください。時間が過ぎたか、途中の情報が合いません。', 400)
      throw error
    },
  )
}
