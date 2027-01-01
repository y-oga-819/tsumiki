import { exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'

test('/health を開くと、ログインしていなくても、動いていることが分かる', async () => {
  // Arrange
  const request = new Request('https://tsumiki.example/health')

  // Act
  const response = await exports.default.fetch(request)

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toBe('tsumikiは動いています')
})

test('ないページを開くと、見つからないと答える', async () => {
  // Arrange
  const request = new Request('https://tsumiki.example/ない')

  // Act
  const response = await exports.default.fetch(request)

  // Assert
  expect(response.status).toBe(404)
})
