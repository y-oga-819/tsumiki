import type { CheckPress } from '../domain/check'
import { toTaskId } from '../domain/task-id'
import { html } from '../html'
import { page } from './page'
import { checkTaskBody } from './tasks'

type Env = Cloudflare.Env

// 押したボタンの名前が check なら付け、uncheck なら外す。値は、本文の何行目か
const toPress = (form: FormData): CheckPress => ({
  // どちらもなければ、どの行にも当たらない NaN にする
  line: Number(form.get('check') ?? form.get('uncheck') ?? NaN),
  checked: form.has('check'),
  fingerprint: String(form.get('fingerprint')),
})

// public/check-body.js から届いたか。フォームがそのまま送ったときは navigate になる
const isFromScript = (request: Request): boolean => request.headers.get('sec-fetch-mode') === 'cors'

const save = (env: Env, path: string, press: CheckPress, fromScript: boolean): Promise<Response> =>
  toTaskId(path.split('/').at(-1) ?? '')
    .okOr('タスクがない')
    .asyncAndThen((id) => checkTaskBody(env.DB, id, press))
    .match({
      ok: () =>
        fromScript
          ? // 見た目は、もうスクリプトが変えているので、送り返すものがない
            new Response(null, { status: 204 })
          : // 303で開き直させ、押した所まで画面を動かす。長い本文でも、続きから押せる
            new Response(null, {
              status: 303,
              headers: { location: `${path}#line-${press.line}` },
            }),
      タスクがない: () => page(html`<p>このタスクはありません。</p>`, 404),
      本文が変わっていた: () =>
        page(
          html`<p>画面を開いたあとに本文が変わったので、チェックは変えていません。</p>
            <p><a href="${path}">新しい本文を開く</a></p>`,
          409,
        ),
    })

// 本文のチェック欄を押したときに動かす
// 本人か、tsumikiの画面から送られたかは、screens.ts が先に確かめる
export const checkBody = (request: Request, env: Env): Promise<Response> =>
  request
    .formData()
    .then((form) => save(env, new URL(request.url).pathname, toPress(form), isFromScript(request)))
