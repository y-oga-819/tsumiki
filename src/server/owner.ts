import { AsyncOption, none, type Option, optionOf, some } from '../option'
import { cookie, readCookie } from './cookie'
import { isSigned, sign } from './signature'

type Env = Cloudflare.Env

// ログインのセッション。期限と、それを書き換えられないようにする署名
type Session = { expiresAt: number; signature: string }

const NINETY_DAYS = 90 * 24 * 60 * 60

const statement = (env: Env, expiresAt: number): string => `${env.OWNER_GITHUB_ID}:${expiresAt}`

// 本人がログインしたことを、ブラウザに覚えさせる。サーバーには何も書かない
export const ownerCookie = (env: Env, now: Date): Promise<string> => {
  // 署名する文とcookieの両方に入れるので、つながずに名前を付けて持つ
  const expiresAt = now.getTime() + NINETY_DAYS * 1000
  return sign(env, 'owner', statement(env, expiresAt)).then((signature) =>
    cookie('owner', `${expiresAt}.${signature}`, NINETY_DAYS),
  )
}

// cookieに入れたセッションを読み解く。形が違えば none
// cookieの中身は「期限.署名」。例: 1798675260000.3fa94c…
const readSession = (request: Request): Option<Session> =>
  // 1つ目のかっこが期限(数字)、2つ目のかっこが署名(英数字)に当たる
  optionOf(/^(\d+)\.(\w+)$/.exec(readCookie(request, 'owner') ?? '')).map(
    // exec の結果は [全体, 期限, 署名] の順に並ぶ。全体は使わないので、名前を付けずに飛ばす
    ([, expiresAt = '', signature = '']) => ({ expiresAt: Number(expiresAt), signature }),
  )

// 期限が切れていれば none
const notExpired =
  (now: Date) =>
  (session: Session): Option<Session> =>
    session.expiresAt > now.getTime() ? some(session) : none

// tsumikiが付けた署名でなければ none
const signedBy =
  (env: Env) =>
  (session: Session): AsyncOption<Session> =>
    AsyncOption.from(
      isSigned(env, 'owner', statement(env, session.expiresAt), session.signature).then((valid) =>
        valid ? some(session) : none,
      ),
    )

// 読めたか、署名が合うか、期限の内かを、順に確かめる。1つでも外れたら、あとは確かめない
// 待つ処理(署名)を先に置く。逆にすると、待たない Option だけに使う andThen が、もう1つ要る
export const isOwner = (request: Request, env: Env, now: Date): Promise<boolean> =>
  readSession(request)
    .asyncAndThen(signedBy(env))
    .andThen(notExpired(now))
    .then((session) => session.some)
