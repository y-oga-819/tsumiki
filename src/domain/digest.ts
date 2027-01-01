import type { Article } from './article'
import { changeText, type TextChange, type TextChangeRefusal } from './change-text'
import type { DigestId } from './digest-id'
import { ok, type Result } from '../result'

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

// まとめの本文を1か所だけ直す。本文が変わったときだけ、直した日時を新しくする
export const changeBody = (
  digest: Digest,
  change: TextChange,
  now: Date,
): Result<Digest, TextChangeRefusal> => {
  const body = changeText(digest.body, change)
  // src/result.ts の result は待つ処理をつなぐもので、ここは計算だけなので、つながない
  if (!body.ok) return body
  if (body.value === digest.body) return ok(digest)
  return ok({ ...digest, body: body.value, updatedAt: now.toISOString() })
}
