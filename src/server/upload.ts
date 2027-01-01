import { type ImageId, toImageId } from '../domain/image-id'
import { type ImageType, imageTypeOf } from '../domain/image-type'
import { Result } from '../result'
import { saveImage } from './images'
import { isSigned, sign } from './signature'

type Env = Cloudflare.Env

const TEN_MINUTES = 10 * 60 * 1000

const LARGEST = 10 * 1024 * 1024

// 画像を送るURLに入っているもの。どの画像を、いつまで送れるか
type Permit = { id: ImageId; expiresAt: number; signature: string }

const statement = (permit: Pick<Permit, 'id' | 'expiresAt'>) => `${permit.id}:${permit.expiresAt}`

// 画像を1枚だけ、10分の間だけ送れるURL。知っている人なら誰でも送れるので、本人のClaudeにだけ渡す
export const uploadUrl = (env: Env, site: string, id: ImageId, now: Date) => {
  // 署名する文とURLの両方に入れるので、つながずに名前を付けて持つ
  const expiresAt = now.getTime() + TEN_MINUTES
  return sign(env, 'upload', statement({ id, expiresAt })).then(
    (signature) =>
      `${site}/uploads/${id}?${new URLSearchParams({ expires: String(expiresAt), signature })}`,
  )
}

// 受け取らない理由ごとに、返す答え
const REFUSALS = {
  notPut: { status: 405, text: '画像は、PUTで送ってください。' },
  notPermitted: { status: 403, text: 'このURLでは送れません。新しいURLを作ってください。' },
  tooLarge: { status: 413, text: '画像は、10MBまでです。' },
  notImage: { status: 415, text: '送れるのは、PNG、JPEG、WebPです。' },
} as const

type Refusal = keyof typeof REFUSALS

const onlyPut = (request: Request): Result<Request, Refusal> =>
  request.method === 'PUT' ? Result.ok(request) : Result.fail('notPut')

const readPermit = (request: Request): Result<Permit, Refusal> => {
  // どちらも2回以上使うので、つながずに名前を付けて持つ
  const url = new URL(request.url)
  const id = toImageId(url.pathname.split('/').at(-1) ?? '')
  return id === null
    ? Result.fail('notPermitted')
    : Result.ok({
        id,
        expiresAt: Number(url.searchParams.get('expires')),
        signature: url.searchParams.get('signature') ?? '',
      })
}

const notExpired =
  (now: Date) =>
  (permit: Permit): Result<Permit, Refusal> =>
    permit.expiresAt > now.getTime() ? Result.ok(permit) : Result.fail('notPermitted')

const signedBy =
  (env: Env) =>
  (permit: Permit): Promise<Result<Permit, Refusal>> =>
    isSigned(env, 'upload', statement(permit), permit.signature).then((valid) =>
      valid ? Result.ok(permit) : Result.fail('notPermitted'),
    )

const notTooLarge = (bytes: ArrayBuffer): Result<ArrayBuffer, Refusal> =>
  bytes.byteLength <= LARGEST ? Result.ok(bytes) : Result.fail('tooLarge')

type Image = { type: ImageType; bytes: ArrayBuffer }

const readImage = (bytes: ArrayBuffer): Result<Image, Refusal> => {
  // 調べるときと、返すときの両方に使うので、名前を付けて持つ
  const type = imageTypeOf(bytes)
  return type === null ? Result.fail('notImage') : Result.ok({ type, bytes })
}

const saveAs =
  (env: Env, id: ImageId) =>
  (image: Image): Promise<Result<ImageId, Refusal>> =>
    saveImage(env.IMAGES, id, image.type, image.bytes).then(() => Result.ok(id))

const receiveBody = (request: Request, env: Env) => (permit: Permit) =>
  Result.chain(request.arrayBuffer().then(notTooLarge))
    // 大きさと種類を確かめて、どちらも通ったらしまう
    .andThen(readImage)
    .andThen(saveAs(env, permit.id)).value

// Claudeが送ってきた画像をしまう。中身を読むのは、tsumikiが作ったURLだと分かってから
export const receiveUpload = (request: Request, env: Env) =>
  Result.chain(onlyPut(request))
    .andThen(readPermit)
    .andThen(notExpired(new Date()))
    .andThen(signedBy(env))
    .andThen(receiveBody(request, env))
    .value.then((done) =>
      done.ok
        ? new Response(`/images/${done.value}`, { status: 201 })
        : new Response(REFUSALS[done.reason].text, { status: REFUSALS[done.reason].status }),
    )
