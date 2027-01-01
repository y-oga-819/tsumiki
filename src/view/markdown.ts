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

// markdown-it には、出し方を変えた新しいものを作る方法がないので、作った直後に1度だけ書き換える
Object.assign(markdown.renderer.rules, {
  image: (tokens, index) => imageOrLink(urlOf(tokens[index]), descriptionOf(tokens[index])).html,
} satisfies typeof markdown.renderer.rules)

export const fromMarkdown = (text: string): Html => ({ html: markdown.render(text) })
