import { none, type Option, some } from '../option'
import { createUuid, isUuid } from './uuid'

declare const articleId: unique symbol

// 記事の識別子。中身は文字列だが、型の上だけの印を付けて、ただの文字列や、ほかのものの識別子と区別する
// この型にできるのは、このファイルの2つの関数だけにする
export type ArticleId = string & { readonly [articleId]: true }

export const newArticleId = (): ArticleId => createUuid() as ArticleId

// URLやツールから届いた文字が、識別子の形でなければ none。その記事があるかどうかまでは見ない
export const toArticleId = (text: string): Option<ArticleId> =>
  isUuid(text) ? some(text as ArticleId) : none
