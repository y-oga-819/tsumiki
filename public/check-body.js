// タスクの本文のチェック欄を、画面を開き直さずに送る
// このファイルが動かないときも、チェック欄はふつうのフォームとして送られ、開き直して付く

const form = document.querySelector('form.entry')
const notice = document.querySelector('.notice')

const show = (button, checked) => {
  button.name = checked ? 'uncheck' : 'check'
  button.setAttribute('aria-checked', String(checked))
}

// 付けられなければ、その理由を返す。付いたら null
const send = (press) =>
  // keepalive を付けると、押してすぐにほかのページへ移っても、最後まで送られる
  fetch(location.pathname, { method: 'POST', body: press, keepalive: true }).then(
    (response) =>
      response.ok
        ? null
        : response.status === 409
          ? '画面を開いたあとに本文が変わったので、チェックを変えられませんでした。'
          : 'チェックを保存できませんでした。',
    // 電波がないときのほかに、ログインが切れて、GitHubへ送られそうになったときも、ここに来る
    () => 'チェックを保存できませんでした。電波か、ログインが切れています。',
  )

form.addEventListener('submit', (event) => {
  event.preventDefault()
  const button = event.submitter
  const checked = button.name === 'check'
  // 押す前の名前で送るので、見た目を変える前に作る
  const press = new FormData(form, button)

  // 返事を待たずに見た目を変え、付けられなかったら戻す
  show(button, checked)
  notice.hidden = true
  // 同じ欄を続けて押して、2つの返事の順番が入れ替わらないように、返事が来るまで押せなくする
  button.disabled = true
  void send(press).then((reason) => {
    button.disabled = false
    if (reason === null) return
    show(button, !checked)
    notice.querySelector('span').textContent = reason
    notice.hidden = false
  })
})
