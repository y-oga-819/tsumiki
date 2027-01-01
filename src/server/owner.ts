import { andThen } from '../option'
import { cookie, readCookie } from './cookie'

type Env = Cloudflare.Env

// ログインのセッション。期限と、それを書き換えられないようにする署名
type Session = { expiresAt: number; signature: Uint8Array<ArrayBuffer> }

const TEN_MINUTES = 10 * 60

const encode = (text: string) => new TextEncoder().encode(text)

// GitHubの鍵を知らないと作れない署名。鍵を取り替えると、前のセッションは全部使えなくなる
const signingKey = (env: Env) =>
  crypto.subtle.importKey(
    'raw',
    encode(`tsumiki-owner:${env.GITHUB_CLIENT_SECRET}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )

const statement = (env: Env, expiresAt: number) => encode(`${env.OWNER_GITHUB_ID}:${expiresAt}`)

// 本人がログインしたことを、ブラウザに覚えさせる。サーバーには何も書かない
export const ownerCookie = (env: Env, now: Date) => {
  // 署名する文とcookieの両方に入れるので、つながずに名前を付けて持つ
  const expiresAt = now.getTime() + TEN_MINUTES * 1000
  return signingKey(env)
    .then((key) => crypto.subtle.sign('HMAC', key, statement(env, expiresAt)))
    .then((signature) =>
      cookie('owner', `${expiresAt}.${new Uint8Array(signature).toHex()}`, TEN_MINUTES),
    )
}

// cookieに入れたセッションを読み解く。形が違えば null
const readSession = (request: Request) =>
  andThen(([, expiresAt = '', signature = '']: RegExpExecArray): Session => ({
    expiresAt: Number(expiresAt),
    signature: Uint8Array.fromHex(signature),
  }))(/^(\d+)\.([0-9a-f]{64})$/.exec(readCookie(request, 'owner') ?? ''))

// 期限が切れていれば null
const notExpired = (now: Date) => (session: Session) =>
  session.expiresAt > now.getTime() ? session : null

// tsumikiが付けた署名でなければ null
const signedBy = (env: Env) => (session: Session) =>
  signingKey(env)
    .then((key) =>
      crypto.subtle.verify('HMAC', key, session.signature, statement(env, session.expiresAt)),
    )
    .then((valid) => (valid ? session : null))

// 読めたか、期限の内か、署名が合うかを、順に確かめる。1つでも外れたら、あとは確かめない
export const isOwner = (request: Request, env: Env, now: Date) =>
  Promise.resolve(readSession(request))
    .then(andThen(notExpired(now)))
    .then(andThen(signedBy(env)))
    .then((session) => session !== null)
