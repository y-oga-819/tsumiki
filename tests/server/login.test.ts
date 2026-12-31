import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import {
  answer,
  callFromClaude,
  CLAUDE_CALLBACK,
  comeBackFromGitHub,
  connectAsOwner,
  openLogin,
  standInForOthers,
} from './claude'

const someoneElse = '1'

test('つないでいない人が道具を呼ぶと断り、ログインの場所を教える', async () => {
  // Act
  const response = await callFromClaude('wrong-token', 'tools/list', {})

  // Assert
  expect(response.status).toBe(401)
  expect(response.headers.get('www-authenticate')).toContain('resource_metadata=')
})

test('本人がGitHubでログインすると、道具を呼べる', async () => {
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
  const toGitHub = await answer(await openLogin(), 'yes')

  // Act
  const response = await comeBackFromGitHub(toGitHub)

  // Assert
  expect(response.status).toBe(403)
  expect(response.headers.get('location')).toBeNull()
})

test('Claude以外の場所には、トークンを渡さない', async () => {
  // Arrange
  standInForOthers(env.OWNER_GITHUB_ID)

  // Act
  const response = await openLogin('https://claude.ai/elsewhere')

  // Assert
  expect(response.status).toBe(403)
})

test('「やめる」を押すと、GitHubへ行かずにClaudeへ戻る', async () => {
  // Arrange
  standInForOthers(env.OWNER_GITHUB_ID)
  const screen = await openLogin()

  // Act
  const response = await answer(screen, 'no')

  // Assert
  expect(response.headers.get('location')).toMatch(`${CLAUDE_CALLBACK}?`)
  expect(response.headers.get('location')).toContain('error=access_denied')
})

test('ログインを始めたのとは別のブラウザで戻ってきても、つなげない', async () => {
  // Arrange
  standInForOthers(env.OWNER_GITHUB_ID)
  const toGitHub = new Response(null, await answer(await openLogin(), 'yes'))
  toGitHub.headers.delete('set-cookie')

  // Act
  const response = await comeBackFromGitHub(toGitHub)

  // Assert
  expect(response.status).toBe(400)
})
