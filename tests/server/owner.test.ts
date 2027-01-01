import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { isOwner, ownerCookie } from '../../src/server/owner'

const loggedInAt = new Date('2026-12-31T00:00:00.000Z')

test.each([
  ['89日後', true, '2027-03-30T00:00:00.000Z'],
  ['90日後', false, '2027-03-31T00:00:00.000Z'],
])('ログインして%sに、本人とみなすかは %s', async (_, expected, now) => {
  // Arrange
  const request = new Request('https://tsumiki.example/', {
    headers: { cookie: await ownerCookie(env, loggedInAt) },
  })

  // Act
  const result = await isOwner(request, env, new Date(now))

  // Assert
  expect(result).toBe(expected)
})

test.each([
  ['セッションがない', ''],
  ['署名がない', '__Host-owner=1798675260000.'],
  ['期限が数字ではない', `__Host-owner=abc.${'0'.repeat(64)}`],
  ['署名が合わない', `__Host-owner=1798675260000.${'0'.repeat(64)}`],
])('%sときは、本人とみなさない', async (_, cookie) => {
  // Arrange
  const request = new Request('https://tsumiki.example/', { headers: { cookie } })

  // Act
  const result = await isOwner(request, env, loggedInAt)

  // Assert
  expect(result).toBe(false)
})

test('署名は本物でも、期限を書き換えたセッションでは、本人とみなさない', async () => {
  // Arrange
  const cookie = await ownerCookie(env, loggedInAt)
  const request = new Request('https://tsumiki.example/', {
    headers: { cookie: cookie.replace(/owner=\d+/, 'owner=9999999999999') },
  })

  // Act
  const result = await isOwner(request, env, loggedInAt)

  // Assert
  expect(result).toBe(false)
})
