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
}
body {
  font: 17px/1.7 system-ui;
  color: var(--text);
  background: var(--page);
  max-width: 40rem;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 4rem;
  overflow-wrap: anywhere;
}
h1 { font-size: 1.5rem; line-height: 1.4; margin: 0 0 1rem; }
button { font: inherit; min-height: 48px; padding: 0 1.25rem; margin: .5rem .5rem 0 0; }
.tabs { display: flex; gap: .5rem; margin-bottom: .5rem; }
.tabs a {
  min-height: 44px;
  padding: 0 1rem;
  display: flex;
  align-items: center;
  border-radius: 8px;
  color: var(--quiet);
  text-decoration: none;
}
.tabs a[aria-current] { color: var(--text); background: var(--chosen); font-weight: 600; }
.articles { list-style: none; margin: 0; padding: 0; }
.articles li { position: relative; padding: 1rem 0; border-bottom: 1px solid var(--line); }
.articles h2 { font-size: 1.0625rem; line-height: 1.5; margin: 0; }
.articles p { font-size: .9375rem; margin: .25rem 0 0; }
/* 行のどこを押しても開く */
.articles a { color: inherit; text-decoration: none; }
.articles a::after { content: ''; position: absolute; inset: 0; }
.details { font-size: .8125rem; color: var(--quiet); }
.articles .details { font-size: .8125rem; }
a { color: var(--link); }
.back { display: inline-flex; align-items: center; min-height: 44px; }
.as-written { white-space: pre-wrap; }
article h2 { font-size: 1.25rem; line-height: 1.5; margin: 2.5rem 0 .5rem; }
.guide h3, .guide h4 { font-size: 1.0625rem; line-height: 1.5; margin: 1.75rem 0 .5rem; }
.guide :is(h1, h2) { font-size: 1.125rem; }
.guide > h2:first-child { font-size: 1.25rem; }
article :is(ul, ol) { padding-left: 1.5rem; }
article li { margin: .25rem 0; }
blockquote { margin: 1rem 0; padding: 0 1rem; color: var(--quiet); }
code { font: .875em ui-monospace, monospace; }
/* 長い行と広い表は、折り返さずに横へ動かして読む */
pre, table { display: block; max-width: 100%; overflow-x: auto; }
pre { padding: .75rem 1rem; background: var(--chosen); border-radius: 8px; }
table { border-collapse: collapse; font-size: .9375rem; }
:is(th, td) { padding: .5rem .75rem; border: 1px solid var(--line); text-align: left; vertical-align: top; min-width: 6rem; }
.empty { color: var(--quiet); }
`
