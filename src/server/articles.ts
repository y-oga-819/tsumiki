import { andThen } from '../option'
import type {
  Article,
  Finished,
  NewArticle,
  ReadingState,
  ReadLater,
  Skipped,
} from '../shelf/article'
import { articleKey } from '../shelf/article-key'

// 列の名前を、Articleの項目と同じにして読む
const COLUMNS = `
  id, url, title, field, found_by AS foundBy, summary, guide, added_at AS addedAt,
  article_key AS articleKey,
  state, thoughts, uses, rating, read_on AS readOn, wants_reread AS wantsReread`

// articlesの表の1行。感想や評価の列に値があるのは、読んだ記事だけ
type ArticleRow = FinishedRow | UnfinishedRow

type UnfinishedRow = CommonColumns & (ReadLater | Skipped)

// SQLiteには真偽の型がないので、読み返したいかは0か1で入っている
type FinishedRow = CommonColumns & Omit<Finished, 'wantsReread'> & { wantsReread: 0 | 1 }

type CommonColumns = Omit<Article, 'reading'> & { articleKey: string }

const toReadingState = (row: ArticleRow): ReadingState =>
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

const toArticle = (row: ArticleRow): Article => ({
  id: row.id,
  url: row.url,
  title: row.title,
  field: row.field,
  foundBy: row.foundBy,
  summary: row.summary,
  guide: row.guide,
  addedAt: row.addedAt,
  reading: toReadingState(row),
})

export type AddResult =
  | { added: true; article: Article }
  | { added: false; because: '同じURL' | '同じ題名'; article: Article }

const findSameArticle = (
  db: D1Database,
  article: NewArticle,
  allowSameTitle: boolean,
): Promise<AddResult | null> =>
  db
    .prepare(
      `SELECT ${COLUMNS} FROM articles
       WHERE article_key = ?1 OR (title = ?2 COLLATE NOCASE AND NOT ?3)
       ORDER BY article_key = ?1 DESC
       LIMIT 1`,
    )
    .bind(articleKey(article.url), article.title, allowSameTitle ? 1 : 0)
    .first<ArticleRow>()
    .then(
      andThen((row) => ({
        added: false,
        because: row.articleKey === articleKey(article.url) ? '同じURL' : '同じ題名',
        article: toArticle(row),
      })),
    )

// 探してから足すまでの間に、ほかの作業が同じURLを足していたら null
const insertArticle = (db: D1Database, article: NewArticle, now: Date): Promise<AddResult | null> =>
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
    .first<ArticleRow>()
    .then(andThen((row) => ({ added: true, article: toArticle(row) })))

// 同じ記事を探し、なければ足す。足せなければ、もう1度探す
export const addToReadLater = async (
  db: D1Database,
  article: NewArticle,
  now: Date,
  allowSameTitle = false,
): Promise<AddResult> =>
  (await findSameArticle(db, article, allowSameTitle)) ??
  (await insertArticle(db, article, now)) ??
  addToReadLater(db, article, now, allowSameTitle)
