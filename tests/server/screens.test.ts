import { env, exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { isOwner, ownerCookie } from '../../src/server/owner'
import { comeBackFromGitHub, openBrowser, standInForOthers } from './claude'

const DAY = 24 * 60 * 60 * 1000

test('ログインしていない人が画面を開くと、GitHubのログインへ送る', async () => {
  // Act
  const response = await openBrowser()('/')

  // Assert
  expect(response.headers.get('location')).toMatch('https://github.com/login/oauth/authorize?')
})

test('本人がGitHubでログインすると、開こうとしていた画面が開く', async () => {
  // Arrange
  standInForOthers(env.OWNER_GITHUB_ID)
  const browser = openBrowser()
  const back = await comeBackFromGitHub(browser, await browser('/?from=home'))

  // Act
  const response = await browser(back.headers.get('location') ?? '')

  // Assert
  expect(back.headers.get('location')).toBe('/?from=home')
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('ログインしています')
})

test('本人ではない人がGitHubでログインしても、画面は開かない', async () => {
  // Arrange
  standInForOthers('1')
  const browser = openBrowser()
  await comeBackFromGitHub(browser, await browser('/'))

  // Act
  const response = await browser('/')

  // Assert
  expect(response.status).toBe(302)
})

test('画面を開くと、そこから90日使えるように、ログインが延びる', async () => {
  // Arrange
  const loggedIn80DaysAgo = await ownerCookie(env, new Date(Date.now() - 80 * DAY))

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/', {
    headers: { cookie: loggedIn80DaysAgo },
  })

  // Assert
  const renewed = new Request('https://tsumiki.example/', {
    headers: { cookie: response.headers.get('set-cookie') ?? '' },
  })
  expect(await isOwner(renewed, env, new Date(Date.now() + 89 * DAY))).toBe(true)
})
