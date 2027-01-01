import type { Digest } from '../domain/digest'
import { html } from '../html'
import { japaneseDate } from './date'
import { inOneLine } from './facts'
import { fromMarkdown } from './markdown'

const dates = (digest: Digest) =>
  inOneLine([
    `${japaneseDate(digest.createdAt)}に作成`,
    // 作った日のうちに直したものは、1つの日付で足りる
    japaneseDate(digest.updatedAt) === japaneseDate(digest.createdAt)
      ? null
      : `${japaneseDate(digest.updatedAt)}に更新`,
  ])

export const digestPage = (digest: Digest) =>
  html`<a class="back" href="/digests">一覧へ戻る</a>
    <article>
      <h1>${digest.title}</h1>
      <p class="details">${inOneLine(['まとめ', digest.genre, dates(digest)])}</p>
      <p class="headline">${digest.summary}</p>
      ${
        digest.claudePage === null
          ? null
          : html`<p><a href="${digest.claudePage}">図を動かして読む(claude.ai)</a></p>`
      }
      <section class="entry">${fromMarkdown(digest.body)}</section>
    </article>`
