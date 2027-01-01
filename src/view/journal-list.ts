import type { JournalEntry } from '../domain/journal'
import { html, type Html } from '../html'
import { type Card, cardPage, label, links } from './cards'
import { shortDate } from './date'
import { journalPath } from './journal-path'

// 一覧に出す分だけの日記か週報
type Item = Pick<JournalEntry, 'kind' | 'day' | 'title' | 'headline'>

const card = (item: Item): Card => ({
  path: journalPath(item),
  cover: null,
  title: item.title,
  summary: item.headline,
  details: html`${label('kind', item.kind)} <span>${shortDate(item.day)}</span>`,
})

const CHOICES = [
  { name: 'すべて', path: '/journal' },
  { name: '日記', path: '/journal/daily' },
  { name: '週報', path: '/journal/weekly' },
] as const

export const journalList = (
  chosen: (typeof CHOICES)[number]['name'],
  found: { entries: readonly Item[]; hasMore: boolean },
): Html =>
  cardPage({
    current: '日記',
    heading: '日記と週報',
    choices: html`<nav class="choices">${links(chosen, CHOICES)}</nav>`,
    cards: found.entries.map(card),
    empty: `${chosen === 'すべて' ? '日記と週報' : chosen}は、まだありません。`,
    hasMore: found.hasMore,
  })
