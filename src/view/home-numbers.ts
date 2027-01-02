import type { Day } from '../domain/article'
import type { DailyCount } from '../domain/daily-count'
import { addDays, daysBetween } from '../domain/day'
import type { Task } from '../domain/task'
import { html, type Html } from '../html'
import { monthAndDay } from './date'

// 数えた中にない日は、何もなかった日とする
const countOn = (counts: readonly DailyCount[], day: Day): DailyCount =>
  counts.find((count) => count.day === day) ?? {
    day,
    addedArticles: 0,
    finishedArticles: 0,
    openTasks: 0,
    finishedTasks: 0,
  }

// 前の日との差。読み上げでは、矢印の代わりに文で伝える
const difference = (change: number): Html => {
  // 出し分けで1つを選ぶだけで、順に渡す値がないので、if を並べる
  if (change > 0) {
    return html`<span class="more" aria-hidden="true">↗ ${change}</span>
      <span class="unseen">前の日より${change}多い</span>`
  }
  return change === 0
    ? html`<span>→ 同じ</span>`
    : html`<span aria-hidden="true">↘ ${-change}</span>
        <span class="unseen">前の日より${-change}少ない</span>`
}

const tile = (name: string, count: number, below: Html): Html =>
  html`<p>${name}<b>${count}</b>${below}</p>`

// 昨日の数字と、その前の日との差
export const yesterdayTiles = (counts: readonly DailyCount[], today: Day): Html => {
  // 3つの数字で使うので、つながずに名前を付けて持つ
  const yesterday = countOn(counts, addDays(today, -1))
  const before = countOn(counts, addDays(today, -2))
  return html`<div class="tiles">
    ${tile(
      '登録した記事',
      yesterday.addedArticles,
      difference(yesterday.addedArticles - before.addedArticles),
    )}
    ${tile(
      '読んだ記事',
      yesterday.finishedArticles,
      difference(yesterday.finishedArticles - before.finishedArticles),
    )}
    ${tile('タスク', yesterday.openTasks, difference(yesterday.openTasks - before.openTasks))}
  </div>`
}

// いちばん長い棒の高さ
const TALL = 30

// 7日の棒グラフ。いちばん右が今日。数字は棒の上に小さく書く
const chart = (counts: readonly DailyCount[], today: Day): Html => {
  // 棒の長さと読み上げの両方で使うので、つながずに名前を付けて持つ
  const week = Array.from({ length: 7 }, (_, index) => countOn(counts, addDays(today, index - 6)))
  const most = Math.max(1, ...week.map((count) => count.finishedArticles))
  const spoken = week.map((count) => `${monthAndDay(count.day)}は${count.finishedArticles}本`)
  return html`<div class="chart" role="img" aria-label="この7日に読んだ記事。${spoken.join('、')}">
    <div>
      ${week.map(
        (count) =>
          html`<span
            >${count.finishedArticles}<i
              style="height: ${Math.round((count.finishedArticles / most) * TALL)}px"
            ></i
          ></span>`,
      )}
    </div>
    読んだ記事 7日
  </div>`
}

const timeLeft = (days: number): string => {
  // 出し分けで1つを選ぶだけで、順に渡す値がないので、if を並べる
  if (days < 0) return `${-days}日過ぎ`
  return days === 0 ? '今日まで' : `あと${days}日`
}

const dueLine =
  (today: Day) =>
  (task: Pick<Task, 'title' | 'dueOn'>): Html =>
    html`<a class="due" href="/tasks"
      ><span class="kind" data-label="期限">期限</span
      ><b>${task.title}</b
      >${task.dueOn && html`<span>${timeLeft(daysBetween(today, task.dueOn))} ›</span>`}</a
    >`

// 今日の数字とグラフ。期限が近いタスクがある日だけ、その下に1行ずつ足す
export const todayCard = (
  counts: readonly DailyCount[],
  due: readonly Pick<Task, 'title' | 'dueOn'>[],
  today: Day,
): Html => {
  // 2つの数字で使うので、つながずに名前を付けて持つ
  const now = countOn(counts, today)
  return html`<div class="sheet">
    <div class="tiles">
      ${tile('読んだ記事', now.finishedArticles, html`<span>登録 ${now.addedArticles}本</span>`)}
      ${tile('タスク', now.openTasks, html`<span>終わった ${now.finishedTasks}件</span>`)}
      ${chart(counts, today)}
    </div>
    ${due.map(dueLine(today))}
  </div>`
}
