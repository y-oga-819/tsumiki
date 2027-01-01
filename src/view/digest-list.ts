import type { Digest } from '../domain/digest'
import { html, type Html } from '../html'
import { type Card, cardPage, label } from './cards'
import { shortDate } from './date'

// 一覧に出す分だけのまとめ
type Item = Pick<Digest, 'id' | 'title' | 'genre' | 'summary' | 'updatedAt'>

const card = (item: Item): Card => ({
  path: `/digests/${item.id}`,
  cover: null,
  title: item.title,
  summary: item.summary,
  details: html`${label('genre', item.genre)} <span>${shortDate(item.updatedAt)}</span>`,
})

export const digestList = (found: { digests: readonly Item[]; hasMore: boolean }): Html =>
  cardPage({
    current: 'まとめ',
    heading: 'まとめ',
    choices: null,
    cards: found.digests.map(card),
    empty: 'まとめは、まだありません。',
    hasMore: found.hasMore,
  })
