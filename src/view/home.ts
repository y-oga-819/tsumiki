import { html, type Html } from '../html'
import { type ArticleItem, unreadCard } from './article-list'
import { cards } from './cards'

// ホーム。昨日と今日の数字や、日記を並べる画面ができるまでは、
// あとで読む記事の新しいものと、メニューにない「まとめ」へのリンクだけを出す
export const home = (unread: readonly ArticleItem[]): Html =>
  html`<h1 class="unseen">ホーム</h1>
    <section>
      <div class="heading">
        <h2>あとで読む</h2>
        <a href="/articles/later">すべて見る</a>
      </div>
      ${cards(unread.map(unreadCard)) ?? html`<p class="empty">あとで読む記事はありません。</p>`}
    </section>
    <ul class="rows">
      <li><a href="/digests">まとめ</a></li>
    </ul>`
