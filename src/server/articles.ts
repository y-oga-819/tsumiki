import type { Article, Read, Reading } from '../shelf/article'
import { articleKey } from '../shelf/article-key'

export type ShelvedArticle = Article & { id: number; addedAt: string }

// articlesの表の1行。列は migrations/ と同じ
type Row = {
  id: number
  url: string
  title: string
  field: Article['field']
  found_by: Article['foundBy']
  summary: string
  guide: string
  added_at: string
} & (
  | { state: 'あとで読む' | '見送り' }
  | {
      state: '読んだ'
      thoughts: string
      uses: string
      rating: Read['rating']
      read_on: Read['readOn']
      wants_reread: 0 | 1
    }
)

const toReading = (row: Row): Reading =>
  row.state === '読んだ'
    ? {
        state: row.state,
        thoughts: row.thoughts,
        uses: row.uses,
        rating: row.rating,
        readOn: row.read_on,
        wantsReread: row.wants_reread === 1,
      }
    : { state: row.state }

const toArticle = (row: Row): ShelvedArticle => ({
  id: row.id,
  url: row.url,
  title: row.title,
  field: row.field,
  foundBy: row.found_by,
  summary: row.summary,
  guide: row.guide,
  addedAt: row.added_at,
  reading: toReading(row),
})

// 同じ記事がもうあれば、足さずに前の記事を返す
export const addToReadLater = async (
  db: D1Database,
  article: Omit<Article, 'reading'>,
  now: Date,
): Promise<{ added: boolean; article: ShelvedArticle }> => {
  const key = articleKey(article.url)
  const inserted = await db
    .prepare(
      `INSERT INTO articles (article_key, url, title, field, found_by, summary, guide, added_at, state)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'あとで読む')
       ON CONFLICT (article_key) DO NOTHING`,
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
    .run()

  const row = await db
    .prepare('SELECT * FROM articles WHERE article_key = ?')
    .bind(key)
    .first<Row>()
  if (!row) throw new Error('足したはずの記事が見つかりません')
  return { added: inserted.meta.changes === 1, article: toArticle(row) }
}
