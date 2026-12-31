import { AuthorizationError, CimdFetchError } from '@cloudflare/workers-oauth-provider'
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

const answer = async (request: Request, env: Env) => {
  const form = await request.formData()
  const handle = String(form.get('handle'))
  if (form.get('answer') !== 'yes') {
    const denied = await env.OAUTH_PROVIDER.denyConsent(request, handle)
    return new Response(null, { status: 302, headers: denied.headers })
  }

  const approved = await env.OAUTH_PROVIDER.approveConsent(request, handle)
  const completed = await env.OAUTH_PROVIDER.completeAuthorization({
    request: approved.request,
    userId: env.OWNER_GITHUB_ID,
    metadata: {},
    scope: approved.request.scope,
    props: {},
  })
  approved.headers.set('location', completed.redirectTo)
  return new Response(null, { status: 302, headers: approved.headers })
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
