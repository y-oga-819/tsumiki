// どのページにも付けるスタイル。明るい画面と暗い画面の色は、light-dark で並べて書く
export const STYLE = `
:root {
  color-scheme: light dark;
  --text: light-dark(#1b1b1d, #ececee);
  --quiet: light-dark(#66666b, #a2a2a8);
  --line: light-dark(#dededf, #37373b);
  --page: light-dark(#ffffff, #161618);
  --chosen: light-dark(#ececee, #303034);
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
.articles li { padding: 1rem 0; border-bottom: 1px solid var(--line); }
.articles h2 { font-size: 1.0625rem; line-height: 1.5; margin: 0; }
.articles p { font-size: .9375rem; margin: .25rem 0 0; }
.articles .details { font-size: .8125rem; color: var(--quiet); }
.empty { color: var(--quiet); }
`
