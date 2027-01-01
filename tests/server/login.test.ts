import { env, exports } from 'cloudflare:workers'
import { expect, test, vi } from 'vitest'
import {
  answer,
  callFromClaude,
  CLAUDE_CALLBACK,
  comeBackFromGitHub,
  connectAsOwner,
  openAuthorize,
  openBrowser,
  openConsentAsOwner,
  standInForOthers,
} from './claude'

const someoneElse = '1'

test('つないでいない人がツールを呼ぶと断り、ログインの場所を教える', async () => {
  // Act
  const response = await callFromClaude('wrong-token', 'tools/list', {})

  // Assert
  expect(response.status).toBe(401)
  expect(response.headers.get('www-authenticate')).toContain('resource_metadata=')
})

test('本人がGitHubでログインすると、ツールを呼べる', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/list', {})

  // Assert
  expect(response.status).toBe(200)
})

test('ログインすると、つなぎ直さなくても使い続けられるトークンも渡す', async () => {
  // Act
  const tokens = await connectAsOwner()

  // Assert
  expect(tokens.refresh_token).toBeTruthy()
})

test('本人ではない人がGitHubでログインしても、つなげない', async () => {
  // Arrange
  standInForOthers(someoneElse)
  const browser = openBrowser()
  const toGitHub = await openAuthorize(browser)

  // Act
  const response = await comeBackFromGitHub(browser, toGitHub)

  // Assert
  expect(response.status).toBe(403)
  expect(response.headers.getSetCookie()).toEqual([])
})

test('GitHubがトークンをくれなければ、つなげない', async () => {
  // Arrange
  standInForOthers(null)
  const browser = openBrowser()
  const toGitHub = await openAuthorize(browser)

  // Act
  const response = await comeBackFromGitHub(browser, toGitHub)

  // Assert
  expect(response.status).toBe(403)
})

test('GitHubの画面で許可しなければ、ログインをやめたと答える', async () => {
  // Arrange
  standInForOthers(env.OWNER_GITHUB_ID)
  const browser = openBrowser()
  const toGitHub = new URL((await openAuthorize(browser)).headers.get('location') ?? '')

  // Act
  const response = await browser(
    `/callback?error=access_denied&state=${toGitHub.searchParams.get('state')}`,
  )

  // Assert
  expect(response.status).toBe(400)
  expect(await response.text()).toContain('ログインをやめました')
})

test('本人だと分かるまで、KVには何も書かない', async () => {
  // Arrange
  standInForOthers(someoneElse)
  const browser = openBrowser()
  const before = await env.OAUTH_KV.list()

  // Act
  await comeBackFromGitHub(browser, await openAuthorize(browser))
  await openAuthorize(browser)

  // Assert
  expect(await env.OAUTH_KV.list()).toMatchObject({ keys: before.keys })
})

test('Claudeではない名乗りでトークンを求めても、KVには何も書かない', async () => {
  // Arrange
  const stranger = 'https://stranger.example/client'
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({
      client_id: stranger,
      client_name: '知らないアプリ',
      redirect_uris: ['https://stranger.example/callback'],
      token_endpoint_auth_method: 'none',
    }),
  )
  const before = await env.OAUTH_KV.list()

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: 'a:b:c',
      client_id: stranger,
    }),
  })

  // Assert
  expect(response.ok).toBe(false)
  expect(await env.OAUTH_KV.list()).toMatchObject({ keys: before.keys })
})

test('セッションを書き換えると、GitHubのログインからやり直しになる', async () => {
  // Arrange
  const forged = `__Host-owner=${Date.now() + 60_000}.${'0'.repeat(64)}`

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/authorize', {
    headers: { cookie: forged },
    redirect: 'manual',
  })

  // Assert
  expect(response.headers.get('location')).toMatch('https://github.com/login/oauth/authorize?')
})

test('Claude以外の場所には、トークンを渡さない', async () => {
  // Act
  const response = await openConsentAsOwner(openBrowser(), 'https://claude.ai/elsewhere')

  // Assert
  expect(response.status).toBe(403)
})

test('「やめる」を押すと、つながずにClaudeへ戻る', async () => {
  // Arrange
  const browser = openBrowser()
  const consent = await openConsentAsOwner(browser)

  // Act
  const response = await answer(browser, consent, 'no')

  // Assert
  expect(response.headers.get('location')).toMatch(`${CLAUDE_CALLBACK}?`)
  expect(response.headers.get('location')).toContain('error=access_denied')
})

test('ログインを始めたのとは別のブラウザで戻ってきても、ログインできない', async () => {
  // Arrange
  standInForOthers(env.OWNER_GITHUB_ID)
  const toGitHub = await openAuthorize(openBrowser())

  // Act
  const response = await comeBackFromGitHub(openBrowser(), toGitHub)

  // Assert
  expect(response.status).toBe(400)
})
