// 元のヘッダーは書き換えず、1つ入れ替えた新しいヘッダーを作る。nameは小文字で渡す
export const withHeader = (headers: Headers, name: string, value: string): Headers =>
  new Headers([...[...headers].filter(([existing]) => existing !== name), [name, value]])
