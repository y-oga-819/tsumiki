import type { Book, BookReading, FinishedBook } from '../domain/book'
import { type ImageId, imagePath } from '../domain/image-id'
import { html, type Html } from '../html'
import { type Card, cardPage, label, links } from './cards'
import { shortDate } from './date'

// 一覧に出す分だけの本
type Item = Pick<Book, 'id' | 'title' | 'genre' | 'summary' | 'boughtAt' | 'boughtOn' | 'cover'> & {
  state: BookReading['state']
  rating: FinishedBook['rating']
}

// すぐ右に題名があるので、読み上げでは飛ばす。画面の外の書影は、近くまで動かしてから読み込む
// まだない本にも同じ大きさの枠を出して、題名の左の端をそろえる。読み込み中と間違えないように、字を入れる
const coverOf = (cover: ImageId | null): Html =>
  cover === null
    ? html`<div class="cover" aria-hidden="true">No<br />Image</div>`
    : html`<img class="cover" src="${imagePath(cover)}" alt="" loading="lazy" />`

const card = (item: Item): Card => ({
  path: `/books/${item.id}`,
  cover: coverOf(item.cover),
  title: item.title,
  summary: item.summary,
  details: html`${label('genre', item.genre)}
    <span>${item.boughtAt ?? (item.boughtOn && shortDate(item.boughtOn))}</span>
    ${label('rating', item.rating ?? item.state)}`,
})

const CHOICES = [
  { name: 'すべて', path: '/books' },
  { name: '読んでいる', path: '/books/reading' },
  { name: 'あとで読む', path: '/books/later' },
  { name: '読んだ', path: '/books/finished' },
] as const

export const bookList = (
  chosen: (typeof CHOICES)[number]['name'],
  found: { books: readonly Item[]; hasMore: boolean },
): Html =>
  cardPage({
    current: '本',
    heading: '本',
    choices: html`<nav class="choices">${links(chosen, CHOICES)}</nav>`,
    cards: found.books.map(card),
    empty: chosen === 'すべて' ? '本は、まだありません。' : `「${chosen}」の本はありません。`,
    hasMore: found.hasMore,
  })
