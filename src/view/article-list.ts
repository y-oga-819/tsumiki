import type { Article, Finished } from '../domain/article'
import { html } from '../html'

// 一覧に出す分だけの記事
type Item = Pick<Article, 'title' | 'url' | 'genre' | 'summary' | 'addedAt'> & {
  rating: Finished['rating']
}

const TABS = [
  { state: 'あとで読む', path: '/' },
  { state: '読んだ', path: '/finished' },
] as const

type Tab = (typeof TABS)[number]['state']

const japaneseDate = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

const details = (item: Item) =>
  [
    item.rating,
    new URL(item.url).host,
    item.genre,
    `${japaneseDate.format(new Date(item.addedAt))}に追加`,
  ]
    .filter((detail) => detail !== null)
    .join('、')

const row = (item: Item) =>
  html`<li>
    <h2>${item.title}</h2>
    <p>${item.summary}</p>
    <p class="details">${details(item)}</p>
  </li>`

const tab = (current: Tab) => (each: (typeof TABS)[number]) =>
  each.state === current
    ? html`<a href="${each.path}" aria-current="page">${each.state}</a>`
    : html`<a href="${each.path}">${each.state}</a>`

const rows = (current: Tab, items: readonly Item[]) =>
  items.length === 0
    ? html`<p class="empty">「${current}」の記事はありません。</p>`
    : html`<ul class="articles">
        ${items.map(row)}
      </ul>`

export const articleList = (current: Tab, found: { articles: readonly Item[]; hasMore: boolean }) =>
  html`<h1>記事</h1>
    <nav class="tabs">${TABS.map(tab(current))}</nav>
    ${rows(current, found.articles)}
    ${
      found.hasMore
        ? html`<p class="empty">新しい${found.articles.length}本だけを出しています。</p>`
        : null
    }`
