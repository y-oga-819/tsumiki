// 記事の一覧の終わりが近づいたら、続きを読み込んで、画面を開き直さずに足す
// このファイルが動かないときも、「続きを読み込む」はふつうのリンクとして、続きを足した一覧を開く

// 終わりが見える前に読み始める距離。指で速く送っても、待たされにくくする
const AHEAD = '800px'

const list = document.querySelector('.cards')

// リンクの先は、上から全部を並べた一覧。まだ出していないカードだけを足す
const add = (page, url) => {
  const cards = [...page.querySelectorAll('.cards > li')]
  list.append(...cards.filter((card) => !document.getElementById(card.id)))
  document.querySelector('.rest').replaceWith(page.querySelector('.rest'))
  // 1本を開いて戻ったときに、同じ本数を出し、同じ所から続きを見られるようにする
  history.replaceState(null, '', url.pathname + url.search)
}

const load = (url) =>
  fetch(url)
    .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
    .then((text) => add(new DOMParser().parseFromString(text, 'text/html'), url))
    .then(watch)
    // 電波がないか、ログインが切れている。リンクを残してあるので、押せば開き直せる
    .catch(() => {})

const bottom = new IntersectionObserver(
  (entries) =>
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach((entry) => {
        // 返事を待つ間に、同じ続きをもう1度読み込まない
        bottom.unobserve(entry.target)
        void load(new URL(entry.target.href))
      }),
  { rootMargin: AHEAD },
)

const watch = () => document.querySelectorAll('.rest a').forEach((link) => bottom.observe(link))

watch()
