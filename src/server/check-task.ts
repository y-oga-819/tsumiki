import { toTaskId } from '../domain/task-id'
import { html } from '../html'
import type { AsyncOption } from '../option'
import { page } from './page'
import { finishTask, reopenTask, type TaskListItem } from './tasks'

type Env = Cloudflare.Env

// tsumikiの画面のボタンから届いたか。ほかのサイトが、本人のブラウザに勝手に送らせたものを断る
// Sec-Fetch-Site は、どこの画面から送ったかをブラウザが書く。画面の側からは書き換えられない
// Origin は見ない。tsumikiの画面は referrer-policy が no-referrer なので、正しく押しても null になる
const isFromTsumiki = (request: Request): boolean =>
  request.headers.get('sec-fetch-site') === 'same-origin'

// 押したボタンの名前が finish なら終わらせ、reopen なら戻す。値はタスクの識別子
const press = (env: Env, form: FormData): AsyncOption<TaskListItem> =>
  toTaskId(String(form.get('finish')))
    .asyncAndThen((id) => finishTask(env.DB, id, new Date().toISOString()))
    .orElse(() => toTaskId(String(form.get('reopen'))).asyncAndThen((id) => reopenTask(env.DB, id)))

// tsumikiの画面から届いたときだけ、渡した関数に進む
export const onlyFromTsumiki =
  (respond: (request: Request, env: Env) => Promise<Response>) =>
  (request: Request, env: Env): Promise<Response> =>
    isFromTsumiki(request)
      ? respond(request, env)
      : Promise.resolve(page(html`<p>チェックは、tsumikiの画面からだけ付けられます。</p>`, 403))

// チェックのボタンを押したときに動かす
// 本人か、tsumikiの画面から送られたかは、screens.ts が先に確かめる
export const checkTask = (request: Request, env: Env): Promise<Response> =>
  request
    .formData()
    .then((form) => press(env, form))
    // 303で開き直させると、画面を読み直しても、もう1度押したことにならない
    // タスクがなかったときも同じにする。開き直した一覧が、今の本当の中身になる
    .then(
      () =>
        new Response(null, {
          status: 303,
          headers: { location: new URL(request.url).pathname },
        }),
    )
