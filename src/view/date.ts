const format = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

// 例: 2027/1/2
const short = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo' })

export const shortDate = (date: string): string => short.format(new Date(date))

// 例: 2027年1月2日
export const japaneseDate = (date: string): string => format.format(new Date(date))
