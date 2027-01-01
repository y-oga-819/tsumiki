import type { Day } from './article'

// スウェーデンの日付の書き方は、2027-01-02 の形になる
const format = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' })

// 日本での日付。サーバーの時計は日本の時間ではないので、そのまま切り取ると、朝9時までは前の日になる
export const dayInJapan = (now: Date) => format.format(now) as Day
