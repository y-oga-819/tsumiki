import { env, exports } from 'cloudflare:workers'
import { vi } from 'vitest'

const SITE = 'https://tsumiki.example'
const CLAUDE = 'https://claude.ai/oauth/mcp-oauth-client-metadata'
export const CLAUDE_CALLBACK = 'https://claude.ai/api/mcp/auth_callback'
// Claudeだけが知っている合言葉
const VERIFIER = 'a'.repeat(64)

const open = (path: string, init: RequestInit = {}) =>
  exports.default.fetch(new Request(new URL(path, SITE), { redirect: 'manual', ...init }))

const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ')

// GitHubとClaudeの代わりに答える。GitHubには、番号 githubId の人がログインしている
export const standInForOthers = (githubId: string) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    switch (new Request(input).url) {
      case CLAUDE:
        return Response.json({
          client_id: CLAUDE,
          client_name: 'Claude',
          redirect_uris: [CLAUDE_CALLBACK, 'https://claude.ai/elsewhere'],
          token_endpoint_auth_method: 'none',
        })
      case 'https://github.com/login/oauth/access_token':
        return Response.json({ access_token: 'GitHubのトークン' })
      case 'https://api.github.com/user':
        return Response.json({ id: Number(githubId) })
      default:
        throw new Error(`テストで決めていない通信: ${new Request(input).url}`)
    }
  })

const challenge = async () =>
  btoa(
    String.fromCharCode(
      ...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(VERIFIER))),
    ),
  )
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

// Claudeがコネクタを足したときに開く画面
export const openLogin = async (redirectUri = CLAUDE_CALLBACK) =>
  open(
    `/authorize?${new URLSearchParams({
      response_type: 'code',
      client_id: CLAUDE,
      redirect_uri: redirectUri,
      state: 'claudeの控え',
      code_challenge: await challenge(),
      code_challenge_method: 'S256',
      resource: `${SITE}/mcp`,
    })}`,
  )

export const answer = async (screen: Response, choice: 'yes' | 'no') =>
  open('/authorize', {
    method: 'POST',
    headers: { cookie: cookiesOf(screen), origin: SITE },
    body: new URLSearchParams({
      handle: /name="handle" value="([^"]+)"/.exec(await screen.text())?.[1] ?? '',
      answer: choice,
    }),
  })

// GitHubでログインを済ませて、tsumikiに戻ってくる
export const comeBackFromGitHub = (toGitHub: Response) =>
  open(
    `/callback?${new URLSearchParams({
      code: 'GitHubの引換券',
      state: new URL(toGitHub.headers.get('location') ?? '').searchParams.get('state') ?? '',
    })}`,
    { headers: { cookie: cookiesOf(toGitHub) } },
  )

const exchange = async (toClaude: Response) =>
  open('/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: new URL(toClaude.headers.get('location') ?? '').searchParams.get('code') ?? '',
      redirect_uri: CLAUDE_CALLBACK,
      client_id: CLAUDE,
      code_verifier: VERIFIER,
      resource: `${SITE}/mcp`,
    }),
  }).then((response) => response.json<{ access_token: string; refresh_token: string }>())

// 本人がログインして、Claudeとつないだところまで進める
export const connectAsOwner = async () => {
  standInForOthers(env.OWNER_GITHUB_ID)
  return exchange(await comeBackFromGitHub(await answer(await openLogin(), 'yes')))
}

// Claudeが送ってくるものと同じ形の呼び出し
export const callFromClaude = (token: string, method: string, params: object) =>
  open('/mcp', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-11-25',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
