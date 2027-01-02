import { type ArticleCount, MARKS } from '../domain/article'

type Mark = ArticleCount['mark']

// ホームの「読む記事」で、印ごとに、上から何本を飛ばしたか
export type Turns = Readonly<Record<Mark, number>>

// URLに書くときの、印の名前
const NAMES = { 自分: 'self', Claude: 'claude', Xで紹介済み: 'x' }

// 書いていないか、数でなければ、飛ばさない
const turnOf = (params: URLSearchParams, mark: Mark): number =>
  Number(params.get(NAMES[mark])?.match(/^\d{1,5}$/)?.[0] ?? 0)

// 例: ?self=1&claude=0&x=2 なら、「自分」は2本目、「Claude」は1本目、「Xで紹介済み」は3本目
export const turnsIn = (params: URLSearchParams): Turns => ({
  自分: turnOf(params, '自分'),
  Claude: turnOf(params, 'Claude'),
  Xで紹介済み: turnOf(params, 'Xで紹介済み'),
})

// この印の記事だけを次の1本に替えて、ほかの印は今の記事のまま、ホームを開き直すURL
export const anotherPath = (turns: Turns, mark: Mark): string =>
  `/?${MARKS.map((each) => `${NAMES[each]}=${turns[each] + (each === mark ? 1 : 0)}`).join('&')}#to-read`
