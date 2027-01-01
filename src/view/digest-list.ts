import type { Digest } from '../domain/digest'
import { html } from '../html'
import { cardPage, label } from './cards'
import { shortDate } from './date'

// 一覧に出す分だけのまとめ
type Item = Pick<Digest, 'id' | 'title' | 'genre' | 'summary' | 'updatedAt'>

const card = (item: Item) => ({
  path: `/digests/${item.id}`,
  title: item.title,
  summary: item.summary,
  details: html`${label('genre', item.genre)} <span>${shortDate(item.updatedAt)}</span>`,
})

export const digestList = (found: { digests: readonly Item[]; hasMore: boolean }) =>
  cardPage({
    current: 'まとめ',
    heading: 'まとめ',
    choices: null,
    cards: found.digests.map(card),
    empty: 'まとめは、まだありません。',
    hasMore: found.hasMore,
  })
