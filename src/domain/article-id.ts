declare const articleId: unique symbol

// 記事の識別子。中身は文字列だが、型の上だけの印を付けて、ただの文字列や、ほかのものの識別子と区別する
// この型にできるのは、このファイルの2つの関数だけにする
export type ArticleId = string & { readonly [articleId]: true }

export const newArticleId = () => crypto.randomUUID() as ArticleId

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

// URLやツールから届いた文字が、識別子の形でなければ null。その記事があるかどうかまでは見ない
export const toArticleId = (text: string): ArticleId | null =>
  UUID.test(text) ? (text as ArticleId) : null
