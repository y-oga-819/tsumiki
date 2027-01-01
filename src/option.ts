// 値があれば次の関数へ渡し、null なら飛ばす。RustのOptionの and_then と map に当たる
export const andThen =
  <T, U>(next: (value: T) => U) =>
  (value: T | null) =>
    value === null ? null : next(value)

// 値がなければ、次の関数の結果を使う。値があれば、次の関数は呼ばない。RustのOptionの or_else に当たる
export const orElse =
  <U>(next: () => U) =>
  <T>(value: T | null) =>
    value === null ? next() : value
