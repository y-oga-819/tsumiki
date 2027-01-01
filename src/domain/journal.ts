import type { Day } from './article'

export const JOURNAL_KINDS = ['日記', '週報'] as const

// Claudeが書いた日記か週報の1本。kind と day で、1本に決まる
export type JournalEntry = {
  kind: (typeof JOURNAL_KINDS)[number]
  // ふり返った日。週報は、その週の終わりの日曜日
  day: Day
  title: string
  // 1、2文のひとこと。一覧で見せる
  headline: string
  // Markdownで書く
  body: string
  writtenAt: string
}
