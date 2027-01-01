// HTMLの部品。html`…` か、view/markdown.ts の fromMarkdown でだけ作る
export type Html = { readonly html: string }

type Part = string | number | Html | null | readonly Part[]

const SAFE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

const escape = (text: string): string =>
  text.replace(/[&<>"']/g, (letter) => SAFE[letter] ?? letter)

const render = (part: Part): string => {
  // 中身の種類で1つを選ぶだけで、順に渡す値がないので、if を並べる
  if (part === null) return ''
  if (typeof part !== 'object') return escape(String(part))
  return 'html' in part ? part.html : part.map(render).join('')
}

// 埋め込んだ文字は、タグとして働かない形に変える。html`…` で作った部品だけが、タグのまま入る
export const html = (texts: TemplateStringsArray, ...parts: Part[]): Html => ({
  html: String.raw({ raw: texts }, ...parts.map(render)),
})
