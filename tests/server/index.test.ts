import { expect, test } from 'vitest'
import server from '../../src/server/index'

test('最初のページを開くと、動いていることが分かる', async () => {
  // Arrange
  const request = new Request<unknown, IncomingRequestCfProperties>('https://tsumiki.example/')

  // Act
  const response = await server.fetch(request)

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toBe('tsumikiは動いています')
})

test('ないページを開くと、見つからないと答える', async () => {
  // Arrange
  const request = new Request<unknown, IncomingRequestCfProperties>('https://tsumiki.example/ない')

  // Act
  const response = await server.fetch(request)

  // Assert
  expect(response.status).toBe(404)
})
