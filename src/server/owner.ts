import { andThen } from '../option'
import { cookie, readCookie } from './cookie'

type Env = Cloudflare.Env

// 本人がログインしたという印。期限と、それを書き換えられないようにする署名
type OwnerProof = { expiresAt: number; signature: Uint8Array<ArrayBuffer> }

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

// cookieに入れた印を読み解く。形が違えば null
const readProof = (request: Request) =>
  andThen(([, expiresAt = '', signature = '']: RegExpExecArray): OwnerProof => ({
    expiresAt: Number(expiresAt),
    signature: Uint8Array.fromHex(signature),
  }))(/^(\d+)\.([0-9a-f]{64})$/.exec(readCookie(request, 'owner') ?? ''))

const isSigned = async (env: Env, proof: OwnerProof) =>
  crypto.subtle.verify(
    'HMAC',
    await signingKey(env),
    proof.signature,
    statement(env, proof.expiresAt),
  )

export const isOwner = async (request: Request, env: Env, now: Date) => {
  const proof = readProof(request)
  return proof !== null && proof.expiresAt > now.getTime() && isSigned(env, proof)
}
