import { AsyncOption, none, optionOf, some } from '../option'

type App = { id: string; secret: string; callback: string }

const sha256 = (text: string): Promise<ArrayBuffer> =>
  crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))

export const loginUrl = (app: App, state: string, verifier: string): Promise<string> =>
  sha256(verifier).then(
    (hash) =>
      `https://github.com/login/oauth/authorize?${new URLSearchParams({
        client_id: app.id,
        redirect_uri: app.callback,
        state,
        code_challenge: new Uint8Array(hash).toBase64({
          alphabet: 'base64url',
          omitPadding: true,
        }),
        code_challenge_method: 'S256',
        allow_signup: 'false',
      })}`,
  )

const tokenFor = (app: App, code: string, verifier: string): AsyncOption<string> =>
  AsyncOption.from(
    fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { accept: 'application/json' },
      body: new URLSearchParams({
        client_id: app.id,
        client_secret: app.secret,
        code,
        redirect_uri: app.callback,
        code_verifier: verifier,
      }),
    })
      .then((response) => response.json<{ access_token?: string }>())
      .then((body) => optionOf(body.access_token)),
  )

const accountOf = (token: string): AsyncOption<string> =>
  AsyncOption.from(
    fetch('https://api.github.com/user', {
      headers: { authorization: `Bearer ${token}`, 'user-agent': 'tsumiki' },
    }).then((response) => (response.ok ? response.json<{ id: number }>().then(some) : none)),
  ).map((user) => String(user.id))

// GitHubから戻ってきた人の、アカウントの番号を聞く。確かめられなければ none
export const askWhoLoggedIn = (app: App, code: string, verifier: string): AsyncOption<string> =>
  tokenFor(app, code, verifier).asyncAndThen(accountOf)
