import { AsyncOption, none, optionOf, some } from '../option'
import {
  type Article,
  type ArticleCount,
  type Day,
  type Finished,
  type Introduced,
  markOf,
  type NotIntroduced,
  type ReadingState,
  type ReadLater,
  type Skipped,
  type XPost,
} from '../domain/article'
import type { ArticleId } from '../domain/article-id'
import { changeText, type TextChange, type TextChangeRefusal } from '../domain/change-text'
import { normalizeUrl } from '../domain/normalize-url'
import { AsyncResult, fail, ok } from '../result'
import { appendThoughts } from './append-thoughts'

// 一覧で見せる記事。長いガイドと感想は入れない
export type ArticleListItem = Omit<Article, 'guide' | 'reading'> & {
  state: ReadingState['state']
  rating: Finished['rating']
  // ガイドは長いので、あるかどうかだけを入れる
  hasGuide: boolean
}

// 一覧で読む列。名前を、Articleの項目と同じにする
// まだない概要とガイドは、表には空の文字で入れ、読むときに null にする。null を知らない前の版に戻しても、画面が開く
const LIST_COLUMNS = `
  id, url, title, genre, found_by AS foundBy, NULLIF(summary, '') AS summary, added_at AS addedAt,
  x_posted_on AS xPostedOn, x_comment AS xComment, state, rating,
  guide <> '' AS hasGuide`

const COLUMNS = `
  id, url, title, genre, found_by AS foundBy, NULLIF(summary, '') AS summary,
  NULLIF(guide, '') AS guide, added_at AS addedAt,
  x_posted_on AS xPostedOn, x_comment AS xComment, normalized_url AS normalizedUrl,
  state, thoughts, uses, rating, read_on AS readOn, wants_reread AS wantsReread`

// articlesの表の1行。感想や評価の列に値があるのは、読んだ記事だけ
type ArticleRow = FinishedRow | UnfinishedRow

type UnfinishedRow = CommonColumns & (ReadLater | Skipped)

// SQLiteには真偽の型がないので、読み返したいかは0か1で入っている
type FinishedRow = CommonColumns & Omit<Finished, 'wantsReread'> & { wantsReread: 0 | 1 }

type CommonColumns = Omit<Article, 'reading' | keyof Introduced> &
  IntroductionColumns & { normalizedUrl: string }

// 概要とガイドがないのは、Xで紹介した記事だけ。表の CHECK でも止めている
type IntroductionColumns =
  | (Omit<Introduced, 'xPost'> & XPostColumns)
  | (Omit<NotIntroduced, 'xPost'> & {
      xPostedOn: XPost['postedOn']
      xComment: XPost['comment']
    })

// Xで紹介していない記事では、どちらも null
type XPostColumns = { xPostedOn: XPost['postedOn'] | null; xComment: XPost['comment'] }

const toXPost = (row: XPostColumns): XPost | null =>
  row.xPostedOn === null ? null : { postedOn: row.xPostedOn, comment: row.xComment }

const toIntroduction = (row: ArticleRow): Introduced | NotIntroduced =>
  row.guide === null
    ? {
        summary: null,
        guide: null,
        xPost: { postedOn: row.xPostedOn, comment: row.xComment },
      }
    : { summary: row.summary, guide: row.guide, xPost: toXPost(row) }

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

// 読んだ記事だけが持つ列。ほかの記事では null にする
const finishedColumns = (reading: ReadingState): (string | number | null)[] =>
  reading.state === '読んだ'
    ? [reading.thoughts, reading.uses, reading.rating, reading.readOn, reading.wantsReread ? 1 : 0]
    : [null, null, null, null, null]

const toArticle = (row: ArticleRow): Article => ({
  id: row.id,
  url: row.url,
  title: row.title,
  genre: row.genre,
  foundBy: row.foundBy,
  ...toIntroduction(row),
  addedAt: row.addedAt,
  reading: toReadingState(row),
})

// 一覧で読む1行
type ArticleListRow = Omit<ArticleListItem, 'xPost' | 'hasGuide'> &
  XPostColumns & { hasGuide: 0 | 1 }

const toListItem = (row: ArticleListRow): ArticleListItem => ({
  id: row.id,
  url: row.url,
  title: row.title,
  genre: row.genre,
  foundBy: row.foundBy,
  summary: row.summary,
  addedAt: row.addedAt,
  xPost: toXPost(row),
  state: row.state,
  rating: row.rating,
  hasGuide: row.hasGuide === 1,
})

export type AddResult =
  | { added: true; article: Article }
  | { added: false; because: '同じURL' | '同じ題名'; article: Article }

const findSameArticle = (
  db: D1Database,
  article: Article,
  allowSameTitle: boolean,
): AsyncOption<AddResult> =>
  AsyncOption.from(
    db
      .prepare(
        `SELECT ${COLUMNS} FROM articles
       WHERE normalized_url = ?1 OR (title = ?2 COLLATE NOCASE AND NOT ?3)
       ORDER BY normalized_url = ?1 DESC
       LIMIT 1`,
      )
      .bind(normalizeUrl(article.url), article.title, allowSameTitle ? 1 : 0)
      .first<ArticleRow>()
      .then(optionOf),
  ).map<AddResult>((row) => ({
    added: false,
    because: row.normalizedUrl === normalizeUrl(article.url) ? '同じURL' : '同じ題名',
    article: toArticle(row),
  }))

// 探してから足すまでの間に、ほかの作業が同じURLを足していたら none
const insertArticle = (db: D1Database, article: Article): AsyncOption<AddResult> =>
  AsyncOption.from(
    db
      .prepare(
        `INSERT INTO articles (id, normalized_url, url, title, genre, found_by, summary, guide, added_at,
         x_posted_on, x_comment, state, thoughts, uses, rating, read_on, wants_reread)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (normalized_url) DO NOTHING`,
      )
      .bind(
        article.id,
        normalizeUrl(article.url),
        article.url,
        article.title,
        article.genre,
        article.foundBy,
        article.summary ?? '',
        article.guide ?? '',
        article.addedAt,
        article.xPost?.postedOn ?? null,
        article.xPost?.comment ?? null,
        article.reading.state,
        ...finishedColumns(article.reading),
      )
      .run()
      .then((inserted) => (inserted.meta.changes === 0 ? none : some({ added: true, article }))),
  )

// 同じ記事を探し、なければ足す。足せなければ、もう1度探す
export const addArticle = (
  db: D1Database,
  article: Article,
  allowSameTitle = false,
): Promise<AddResult> =>
  findSameArticle(db, article, allowSameTitle)
    .orElse(() => insertArticle(db, article))
    .unwrapOrElse(() => addArticle(db, article, allowSameTitle))

export const ALL = 'すべて'

type OrAll<T> = T | typeof ALL

export type ArticleFilter = {
  state: OrAll<ReadingState['state']>
  genre: OrAll<NonNullable<Article['genre']>>
  foundBy: OrAll<Article['foundBy']>
  // trueなら、Xで紹介した記事だけにする
  onlyOnX: boolean
}

// 一覧で読む分だけを返す。全部は、1本ずつ findArticle で読む
export const listArticles = (
  db: D1Database,
  filter: ArticleFilter,
  limit: number,
  // 新しいほうから、何本を飛ばして読むか
  skip = 0,
): Promise<{ articles: ArticleListItem[]; hasMore: boolean }> =>
  db
    .prepare(
      `SELECT ${LIST_COLUMNS}
       FROM articles
       WHERE (?1 = '${ALL}' OR state = ?1)
         AND (?2 = '${ALL}' OR genre = ?2)
         AND (?3 = '${ALL}' OR found_by = ?3)
         AND (?4 = 0 OR x_posted_on IS NOT NULL)
       ORDER BY added_at DESC, id DESC
       LIMIT ?5 OFFSET ?6`,
    )
    .bind(
      filter.state,
      filter.genre,
      filter.foundBy,
      filter.onlyOnX ? 1 : 0,
      // 続きがあるかを知るために、1本多く読む
      limit + 1,
      skip,
    )
    .all<ArticleListRow>()
    .then((found) => ({
      articles: found.results.slice(0, limit).map(toListItem),
      hasMore: found.results.length > limit,
    }))

// 記事の一覧の頭に出す図のための、組ごとの本数
export const countArticles = (db: D1Database): Promise<ArticleCount[]> =>
  db
    .prepare(
      `SELECT found_by AS foundBy, state, rating, count(*) AS count,
         -- 印を決めるために、投稿した日があるかだけを見る。どの日でもよいので、1つを返す
         min(x_posted_on) AS xPostedOn, NULL AS xComment
       FROM articles
       GROUP BY found_by, state, rating, x_posted_on IS NULL`,
    )
    .all<Omit<ArticleCount, 'mark'> & Pick<Article, 'foundBy'> & XPostColumns>()
    .then((found) =>
      found.results.map((row) => ({
        mark: markOf({ foundBy: row.foundBy, state: row.state, xPost: toXPost(row) }),
        state: row.state,
        rating: row.rating,
        count: row.count,
      })),
    )

export const findArticle = (db: D1Database, id: ArticleId): AsyncOption<Article> =>
  AsyncOption.from(
    db
      .prepare(`SELECT ${COLUMNS} FROM articles WHERE id = ?`)
      .bind(id)
      .first<ArticleRow>()
      .then(optionOf),
  ).map(toArticle)

type ArticleWithGuide = Extract<Article, Introduced>

// ガイドの列だけを書く。読んでから書くまでの間に、ほかの作業がガイドを直していたら、書かずに止まる
const saveGuide = (
  db: D1Database,
  before: ArticleWithGuide,
  guide: string,
): AsyncResult<Article, '先に直されていた'> =>
  AsyncResult.from(
    db
      .prepare('UPDATE articles SET guide = ?3 WHERE id = ?1 AND guide = ?2')
      .bind(before.id, before.guide, guide)
      .run()
      .then((updated) =>
        updated.meta.changes === 0 ? fail('先に直されていた') : ok({ ...before, guide }),
      ),
  )

type GuideRefusal = '記事がない' | 'ガイドがまだない' | TextChangeRefusal

// 読んだ記事のガイドを直して書く
const changeGuide =
  (db: D1Database, change: TextChange) =>
  (found: ArticleWithGuide): AsyncResult<Article, GuideRefusal> =>
    changeText(found.guide, change)
      // 直した文章を書く
      .asyncAndThen((guide) =>
        saveGuide(db, found, guide)
          // ほかの作業が先に直していたら、もう1度読む所からやり直す
          // 外側につなぐと、直す所がないときまで、やり直してしまう
          .orElse(() => editGuide(db, found.id, change)),
      )

// 読む前のガイドを1か所だけ直す
export const editGuide = (
  db: D1Database,
  id: ArticleId,
  change: TextChange,
): AsyncResult<Article, GuideRefusal> =>
  findArticle(db, id)
    .okOr('記事がない')
    .andThen((found) => (found.guide === null ? fail('ガイドがまだない') : ok(found)))
    .asyncAndThen(changeGuide(db, change))

export type NewGuide = Pick<Article, 'genre'> & { summary: string; guide: string }

// ガイドがまだない記事に、ジャンル、概要、ガイドを書く。記事がないか、もうガイドがあれば none
export const writeGuide = (
  db: D1Database,
  id: ArticleId,
  written: NewGuide,
): AsyncOption<Article> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE articles SET genre = ?2, summary = ?3, guide = ?4
         WHERE id = ?1 AND guide = ''
         RETURNING ${COLUMNS}`,
      )
      .bind(id, written.genre, written.summary, written.guide)
      .first<ArticleRow>()
      .then(optionOf),
  ).map(toArticle)

export type NewThoughts = Pick<Finished, 'thoughts' | 'uses' | 'wantsReread'>

// 感想を書いて「読んだ」にする。前の感想があれば、消さずに下に足す。記事がなければ none
export const addThoughts = (
  db: D1Database,
  id: ArticleId,
  written: NewThoughts,
  today: Day,
): AsyncOption<Article> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE articles SET
           thoughts = ${appendThoughts('?2')},
           uses = ?3,
           wants_reread = max(coalesce(wants_reread, 0), ?4),
           read_on = CASE state WHEN '読んだ' THEN read_on ELSE ?5 END,
           state = '読んだ'
         WHERE id = ?1
         RETURNING ${COLUMNS}`,
      )
      .bind(id, written.thoughts, written.uses, written.wantsReread ? 1 : 0, today)
      .first<ArticleRow>()
      .then(optionOf),
  ).map(toArticle)

// まだ読んでいない記事を、見送るか、あとで読むに戻す。記事がないか、もう読んでいれば none
export const changeArticleState = (
  db: D1Database,
  id: ArticleId,
  state: (ReadLater | Skipped)['state'],
): AsyncOption<Article> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE articles SET state = ?2 WHERE id = ?1 AND state <> '読んだ' RETURNING ${COLUMNS}`,
      )
      .bind(id, state)
      .first<ArticleRow>()
      .then(optionOf),
  ).map(toArticle)

// 読んだ記事に評価を付ける。記事がないか、まだ読んでいなければ none
export const rateArticle = (
  db: D1Database,
  id: ArticleId,
  rating: NonNullable<Finished['rating']>,
): AsyncOption<Article> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE articles SET rating = ?2 WHERE id = ?1 AND state = '読んだ' RETURNING ${COLUMNS}`,
      )
      .bind(id, rating)
      .first<ArticleRow>()
      .then(optionOf),
  ).map(toArticle)
