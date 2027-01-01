import { Result } from '../result'

// 文章の before を after に置き換える。書き足すときも、すぐ上の文章を before に入れる
export type TextChange = { before: string; after: string }

export type TextChangeRefusal = '直す所がない' | '直す所が2つ以上ある'

// 文章を1か所だけ直す。どこを直すのか1つに決まらなければ、直さずに理由を返す
export const changeText = (text: string, change: TextChange): Result<string, TextChangeRefusal> => {
  // before で切り分ける。2つに分かれたら、before は1か所だけにある
  const pieces = text.split(change.before)
  // Result.chain でつなぐと、答えがPromiseになる。ここは待つ所のない計算だけなので、つながずに if で返す
  if (pieces.length === 1) return Result.fail('直す所がない')
  if (pieces.length > 2) return Result.fail('直す所が2つ以上ある')
  // 書き足したあとに、同じ呼び出しがもう1度届いたとき。before はまだあるので、止めないと2回書き足す
  if (change.after.includes(change.before) && text.includes(change.after)) return Result.ok(text)
  return Result.ok(pieces.join(change.after))
}
