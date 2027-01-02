// ホームの「読む記事」の矢印を押したとき、画面を開き直さずに、読む記事の所だけを替える
// このファイルが動かないときも、矢印はふつうのリンクとして、次の1本を出したホームを開く

const WAITING = 'aria-busy'

// 届いたホームから、読む記事の所だけを取り出して置き換える
const replace = (place, page, pressed) => {
  const next = page.getElementById(place.id)
  place.replaceWith(next)
  // 続けて押せるように、押したのと同じ印の矢印を選んだままにする
  next.querySelector(`.another[aria-label="${pressed.ariaLabel}"]`)?.focus({ preventScroll: true })
  // 記事を開いて戻ったときに、同じ記事を出す
  const url = new URL(pressed.href)
  history.replaceState(null, '', url.pathname + url.search)
}

const load = (place, pressed) =>
  fetch(pressed.href)
    .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
    .then((text) => replace(place, new DOMParser().parseFromString(text, 'text/html'), pressed))
    // 電波がないか、ログインが切れている。ふつうのリンクと同じように開いて、何が起きたかを見せる
    .catch(() => location.assign(pressed.href))

document.addEventListener('click', (event) => {
  const pressed = event.target.closest('.another')
  // 新しいタブで開くときなど、キーと一緒に押したときは、ブラウザに任せる
  if (!pressed || event.ctrlKey || event.metaKey || event.shiftKey) return
  event.preventDefault()

  const place = document.getElementById('to-read')
  // 返事を待つ間に押すと、先に押した分が消えるので、受け付けない
  if (place.hasAttribute(WAITING)) return
  place.setAttribute(WAITING, 'true')
  pressed.classList.add('turning')
  void load(place, pressed)
})
