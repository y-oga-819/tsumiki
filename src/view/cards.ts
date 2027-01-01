import { html, type Html } from '../html'

const TABS = [
  { name: 'あとで読む', path: '/' },
  { name: '読んだ', path: '/finished' },
  { name: '本', path: '/books' },
  { name: '日記', path: '/journal' },
  { name: 'まとめ', path: '/digests' },
] as const

type Tab = (typeof TABS)[number]['name']

// 切り替えのリンクを並べ、今見ているものに印を付ける
export const links = (
  current: string,
  choices: readonly { name: string; path: string }[],
): Html[] =>
  choices.map((each) =>
    each.name === current
      ? html`<a href="${each.path}" aria-current="page">${each.name}</a>`
      : html`<a href="${each.path}">${each.name}</a>`,
  )

// 値がなければ、何も出さない
export const label = (kind: string, text: string | null): Html | null =>
  text === null ? null : html`<span class="${kind}" data-label="${text}">${text}</span>`

export type Card = {
  path: string
  // カードの左に出す絵。本の一覧だけが渡し、ほかの一覧は null
  cover: Html | null
  title: string
  // なければ、行ごと出さない
  summary: string | null
  // 題名の上に並べる、ラベルや日付
  details: Html
}

const card = (shown: Card): Html =>
  html`<li>
    ${shown.cover}
    <p class="details">${shown.details}</p>
    <h2><a href="${shown.path}">${shown.title}</a></h2>
    ${shown.summary && html`<p class="summary">${shown.summary}</p>`}
  </li>`

type CardPage = {
  current: Tab
  heading: string
  // タブの下に出す、絞り込みの切り替え
  choices: Html | null
  cards: readonly Card[]
  // カードが1枚もないときに出す文
  empty: string
  hasMore: boolean
}

// 上にタブ、下にカードを並べるページ
export const cardPage = (shown: CardPage): Html =>
  html`<h1 class="unseen">${shown.heading}</h1>
    <nav class="tabs">${links(shown.current, TABS)}</nav>
    ${shown.choices}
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
