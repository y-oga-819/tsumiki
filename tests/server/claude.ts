import { env, exports } from 'cloudflare:workers'
import { vi } from 'vitest'

const SITE = 'https://tsumiki.example'
const CLAUDE = 'https://claude.ai/oauth/mcp-oauth-client-metadata'
export const CLAUDE_CALLBACK = 'https://claude.ai/api/mcp/auth_callback'
// Claudeだけが知っている合言葉
const VERIFIER = 'a'.repeat(64)

const fetchSite = (path: string, init: RequestInit = {}) =>
  exports.default.fetch(new Request(new URL(path, SITE), { redirect: 'manual', ...init }))

// cookieを覚えて、次に開くときに送る
export const openBrowser = () => {
  const cookies = new Map<string, string>()
  return async (path: string, init: RequestInit = {}) => {
    const response = await fetchSite(path, {
      ...init,
      headers: {
        origin: SITE,
        cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
      },
    })
    response.headers.getSetCookie().forEach((line) => {
      const [name = '', value = ''] = (line.split(';')[0] ?? '').split(/=(.*)/)
      if (value) cookies.set(name, value)
      else cookies.delete(name)
    })
    return response
  }
}

export type Browser = ReturnType<typeof openBrowser>

// GitHubとClaudeの代わりに答える。GitHubには、番号 githubId の人がログインしている。null なら、GitHubが断る
export const standInForOthers = (githubId: string | null) =>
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
        return Response.json(
          githubId ? { access_token: 'GitHubのトークン' } : { error: 'bad_verification_code' },
        )
      case 'https://api.github.com/user':
        return Response.json({ id: Number(githubId) })
      default:
        throw new Error(`テストで決めていない通信: ${new Request(input).url}`)
    }
  })

const locationOf = (response: Response) => new URL(response.headers.get('location') ?? '', SITE)

// Claudeがコネクタを足したときに開く画面
export const openAuthorize = async (browser: Browser, redirectUri = CLAUDE_CALLBACK) => {
  const challenge = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(VERIFIER))
  return browser(
    `/authorize?${new URLSearchParams({
      response_type: 'code',
      client_id: CLAUDE,
      redirect_uri: redirectUri,
      state: 'claudeの控え',
      code_challenge: new Uint8Array(challenge).toBase64({
        alphabet: 'base64url',
        omitPadding: true,
      }),
      code_challenge_method: 'S256',
      resource: `${SITE}/mcp`,
    })}`,
  )
}

// GitHubでログインを済ませて、tsumikiに戻ってくる
export const comeBackFromGitHub = (browser: Browser, toGitHub: Response) =>
  browser(
    `/callback?${new URLSearchParams({
      code: 'GitHubの引換券',
      state: locationOf(toGitHub).searchParams.get('state') ?? '',
    })}`,
  )

// 本人がGitHubでログインして、「つなぎますか？」の画面が出たところまで進める
export const openConsentAsOwner = async (browser: Browser, redirectUri = CLAUDE_CALLBACK) => {
  standInForOthers(env.OWNER_GITHUB_ID)
  const back = await comeBackFromGitHub(browser, await openAuthorize(browser, redirectUri))
  return browser(back.headers.get('location') ?? '')
}

export const answer = async (browser: Browser, consent: Response, choice: 'yes' | 'no') =>
  browser('/authorize', {
    method: 'POST',
    body: new URLSearchParams({
      handle: /name="handle" value="([^"]+)"/.exec(await consent.text())?.[1] ?? '',
      answer: choice,
    }),
  })

// 本人がログインして、Claudeがトークンを受け取ったところまで進める
export const connectAsOwner = async () => {
  const browser = openBrowser()
  const toClaude = await answer(browser, await openConsentAsOwner(browser), 'yes')
  const tokens = await fetchSite('/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: locationOf(toClaude).searchParams.get('code') ?? '',
      redirect_uri: CLAUDE_CALLBACK,
      client_id: CLAUDE,
      code_verifier: VERIFIER,
      resource: `${SITE}/mcp`,
    }),
  })
  return tokens.json<{ access_token: string; refresh_token: string }>()
}

// Claudeが送ってくるものと同じ形の呼び出し
export const callFromClaude = (token: string, method: string, params: object) =>
  fetchSite('/mcp', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-11-25',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
