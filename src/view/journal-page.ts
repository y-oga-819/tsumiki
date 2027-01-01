import type { JournalEntry } from '../domain/journal'
import { html, type Html } from '../html'
import { japaneseDate } from './date'
import { inOneLine } from './facts'
import { fromMarkdown } from './markdown'

const lookedBack = (entry: JournalEntry): string =>
  entry.kind === '週報' ? `${japaneseDate(entry.day)}までの1週間` : japaneseDate(entry.day)

export const journalPage = (entry: JournalEntry): Html =>
  html`<a class="back" href="/journal">一覧へ戻る</a>
    <article>
      <h1>${entry.title}</h1>
      <p class="details">${inOneLine([entry.kind, lookedBack(entry)])}</p>
      <p class="headline">${entry.headline}</p>
      <section class="entry">${fromMarkdown(entry.body)}</section>
    </article>`
