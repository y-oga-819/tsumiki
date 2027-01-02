import { type ArticleCount, MARKS, RATINGS } from '../domain/article'
import { html, type Html } from '../html'

// 図の中の長さ。幅390pxのiPhoneで、ちょうど1pxになる
const WIDTH = 342
// 全部の記事を積んだ高さ。本数が増えても、図は高くならない
const TALL = 64
// いちばん上の柱の上に、名前を書く分を空ける
const TOP = 17
const THICK = 7
// 左から、記事の印、状態、評価の柱を立てる所
const X = { marks: 72, states: 168, ratings: 262 }

// 「読んだ」を上にして、その右に評価を続ける
const STATES_FROM_TOP = ['読んだ', 'あとで読む', '見送り'] as const

const SHORT = {
  自分: '自分',
  Claude: 'Claude',
  Xで紹介済み: 'X',
  人に勧めたい: '勧めたい',
  読んでよかった: 'よかった',
  合わなかった: '合わず',
}

const sum = (numbers: readonly number[]): number => numbers.reduce((total, each) => total + each, 0)

type Pillar<Name> = { name: Name; count: number; y: number; height: number }

// 1列分の柱を、上から順に置く。1本もないものは置かない
const stack = <Name>(
  names: readonly Name[],
  countOf: (name: Name) => number,
  scale: number,
): Pillar<Name>[] =>
  names
    .map((name) => ({ name, count: countOf(name), height: countOf(name) * scale }))
    .filter((pillar) => pillar.count > 0)
    .map((pillar, index, all) => ({
      ...pillar,
      // 細い柱が続いても、横に書く名前が重ならないように、16pxずつは空ける
      y: TOP + sum(all.slice(0, index).map((above) => Math.max(above.height, 8) + 8)),
    }))

type Band = { from: string; to: string; fromY: number; toY: number; height: number }

// 左の列から右の列へ流れる帯。どちらの柱でも、先に通った帯のすぐ下に付ける
const flow = <Left extends string, Right extends string>(
  lefts: readonly Pillar<Left>[],
  rights: readonly Pillar<Right>[],
  countOf: (left: Left, right: Right) => number,
  scale: number,
): Band[] =>
  lefts
    .flatMap((left, row) =>
      rights.map((right, column) => ({
        from: left.name,
        to: right.name,
        fromY:
          left.y +
          scale * sum(rights.slice(0, column).map((above) => countOf(left.name, above.name))),
        toY:
          right.y +
          scale * sum(lefts.slice(0, row).map((above) => countOf(above.name, right.name))),
        height: scale * countOf(left.name, right.name),
      })),
    )
    .filter((band) => band.height > 0)

const drawBand =
  (left: number, right: number) =>
  (band: Band): Html => {
    // 上の線と下の線の両方で使うので、つながずに名前を付けて持つ
    const start = left + THICK
    const middle = (start + right) / 2
    const bottom = band.toY + band.height
    return html`<path
      data-label="${band.from}"
      data-to="${band.to}"
      d="M${start} ${band.fromY}C${middle} ${band.fromY} ${middle} ${band.toY} ${right} ${band.toY}V${bottom}C${middle} ${bottom} ${middle} ${band.fromY + band.height} ${start} ${band.fromY + band.height}Z"
    />`
  }

const drawPillar =
  (x: number) =>
  (pillar: Pillar<string>): Html =>
    html`<rect
      data-label="${pillar.name}"
      x="${x}"
      y="${pillar.y}"
      width="${THICK}"
      height="${Math.max(pillar.height, 1.5)}"
      rx="1.5"
    />`

// 柱の横に、名前と本数を書く。文字の真ん中を、柱の高さの真ん中に合わせる
const write = (x: number, pillar: Pillar<string>, text = pillar.name): Html =>
  html`<text x="${x}" y="${pillar.y + pillar.height / 2 + 4}"
    >${text} <tspan>${pillar.count}</tspan></text
  >`

// どこから来た記事を、どれだけ読んだかを、帯の太さで見せるサンキー図。記事が1本もなければ null
export const articleFlow = (counts: readonly ArticleCount[]): Html | null => {
  // ここから下は、柱、帯、名前が同じ値を何度も使うので、つながずに名前を付けて持つ
  const count = (wanted: (each: ArticleCount) => boolean): number =>
    sum(counts.filter(wanted).map((each) => each.count))
  const total = count(() => true)
  if (total === 0) return null

  const scale = TALL / total
  const marks = stack(MARKS, (name) => count((each) => each.mark === name), scale)
  const states = stack(STATES_FROM_TOP, (name) => count((each) => each.state === name), scale)
  const ratings = stack(RATINGS, (name) => count((each) => each.rating === name), scale)
  const height = Math.max(...[...marks, ...states, ...ratings].map((each) => each.y + each.height))

  return html`<svg
    class="flow"
    viewBox="0 0 ${WIDTH} ${Math.ceil(height) + 6}"
    role="img"
    aria-label="全部で${total}本。${[...marks, ...states, ...ratings].map((each) => `${each.name}${each.count}本`).join('、')}"
  >
    ${flow(
      marks,
      states,
      (mark, state) => count((each) => each.mark === mark && each.state === state),
      scale,
    ).map(drawBand(X.marks, X.states))}
    ${flow(
      states,
      ratings,
      (state, rating) => count((each) => each.state === state && each.rating === rating),
      scale,
    ).map(drawBand(X.states, X.ratings))}
    ${marks.map(drawPillar(X.marks))} ${states.map(drawPillar(X.states))}
    ${ratings.map(drawPillar(X.ratings))}
    <g text-anchor="end">${marks.map((each) => write(X.marks - 5, each, SHORT[each.name]))}</g>
    ${states.map((each) =>
      // 「読んだ」の右には、評価へ行く帯が出るので、名前は柱の上に書く
      each.name === '読んだ'
        ? html`<g text-anchor="middle">
            ${write(X.states + THICK / 2, { ...each, y: TOP - 9, height: 0 })}
          </g>`
        : write(X.states + THICK + 6, each),
    )}
    ${ratings.map((each) => write(X.ratings + THICK + 4, each, SHORT[each.name]))}
  </svg>`
}
