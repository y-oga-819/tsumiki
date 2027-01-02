import { type ArticleCount, type Day, markOf } from '../domain/article'
import type { BookProgress } from '../domain/book'
import type { DailyCount } from '../domain/daily-count'
import { addDays } from '../domain/day'
import type { JournalEntry } from '../domain/journal'
import type { Task } from '../domain/task'
import { html, type Html } from '../html'
import type { ArticleItem } from './article-list'
import { coverOf } from './book-cover'
import { label } from './cards'
import { monthAndDay, shortDate } from './date'
import { todayCard, yesterdayTiles } from './home-numbers'
import { journalPath } from './journal-path'
import { anotherPath, type Turns } from './turns'

type JournalItem = Pick<JournalEntry, 'kind' | 'day' | 'title'>

// 1本だけ選んだ記事と、同じ印で、まだ読んでいないほかの記事の本数
type Picked = { article: ArticleItem; others: number }

export type HomeItems = {
  // 今日まで続く7日の実績
  counts: readonly DailyCount[]
  // 期限がいちばん近いタスク。期限が近いものがなければ null
  due: Pick<Task, 'title' | 'dueOn'> | null
  // 日記と週報の、いちばん新しい1本ずつ
  journal: readonly JournalItem[]
  // 読む記事。印ごとに1本ずつ
  picked: readonly Picked[]
  turns: Turns
  reading: readonly BookProgress[]
  // 読んでいる本がないときに、代わりに出す
  unread: readonly BookProgress[]
}

// 24×24の枠に、線だけで描く
const LIST = html`<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />`
const ANOTHER = html`<path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4" />`

const section = (heading: string, link: Html | null, body: Html): Html =>
  html`<section>
    <div class="heading">
      <h2>${heading}</h2>
      ${link}
    </div>
    ${body}
  </section>`

const empty = (text: string): Html => html`<p class="empty">${text}</p>`

// 週報は、どの週かを出す。日記は昨日の分が出るので、もっと前の日記のときだけ、いつの日記かを出す
const period = (item: JournalItem, today: Day): string | null => {
  // 出し分けで1つを選ぶだけで、順に渡す値がないので、if を並べる
  if (item.kind === '週報') return `${monthAndDay(addDays(item.day, -6))}〜${monthAndDay(item.day)}`
  return item.day === addDays(today, -1) ? null : monthAndDay(item.day)
}

const journalLine =
  (today: Day) =>
  (item: JournalItem): Html =>
    html`<li>
      <a href="${journalPath(item)}">
        ${label('kind', item.kind)}
        <span>${label('period', period(item, today))}<b>${item.title}</b></span>
      </a>
    </li>`

// 昨日の数字と、いちばん新しい日記と週報を、1枚に載せる
const yesterdaySection = (items: HomeItems, today: Day): Html =>
  section(
    '昨日の実績',
    null,
    html`<div class="sheet">
      ${yesterdayTiles(items.counts, today)}
      <ul class="journal">
        ${items.journal.map(journalLine(today))}
      </ul>
    </div>`,
  )

// 印ごとの、画面に出す名前と、左の絵で開く一覧
const SLOTS: Record<ArticleCount['mark'], { name: string; list: string; path: string }> = {
  自分: { name: '自分が追加', list: 'あとで読む', path: '/articles/later' },
  Claude: { name: 'Claudeが追加', list: 'あとで読む', path: '/articles/later' },
  Xで紹介済み: { name: 'Xで紹介済み', list: 'Xで紹介済み', path: '/articles/x' },
}

const iconLink = (kind: string, path: string, name: string, icon: Html): Html =>
  html`<a class="${kind}" href="${path}" aria-label="${name}"
    ><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></a
  >`

const articleLine =
  (turns: Turns) =>
  (picked: Picked): Html => {
    // 名前、一覧、次の1本のどれにも使うので、つながずに名前を付けて持つ
    const mark = markOf(picked.article)
    const slot = SLOTS[mark]
    return html`<li>
      <div class="details">
        <span class="mark" data-label="${mark}"
          >${slot.name}・${shortDate(picked.article.addedAt)}</span
        >
        ${iconLink('icon', slot.path, `「${slot.list}」の一覧`, LIST)}
        ${
          // 1本しかなければ、替えるものがない
          picked.others === 0
            ? null
            : iconLink(
                'icon another',
                anotherPath(turns, mark),
                `「${slot.name}」を、別の1本に替える`,
                ANOTHER,
              )
        }
      </div>
      <h3><a href="/articles/${picked.article.id}">${picked.article.title}</a></h3>
    </li>`
  }

// id は、別の1本に替えたあとに、同じ所まで画面を動かすために付ける
const articleSection = (picked: readonly Picked[], turns: Turns): Html =>
  html`<div id="to-read">
    ${section(
      '読む記事',
      null,
      picked.length === 0
        ? empty('あとで読む記事はありません。')
        : html`<ul class="sheet to-read">
            ${picked.map(articleLine(turns))}
          </ul>`,
    )}
  </div>`

const chaptersOf = (book: BookProgress): string => {
  // 出し分けで1つを選ぶだけで、順に渡す値がないので、if を並べる
  if (book.chapters === 0) return '目次なし'
  return book.finishedChapters === 0
    ? `全${book.chapters}章`
    : `${book.finishedChapters} / ${book.chapters}章`
}

// 書影だけでは何の本か分からないので、題名を、読み上げには必ず渡し、書影がない本では枠の中に書く
const cover = (book: BookProgress): Html =>
  book.cover === null
    ? html`<div class="cover"><span>${book.title}</span></div>`
    : html`${coverOf(book.cover)}<span class="unseen">${book.title}</span>`

const covers = (books: readonly BookProgress[]): Html =>
  html`<ul class="covers">
    ${books.map(
      (book) =>
        html`<li>
          <a href="/books/${book.id}">${cover(book)}<span>${chaptersOf(book)}</span></a>
        </li>`,
    )}
  </ul>`

const ALL_BOOKS = html`<a href="/books">すべて見る</a>`

const bookSection = (reading: readonly BookProgress[], unread: readonly BookProgress[]): Html => {
  // 出し分けで1つを選ぶだけで、順に渡す値がないので、if を並べる
  if (reading.length > 0) return section('読んでいる本', ALL_BOOKS, covers(reading))
  return unread.length > 0
    ? section(
        '次に読む本',
        ALL_BOOKS,
        html`${empty('いま読んでいる本はありません。Claudeに「この本を読み始める」と言うと、ここに残ります。')}
        ${covers(unread)}`,
      )
    : section('次に読む本', ALL_BOOKS, empty('まだ読んでいない本はありません。'))
}

// アプリを開いて最初に出す画面
export const home = (items: HomeItems, today: Day): Html =>
  html`<h1 class="unseen">ホーム</h1>
    ${yesterdaySection(items, today)}
    ${section('今日、ここまで', null, todayCard(items.counts, items.due, today))}
    ${articleSection(items.picked, items.turns)} ${bookSection(items.reading, items.unread)}
    <ul class="rows">
      <li><a href="/digests">まとめ</a></li>
    </ul>
    <script type="module" src="/another-article.js"></script>`
