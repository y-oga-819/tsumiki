import { AuthorizationError, CimdFetchError } from '@cloudflare/workers-oauth-provider'
import { html } from '../html'
import { withHeader } from './headers'
import { sendToGitHub } from './login'
import { isOwner } from './owner'
import { page } from './page'

type Env = Cloudflare.Env

// トークンは、ここにだけ渡す。ほかのアプリがClaudeのふりをしても、トークンは届かない
const CLAUDE = 'https://claude.ai/api/mcp/auth_callback'

const consentPage = (consent: { handle: string; headers: Headers }): Response =>
  page(
    html`<h1>tsumikiを、Claudeにつなぎますか？</h1>
      <p>つなぐ先は claude.ai です。Claudeが、tsumikiの中身を読み書きできるようになります。</p>
      <form method="post">
        <input type="hidden" name="handle" value="${consent.handle}" />
        <button name="answer" value="yes">つなぐ</button>
        <button name="answer" value="no">やめる</button>
      </form>`,
    200,
    consent.headers,
  )

const ask = (request: Request, env: Env): Promise<Response> =>
  env.OAUTH_PROVIDER.parseAuthRequest(request).then((asked) =>
    asked.redirectUri === CLAUDE
      ? env.OAUTH_PROVIDER.beginConsent(asked).then(consentPage)
      : page(html`Claude以外からは、つなげません。`, 403),
  )

// 「つなぐ」なら、トークンと引き換える文字を持たせて、Claudeへ戻す
const approve = async (request: Request, env: Env, handle: string): Promise<Headers> => {
  // approved は、次の呼び出しと最後のヘッダーの両方で使うので、つながずに名前を付けて持つ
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
const deny = (request: Request, env: Env, handle: string): Promise<Headers> =>
  env.OAUTH_PROVIDER.denyConsent(request, handle).then((denied) => denied.headers)

const decide = (form: FormData): typeof approve => (form.get('answer') === 'yes' ? approve : deny)

const answer = (request: Request, env: Env): Promise<Response> =>
  request
    .formData()
    .then((form) => decide(form)(request, env, String(form.get('handle'))))
    .then((headers) => new Response(null, { status: 302, headers }))

const respond = (request: Request, env: Env): Promise<Response> =>
  request.method === 'POST' ? answer(request, env) : ask(request, env)

const explain = (error: unknown): Response => {
  // throw は式の中に書けないので、ここは if で分ける
  if (error instanceof AuthorizationError || error instanceof CimdFetchError)
    return page(html`つなぎ直してください。時間が過ぎたか、途中の情報が合いません。`, 400)
  throw error
}

// 先に本人かを確かめる。本人だと分かるまで、KVには何も書かない。
// 誰でも書かせると、1日の書き込みの枠を他人に使い切られる
export const authorize = (request: Request, env: Env): Promise<Response> =>
  isOwner(request, env, new Date())
    .then((owner) => (owner ? respond(request, env) : sendToGitHub(request, env)))
    .catch(explain)
