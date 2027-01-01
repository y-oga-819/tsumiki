import type { Day } from '../domain/article'
import { dayInJapan, daysBetween } from '../domain/day'
import type { Task } from '../domain/task'
import { html, type Html } from '../html'
import { label, links, listPage } from './cards'
import { shortDate } from './date'
import { fromMarkdown } from './markdown'

const daysAgo = (days: number): string => (days === 0 ? '今日' : `${days}日前に`)

// 急かす画面にしないように、何日たっていても、同じ色と大きさで出す
const age = (task: Task, today: Day): string => {
  // どちらの文にも使うので、つながずに名前を付けて持つ
  const addedOn = dayInJapan(new Date(task.addedAt))
  return task.finishedAt === null
    ? `${daysAgo(daysBetween(addedOn, today))}登録`
    : `登録から${daysBetween(addedOn, dayInJapan(new Date(task.finishedAt)))}日`
}

const date = (task: Task): string | null =>
  task.finishedAt === null
    ? task.dueOn && `期限 ${shortDate(task.dueOn)}`
    : `${shortDate(task.finishedAt)}に終わった`

const item =
  (today: Day) =>
  (task: Task): Html =>
    html`<li>
      <p class="details">
        ${label('kind', task.needsMac ? 'Macが要る' : null)} ${label('date', date(task))}
        <span class="age">${age(task, today)}</span>
      </p>
      <h2>${task.title}</h2>
      ${task.memo && html`<div class="memo">${fromMarkdown(task.memo)}</div>`}
    </li>`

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
  found: { tasks: readonly Task[]; hasMore: boolean },
  today: Day,
): Html =>
  listPage({
    current: 'タスク',
    heading: 'タスク',
    choices: html`<nav class="choices">${links(chosen, CHOICES)}</nav>`,
    list:
      found.tasks.length === 0
        ? null
        : html`<ul class="tasks">
            ${found.tasks.map(item(today))}
          </ul>`,
    empty: EMPTY[chosen],
    rest: found.hasMore ? `${found.tasks.length}件だけを出しています。` : null,
  })
