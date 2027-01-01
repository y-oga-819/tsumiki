import { type ImageId, toImageId } from '../domain/image-id'
import { imageTypeOf } from '../domain/image-type'
import { fail, ok, result, type Result } from '../result'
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

const readPermit = (request: Request): Result<Permit, Refusal> => {
  // 何度も使うので、つながずに名前を付けて持つ
  const url = new URL(request.url)
  const id = toImageId(url.pathname.split('/').at(-1) ?? '')
  if (request.method !== 'PUT') return fail('notPut')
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
  (permit: Permit): Result<Permit, Refusal> =>
    permit.expiresAt > now.getTime() ? ok(permit) : fail('notPermitted')

const signedBy =
  (env: Env) =>
  (permit: Permit): Promise<Result<Permit, Refusal>> =>
    isSigned(env, 'upload', statement(permit), permit.signature).then((valid) =>
      valid ? ok(permit) : fail('notPermitted'),
    )

const save =
  (request: Request, env: Env) =>
  (permit: Permit): Promise<Result<ImageId, Refusal>> =>
    request.arrayBuffer().then((bytes) => {
      // 断る理由が2つあり、あとで種類も使うので、つながずに if で返す
      const type = imageTypeOf(bytes)
      if (bytes.byteLength > LARGEST) return fail('tooLarge')
      return type === null
        ? fail('notImage')
        : saveImage(env.IMAGES, permit.id, type, bytes).then(() => ok(permit.id))
    })

// Claudeが送ってきた画像をしまう。中身を読むのは、tsumikiが作ったURLだと分かってから
export const receiveUpload = (request: Request, env: Env) =>
  result(readPermit(request))
    .andThen(notExpired(new Date()))
    .andThen(signedBy(env))
    .andThen(save(request, env))
    .value.then((done) =>
      done.ok
        ? new Response(`/images/${done.value}`, { status: 201 })
        : new Response(REFUSALS[done.reason].text, { status: REFUSALS[done.reason].status }),
    )
