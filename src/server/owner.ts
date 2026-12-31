import { cookie, readCookie } from './cookie'

type Env = Cloudflare.Env

const TEN_MINUTES = 10 * 60

const encode = (text: string) => new TextEncoder().encode(text)

// GitHubの鍵を知らないと作れない印。鍵を取り替えると、前の印は全部使えなくなる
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
export const ownerCookie = async (env: Env, now: Date) => {
  const expiresAt = now.getTime() + TEN_MINUTES * 1000
  const signature = await crypto.subtle.sign(
    'HMAC',
    await signingKey(env),
    statement(env, expiresAt),
  )
  return cookie('owner', `${expiresAt}.${new Uint8Array(signature).toHex()}`, TEN_MINUTES)
}

export const isOwner = async (request: Request, env: Env, now: Date) => {
  const found = /^(\d+)\.([0-9a-f]{64})$/.exec(readCookie(request, 'owner') ?? '')
  if (!found?.[1] || !found[2] || Number(found[1]) <= now.getTime()) return false
  return crypto.subtle.verify(
    'HMAC',
    await signingKey(env),
    Uint8Array.fromHex(found[2]),
    statement(env, Number(found[1])),
  )
}
