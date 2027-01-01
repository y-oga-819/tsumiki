import { html, type Html } from '../html'

const TABS = [
  { name: 'あとで読む', path: '/' },
  { name: '読んだ', path: '/finished' },
  { name: '本', path: '/books' },
  { name: '日記', path: '/journal' },
  { name: 'まとめ', path: '/digests' },
  { name: 'タスク', path: '/tasks' },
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

type ListPage = {
  current: Tab
  heading: string
  // タブの下に出す、絞り込みの切り替え
  choices: Html | null
  // 並べたもの。1つもなければ null
  list: Html | null
  // 1つもないときに出す文
  empty: string
  // 出しきれなかったときに出す文。全部出していれば null
  rest: string | null
}

// 上にタブ、下に一覧を出すページ
export const listPage = (shown: ListPage): Html =>
  html`<h1 class="unseen">${shown.heading}</h1>
    <nav class="tabs">${links(shown.current, TABS)}</nav>
    ${shown.choices} ${shown.list ?? html`<p class="empty">${shown.empty}</p>`}
    ${shown.rest && html`<p class="empty">${shown.rest}</p>`}`

type CardPage = Omit<ListPage, 'list' | 'rest'> & { cards: readonly Card[]; hasMore: boolean }

// 一覧に、カードを並べるページ
export const cardPage = (shown: CardPage): Html =>
  listPage({
    ...shown,
    list:
      shown.cards.length === 0
        ? null
        : html`<ul class="cards">
            ${shown.cards.map(card)}
          </ul>`,
    rest: shown.hasMore ? `新しい${shown.cards.length}本だけを出しています。` : null,
  })
