import { expect, test } from 'vitest'
import server from '../../src/server/index'

const get = (path: string) => server.fetch(new Request(`https://tsumiki.example${path}`))

test('最初のページを開くと、動いていることが分かる', async () => {
  const response = await get('/')

  expect(response.status).toBe(200)
  expect(await response.text()).toBe('tsumikiは動いています')
})

test('ないページを開くと、見つからないと答える', async () => {
  expect((await get('/ない')).status).toBe(404)
})
