import { type ImageId, toImageId } from '../domain/image-id'
import { type ImageType, imageTypeOf } from '../domain/image-type'
import { AsyncResult, fail, ok, type Result } from '../result'
import { saveImage } from './images'
import { isSigned, sign } from './signature'

type Env = Cloudflare.Env

const TEN_MINUTES = 10 * 60 * 1000

const LARGEST = 10 * 1024 * 1024

// 画像を送るURLに入っているもの。どの画像を、いつまで送れるか
type Permit = { id: ImageId; expiresAt: number; signature: string }

const statement = (permit: Pick<Permit, 'id' | 'expiresAt'>) => `${permit.id}:${permit.expiresAt}`

// 画像を1枚だけ、10分の間だけ送れるURL。知っている人なら誰でも送れるので、本人のClaudeにだけ渡す
export const uploadUrl = (env: Env, site: string, id: ImageId, now: Date): Promise<string> => {
  // 署名する文とURLの両方に入れるので、つながずに名前を付けて持つ
  const expiresAt = now.getTime() + TEN_MINUTES
  return sign(env, 'upload', statement({ id, expiresAt })).then(
    (signature) =>
      `${site}/uploads/${id}?${new URLSearchParams({ expires: String(expiresAt), signature })}`,
  )
}

const onlyPut = (request: Request): Result<Request, 'notPut'> =>
  request.method === 'PUT' ? ok(request) : fail('notPut')

const readPermit = (request: Request): Result<Permit, 'notPermitted'> => {
  // どちらも2回以上使うので、つながずに名前を付けて持つ
  const url = new URL(request.url)
  const id = toImageId(url.pathname.split('/').at(-1) ?? '')
  return id === null
    ? fail('notPermitted')
    : ok({
        id,
        expiresAt: Number(url.searchParams.get('expires')),
        signature: url.searchParams.get('signature') ?? '',
      })
}

const notExpired =
  (now: Date) =>
  (permit: Permit): Result<Permit, 'notPermitted'> =>
    permit.expiresAt > now.getTime() ? ok(permit) : fail('notPermitted')

const signedBy =
  (env: Env) =>
  (permit: Permit): AsyncResult<Permit, 'notPermitted'> =>
    AsyncResult.from(
      isSigned(env, 'upload', statement(permit), permit.signature).then((valid) =>
        valid ? ok(permit) : fail('notPermitted'),
      ),
    )

const notTooLarge = (bytes: ArrayBuffer): Result<ArrayBuffer, 'tooLarge'> =>
  bytes.byteLength <= LARGEST ? ok(bytes) : fail('tooLarge')

type Image = { type: ImageType; bytes: ArrayBuffer }

const readImage = (bytes: ArrayBuffer): Result<Image, 'notImage'> => {
  // 調べるときと、返すときの両方に使うので、名前を付けて持つ
  const type = imageTypeOf(bytes)
  return type === null ? fail('notImage') : ok({ type, bytes })
}

const saveAs =
  (env: Env, id: ImageId) =>
  (image: Image): AsyncResult<ImageId, never> =>
    AsyncResult.from(saveImage(env.IMAGES, id, image.type, image.bytes).then(() => ok(id)))

const receiveBody = (request: Request, env: Env) => (permit: Permit) =>
  AsyncResult.from(request.arrayBuffer().then(notTooLarge))
    // 大きさと種類を確かめて、どちらも通ったらしまう
    .andThen(readImage)
    .asyncAndThen(saveAs(env, permit.id))

const refuse = (status: number, text: string) => new Response(text, { status })

// Claudeが送ってきた画像をしまう。中身を読むのは、tsumikiが作ったURLだと分かってから
export const receiveUpload = (request: Request, env: Env): Promise<Response> =>
  onlyPut(request)
    .andThen(readPermit)
    .andThen(notExpired(new Date()))
    .asyncAndThen(signedBy(env))
    .asyncAndThen(receiveBody(request, env))
    .match({
      ok: (id) => new Response(`/images/${id}`, { status: 201 }),
      notPut: () => refuse(405, '画像は、PUTで送ってください。'),
      notPermitted: () => refuse(403, 'このURLでは送れません。新しいURLを作ってください。'),
      tooLarge: () => refuse(413, '画像は、10MBまでです。'),
      notImage: () => refuse(415, '送れるのは、PNG、JPEG、WebPです。'),
    })
