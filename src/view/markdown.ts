import MarkdownIt from 'markdown-it'
import { toImageId } from '../domain/image-id'
import { html, type Html } from '../html'

// tsumikiにしまった画像のURLか
const isOurImage = (url: string) =>
  url.startsWith('/images/') && toImageId(url.slice('/images/'.length)) !== null

// しまった画像だけを、絵として出す。押すと、画像だけを大きく開ける
// ほかのサイトの画像は、開いただけで読みに行ってしまうので、リンクにする
const imageOrLink = (url: string, description: string) =>
  isOurImage(url)
    ? html`<a href="${url}"><img src="${url}" alt="${description}" loading="lazy" /></a>`
    : html`<a href="${url}">${description || url}</a>`

// 文章の中のタグは、ただの文字にする(初めからの設定)
const markdown = new MarkdownIt()

// markdown-it には、出し方を変えた新しいものを作る方法がないので、作った直後に1度だけ書き換える
Object.assign(markdown.renderer.rules, {
  // 文章は部品(token)に分けて渡される。index番目が今の画像で、srcがURL、contentが説明
  image: (tokens, index) => {
    const token = tokens[index]
    // srcは、型の上では数字のこともあるので、文字にそろえる
    return imageOrLink(String(token?.attrGet('src') ?? ''), token?.content ?? '').html
  },
} satisfies typeof markdown.renderer.rules)

export const fromMarkdown = (text: string): Html => ({ html: markdown.render(text) })
