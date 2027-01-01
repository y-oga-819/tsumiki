import type { Day } from '../domain/article'
import { dayInJapan, daysBetween } from '../domain/day'
import type { Task } from '../domain/task'
import { html, type Html } from '../html'
import { label, links, listPage } from './cards'
import { shortDate } from './date'
import { fromMarkdown } from './markdown'

// 一覧に出す分だけのタスク
type Item = Omit<Task, 'body'> & { hasBody: boolean }

const daysAgo = (days: number): string => (days === 0 ? '今日' : `${days}日前に`)

// 急かす画面にしないように、何日たっていても、同じ色と大きさで出す
const age = (task: Item, today: Day): string => {
  // どちらの文にも使うので、つながずに名前を付けて持つ
  const addedOn = dayInJapan(new Date(task.addedAt))
  return task.finishedAt === null
    ? `${daysAgo(daysBetween(addedOn, today))}登録`
    : `登録から${daysBetween(addedOn, dayInJapan(new Date(task.finishedAt)))}日`
}

const date = (task: Item): string | null =>
  task.finishedAt === null
    ? task.dueOn && `期限 ${shortDate(task.dueOn)}`
    : `${shortDate(task.finishedAt)}に終わった`

// 押すと、開いているページと同じURLへ、タスクの識別子を送る。スクリプトは使わない
const checkButton = (task: Item): Html =>
  task.finishedAt === null
    ? html`<button
        class="check"
        name="finish"
        value="${task.id}"
        aria-label="「${task.title}」を終わらせる"
      ></button>`
    : html`<button
        class="check"
        name="reopen"
        value="${task.id}"
        aria-label="「${task.title}」を、残っているタスクに戻す"
      ></button>`

// 本文があるものだけ、押すと開く。リンクの色で、本文があると分かるようにする
const title = (task: Item): Html | string =>
  task.hasBody ? html`<a href="/tasks/${task.id}">${task.title}</a>` : task.title

const item =
  (today: Day) =>
  (task: Item): Html =>
    html`<li>
      ${checkButton(task)}
      <div>
        <p class="details">
          ${label('kind', task.needsMac ? 'Macが要る' : null)} ${label('date', date(task))}
          <span class="age">${age(task, today)}</span>
        </p>
        <h2>${title(task)}</h2>
        ${task.memo && html`<div class="memo">${fromMarkdown(task.memo)}</div>`}
      </div>
    </li>`

// 1つもなければ null
const items = (tasks: readonly Item[], today: Day): Html | null =>
  tasks.length === 0
    ? null
    : html`<form method="post">
        <ul class="tasks">
          ${tasks.map(item(today))}
        </ul>
      </form>`

const CHOICES = [
  { name: 'すべて', path: '/tasks' },
  { name: 'Macが要る', path: '/tasks/mac' },
  { name: '終わった', path: '/tasks/finished' },
] as const

const EMPTY = {
  すべて: '残っているタスクはありません。',
  Macが要る: 'Macが要るタスクは、残っていません。',
  終わった: '終わったタスクは、まだありません。',
}

export const taskList = (
  chosen: (typeof CHOICES)[number]['name'],
  found: { tasks: readonly Item[]; hasMore: boolean },
  // 一覧の下に、別に並べる。「終わった」の一覧では空
  finishedToday: readonly Item[],
  today: Day,
): Html =>
  html`${listPage({
    current: 'タスク',
    heading: 'タスク',
    choices: html`<nav class="choices">${links(chosen, CHOICES)}</nav>`,
    list: items(found.tasks, today),
    empty: EMPTY[chosen],
    rest: found.hasMore ? `${found.tasks.length}件だけを出しています。` : null,
  })}
  ${
    finishedToday.length === 0
      ? null
      : html`<section class="finished-today">
          <h2>今日終わらせた</h2>
          ${items(finishedToday, today)}
        </section>`
  }`
