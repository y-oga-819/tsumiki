type Later<T> = T | Promise<T>

// 値がないかもしれないもの(V は null を含む)を、メソッドでつなぐ。待ってから次へ進むので、async の関数も渡せる
export type Option<V> = {
  // 値があれば次の関数へ渡し、null なら飛ばす。RustのOptionの and_then と map に当たる
  andThen: <U>(next: (value: Exclude<V, null>) => Later<U>) => Option<U | null>
  // 値がなければ、次の関数の結果を使う。値があれば、次の関数は呼ばない。RustのOptionの or_else に当たる
  orElse: <U>(next: () => Later<U>) => Option<Exclude<V, null> | U>
  // つなぎ終えた結果
  value: Promise<V>
}

const hasValue = <V>(value: V): value is Exclude<V, null> => value !== null

const chain = <V>(start: Later<V>): Option<V> => {
  const value = Promise.resolve(start) as Promise<V>
  return {
    andThen: (next) => chain(value.then((found) => (hasValue(found) ? next(found) : null))),
    orElse: (next) => chain(value.then((found) => (hasValue(found) ? found : next()))),
    value,
  }
}

// 型の Option と同じ名前に、つなぎ始める関数を入れる
export const Option = { chain }
