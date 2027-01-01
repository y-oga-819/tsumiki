type Later<T> = T | Promise<T>

// うまくいけば値を、いかなければ理由を持つ。RustのResultに当たる
export type Result<T, E> = { ok: true; value: T } | { ok: false; reason: E }

export const ok = <T>(value: T) => ({ ok: true as const, value })

export const fail = <E>(reason: E) => ({ ok: false as const, reason })

// Result を、メソッドでつなぐ。待つ処理も渡せるので、結果は Promise になる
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

// 待つ所のない計算だけの Result を、メソッドでつなぐ。結果は Promise にならない
// chain と1つにまとめないのは、途中で止まったときに、飛ばした関数が待つ処理だったかが分からず、Promise で返すかを決められないから
export type ResultChainSync<T, E> = {
  // 当てはまれば、この理由で止める。止まったあとの関数は呼ばない
  refuseIf: <const R>(bad: (value: T) => boolean, reason: R) => ResultChainSync<T, E | R>
  // うまくいっていれば、値を次の関数に通す。RustのResultの map に当たる
  map: <U>(next: (value: T) => U) => ResultChainSync<U, E>
  // つなぎ終えた結果
  value: Result<T, E>
}

const chainSync = <T, E = never>(done: Result<T, E>): ResultChainSync<T, E> => ({
  refuseIf: <const R>(bad: (value: T) => boolean, reason: R) =>
    chainSync<T, E | R>(done.ok && bad(done.value) ? fail(reason) : done),
  map: (next) => chainSync(done.ok ? ok(next(done.value)) : done),
  value: done,
})

// 型の Result と同じ名前に、つなぎ始める関数を入れる。値を作る ok と fail は、よく使い、型と見間違えないので、短い名前のまま使う
export const Result = { chain, chainSync }
