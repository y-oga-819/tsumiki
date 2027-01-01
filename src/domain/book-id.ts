import { none, type Option, some } from '../option'
import { createUuid, isUuid } from './uuid'

declare const bookId: unique symbol

// 本の識別子。ほかのものの識別子と取り違えないように、型の上だけの印を付ける
// この型にできるのは、このファイルの2つの関数だけにする
export type BookId = string & { readonly [bookId]: true }

export const newBookId = (): BookId => createUuid() as BookId

// URLやツールから届いた文字が、識別子の形でなければ none。その本があるかどうかまでは見ない
export const toBookId = (text: string): Option<BookId> =>
  isUuid(text) ? some(text as BookId) : none
