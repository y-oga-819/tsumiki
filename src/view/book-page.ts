import type { Book, BookReading, Chapter } from '../domain/book'
import { html, type Html } from '../html'
import { coverOf } from './book-cover'
import { japaneseDate } from './date'
import { inOneLine } from './facts'
import { fromMarkdown } from './markdown'

const facts = (book: Book): string =>
  inOneLine([
    book.reading.state,
    book.genre,
    book.format,
    book.boughtAt,
    book.boughtOn && `${japaneseDate(book.boughtOn)}に購入`,
  ])

// 感想は本人の言葉なので、Markdownとして読まず、改行も含めてそのまま出す
const asWritten = (thoughts: string | null): Html | '' | null =>
  thoughts && html`<p class="as-written">${thoughts}</p>`

const impressions = (reading: BookReading): Html | null =>
  // 読んだと分かっているだけの本には、出すものがない
  reading.state === '読んだ' && (reading.thoughts || reading.rating || reading.readOn)
    ? html`<section>
        <h2>全体の感想</h2>
        <p class="details">
          ${inOneLine([reading.rating, reading.readOn && `${japaneseDate(reading.readOn)}に読了`])}
        </p>
        ${asWritten(reading.thoughts)}
      </section>`
    : null

const progress = (chapter: Chapter): Html | null =>
  chapter.readOn || chapter.pages
    ? html`<p class="details">
        ${inOneLine([
          chapter.readOn && `${japaneseDate(chapter.readOn)}に読了`,
          chapter.pages && `${chapter.pages}ページ`,
        ])}
      </p>`
    : null

// 要約は、読む前に中身が目に入らないように閉じておく。中の画像は、開くまで読み込まれない
const chapterSection = (chapter: Chapter): Html =>
  html`<section class="chapter">
    <h3>${chapter.title}</h3>
    ${progress(chapter)} ${asWritten(chapter.thoughts)}
    ${
      chapter.summary &&
      html`<details>
        <summary>要約を見る</summary>
        ${fromMarkdown(chapter.summary)}
      </details>`
    }
  </section>`

const chapters = (book: Book): Html =>
  html`<section>
    <h2>章ごとのメモ</h2>
    ${book.chapters.length === 0 ? html`<p class="empty">目次は、まだありません。</p>` : null}
    ${book.chapters.map(chapterSection)}
    ${book.contentsFrom && html`<div class="details">${fromMarkdown(`目次の出典: ${book.contentsFrom}`)}</div>`}
  </section>`

export const bookPage = (book: Book): Html =>
  html`<a class="back" href="/books">一覧へ戻る</a>
    <article>
      <header class="book">
        ${coverOf(book.cover)}
        <div>
          <h1>${book.title}</h1>
          <p class="details">${facts(book)}</p>
        </div>
      </header>
      ${book.summary && html`<p>${book.summary}</p>`}
      ${book.url && html`<p><a href="${book.url}">本の紹介を開く(${new URL(book.url).host})</a></p>`}
      ${impressions(book.reading)}
      ${
        book.guide &&
        html`<section class="guide">
          <h2>読む前のガイド</h2>
          ${fromMarkdown(book.guide)}
        </section>`
      }
      ${chapters(book)}
    </article>`
