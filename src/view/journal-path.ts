import type { JournalEntry } from '../domain/journal'

const PATHS = { 日記: '/journal/daily', 週報: '/journal/weekly' }

// 日記か週報の1本を読む画面の、URLのドメインより後ろ。例: /journal/daily/2027-01-01
export const journalPath = (entry: Pick<JournalEntry, 'kind' | 'day'>): string =>
  `${PATHS[entry.kind]}/${entry.day}`
