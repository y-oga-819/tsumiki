export const FIELDS = ['仕事', '開発', 'ゲーム', '家族', '学習'] as const
export const STATES = ['あとで読む', '読んだ', '見送り'] as const
export const RATINGS = ['人に勧めたい', '読んでよかった', '合わなかった'] as const
export const FINDERS = ['自分', 'Claude'] as const

// 時刻のない日付。例: 2026-12-31
export type Day = `${number}-${number}-${number}`

// tsumikiに入っている記事
export type Article = {
  id: number
  url: string
  title: string
  field: (typeof FIELDS)[number] | null
  foundBy: (typeof FINDERS)[number]
  // Claudeが書く。1、2行の概要
  summary: string
  // Claudeが書く。著者が伝えたいこと、論点、用語
  guide: string
  addedAt: string
  reading: ReadingState
}

// これから足す記事。番号と日時は、足したときに決まる
export type NewArticle = Omit<Article, 'id' | 'addedAt' | 'reading'>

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
