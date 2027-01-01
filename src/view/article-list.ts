import type { Article, Finished } from '../domain/article'
import { html } from '../html'
import { shortDate } from './date'

// 一覧に出す分だけの記事
type Item = Pick<Article, 'id' | 'title' | 'url' | 'genre' | 'summary' | 'addedAt'> & {
  rating: Finished['rating']
}

const TABS = [
  { state: 'あとで読む', path: '/' },
  { state: '読んだ', path: '/finished' },
] as const

type Tab = (typeof TABS)[number]['state']

// 値がなければ、何も出さない
const label = (kind: string, text: string | null) =>
  text === null ? null : html`<span class="${kind}" data-label="${text}">${text}</span>`

const card = (item: Item) =>
  html`<li>
    <p class="details">
      ${label('genre', item.genre)}
      <span class="site">${new URL(item.url).host}</span>
      <span>${shortDate(item.addedAt)}</span>
      ${label('rating', item.rating)}
    </p>
    <h2><a href="/articles/${item.id}">${item.title}</a></h2>
    <p class="summary">${item.summary}</p>
  </li>`

const tab = (current: Tab) => (each: (typeof TABS)[number]) =>
  each.state === current
    ? html`<a href="${each.path}" aria-current="page">${each.state}</a>`
    : html`<a href="${each.path}">${each.state}</a>`

const cards = (current: Tab, items: readonly Item[]) =>
  items.length === 0
    ? html`<p class="empty">「${current}」の記事はありません。</p>`
    : html`<ul class="articles">
        ${items.map(card)}
      </ul>`

export const articleList = (current: Tab, found: { articles: readonly Item[]; hasMore: boolean }) =>
  html`<h1 class="unseen">記事</h1>
    <nav class="tabs">${TABS.map(tab(current))}</nav>
    ${cards(current, found.articles)}
    ${
      found.hasMore
        ? html`<p class="empty">新しい${found.articles.length}本だけを出しています。</p>`
        : null
    }`
