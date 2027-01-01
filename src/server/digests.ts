import type { TextChange, TextChangeRefusal } from '../domain/change-text'
import { changeBody, type Digest } from '../domain/digest'
import type { DigestId } from '../domain/digest-id'
import { AsyncOption, none, optionOf, some } from '../option'
import { AsyncResult, fail, ok } from '../result'

// 一覧で見せるまとめ。長い本文は入れない
export type DigestListItem = Omit<Digest, 'body'>

// 列の名前を、Digestの項目と同じにして読む
const LIST_COLUMNS =
  'id, title, genre, summary, claude_page AS claudePage, created_at AS createdAt, updated_at AS updatedAt'

export type AddDigestResult = { added: boolean; digest: Digest }

// 題名かClaudeのページが同じまとめがもうあれば none
const insertDigest = (db: D1Database, digest: Digest): AsyncOption<AddDigestResult> =>
  AsyncOption.from(
    db
      .prepare(
        `INSERT INTO digests (id, title, genre, summary, body, claude_page, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
      )
      .bind(
        digest.id,
        digest.title,
        digest.genre,
        digest.summary,
        digest.body,
        digest.claudePage,
        digest.createdAt,
        digest.updatedAt,
      )
      .run()
      .then((inserted) => (inserted.meta.changes === 0 ? none : some({ added: true, digest }))),
  )

const findSameDigest = (db: D1Database, digest: Digest): AsyncOption<AddDigestResult> =>
  AsyncOption.from(
    db
      .prepare(
        `SELECT ${LIST_COLUMNS}, body FROM digests
         WHERE title = ?1 OR claude_page = ?2
         ORDER BY claude_page IS ?2 DESC
         LIMIT 1`,
      )
      .bind(digest.title, digest.claudePage)
      .first<Digest>()
      .then(optionOf),
  ).map((before) => ({ added: false, digest: before }))

// まとめを足す。もうあれば、書き換えずに前の1本を返す。その間に前の1本が消えていたら、もう1度足す
export const addDigest = (db: D1Database, digest: Digest): Promise<AddDigestResult> =>
  insertDigest(db, digest)
    .orElse(() => findSameDigest(db, digest))
    .unwrapOrElse(() => addDigest(db, digest))

export const findDigest = (db: D1Database, id: DigestId): AsyncOption<Digest> =>
  AsyncOption.from(
    db
      .prepare(`SELECT ${LIST_COLUMNS}, body FROM digests WHERE id = ?`)
      .bind(id)
      .first<Digest>()
      .then(optionOf),
  )

// 最後に直したのが新しい順に読む
export const listDigests = (
  db: D1Database,
  limit: number,
): Promise<{ digests: DigestListItem[]; hasMore: boolean }> =>
  db
    .prepare(`SELECT ${LIST_COLUMNS} FROM digests ORDER BY updated_at DESC, id DESC LIMIT ?`)
    // 続きがあるかを知るために、1本多く読む
    .bind(limit + 1)
    .all<DigestListItem>()
    .then((found) => ({
      digests: found.results.slice(0, limit),
      hasMore: found.results.length > limit,
    }))

// 本文を書く。読んでから書くまでの間に、ほかの作業が本文を直していたら、書かずに止まる
const saveBody = (
  db: D1Database,
  before: Digest,
  changed: Digest,
): AsyncResult<Digest, '先に直されていた'> =>
  AsyncResult.from(
    db
      .prepare('UPDATE digests SET body = ?3, updated_at = ?4 WHERE id = ?1 AND body = ?2')
      .bind(changed.id, before.body, changed.body, changed.updatedAt)
      .run()
      .then((updated) => (updated.meta.changes === 0 ? fail('先に直されていた') : ok(changed))),
  )

type EditRefusal = 'まとめがない' | TextChangeRefusal

// 読んだまとめの本文を直して書く
const changeAndSave =
  (db: D1Database, change: TextChange, now: Date) =>
  (found: Digest): AsyncResult<Digest, EditRefusal> =>
    changeBody(found, change, now)
      // 直した本文を書く
      .asyncAndThen((changed) =>
        saveBody(db, found, changed)
          // ほかの作業が先に直していたら、もう1度読む所からやり直す
          // 外側につなぐと、直す所がないときまで、やり直してしまう
          .orElse(() => editDigest(db, found.id, change, now)),
      )

// まとめの本文を1か所だけ直す
export const editDigest = (
  db: D1Database,
  id: DigestId,
  change: TextChange,
  now: Date,
): AsyncResult<Digest, EditRefusal> =>
  findDigest(db, id)
    .okOr('まとめがない')
    .asyncAndThen(changeAndSave(db, change, now))
