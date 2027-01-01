import { html, type Html } from '../html'

const TABS = [
  { name: 'あとで読む', path: '/' },
  { name: '読んだ', path: '/finished' },
  { name: '日記', path: '/journal' },
] as const

type Tab = (typeof TABS)[number]['name']

const tab = (current: Tab) => (each: (typeof TABS)[number]) =>
  each.name === current
    ? html`<a href="${each.path}" aria-current="page">${each.name}</a>`
    : html`<a href="${each.path}">${each.name}</a>`

// 値がなければ、何も出さない
export const label = (kind: string, text: string | null) =>
  text === null ? null : html`<span class="${kind}" data-label="${text}">${text}</span>`

type Card = {
  path: string
  title: string
  summary: string
  // 題名の上に並べる、ラベルや日付
  details: Html
}

const card = (shown: Card) =>
  html`<li>
    <p class="details">${shown.details}</p>
    <h2><a href="${shown.path}">${shown.title}</a></h2>
    <p class="summary">${shown.summary}</p>
  </li>`

type CardPage = {
  current: Tab
  heading: string
  cards: readonly Card[]
  // カードが1枚もないときに出す文
  empty: string
  hasMore: boolean
}

// 上にタブ、下にカードを並べるページ
export const cardPage = (shown: CardPage) =>
  html`<h1 class="unseen">${shown.heading}</h1>
    <nav class="tabs">${TABS.map(tab(shown.current))}</nav>
    ${
      shown.cards.length === 0
        ? html`<p class="empty">${shown.empty}</p>`
        : html`<ul class="cards">
            ${shown.cards.map(card)}
          </ul>`
    }
    ${
      shown.hasMore
        ? html`<p class="empty">新しい${shown.cards.length}本だけを出しています。</p>`
        : null
    }`
