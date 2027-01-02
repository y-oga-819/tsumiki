import type { Article, Finished } from '../domain/article'
import { html, type Html } from '../html'
import { japaneseDate } from './date'
import { inOneLine } from './facts'
import { fromMarkdown } from './markdown'

const facts = (article: Article): string =>
  inOneLine([
    article.reading.state,
    article.genre,
    `見つけた人は${article.foundBy}`,
    `${japaneseDate(article.addedAt)}に追加`,
  ])

const ratingAndDate = (reading: Finished): string =>
  inOneLine([
    reading.rating,
    reading.readOn && `${japaneseDate(reading.readOn)}に読了`,
    reading.wantsReread ? '読み返したい' : null,
  ])

// 感想は本人の言葉なので、Markdownとして読まず、改行も含めてそのまま出す
const impressions = (reading: Finished): Html =>
  html`<section>
    <h2>感想</h2>
    <p class="details">${ratingAndDate(reading)}</p>
    <p class="as-written">${reading.thoughts}</p>
    <h2>使えそうな場面</h2>
    ${fromMarkdown(reading.uses)}
  </section>`

// 開いた記事が入っている一覧
const LISTS = { あとで読む: '/articles/later', 読んだ: '/articles/finished', 見送り: '/articles' }

export const articlePage = (article: Article): Html =>
  html`<a class="back" href="${LISTS[article.reading.state]}">一覧へ戻る</a>
    <article>
      <h1>${article.title}</h1>
      <p class="details">${facts(article)}</p>
      ${article.summary && html`<p>${article.summary}</p>`}
      <p><a href="${article.url}">元の記事を開く(${new URL(article.url).host})</a></p>
      ${article.reading.state === '読んだ' ? impressions(article.reading) : null}
      ${
        article.guide &&
        html`<section class="guide">
          <h2>読む前のガイド</h2>
          ${fromMarkdown(article.guide)}
        </section>`
      }
    </article>`
