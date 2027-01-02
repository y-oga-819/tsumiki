import { none, type Option, some } from '../option'
import type { Day } from './article'

// 日本は世界標準時より9時間進んでいて、夏時間もない
const JAPAN_IS_AHEAD = 9 * 60 * 60 * 1000

// 日本での日付。サーバーの時計は世界標準時なので、そのまま切り取ると、朝9時までは前の日になる
// toISOString の形(2027-01-02T03:04:05.000Z)は、JavaScriptの仕様で決まっていて変わらない
export const dayInJapan = (now: Date): Day =>
  new Date(now.getTime() + JAPAN_IS_AHEAD).toISOString().slice(0, 10) as Day

// 日本で、その日が始まる時刻。例: 2026-03-05 なら 2026-03-04T15:00:00.000Z
export const startOfDayInJapan = (day: Day): string =>
  new Date(Date.parse(day) - JAPAN_IS_AHEAD).toISOString()

// 暦にある日付なら、その日付。そうでない文字(2027-02-30、2027-1-1 など)なら none
export const toDay = (text: string): Option<Day> => {
  const date = new Date(text)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
    ? some(text as Day)
    : none
}

// 時刻のない日付は、世界標準時の0時として読まれるので、曜日も世界標準時で見る
export const isSunday = (day: string): boolean => new Date(day).getUTCDay() === 0

// 何日たったか。同じ日なら0。時刻は見ないので、夜に足したタスクも、次の朝には1日になる
export const daysBetween = (from: Day, to: Day): number =>
  (Date.parse(to) - Date.parse(from)) / (24 * 60 * 60 * 1000)

// 何日かあとの日付。負の数なら、前の日付。例: 2027-01-02 の -2日は 2026-12-31
export const addDays = (day: Day, days: number): Day =>
  new Date(Date.parse(day) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) as Day
