type App = { id: string; secret: string; callback: string }

const base64url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const sha256 = (text: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))

export const loginUrl = async (app: App, state: string, verifier: string) =>
  `https://github.com/login/oauth/authorize?${new URLSearchParams({
    client_id: app.id,
    redirect_uri: app.callback,
    state,
    code_challenge: base64url(await sha256(verifier)),
    code_challenge_method: 'S256',
    allow_signup: 'false',
  })}`

// GitHubから戻ってきた人の、アカウントの番号を聞く。確かめられなければ null
export const askWhoLoggedIn = async (app: App, code: string, verifier: string) => {
  const token = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json' },
    body: new URLSearchParams({
      client_id: app.id,
      client_secret: app.secret,
      code,
      redirect_uri: app.callback,
      code_verifier: verifier,
    }),
  }).then((response) => response.json<{ access_token?: string }>())
  if (!token.access_token) return null

  const user = await fetch('https://api.github.com/user', {
    headers: { authorization: `Bearer ${token.access_token}`, 'user-agent': 'tsumiki' },
  })
  return user.ok ? String((await user.json<{ id: number }>()).id) : null
}
