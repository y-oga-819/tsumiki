import { expect, test } from 'vitest'
import type { DailyCount } from '../../src/domain/daily-count'
import type { Html } from '../../src/html'
import { todayCard, yesterdayTiles } from '../../src/view/home-numbers'

const TODAY = '2027-01-02'

const count = (day: DailyCount['day'], changed: Partial<DailyCount>): DailyCount => ({
  day,
  addedArticles: 0,
  finishedArticles: 0,
  openTasks: 0,
  finishedTasks: 0,
  ...changed,
})

// 画面に見える文字だけを、続けて読む
const textOf = (shown: Html): string =>
  shown.html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

test('昨日の数字を、その前の日との差と並べる', () => {
  // Arrange
  const counts = [
    count('2026-12-31', { addedArticles: 4, finishedArticles: 2, openTasks: 5 }),
    count('2027-01-01', { addedArticles: 5, finishedArticles: 2, openTasks: 3 }),
    count(TODAY, { addedArticles: 9, finishedArticles: 9, openTasks: 9 }),
  ]

  // Act
  const text = textOf(yesterdayTiles(counts, TODAY))

  // Assert
  expect(text).toBe(
    '登録した記事 5 ↗ 1 前の日より1多い 読んだ記事 2 → 同じ タスク 3 ↘ 2 前の日より2少ない',
  )
})

test('今日の数字と、7日のグラフを出す', () => {
  // Arrange
  const counts = [
    count('2026-12-27', { finishedArticles: 4 }),
    count(TODAY, { addedArticles: 3, finishedArticles: 2, openTasks: 6, finishedTasks: 1 }),
  ]

  // Act
  const card = todayCard(counts, null, TODAY)

  // Assert
  expect(textOf(card)).toBe(
    '読んだ記事 2 登録 3本 タスク 6 終わった 1件 4 0 0 0 0 0 2 読んだ記事 7日',
  )
  expect(card.html).toContain('12月27日は4本、12月28日は0本')
  // いちばん多い日を30pxにし、半分の日は、半分の長さにする
  expect(card.html.match(/height: \d+px/g)?.at(0)).toBe('height: 30px')
  expect(card.html.match(/height: \d+px/g)?.at(-1)).toBe('height: 15px')
})

test.each([
  ['2027-01-04', 'あと2日'],
  ['2027-01-02', '今日まで'],
  ['2027-01-01', '1日過ぎ'],
] as const)('期限が %s のタスクには「%s」と出す', (dueOn, expected) => {
  // Act
  const text = textOf(todayCard([], { title: '本を返す', dueOn }, TODAY))

  // Assert
  expect(text).toContain(`期限 本を返す ${expected}`)
})
