import { env, exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { none, some } from '../../src/option'
import { newImageId } from '../../src/domain/image-id'
import { findImage } from '../../src/server/images'
import { uploadUrl } from '../../src/server/upload'
import { callFromClaude, connectAsOwner } from './claude'

const SITE = 'https://tsumiki.example'

const PNG = Uint8Array.from([...'\x89PNG\r\n\x1a\n作り物の画像'], (letter) => letter.charCodeAt(0))

const send = (url: string, body: BodyInit = PNG, method = 'PUT') =>
  exports.default.fetch(new Request(url, { method, body }))

test('Claudeが作ったURLに画像を送ると、中身が変わらずにしまわれる', async () => {
  // Arrange
  const imageId = newImageId()
  const url = await uploadUrl(env, SITE, imageId, new Date())

  // Act
  const response = await send(url)

  // Assert
  expect(response.status).toBe(201)
  expect(await response.text()).toBe(`/images/${imageId}`)
  const found = await findImage(env.IMAGES, imageId).asyncAndThen((image) =>
    new Response(image.bytes).bytes().then((bytes) => some({ type: image.type, bytes })),
  )
  expect(found).toEqual(some({ type: 'image/png', bytes: PNG }))
})

test('Claudeがツールを呼ぶと、頼んだ枚数の分だけ、送れるURLができる', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const text = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'prepare_image_uploads',
    arguments: { count: 2 },
  }).then((response) => response.text())

  // Assert
  const urls = text.match(/https:\/\/tsumiki\.example\/uploads\/[\w\-?=&]+/g) ?? []
  expect(new Set(urls).size).toBe(2)
  expect((await send(urls[0] ?? '')).status).toBe(201)
})

// 正しいURLを作ってから、1か所だけ変える
const changed = (change: (url: string) => string, now = new Date()) =>
  uploadUrl(env, SITE, newImageId(), now).then(change)

test.each([
  ['10分が過ぎたURL', changed((url) => url, new Date(Date.now() - 11 * 60 * 1000)), 403],
  [
    '期限を延ばしたURL',
    changed((url) => url.replace(/expires=\d+/, `expires=${Date.now() + 60 * 60 * 1000}`)),
    403,
  ],
  [
    'ほかの画像の識別子に変えたURL',
    changed((url) => url.replace(/uploads\/[\w-]+/, `uploads/${newImageId()}`)),
    403,
  ],
  ['署名のないURL', changed((url) => url.replace(/&signature=\w+/, '')), 403],
])('%sには、送れない', async (_, made, status) => {
  // Arrange
  const url = await made

  // Act
  const response = await send(url)

  // Assert
  expect(response.status).toBe(status)
})

test.each([
  ['画像ではないもの', '<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'PUT', 415],
  ['10MBを超えるもの', new Uint8Array(10 * 1024 * 1024 + 1), 'PUT', 413],
  ['PUT以外で送ったもの', PNG, 'POST', 405],
])('%sは、しまわずに断る', async (_, body, method, status) => {
  // Arrange
  const imageId = newImageId()
  const url = await uploadUrl(env, SITE, imageId, new Date())

  // Act
  const response = await send(url, body, method)

  // Assert
  expect(response.status).toBe(status)
  expect(await findImage(env.IMAGES, imageId)).toEqual(none)
})
