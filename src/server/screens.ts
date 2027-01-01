import { html, type Html } from '../html'
import { sendToGitHub } from './login'
import { isOwner, ownerCookie } from './owner'
import { page } from './page'

type Env = Cloudflare.Env

// 開くたびにセッションの期限を延ばすので、使い続けている間は、ログインが切れない
const show = (env: Env) => (body: Html) =>
  ownerCookie(env, new Date()).then((session) =>
    page(
      body,
      200,
      new Headers({
        'set-cookie': session,
        // ブラウザに中身を残さない
        'cache-control': 'no-store',
      }),
    ),
  )

// 本人だけが開ける画面にする。ほかの人は、先にGitHubのログインへ送る
const forOwner =
  (body: (request: Request, env: Env) => Promise<Html>) => (request: Request, env: Env) =>
    isOwner(request, env, new Date()).then((owner) =>
      owner ? body(request, env).then(show(env)) : sendToGitHub(request, env),
    )

export const home = forOwner(
  async () =>
    html`<h1>tsumiki</h1>
      <p>ログインしています。</p>`,
)
