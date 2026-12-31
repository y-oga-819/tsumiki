import { andThen } from '../option'
import type { Article, Read, Reading, Unread } from '../domain/article'
import { articleKey } from '../domain/article-key'

export type SavedArticle = Article & { id: number; addedAt: string }

export type ArticleCard = Omit<SavedArticle, 'guide' | 'reading'> & {
  state: Reading['state']
  rating: Read['rating']
}

// 列の名前を、Articleの項目と同じにして読む
const COLUMNS = `
  id, url, title, field, found_by AS foundBy, summary, guide, added_at AS addedAt,
  article_key AS articleKey,
  state, thoughts, uses, rating, read_on AS readOn, wants_reread AS wantsReread`

type Row = Omit<SavedArticle, 'reading'> & { articleKey: string } & (Unread | ReadRow)

// SQLiteには真偽の型がなく、0か1で入っている
type ReadRow = Omit<Read, 'wantsReread'> & { wantsReread: 0 | 1 }

const toReading = (row: Unread | ReadRow): Reading =>
  row.state === '読んだ'
    ? {
        state: row.state,
        thoughts: row.thoughts,
        uses: row.uses,
        rating: row.rating,
        readOn: row.readOn,
        wantsReread: row.wantsReread === 1,
      }
    : { state: row.state }

const toArticle = (row: Row): SavedArticle => ({
  id: row.id,
  url: row.url,
  title: row.title,
  field: row.field,
  foundBy: row.foundBy,
  summary: row.summary,
  guide: row.guide,
  addedAt: row.addedAt,
  reading: toReading(row),
})

export type Added =
  | { added: true; article: SavedArticle }
  | { added: false; because: '同じURL' | '同じ題名'; article: SavedArticle }

// 同じ記事がもうあれば、足さずに前の記事を返す
export const addToReadLater = async (
  db: D1Database,
  article: Omit<Article, 'reading'>,
  now: Date,
  allowSameTitle = false,
): Promise<Added> => {
  const key = articleKey(article.url)
  const before = await db
    .prepare(
      `SELECT ${COLUMNS} FROM articles
       WHERE article_key = ?1 OR (title = ?2 COLLATE NOCASE AND NOT ?3)
       ORDER BY article_key = ?1 DESC
       LIMIT 1`,
    )
    .bind(key, article.title, allowSameTitle ? 1 : 0)
    .first<Row>()
  if (before)
    return {
      added: false,
      because: before.articleKey === key ? '同じURL' : '同じ題名',
      article: toArticle(before),
    }

  const inserted = await db
    .prepare(
      `INSERT INTO articles (article_key, url, title, field, found_by, summary, guide, added_at, state)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'あとで読む')
       ON CONFLICT (article_key) DO NOTHING
       RETURNING ${COLUMNS}`,
    )
    .bind(
      key,
      article.url,
      article.title,
      article.field,
      article.foundBy,
      article.summary,
      article.guide,
      now.toISOString(),
    )
    .first<Row>()
  // 探してから足すまでの間に、ほかの作業が同じ記事を足していたら、探し直してそれを返す
  return inserted
    ? { added: true, article: toArticle(inserted) }
    : addToReadLater(db, article, now, allowSameTitle)
}

export type Conditions = {
  state?: Reading['state'] | undefined
  field?: Article['field'] | undefined
  foundBy?: Article['foundBy'] | undefined
}

// 一覧で読む分だけを返す。ガイドと感想は長いので、1本ずつ findArticle で読む
export const listArticles = async (db: D1Database, conditions: Conditions, limit: number) => {
  const found = await db
    .prepare(
      `SELECT id, title, url, field, found_by AS foundBy, summary, state, rating, added_at AS addedAt
       FROM articles
       WHERE (?1 IS NULL OR state = ?1)
         AND (?2 IS NULL OR field = ?2)
         AND (?3 IS NULL OR found_by = ?3)
       ORDER BY added_at DESC, id DESC
       LIMIT ?4`,
    )
    .bind(
      conditions.state ?? null,
      conditions.field ?? null,
      conditions.foundBy ?? null,
      // 続きがあるかを知るために、1本多く読む
      limit + 1,
    )
    .all<ArticleCard>()
  return { articles: found.results.slice(0, limit), hasMore: found.results.length > limit }
}

export const findArticle = (db: D1Database, id: number) =>
  db
    .prepare(`SELECT ${COLUMNS} FROM articles WHERE id = ?`)
    .bind(id)
    .first<Row>()
    .then(andThen(toArticle))
