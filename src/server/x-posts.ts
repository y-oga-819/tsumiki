import type { Article, NotIntroduced, ReadingState } from '../domain/article'
import { normalizeUrl } from '../domain/normalize-url'

// Xから移す記事。概要とガイドは、まだない
type FromX = Extract<Article, NotIntroduced>

// もう入っていた記事。本人に見せて、どうするかを決めるために返す
type KnownArticle = Pick<Article, 'id' | 'title'> & { state: ReadingState['state'] }

// URLは違うが、題名が同じ記事がもうあるもの
type SameTitle = { url: string; known: KnownArticle & { url: string } }

export type XPostImport = {
  // 新しく入れた本数
  added: number
  // もう入っていて、Xの投稿だけを付けた記事
  marked: KnownArticle[]
  // もうXの投稿が付いていて、何も変えなかった本数
  unchanged: number
  // 題名が同じ記事があるので、入れなかったもの
  sameTitle: SameTitle[]
}

// まとめて1つの文字にして渡す。1本ずつ書くと、1回の呼び出しで使えるデータベースの回数を超える
const inJson = (articles: readonly FromX[]): string =>
  JSON.stringify(
    articles.map((article) => ({
      id: article.id,
      normalizedUrl: normalizeUrl(article.url),
      url: article.url,
      title: article.title,
      foundBy: article.foundBy,
      addedAt: article.addedAt,
      postedOn: article.xPost.postedOn,
      comment: article.xPost.comment,
    })),
  )

const findSameTitles = (db: D1Database, articles: readonly FromX[]): Promise<SameTitle[]> =>
  db
    .prepare(
      `SELECT asked.value ->> 'url' AS askedUrl, articles.id, title, url, state
       FROM json_each(?) AS asked
       JOIN articles ON title = asked.value ->> 'title' COLLATE NOCASE
         AND normalized_url <> asked.value ->> 'normalizedUrl'`,
    )
    .bind(inJson(articles))
    .all<KnownArticle & { askedUrl: string; url: string }>()
    .then((found) =>
      found.results.map((row) => ({
        url: row.askedUrl,
        known: { id: row.id, title: row.title, url: row.url, state: row.state },
      })),
    )

// 新しく入れたか、Xの投稿を付けた記事を返す。もう投稿が付いていた記事は、変えないので返らない
// 概要とガイドは、まだないので空にする
const upsert = (db: D1Database, articles: readonly FromX[]): Promise<KnownArticle[]> =>
  db
    .prepare(
      `INSERT INTO articles
         (id, normalized_url, url, title, found_by, summary, guide, added_at, x_posted_on, x_comment, state)
       SELECT value ->> 'id', value ->> 'normalizedUrl', value ->> 'url', value ->> 'title',
         value ->> 'foundBy', '', '', value ->> 'addedAt', value ->> 'postedOn', value ->> 'comment', 'あとで読む'
       FROM json_each(?) WHERE true
       ON CONFLICT (normalized_url) DO UPDATE SET
         x_posted_on = excluded.x_posted_on, x_comment = excluded.x_comment
         WHERE x_posted_on IS NULL
       RETURNING id, title, state`,
    )
    .bind(inJson(articles))
    .all<KnownArticle>()
    .then((written) => written.results)

const importRest = (
  db: D1Database,
  articles: readonly FromX[],
  sameTitle: SameTitle[],
): Promise<XPostImport> =>
  upsert(db, articles).then((written) => {
    // 渡した識別子のまま返ってきたら、新しく入れた記事。本数とどちらにも使うので、名前を付けて持つ
    const marked = written.filter((row) => !articles.some((article) => article.id === row.id))
    return {
      added: written.length - marked.length,
      marked,
      unchanged: articles.length - written.length,
      sameTitle,
    }
  })

// Xで紹介した記事を、まとめて入れる。同じURLの記事がもうあれば、足さずに、Xの投稿だけを付ける
// その記事の登録日、状態、感想は変えない
export const importXPosts = (
  db: D1Database,
  articles: readonly FromX[],
  allowSameTitle: boolean,
): Promise<XPostImport> =>
  (allowSameTitle ? Promise.resolve([]) : findSameTitles(db, articles)).then((sameTitle) =>
    importRest(
      db,
      articles.filter((article) => !sameTitle.some((same) => same.url === article.url)),
      sameTitle,
    ),
  )
