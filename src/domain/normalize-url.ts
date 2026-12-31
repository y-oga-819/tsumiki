const TRACKING = /^(utm_.+|fbclid|gclid)$/

// どこから来たかの目印を落とし、残りを決まった順に並べる
const queryOf = (params: URLSearchParams) =>
  new URLSearchParams([...params].filter(([name]) => !TRACKING.test(name)))
    .toString()
    .split('&')
    .toSorted()
    .join('&')

const joined = (url: URL) =>
  [url.host + url.pathname.replace(/\/+$/, ''), queryOf(url.searchParams)].filter(Boolean).join('?')

// 同じ記事なら同じ文字になる。書き方の違いだけを落とし、記事を見分ける番号は残す
export const normalizeUrl = (url: string) => joined(new URL(url))
