import type { Task } from '../domain/task'
import { html, type Html } from '../html'
import { japaneseDate } from './date'
import { inOneLine } from './facts'
import { type Check, fromMarkdown, fromMarkdownWithChecks } from './markdown'

const facts = (task: Task): string =>
  inOneLine([
    'タスク',
    task.needsMac ? 'Macが要る' : null,
    task.dueOn && `期限は${japaneseDate(task.dueOn)}`,
    `${japaneseDate(task.addedAt)}に登録`,
    task.finishedAt && `${japaneseDate(task.finishedAt)}に終わった`,
  ])

// 押すと、開いているページと同じURLへ、本文の何行目かを送る。idは、開き直したあとに、ここまで画面を動かすため
const checkButton = (check: Check): Html =>
  html`<button
    class="check"
    id="line-${check.line}"
    name="${check.checked ? 'uncheck' : 'check'}"
    value="${check.line}"
    role="checkbox"
    aria-checked="${String(check.checked)}"
    aria-label="${check.label}"
  ></button>`

// fingerprint は、今の本文の指紋。押したときに、本文が変わっていないかを確かめるために送る
export const taskPage = (task: Task, fingerprint: string): Html =>
  html`<a class="back" href="/tasks">一覧へ戻る</a>
    <article>
      <h1>${task.title}</h1>
      <p class="details">${facts(task)}</p>
      ${task.memo && html`<div class="headline">${fromMarkdown(task.memo)}</div>`}
      ${
        task.body === null
          ? html`<p class="empty">本文はありません。</p>`
          : html`<form method="post" class="entry">
                <input type="hidden" name="fingerprint" value="${fingerprint}" />
                ${fromMarkdownWithChecks(task.body, checkButton)}
              </form>
              <p class="notice" role="alert" hidden>
                <span></span> <a href="/tasks/${task.id}">開き直す</a>
              </p>
              <script type="module" src="/check-body.js"></script>`
      }
    </article>`
