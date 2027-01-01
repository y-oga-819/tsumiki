import MarkdownIt from 'markdown-it'
import type { Html } from '../html'

// 文章の中のタグは、ただの文字にする(初めからの設定)。画像は、ほかのサイトへ読みに行くので出さない
const markdown = new MarkdownIt().disable('image')

export const fromMarkdown = (text: string): Html => ({ html: markdown.render(text) })
