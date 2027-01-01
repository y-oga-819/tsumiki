import { AsyncResult, ok } from '../result'

// 本文のチェック欄を1つ押したこと
export type CheckPress = {
  // 本文の何行目か。0から数える
  line: number
  // 付けるなら true、外すなら false
  checked: boolean
  // 画面を開いたときの、本文の指紋
  fingerprint: string
}

// 行に分ける。つなげば元の文章に戻るように、改行は行の終わりに残す。改行の数え方は markdown-it と同じ
const toLines = (text: string): string[] => text.split(/(?<=\n|\r(?!\n))/)

// 箇条書きの印のすぐあとにある [ ] か [x]。引用や、1行に重ねた箇条書きの中にもある
const CHECK = /^((?:[\s>]|[-+*]\s|\d{1,9}[.)]\s)*\[)[ xX](?=\][ \t])/

// チェックを全部外した本文から作る、短い文字。チェックのほかが1文字でも変わると、違うものになる
export const fingerprintOf = (text: string): Promise<string> =>
  crypto.subtle
    .digest('SHA-256', new TextEncoder().encode(text.replace(/\[[xX]\]/g, '[ ]')))
    .then((digest) => new Uint8Array(digest).toHex())

// 押した行の1文字だけを変える。もう同じ状態なら、変わらない
// 画面を開いたあとに本文が変わっていたら、同じ行が別の手順になっているかもしれないので、変えずに止まる
export const pressCheck = (
  text: string,
  press: CheckPress,
): AsyncResult<string, '本文が変わっていた'> =>
  AsyncResult.from(
    fingerprintOf(text).then((now) =>
      ok(toLines(text))
        .failIf(
          (lines) => now !== press.fingerprint || !CHECK.test(lines[press.line] ?? ''),
          '本文が変わっていた',
        )
        .map((lines) =>
          lines
            .map((line, index) =>
              index === press.line ? line.replace(CHECK, `$1${press.checked ? 'x' : ' '}`) : line,
            )
            .join(''),
        ),
    ),
  )
