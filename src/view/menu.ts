import { html, type Html } from '../html'

// 24×24の枠に、線だけで描く
const ICONS = {
  記事: html`<path d="M5 4.5h14v15H5zM8.5 9h7M8.5 12.5h7M8.5 16h4" />`,
  本: html`<path d="M4 4.5h4v15H4zM8 4.5h4v15H8zM13.3 5.6l3.6-1 3.8 14.2-3.6 1z" />`,
  ホーム: html`<path d="M4 11.5 12 4.5l8 7M6 10v9.5h12V10M10 19.5v-5h4v5" />`,
  日記: html`<path d="M6 3.5h12v17H6zM9 3.5v17M12 8.5h3.5M12 12h3.5" />`,
  タスク: html`<circle cx="12" cy="12" r="8.5" /><path d="m8.3 12.2 2.6 2.6 4.8-5.3" />`,
}

// inside は、そのボタンの中にあるページの、URLの始まり。ホームは、ほかのどれにも入らないページを受け持つ
const BUTTONS = [
  { name: '記事', path: '/articles/later', inside: '/articles' },
  { name: '本', path: '/books', inside: '/books' },
  { name: 'ホーム', path: '/', inside: null },
  { name: '日記', path: '/journal', inside: '/journal' },
  { name: 'タスク', path: '/tasks', inside: '/tasks' },
] as const

const isInside = (pathname: string, start: string): boolean =>
  pathname === start || pathname.startsWith(`${start}/`)

// 画面の下に、いつも出しておくメニュー。1本を開いたページでも、それが入っている所に印を付ける
export const menu = (pathname: string): Html => {
  // ボタンの数だけ使うので、つながずに名前を付けて持つ
  const current =
    BUTTONS.find((button) => button.inside && isInside(pathname, button.inside))?.name ?? 'ホーム'
  return html`<nav class="menu" aria-label="メニュー">
    ${BUTTONS.map(
      (button) =>
        html`<a href="${button.path}" ${button.name === current ? html`aria-current="true"` : null}
          ><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[button.name]}</svg>${button.name}</a
        >`,
    )}
  </nav>`
}
