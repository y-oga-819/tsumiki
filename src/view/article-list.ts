import {
  type Article,
  type ArticleCount,
  type Finished,
  markOf,
  type ReadingState,
} from '../domain/article'
import { html, type Html } from '../html'
import { articleFlow } from './article-flow'
import { type Card, cards, label, links, listPage } from './cards'
import { shortDate } from './date'

// 一覧に出す分だけの記事
export type ArticleItem = Pick<
  Article,
  'id' | 'title' | 'url' | 'genre' | 'foundBy' | 'summary' | 'addedAt' | 'xPost'
> & {
  state: ReadingState['state']
  rating: Finished['rating']
}

const CHOICES = [
  { name: 'すべて', path: '/articles' },
  { name: 'あとで読む', path: '/articles/later' },
  { name: '読んだ', path: '/articles/finished' },
  { name: 'Xで紹介済み', path: '/articles/x' },
] as const

type Choice = (typeof CHOICES)[number]['name']

// 「すべて」では、読み終えた記事と見送った記事に done を付け、題名を薄くして、まだの記事を目立たせる
const progress = (chosen: Choice, item: ArticleItem): Html | null =>
  chosen === 'すべて' && item.state !== 'あとで読む'
    ? label('done', item.rating ?? item.state)
    : label('rating', item.rating)

// 概要がまだなければ、Xに投稿したときの本人の言葉を「」に入れて出す
const summaryOf = (item: ArticleItem): string | null =>
  item.summary ?? (item.xPost?.comment ? `「${item.xPost.comment.trim()}」` : null)

const card =
  (chosen: Choice) =>
  (item: ArticleItem): Card => ({
    path: `/articles/${item.id}`,
    cover: null,
    title: item.title,
    summary: summaryOf(item),
    details: html`${label('genre', item.genre)} ${label('mark', markOf(item))}
      <span class="site">${new URL(item.url).host}</span>
      <span>${shortDate(item.addedAt)}</span>
      ${progress(chosen, item)}`,
  })

// まだ読んでいない記事のカード。ホームにも出す
export const unreadCard = card('あとで読む')

// 1度に足す本数
export const STEP = 50

// 続きがあれば、足したあとの一覧を開くリンク。今の最後の記事の所まで、画面を動かす
const rest = (shown: readonly ArticleItem[], hasMore: boolean): Html | string | null => {
  // あるかを確かめてから、その識別子を使うので、つながずに名前を付けて持つ
  const last = shown.at(-1)
  if (hasMore && last) {
    return html`<a href="?shown=${shown.length + STEP}#/articles/${last.id}">続きを読み込む</a>`
  }
  return shown.length > STEP ? `ここまでで全部です(${shown.length}本)。` : null
}

export const articleList = (
  chosen: Choice,
  found: { articles: readonly ArticleItem[]; hasMore: boolean },
  // 図に使う。絞り込みを変えても、いつも全部の記事の本数
  counts: readonly ArticleCount[],
): Html =>
  html`${listPage({
      heading: '記事',
      choices: html`${articleFlow(counts)}
        <nav class="choices">${links(chosen, CHOICES)}</nav>`,
      list: cards(found.articles.map(card(chosen))),
      empty: chosen === 'すべて' ? '記事は、まだありません。' : `「${chosen}」の記事はありません。`,
      rest: rest(found.articles, found.hasMore),
    })}
    <script type="module" src="/load-more.js"></script>`
