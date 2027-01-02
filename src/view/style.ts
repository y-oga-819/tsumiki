// どのページにも付けるスタイル。明るい画面と暗い画面の色は、light-dark で並べて書く
export const STYLE = `
:root {
  color-scheme: light dark;
  --text: light-dark(#1b1b1d, #ececee);
  --quiet: light-dark(#66666b, #a2a2a8);
  --line: light-dark(#dededf, #37373b);
  --page: light-dark(#ffffff, #161618);
  --chosen: light-dark(#ececee, #303034);
  --link: light-dark(#0b5cad, #7db7ff);
  --table: light-dark(#f1f2f4, #0e0e10);
  --card: light-dark(#ffffff, #1d1d20);
  /* 記事を見分ける印の色。図の帯と、一覧の印にだけ使う */
  --self: light-dark(#1d7a4c, #2f9a66);
  --claude: light-dark(#d9701f, #d9762c);
  --x: light-dark(#7a55c7, #8f6fe0);
}
/* キーボードやリンクで進んだ先が、上の帯と下のメニューに隠れないようにする */
html { scroll-padding: 3.5rem 0 6rem; }
body {
  --side: 1.25rem;
  font: 17px/1.7 system-ui;
  color: var(--text);
  background: var(--page);
  max-width: 40rem;
  margin: 0 auto;
  /* 横に倒したときは、カメラの切り欠きに重ならないようにする。下は、メニューの高さの分も空ける */
  padding: 1.5rem max(var(--side), env(safe-area-inset-right)) calc(6rem + env(safe-area-inset-bottom)) max(var(--side), env(safe-area-inset-left));
  overflow-wrap: anywhere;
}
h1 { font-size: 1.5rem; line-height: 1.4; margin: 0 0 1rem; }
button { font: inherit; min-height: 48px; padding: 0 1.25rem; margin: .5rem .5rem 0 0; }
/* 4つ並んでも、iPhoneの幅に入るようにする。入らない幅では、次の行へ送る */
.choices { display: flex; flex-wrap: wrap; gap: .375rem; margin-bottom: .5rem; font-size: .8125rem; }
.choices a {
  min-height: 40px;
  padding: 0 .75rem;
  white-space: nowrap;
  display: flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 20px;
  color: var(--quiet);
  text-decoration: none;
}
.choices a[aria-current] { color: var(--text); background: var(--card); font-weight: 600; }
/* 一覧のページ。机のように色を敷き、その上にカードを並べる。見出しを画面に出さないのは一覧だけなので、それを目印にする */
body:has(> .unseen) { --side: .75rem; background: var(--table); }
/* 上の帯(44pxと、下の線の1px)のすぐ下から、中身を始める */
body:has(> .top-bar) { padding-top: calc(45px + .5rem + env(safe-area-inset-top)); }
/* 上の帯。iPhoneのホーム画面に置いたアプリでは、iOSが、時計の下の30pxほどをぼかす。
   画面の上に、幅いっぱいの、透けない帯を固定しておくと、ぼかす代わりに、時計の段まで帯の色で塗られる。
   そのため、position: fixed と、透けない背景の色は外さない。backdrop-filter も使わない */
.top-bar {
  position: fixed;
  inset: 0 0 auto;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: .5rem;
  height: 44px;
  /* 広い画面でも、中身と左の端をそろえる */
  padding: env(safe-area-inset-top) max(var(--side), env(safe-area-inset-right), 50% - 20rem + var(--side)) 0 max(var(--side), env(safe-area-inset-left), 50% - 20rem + var(--side));
  background: inherit;
  border-bottom: 1px solid var(--line);
  font-weight: 700;
}
.top-bar img { border-radius: 7px; }
/* 画面には出さず、読み上げにだけ使う */
.unseen { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); }
/* minmax(0, 1fr) は、サイト名が長くても、カードを画面の幅より広げない指定 */
:is(.cards, .tasks) { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: .5rem; }
:is(.cards, .tasks) > li { position: relative; padding: .625rem .875rem .75rem; background: var(--card); border-radius: 12px; }
:is(.cards, .tasks) h2 { font-size: 1rem; line-height: 1.4; margin: .25rem 0 0; }
.cards .summary { font-size: .875rem; line-height: 1.5; color: var(--quiet); margin: .125rem 0 0; }
/* 長い題名と概要は、2行で切る */
.cards :is(h2, .summary) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.cards .details { display: flex; align-items: center; gap: .5rem; margin: 0; font-size: .75rem; line-height: 1.5; white-space: nowrap; }
.cover { border-radius: 4px; background: var(--chosen); }
/* 一覧の書影。カードの左の空けた所に置く。縦横の比が違う本は、端を切って大きさをそろえる */
.cards li:has(.cover) { padding-left: 4.75rem; min-height: 78px; }
.cards .cover { position: absolute; left: .625rem; top: .625rem; width: 56px; height: 78px; object-fit: cover; }
/* 「No Image」を枠の真ん中に出す */
div.cover { display: grid; place-content: center; font-size: .75rem; line-height: 1.3; text-align: center; color: var(--quiet); }
.site { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
:is(.rating, .done) { margin-left: auto; font-weight: 600; color: var(--text); }
.cards li:has(.done) h2 { font-weight: 400; color: var(--quiet); }
[data-label='自分'] { --mark: var(--self); }
[data-label='Claude'] { --mark: var(--claude); }
[data-label='Xで紹介済み'] { --mark: var(--x); }
.mark::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: .25rem; border-radius: 50%; background: var(--mark); }
/* 記事の一覧の頭の、サンキー図。色は、記事の印があるものにだけ付ける */
.flow { display: block; box-sizing: border-box; width: 100%; margin-bottom: .5rem; padding: .5rem .75rem; background: var(--card); border-radius: 12px; font-size: 12px; fill: var(--quiet); }
.flow :is(path, rect) { fill: var(--mark, var(--quiet)); }
.flow path { opacity: .3; }
.flow path[data-to='読んだ'] { opacity: .6; }
.flow tspan { font-weight: 700; fill: var(--text); }
:is(.genre, .kind) { padding: 0 .375rem; border-radius: 5px; font-weight: 600; }
.genre[data-label='仕事'] { color: light-dark(#1d4b8a, #a9cbf7); background: light-dark(#dbe8fb, #1f3a5c); }
.genre[data-label='開発'] { color: light-dark(#17603c, #9adbb5); background: light-dark(#d5efdf, #1b4030); }
.genre[data-label='ゲーム'] { color: light-dark(#5b35a0, #cdb6f5); background: light-dark(#e8defa, #3b2c5c); }
.genre[data-label='家族'] { color: light-dark(#8f4309, #f5bd92); background: light-dark(#fde3cf, #55311a); }
.genre[data-label='学習'] { color: light-dark(#6e5600, #ecd57e); background: light-dark(#fbedb8, #4a3e12); }
.kind:is([data-label='日記'], [data-label='Macが要る']) { color: light-dark(#4a4a50, #c8c8ce); background: light-dark(#e9e9ec, #38383d); }
.kind[data-label='週報'] { color: light-dark(#8a2457, #f3adcb); background: light-dark(#fbdcea, #54213a); }
.tasks .details { display: flex; align-items: center; gap: .5rem; margin: 0; font-size: .75rem; line-height: 1.5; white-space: nowrap; }
/* タスク。左の丸を押すと終わる。丸は小さく見せて、指で押せる広さは44pxにする。続けて押しても、画面が拡大しないようにする */
.tasks > li { display: flex; padding-left: .25rem; }
.tasks > li > div { flex: 1; min-width: 0; }
.check { flex: none; width: 44px; min-height: 44px; margin: 0; padding: 0; border: 0; background: none; cursor: pointer; touch-action: manipulation; }
.check::before {
  content: '';
  display: block;
  box-sizing: border-box;
  width: 24px;
  height: 24px;
  margin: auto;
  border: 2px solid var(--quiet);
  border-radius: 50%;
  font: 700 14px/20px system-ui;
  text-align: center;
}
.check:is([name='reopen'], [name='uncheck'])::before { content: '✓'; color: var(--card); background: var(--quiet); }
.tasks > li:has([name='reopen']) h2 { color: var(--quiet); }
.finished-today > h2 { font-size: .8125rem; color: var(--quiet); margin: 1.5rem 0 .5rem .25rem; }
/* 登録してからの日数。右の端に、ほかと同じ色で小さく出す */
.age { margin-left: auto; }
/* タスクのメモ。開くページがないので、途中で切らずに全部出す */
.memo { font-size: .875rem; line-height: 1.5; color: var(--quiet); }
.memo > * { margin: .25rem 0 0; }
/* タスクを開いた画面では、線の上の余白が空きすぎないようにする */
.headline > p { margin: 0; }
.memo :is(ul, ol) { padding-left: 1.25rem; }
/* カードのどこを押しても開く */
.cards a { color: inherit; text-decoration: none; }
.cards a::after { content: ''; position: absolute; inset: 0; }
.details { font-size: .8125rem; color: var(--quiet); }
a { color: var(--link); }
.back { display: inline-flex; align-items: center; min-height: 44px; }
.as-written { white-space: pre-wrap; }
article h2 { font-size: 1.25rem; line-height: 1.5; margin: 2.5rem 0 .5rem; }
.guide h3, .guide h4 { font-size: 1.0625rem; line-height: 1.5; margin: 1.75rem 0 .5rem; }
.guide :is(h1, h2) { font-size: 1.125rem; }
.guide > h2:first-child { font-size: 1.25rem; }
/* ひとことと本文の境目が分かるように、線で分ける */
.headline { color: var(--quiet); margin: 0 0 1.5rem; padding-bottom: 1.25rem; border-bottom: 1px solid var(--line); }
/* 日記と週報の見出しは、ページの題名より小さくする */
.entry :is(h1, h2, h3) { line-height: 1.5; margin: 1.75rem 0 .5rem; }
.entry h1 { font-size: 1.25rem; margin-top: 2.5rem; }
.entry h2 { font-size: 1.125rem; }
.entry h3 { font-size: 1.0625rem; }
article :is(ul, ol) { padding-left: 1.5rem; }
article li { margin: .25rem 0; }
/* 本文のチェック欄。タスクを終わらせる丸と見分けられるように、四角にする。押せる広さは44px */
.check[role='checkbox'] { position: absolute; left: -1.5rem; top: 0; scroll-margin-top: 40vh; }
.check[role='checkbox']::before { border-radius: 6px; }
li:has(> .check, > p:first-child > .check) { position: relative; list-style: none; box-sizing: border-box; min-height: 44px; margin: 0; padding: 7px 0 7px calc(44px - 1.5rem); }
/* 番号は消さずに残し、その右にチェック欄を置く */
ol > li:has(> .check, > p:first-child > .check) { list-style: decimal; padding-left: 44px; }
ol > li > .check, ol > li > p:first-child > .check { left: 0; }
li > p:first-child:has(> .check) { margin-top: 0; }
/* チェックを保存できなかったときの知らせ。長い本文の途中でも見えるように、メニューのすぐ上に重ねる */
.notice { position: fixed; inset: auto 1rem calc(5rem + env(safe-area-inset-bottom)); margin: 0 auto; max-width: 38rem; box-sizing: border-box; padding: .75rem 1rem .25rem; background: var(--card); border: 1px solid var(--quiet); border-radius: 12px; }
.notice a { display: flex; align-items: center; min-height: 44px; }
/* しまった画像。横幅に合わせて縮め、押すと元の大きさで開く */
article img { display: block; max-width: 100%; height: auto; margin: 1rem 0; border-radius: 8px; }
blockquote { margin: 1rem 0; padding: 0 1rem; color: var(--quiet); }
code { font: .875em ui-monospace, monospace; }
/* 長い行と広い表は、折り返さずに横へ動かして読む */
pre, table { display: block; max-width: 100%; overflow-x: auto; }
pre { padding: .75rem 1rem; background: var(--chosen); border-radius: 8px; }
table { border-collapse: collapse; font-size: .9375rem; }
:is(th, td) { padding: .5rem .75rem; border: 1px solid var(--line); text-align: left; vertical-align: top; min-width: 6rem; }
/* 本のページの上。左に書影、右に題名を並べる */
.book { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 1rem; align-items: start; margin-bottom: 1rem; }
.book h1 { font-size: 1.375rem; margin: 0 0 .5rem; }
.book .details { margin: 0; }
/* 書影は切らずに全部見せる。読み込むまでは、よくある本の比で場所を空けておき、下の文章を動かさない */
.book .cover { width: 96px; height: auto; margin: 0; aspect-ratio: auto 12 / 17; }
/* 本の章。1章ごとに線で区切る */
.chapter { padding: .75rem 0; border-top: 1px solid var(--line); }
.chapter h3 { font-size: 1.0625rem; line-height: 1.5; margin: 0; }
.chapter p { margin: .375rem 0 0; }
summary { min-height: 44px; display: flex; align-items: center; color: var(--link); cursor: pointer; }
summary::before { content: '＋'; margin-right: .5rem; }
[open] > summary::before { content: '−'; }
summary::-webkit-details-marker { display: none; }
:is(.empty, .rest) { color: var(--quiet); }
.rest { text-align: center; }
.rest a { display: grid; place-items: center; min-height: 48px; text-decoration: none; }
/* ホームの、一覧の見出しと、その一覧へのリンク */
.heading { display: flex; align-items: center; justify-content: space-between; min-height: 44px; padding: 0 .25rem; font-size: .8125rem; }
.heading h2 { font-size: inherit; margin: 0; color: var(--quiet); }
.heading a { display: flex; align-items: center; min-height: 44px; text-decoration: none; }
section:has(> .heading) { margin-bottom: .75rem; }
section > .empty { margin: 0 .25rem .5rem; font-size: .875rem; line-height: 1.5; }
/* ホームの、細い行をまとめて載せる1枚の紙 */
.sheet { background: var(--card); border-radius: 12px; }
:is(.journal, .to-read) { list-style: none; margin: 0; padding: 0; }
:is(.to-read > li + li, .journal > li, .due) { border-top: 1px solid var(--line); }
/* 昨日と今日の数字。同じ幅で横に並べる。グラフだけは、2つ分の幅にする */
.tiles { display: flex; align-items: center; padding: .5rem .25rem; font-size: .75rem; line-height: 1.4; text-align: center; color: var(--quiet); }
.tiles p { flex: 1; margin: 0; }
.tiles b { display: block; font-size: 1.375rem; line-height: 1.3; color: var(--text); }
/* 前の日より増えたら緑にする。右端のタスクは、増えてもうれしい数ではないので、色を付けない */
.tiles p:not(:last-child) .more { font-weight: 600; color: light-dark(#17603c, #9adbb5); }
.chart { flex: 2; padding: 0 .5rem; border-left: 1px solid var(--line); }
.chart > div { display: flex; gap: 3px; align-items: end; height: 46px; margin-bottom: 3px; }
/* 棒の上の数字。12pxより小さい字を使うのは、ここだけ */
.chart span { flex: 1; font-size: .625rem; line-height: 1.2; }
.chart i { display: block; min-height: 2px; border-radius: 2px 2px 0 0; background: var(--quiet); opacity: .45; }
/* いちばん右の、今日の棒だけを濃くする */
.chart span:last-child { font-weight: 700; color: var(--text); }
.chart span:last-child i { background: var(--link); opacity: 1; }
/* 期限が近いタスク */
.due { display: flex; align-items: center; gap: .5rem; min-height: 44px; padding: 0 .875rem; font-size: .9375rem; color: inherit; text-decoration: none; }
.due b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; }
.due span { flex: none; font-size: .8125rem; color: var(--quiet); }
.due .kind { font-size: .75rem; color: light-dark(#8f4309, #f5bd92); background: light-dark(#fde3cf, #55311a); }
/* 日記と週報。題名は1行で切る */
.journal a { display: flex; align-items: center; gap: .5rem; min-height: 44px; padding: .25rem .875rem; font-size: .9375rem; line-height: 1.4; color: inherit; text-decoration: none; }
.journal .kind { flex: none; font-size: .75rem; line-height: 1.5; }
.journal .kind + span { min-width: 0; }
.journal :is(.period, b) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.journal .period { font-size: .75rem; font-weight: 400; color: var(--quiet); }
/* 読む記事。上の段に、印、一覧、別の1本。下の段に、題名を2行まで出す。行のどこを押しても、記事を開く */
.to-read > li { position: relative; padding: 0 .375rem .625rem .875rem; }
.to-read .details { display: flex; align-items: center; height: 38px; font-size: .75rem; }
.to-read .mark { margin-right: auto; }
.to-read h3 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: 0 .5rem 0 0; font-size: .9375rem; line-height: 1.4; }
.to-read h3 a { color: inherit; text-decoration: none; }
.to-read h3 a::after { content: ''; position: absolute; inset: 0; }
/* 記事を開くリンクが行の全体を覆うので、絵のリンクは、その手前に置く */
.icon { position: relative; z-index: 1; flex: none; display: grid; place-items: center; width: 44px; height: 44px; }
.icon svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
/* 次の1本を待つ間、押した矢印を回す。動きを減らす設定の人には、回さずに薄くする */
.turning svg { animation: turn .6s linear infinite; }
@keyframes turn { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .turning svg { animation: none; opacity: .4; } }
/* 本の書影を横に並べ、入らない分は横に送って見る */
.covers { list-style: none; display: flex; gap: .625rem; margin: 0 calc(-1 * var(--side)); padding: 0 var(--side); overflow-x: auto; scrollbar-width: none; }
.covers a { display: block; position: relative; width: 78px; font-size: .75rem; line-height: 1.5; text-align: center; color: inherit; text-decoration: none; }
.covers .cover { display: grid; box-sizing: border-box; width: 78px; height: 110px; object-fit: cover; overflow: hidden; }
.covers div.cover { padding: .375rem; }
/* 書影がない本の題名。枠に入るのは6行(30字ほど)なので、長い題名は、頭から出して「…」で切る */
.covers div.cover > span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 6; overflow: hidden; }
/* ホームの、ほかのページへ進む行 */
.rows { list-style: none; margin: 1rem 0 0; padding: 0; background: var(--card); border-radius: 12px; }
.rows a { display: flex; align-items: center; justify-content: space-between; min-height: 56px; padding: 0 1rem; color: inherit; text-decoration: none; }
.rows a::after { content: '›'; color: var(--quiet); }
/* 画面の下のメニュー。本文やカードより手前に置く */
.menu {
  position: fixed;
  inset: auto 0 0;
  z-index: 1;
  display: flex;
  justify-content: center;
  padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  background: var(--card);
  border-top: 1px solid var(--line);
}
.menu a {
  flex: 1;
  max-width: 6rem;
  min-height: 58px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  font-size: .75rem;
  line-height: 1.3;
  color: var(--quiet);
  text-decoration: none;
}
.menu a[aria-current] { color: var(--text); font-weight: 600; }
.menu svg { box-sizing: border-box; width: 52px; height: 26px; padding: 1px 14px; border-radius: 13px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.menu a[aria-current] svg { background: var(--chosen); }
/* ホームだけは、丸で囲んで、メニューの上に少しはみ出させる */
.menu a[href='/'] svg { width: 50px; height: 50px; margin-top: -20px; padding: 12px; border: 1.5px solid var(--line); border-radius: 50%; background: var(--card); color: var(--text); }
.menu a[href='/'][aria-current] svg { border-color: var(--text); background: var(--text); color: var(--card); }
`
