import type { Article } from './article'
import type { DigestId } from './digest-id'
import { fail, ok, type Result } from '../result'

// 1つのテーマについて、Claudeが整理した文章
export type Digest = {
  // 足すときにtsumikiが決める。題名を直しても変わらない
  id: DigestId
  title: string
  genre: Article['genre']
  // 1、2文の概要。一覧で見せる
  summary: string
  // Markdownで書く
  body: string
  // 図を動かして読める、ClaudeのページのURL。文章だけのまとめは null
  claudePage: string | null
  createdAt: string
  // 最後に直した日時。直していなければ createdAt と同じ
  updatedAt: string
}

// 新しいまとめは、まだ1度も直していないので、作った日時と直した日時が同じになる
export const createDigest = (
  id: DigestId,
  now: Date,
  written: Omit<Digest, 'id' | 'createdAt' | 'updatedAt'>,
): Digest => ({
  id,
  ...written,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
})

// 本文の before を after に置き換える。書き足すときも、すぐ上の文章を before に入れる
export type BodyChange = { before: string; after: string }

// まとめの本文を1か所だけ直す。どこを直すのか1つに決まらなければ、直さずに理由を返す
export const changeBody = (
  digest: Digest,
  change: BodyChange,
  now: Date,
): Result<Digest, '直す所がない' | '直す所が2つ以上ある'> => {
  // before で切り分ける。2つに分かれたら、before は1か所だけにある
  const pieces = digest.body.split(change.before)
  if (pieces.length === 1) return fail('直す所がない')
  if (pieces.length > 2) return fail('直す所が2つ以上ある')
  // 書き足したあとに、同じ呼び出しがもう1度届いたとき。before はまだあるので、止めないと2回書き足す
  if (change.after.includes(change.before) && digest.body.includes(change.after)) return ok(digest)
  return ok({ ...digest, body: pieces.join(change.after), updatedAt: now.toISOString() })
}
