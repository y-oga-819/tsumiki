import type { Article, Finished, ReadingState } from '../domain/article'
import { html, type Html } from '../html'
import { type Card, cardPage, label, links } from './cards'
import { shortDate } from './date'

// 一覧に出す分だけの記事
export type ArticleItem = Pick<
  Article,
  'id' | 'title' | 'url' | 'genre' | 'summary' | 'addedAt'
> & {
  state: ReadingState['state']
  rating: Finished['rating']
}

const CHOICES = [
  { name: 'すべて', path: '/articles' },
  { name: 'あとで読む', path: '/articles/later' },
  { name: '読んだ', path: '/articles/finished' },
] as const

type Choice = (typeof CHOICES)[number]['name']

// 「すべて」では、読み終えた記事と見送った記事に done を付け、題名を薄くして、まだの記事を目立たせる
const progress = (chosen: Choice, item: ArticleItem): Html | null =>
  chosen === 'すべて' && item.state !== 'あとで読む'
    ? label('done', item.rating ?? item.state)
    : label('rating', item.rating)

const card =
  (chosen: Choice) =>
  (item: ArticleItem): Card => ({
    path: `/articles/${item.id}`,
    cover: null,
    title: item.title,
    summary: item.summary,
    details: html`${label('genre', item.genre)}
      <span class="site">${new URL(item.url).host}</span>
      <span>${shortDate(item.addedAt)}</span>
      ${progress(chosen, item)}`,
  })

// まだ読んでいない記事のカード。ホームにも出す
export const unreadCard = card('あとで読む')

export const articleList = (
  chosen: Choice,
  found: { articles: readonly ArticleItem[]; hasMore: boolean },
): Html =>
  cardPage({
    heading: '記事',
    choices: html`<nav class="choices">${links(chosen, CHOICES)}</nav>`,
    cards: found.articles.map(card(chosen)),
    empty: chosen === 'すべて' ? '記事は、まだありません。' : `「${chosen}」の記事はありません。`,
    hasMore: found.hasMore,
  })
