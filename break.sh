# わざと壊し、どのテストが落ちるかを見る
try() {
  echo "===== $1"; sed -i "$3" "$2"
  git diff --quiet "$2" && { echo "壊せていない"; exit 1; }
  npx playwright test --timeout=6000 2>&1 | grep -E "✓|✘|^ +Error:|^ +(Expected|Received)"
  git checkout -q "$2"
}
try '保存先を間違える' public/check-body.js "s|fetch(location.pathname|fetch('/nowhere'|"
try '返事が来るまで、次を受け付けない' public/check-body.js "s|  event.preventDefault()|&; if (document.querySelector('button.check:disabled')) return|"
try '保存できなくても、戻さない' public/check-body.js "s|^    show(button, !checked)||"
try '知らせを出さない' public/check-body.js "s|notice.hidden = false||"
try 'スクリプトがないと押せないボタンにする' src/view/task-page.ts 's|^    class="check"|    type="button"\n&|'
try '同時に届いたときに、読み直さない' src/server/tasks.ts 's|\.orElse(() => checkTaskBody(db, id, press))||'
