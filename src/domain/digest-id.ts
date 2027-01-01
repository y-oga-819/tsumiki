import { createUuid, isUuid } from './uuid'

declare const digestId: unique symbol

// まとめの識別子。記事の識別子と取り違えないように、型の上だけの印を付ける
// この型にできるのは、このファイルの2つの関数だけにする
export type DigestId = string & { readonly [digestId]: true }

export const newDigestId = () => createUuid() as DigestId

// URLやツールから届いた文字が、識別子の形でなければ null。そのまとめがあるかどうかまでは見ない
export const toDigestId = (text: string): DigestId | null =>
  isUuid(text) ? (text as DigestId) : null
