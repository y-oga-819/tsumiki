import { toDay } from './day'

// Oxlintが止めるかを確かめるための、わざと間違えた書き方
export const a = (text: string) => toDay(text) === null
export const b = (text: string) => (toDay(text) ? 1 : 2)
export const c = (text: string) => toDay(text) ?? 'なし'
export const d = (text: string) => toDay(text) !== null && 1
