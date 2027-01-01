import { createUuid, isUuid } from './uuid'

declare const imageId: unique symbol

// 画像の識別子。ほかのものの識別子と取り違えないように、型の上だけの印を付ける
// この型にできるのは、このファイルの2つの関数だけにする
export type ImageId = string & { readonly [imageId]: true }

export const newImageId = () => createUuid() as ImageId

// URLや文章から届いた文字が、識別子の形でなければ null。その画像があるかどうかまでは見ない
export const toImageId = (text: string): ImageId | null => (isUuid(text) ? (text as ImageId) : null)
