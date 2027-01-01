import type { Article, Finished } from '../domain/article'
import { html, type Html } from '../html'
import { type Card, cardPage, label } from './cards'
import { shortDate } from './date'

// 一覧に出す分だけの記事
type Item = Pick<Article, 'id' | 'title' | 'url' | 'genre' | 'summary' | 'addedAt'> & {
  rating: Finished['rating']
}

const card = (item: Item): Card => ({
  path: `/articles/${item.id}`,
  cover: null,
  title: item.title,
  summary: item.summary,
  details: html`${label('genre', item.genre)}
    <span class="site">${new URL(item.url).host}</span>
    <span>${shortDate(item.addedAt)}</span>
    ${label('rating', item.rating)}`,
})

export const articleList = (
  current: 'あとで読む' | '読んだ',
  found: { articles: readonly Item[]; hasMore: boolean },
): Html =>
  cardPage({
    current,
    heading: '記事',
    choices: null,
    cards: found.articles.map(card),
    empty: `「${current}」の記事はありません。`,
    hasMore: found.hasMore,
  })
