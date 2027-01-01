// 記事について分かっていることを、1行に並べる。ないものは飛ばす
export const inOneLine = (facts: readonly (string | null)[]): string =>
  facts.filter((fact) => fact !== null).join('、')
