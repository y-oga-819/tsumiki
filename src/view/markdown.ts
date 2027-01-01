import MarkdownIt, { type Token } from 'markdown-it'
import { toImageId } from '../domain/image-id'
import { html, type Html } from '../html'

// tsumikiにしまった画像のURLか
const isOurImage = (url: string): boolean =>
  url.startsWith('/images/') && toImageId(url.slice('/images/'.length)).some

// しまった画像だけを、絵として出す。押すと、画像だけを大きく開ける
// ほかのサイトの画像は、開いただけで読みに行ってしまうので、リンクにする
const imageOrLink = (url: string, description: string): Html =>
  isOurImage(url)
    ? html`<a href="${url}"><img src="${url}" alt="${description}" loading="lazy" /></a>`
    : html`<a href="${url}">${description || url}</a>`

// markdown-it は、文章を部品(token)に分けて渡してくる。次の2つは、画像の部品から、URLと説明を取り出す
// 型の上では、部品がないことも、URLが数字のこともあるので、文字にそろえる
const urlOf = (image: Token | undefined): string => String(image?.attrGet('src') ?? '')
const descriptionOf = (image: Token | undefined): string => image?.content ?? ''

// 文章の中のタグは、ただの文字にする(初めからの設定)
const markdown = new MarkdownIt()

// 文章を組み立てるときに渡す、チェック欄の文字と、その代わりに出すHTML
type Buttons = { buttons?: ReadonlyMap<Token | undefined, Html> }

// markdown-it には、出し方を変えた新しいものを作る方法がないので、作った直後に1度だけ書き換える
Object.assign(markdown.renderer.rules, {
  image: (tokens, index) => imageOrLink(urlOf(tokens[index]), descriptionOf(tokens[index])).html,
  // チェック欄の文字だけは、渡されたHTMLに替える。ほかの文字は、初めからの動きと同じ
  text: (tokens, index, _, env) =>
    (env as Buttons | undefined)?.buttons?.get(tokens[index])?.html ??
    html`${tokens[index]?.content ?? ''}`.html,
} satisfies typeof markdown.renderer.rules)

export const fromMarkdown = (text: string): Html => ({ html: markdown.render(text) })

// 文章の中の [ ] か [x]。箇条書きの項目の先頭にあるものだけを数える
export type Check = {
  // 文章の何行目か。0から数える
  line: number
  checked: boolean
  // 項目の文。読み上げに使う
  label: string
}

const MARK = /^\[([ xX])\][ \t]+/

// 項目の先頭の文字(token)と、そこから読んだチェック欄。コードの囲みの中は、項目にならないので入らない
const checksIn = (tokens: readonly Token[]): { text: Token; check: Check }[] =>
  tokens.flatMap((token, index) => {
    // 下で2回ずつ使うので、つながずに名前を付けて持つ
    const text = token.children?.[0]
    // 書いたままの文(token.content)で見る。\[ ] と書いて文字として出すものを、数えないため
    const mark = text?.type === 'text' ? MARK.exec(token.content) : null
    // 項目の始まり、段落の始まり、段落の中身、の順に並ぶ
    return text && mark && tokens[index - 2]?.type === 'list_item_open'
      ? [
          {
            text,
            check: {
              line: token.map?.[0] ?? NaN,
              checked: mark[1] !== ' ',
              label: (token.children ?? [])
                .map((part) => part.content)
                .join('')
                .slice(mark[0].length),
            },
          },
        ]
      : []
  })

// チェック欄を、渡した関数が作るボタンに替えて出す
export const fromMarkdownWithChecks = (text: string, button: (check: Check) => Html): Html => {
  // チェック欄を探すときと、組み立てるときの2回使うので、名前を付けて持つ
  const tokens = markdown.parse(text, {})
  const buttons = new Map(
    checksIn(tokens).map((found) => [
      found.text,
      html`${button(found.check)}${found.text.content.replace(MARK, '')}`,
    ]),
  )
  return { html: markdown.renderer.render(tokens, markdown.options, { buttons }) }
}
