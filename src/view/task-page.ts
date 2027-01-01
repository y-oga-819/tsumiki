import type { Task } from '../domain/task'
import { html, type Html } from '../html'
import { japaneseDate } from './date'
import { inOneLine } from './facts'
import { fromMarkdown } from './markdown'

const facts = (task: Task): string =>
  inOneLine([
    'タスク',
    task.needsMac ? 'Macが要る' : null,
    task.dueOn && `期限は${japaneseDate(task.dueOn)}`,
    `${japaneseDate(task.addedAt)}に登録`,
    task.finishedAt && `${japaneseDate(task.finishedAt)}に終わった`,
  ])

export const taskPage = (task: Task): Html =>
  html`<a class="back" href="/tasks">一覧へ戻る</a>
    <article>
      <h1>${task.title}</h1>
      <p class="details">${facts(task)}</p>
      ${task.memo && html`<div class="headline">${fromMarkdown(task.memo)}</div>`}
      ${
        task.body === null
          ? html`<p class="empty">本文はありません。</p>`
          : html`<section class="entry">${fromMarkdown(task.body)}</section>`
      }
    </article>`
