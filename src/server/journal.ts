import type { JournalEntry } from '../domain/journal'
import { Option } from '../option'
import { ALL } from './articles'

// 一覧で見せる日記と週報。長い本文は入れない
export type JournalListItem = Omit<JournalEntry, 'body'>

// 列の名前を、JournalEntryの項目と同じにして読む
const LIST_COLUMNS = 'kind, day, title, headline, written_at AS writtenAt'

export type AddJournalResult = { added: boolean; entry: JournalEntry }

// 同じ日の日記か、同じ週の週報がもうあれば null
const insertEntry = (db: D1Database, entry: JournalEntry) =>
  db
    .prepare(
      `INSERT INTO journal (kind, day, title, headline, body, written_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (kind, day) DO NOTHING`,
    )
    .bind(entry.kind, entry.day, entry.title, entry.headline, entry.body, entry.writtenAt)
    .run()
    .then((inserted) => (inserted.meta.changes === 0 ? null : { added: true, entry }))

export const findJournalEntry = (
  db: D1Database,
  kind: JournalEntry['kind'],
  day: JournalEntry['day'],
): Promise<JournalEntry | null> =>
  db
    .prepare(`SELECT ${LIST_COLUMNS}, body FROM journal WHERE kind = ? AND day = ?`)
    .bind(kind, day)
    .first<JournalEntry>()

const findSameEntry = (db: D1Database, entry: JournalEntry) =>
  Option.chain(findJournalEntry(db, entry.kind, entry.day)).andThen((before) => ({
    added: false,
    entry: before,
  })).value

// 日記か週報を足す。もうあれば、書き換えずに前の1本を返す。その間に前の1本が消えていたら、もう1度足す
export const addJournalEntry = (db: D1Database, entry: JournalEntry): Promise<AddJournalResult> =>
  Option.chain(insertEntry(db, entry))
    .orElse(() => findSameEntry(db, entry))
    .orElse(() => addJournalEntry(db, entry)).value

// 新しい順に読む。同じ日曜日の日記と週報は、週報を先に出す
export const listJournal = (
  db: D1Database,
  kind: JournalEntry['kind'] | typeof ALL,
  limit: number,
): Promise<{ entries: JournalListItem[]; hasMore: boolean }> =>
  db
    .prepare(
      `SELECT ${LIST_COLUMNS} FROM journal
       WHERE ?1 = '${ALL}' OR kind = ?1
       ORDER BY day DESC, kind = '週報' DESC
       LIMIT ?2`,
    )
    // 続きがあるかを知るために、1本多く読む
    .bind(kind, limit + 1)
    .all<JournalListItem>()
    .then((found) => ({
      entries: found.results.slice(0, limit),
      hasMore: found.results.length > limit,
    }))
