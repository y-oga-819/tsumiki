import type { Article, Day, Finished } from './article'
import type { BookId } from './book-id'

export const BOOK_STATES = ['あとで読む', '読んでいる', '読んだ', '見送り'] as const
export const BOOK_FORMATS = ['紙のみ', '電子のみ', '紙と電子'] as const

// tsumikiに入っている本
export type Book = {
  // 足すときにtsumikiが決める。題名を直しても変わらない
  id: BookId
  title: string
  genre: Article['genre']
  // Claudeが書く。著者と、何の本かを1、2文で
  summary: string | null
  // 出版社などの、本を紹介しているページ
  url: string | null
  // Claudeが書く、読む前のガイド
  guide: string | null
  // 買った所。店か、即売会の回。例: 技術書典21、SEshop、Kindle
  boughtAt: string | null
  boughtOn: Day | null
  format: (typeof BOOK_FORMATS)[number] | null
  // 章の題名を、どこから写したか
  contentsFrom: string | null
  addedAt: string
  reading: BookReading
  // 目次の順。目次が分からない本は空
  chapters: readonly Chapter[]
}

export type Chapter = {
  title: string
  // Claudeが作る要約。画像なら ![説明](/images/識別子) と書く
  summary: string | null
  // 本人の言葉。一字も変えない
  thoughts: string | null
  // 読み終えた日
  readOn: Day | null
  // 読んだページ。例: 39〜48
  pages: string | null
}

export type BookReading = UnfinishedBook | FinishedBook

export type UnfinishedBook = { state: Exclude<(typeof BOOK_STATES)[number], '読んだ'> }

// 読み終えたあとから感想が届くこともあるので、記事と違って、感想は空でもよい
export type FinishedBook = {
  state: '読んだ'
  // 本全体の感想。本人の言葉
  thoughts: string | null
  rating: Finished['rating']
  readOn: Day | null
}
