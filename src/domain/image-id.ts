import { none, type Option, some } from '../option'
import { createUuid, isUuid } from './uuid'

declare const imageId: unique symbol

// 画像の識別子。ほかのものの識別子と取り違えないように、型の上だけの印を付ける
// この型にできるのは、このファイルの2つの関数だけにする
export type ImageId = string & { readonly [imageId]: true }

export const newImageId = (): ImageId => createUuid() as ImageId

// URLや文章から届いた文字が、識別子の形でなければ none。その画像があるかどうかまでは見ない
export const toImageId = (text: string): Option<ImageId> =>
  isUuid(text) ? some(text as ImageId) : none
