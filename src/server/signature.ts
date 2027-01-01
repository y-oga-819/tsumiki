type Env = Cloudflare.Env

// 何のための署名か。ログインの署名を画像を送るURLに使い回す、といったことができないように分ける
type Purpose = 'owner' | 'upload'

const encode = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text)

// GitHubの鍵を知らないと作れない署名。鍵を取り替えると、前の署名は全部使えなくなる
const signingKey = (env: Env, purpose: Purpose): Promise<CryptoKey> =>
  crypto.subtle.importKey(
    'raw',
    encode(`tsumiki-${purpose}:${env.GITHUB_CLIENT_SECRET}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )

export const sign = (env: Env, purpose: Purpose, statement: string): Promise<string> =>
  signingKey(env, purpose)
    .then((key) => crypto.subtle.sign('HMAC', key, encode(statement)))
    .then((signature) => new Uint8Array(signature).toHex())

// tsumikiが付けた署名か。形が違うものは、確かめるまでもなく違う
export const isSigned = async (
  env: Env,
  purpose: Purpose,
  statement: string,
  signature: string,
): Promise<boolean> =>
  // 鍵を待つのは1か所だけで、&& の途中にあるので、つながない
  /^[0-9a-f]{64}$/.test(signature) &&
  crypto.subtle.verify(
    'HMAC',
    await signingKey(env, purpose),
    Uint8Array.fromHex(signature),
    encode(statement),
  )
