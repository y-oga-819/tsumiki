import type { ArticleId } from './article-id'
import { startOfDayInJapan } from './day'

export const GENRES = ['仕事', '開発', 'ゲーム', '家族', '学習'] as const
export const STATES = ['あとで読む', '読んだ', '見送り'] as const
export const RATINGS = ['人に勧めたい', '読んでよかった', '合わなかった'] as const
export const FINDERS = ['自分', 'Claude'] as const
// 記事を見分ける印。見つけた人か、Xで紹介済みか
export const MARKS = [...FINDERS, 'Xで紹介済み'] as const

// 時刻のない日付。例: 2026-12-31
export type Day = `${number}-${number}-${number}`

// tsumikiに入っている記事
export type Article = Common & (Introduced | NotIntroduced)

type Common = {
  // 足すときにtsumikiが決める。URLや題名を直しても変わらない
  id: ArticleId
  url: string
  title: string
  genre: (typeof GENRES)[number] | null
  foundBy: (typeof FINDERS)[number]
  addedAt: string
  reading: ReadingState
}

// 概要とガイドがそろっている記事
export type Introduced = {
  // Claudeが書く。1、2行の概要
  summary: string
  // Claudeが書く。著者が伝えたいこと、論点、用語
  guide: string
  // 本人がXで紹介したときの投稿。紹介していなければ null
  xPost: XPost | null
}

// Xから移しただけで、まだ下調べをしていない記事。概要とガイドは、両方ともない
export type NotIntroduced = { summary: null; guide: null; xPost: XPost }

export type XPost = {
  postedOn: Day
  // 投稿に添えた、本人の言葉。一字も変えない。リンクだけの投稿なら null
  comment: string | null
}

export type ReadingState = ReadLater | Finished | Skipped

export type ReadLater = { state: 'あとで読む' }

export type Skipped = { state: '見送り' }

export type Finished = {
  state: '読んだ'
  // 本人の言葉。一字も変えない
  thoughts: string
  // Claudeが書く。使えそうな場面
  uses: string
  rating: (typeof RATINGS)[number] | null
  readOn: Day | null
  wantsReread: boolean
}

// 感想を書いて「読んだ」に入ったら、Xで紹介した記事も、ほかの記事と同じ印にする
export const markOf = (
  article: Pick<Article, 'foundBy' | 'xPost'> & { state: ReadingState['state'] },
): (typeof MARKS)[number] =>
  article.xPost === null || article.state === '読んだ' ? article.foundBy : 'Xで紹介済み'

// 印、状態、評価の組ごとの、記事の本数。同じ組が2つに分かれていることもあるので、足して使う
export type ArticleCount = {
  mark: (typeof MARKS)[number]
  state: ReadingState['state']
  rating: Finished['rating']
  count: number
}

// 新しい記事は「あとで読む」から始まる
export const createArticle = (
  id: ArticleId,
  now: Date,
  written: Omit<Common, 'id' | 'addedAt' | 'reading'> & Omit<Introduced, 'xPost'>,
): Article => ({
  id,
  url: written.url,
  title: written.title,
  genre: written.genre,
  foundBy: written.foundBy,
  summary: written.summary,
  guide: written.guide,
  addedAt: now.toISOString(),
  xPost: null,
  reading: { state: 'あとで読む' },
})

// Xで紹介した記事から作る。投稿した日を登録日にするので、一覧では、そのころに足した記事と並ぶ
export const createArticleFromX = (
  id: ArticleId,
  post: Pick<Article, 'url' | 'title'> & XPost,
): Common & NotIntroduced => ({
  id,
  url: post.url,
  title: post.title,
  genre: null,
  foundBy: '自分',
  summary: null,
  guide: null,
  addedAt: startOfDayInJapan(post.postedOn),
  xPost: { postedOn: post.postedOn, comment: post.comment },
  reading: { state: 'あとで読む' },
})
