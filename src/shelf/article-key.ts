const TRACKING = /^(utm_.+|fbclid|gclid)$/

// 同じ記事なら同じ文字になる。書き方の違いだけを落とし、記事を見分ける番号は残す
export const articleKey = (url: string) => {
  const parsed = new URL(url)
  const names = [...new Set(parsed.searchParams.keys())]
  names.filter((name) => TRACKING.test(name)).forEach((name) => parsed.searchParams.delete(name))
  parsed.searchParams.sort()

  const path = parsed.pathname.replace(/\/+$/, '')
  const query = parsed.searchParams.size > 0 ? `?${parsed.searchParams}` : ''
  return `${parsed.host}${path}${query}`
}
