import { env, exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { type ImageId, newImageId } from '../../src/domain/image-id'
import { saveImage } from '../../src/server/images'
import { ownerCookie } from '../../src/server/owner'

const MADE_UP = new Uint8Array([1, 2, 3])

// 作り物の画像を1枚しまう
const saved = () => {
  // しまうときと、返すときの両方に使うので、名前を付けて持つ
  const imageId = newImageId()
  return saveImage(env.IMAGES, imageId, 'image/png', MADE_UP.buffer).then(() => imageId)
}

const open = (imageId: ImageId, cookie: string) =>
  exports.default.fetch(
    new Request(`https://tsumiki.example/images/${imageId}`, {
      redirect: 'manual',
      headers: { cookie },
    }),
  )

test('本人が開くと、しまった画像が、そのままの中身と種類で届く', async () => {
  // Arrange
  const imageId = await saved()

  // Act
  const response = await open(imageId, await ownerCookie(env, new Date()))

  // Assert
  expect(response.headers.get('content-type')).toBe('image/png')
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(MADE_UP)
})

test('1度読んだ画像は、本人のブラウザにだけ残り、もう1度は読みに行かない', async () => {
  // Arrange
  const imageId = await saved()

  // Act
  const response = await open(imageId, await ownerCookie(env, new Date()))

  // Assert
  expect(response.headers.get('cache-control')).toBe('private, max-age=31536000, immutable')
})

test('ログインしていない人が開くと、画像を返さずに、GitHubのログインへ送る', async () => {
  // Arrange
  const imageId = await saved()

  // Act
  const response = await open(imageId, '')

  // Assert
  expect(response.status).toBe(302)
  expect(response.headers.get('location')).toMatch('https://github.com/login/oauth/authorize?')
})

test('ない画像を開くと、ないと答える', async () => {
  // Act
  const response = await open(newImageId(), await ownerCookie(env, new Date()))

  // Assert
  expect(response.status).toBe(404)
})
