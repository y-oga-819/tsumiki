import type { JournalEntry } from '../domain/journal'
import { html } from '../html'
import { cardPage, label } from './cards'
import { shortDate } from './date'
import { journalPath } from './journal-path'

// 一覧に出す分だけの日記か週報
type Item = Pick<JournalEntry, 'kind' | 'day' | 'title' | 'headline'>

const card = (item: Item) => ({
  path: journalPath(item),
  title: item.title,
  summary: item.headline,
  details: html`${label('kind', item.kind)} <span>${shortDate(item.day)}</span>`,
})

export const journalList = (found: { entries: readonly Item[]; hasMore: boolean }) =>
  cardPage({
    current: '日記',
    heading: '日記と週報',
    cards: found.entries.map(card),
    empty: '日記と週報は、まだありません。',
    hasMore: found.hasMore,
  })
