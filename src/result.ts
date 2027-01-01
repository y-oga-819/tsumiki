type Later<T> = T | Promise<T>

// うまくいけば値を、いかなければ理由を持つ。RustのResultに当たる
export type Result<T, E> = { ok: true; value: T } | { ok: false; reason: E }

export const ok = <T>(value: T) => ({ ok: true as const, value })

export const fail = <E>(reason: E) => ({ ok: false as const, reason })

// Result を、メソッドでつなぐ
export type ResultChain<T, E> = {
  // うまくいっていれば次の関数へ渡し、いかなければ理由をそのまま運ぶ。RustのResultの and_then に当たる
  andThen: <U>(next: (value: T) => Later<Result<U, E>>) => ResultChain<U, E>
  // つなぎ終えた結果
  value: Promise<Result<T, E>>
}

const chain = <T, E>(start: Later<Result<T, E>>): ResultChain<T, E> => {
  const value = Promise.resolve(start)
  return {
    andThen: (next) => chain(value.then((done) => (done.ok ? next(done.value) : done))),
    value,
  }
}

// 型の Result と同じ名前に、つなぎ始める関数を入れる。値を作る ok と fail は、よく使い、型と見間違えないので、短い名前のまま使う
export const Result = { chain }
