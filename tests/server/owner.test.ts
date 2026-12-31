import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { isOwner, ownerCookie } from '../../src/server/owner'

const loggedInAt = new Date('2026-12-31T00:00:00.000Z')

test.each([
  ['9分後', true, '2026-12-31T00:09:00.000Z'],
  ['10分後', false, '2026-12-31T00:10:00.000Z'],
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
