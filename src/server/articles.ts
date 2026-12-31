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

type NewArticle = Omit<Article, 'reading'>

const findSame = (
  db: D1Database,
  article: NewArticle,
  allowSameTitle: boolean,
): Promise<Added | null> =>
  db
    .prepare(
      `SELECT ${COLUMNS} FROM articles
       WHERE article_key = ?1 OR (title = ?2 COLLATE NOCASE AND NOT ?3)
       ORDER BY article_key = ?1 DESC
       LIMIT 1`,
    )
    .bind(articleKey(article.url), article.title, allowSameTitle ? 1 : 0)
    .first<Row>()
    .then(
      andThen((row) => ({
        added: false,
        because: row.articleKey === articleKey(article.url) ? '同じURL' : '同じ題名',
        article: toArticle(row),
      })),
    )

// 探してから足すまでの間に、ほかの作業が同じURLを足していたら null
const insert = (db: D1Database, article: NewArticle, now: Date): Promise<Added | null> =>
  db
    .prepare(
      `INSERT INTO articles (article_key, url, title, field, found_by, summary, guide, added_at, state)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'あとで読む')
       ON CONFLICT (article_key) DO NOTHING
       RETURNING ${COLUMNS}`,
    )
    .bind(
      articleKey(article.url),
      article.url,
      article.title,
      article.field,
      article.foundBy,
      article.summary,
      article.guide,
      now.toISOString(),
    )
    .first<Row>()
    .then(andThen((row) => ({ added: true, article: toArticle(row) })))

// 同じ記事を探し、なければ足す。足せなければ、もう1度探す
export const addToReadLater = async (
  db: D1Database,
  article: NewArticle,
  now: Date,
  allowSameTitle = false,
): Promise<Added> =>
  (await findSame(db, article, allowSameTitle)) ??
  (await insert(db, article, now)) ??
  addToReadLater(db, article, now, allowSameTitle)

export const ALL = 'すべて'

type OrAll<T> = T | typeof ALL

export type Conditions = {
  state: OrAll<Reading['state']>
  field: OrAll<NonNullable<Article['field']>>
  foundBy: OrAll<Article['foundBy']>
}

// 一覧で読む分だけを返す。ガイドと感想は長いので、1本ずつ findArticle で読む
export const listArticles = (db: D1Database, conditions: Conditions, limit: number) =>
  db
    .prepare(
      `SELECT id, title, url, field, found_by AS foundBy, summary, state, rating, added_at AS addedAt
       FROM articles
       WHERE (?1 = '${ALL}' OR state = ?1)
         AND (?2 = '${ALL}' OR field = ?2)
         AND (?3 = '${ALL}' OR found_by = ?3)
       ORDER BY added_at DESC, id DESC
       LIMIT ?4`,
    )
    .bind(
      conditions.state,
      conditions.field,
      conditions.foundBy,
      // 続きがあるかを知るために、1本多く読む
      limit + 1,
    )
    .all<ArticleCard>()
    .then((found) => ({
      articles: found.results.slice(0, limit),
      hasMore: found.results.length > limit,
    }))

export const findArticle = (db: D1Database, id: number) =>
  db
    .prepare(`SELECT ${COLUMNS} FROM articles WHERE id = ?`)
    .bind(id)
    .first<Row>()
    .then(andThen(toArticle))
