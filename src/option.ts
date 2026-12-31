// 値があれば次の関数へ渡し、null なら飛ばす。RustのOptionの and_then と map に当たる
export const andThen =
  <T, U>(next: (value: T) => U) =>
  (value: T | null) =>
    value === null ? null : next(value)
