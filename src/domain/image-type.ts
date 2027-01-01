import { none, type Option, optionOf } from '../option'

// しまえる画像の種類。SVGは、中にスクリプトを書けるので入れない
export type ImageType = 'image/png' | 'image/jpeg' | 'image/webp'

// どの画像も、決まった文字で始まる。WebPだけは、間に大きさを表す4文字が入る
const BEGINNINGS: readonly { type: ImageType; pattern: RegExp }[] = [
  { type: 'image/png', pattern: /^\x89PNG\r\n\x1a\n/ },
  { type: 'image/jpeg', pattern: /^\xff\xd8\xff/ },
  { type: 'image/webp', pattern: /^RIFF[^]{4}WEBP/ },
]

// 1バイトを1文字として読む
const beginningOf = (bytes: ArrayBuffer): string =>
  String.fromCharCode(...new Uint8Array(bytes, 0, 12))

// 送る人の言う種類は信じず、中身の始まりで見分ける。しまえる画像でなければ none
export const imageTypeOf = (bytes: ArrayBuffer): Option<ImageType> =>
  bytes.byteLength < 12
    ? none
    : optionOf(BEGINNINGS.find((each) => each.pattern.test(beginningOf(bytes)))).map(
        (each) => each.type,
      )
