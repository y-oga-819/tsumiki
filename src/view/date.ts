const format = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

// 例: 2027年1月2日
export const japaneseDate = (date: string) => format.format(new Date(date))
