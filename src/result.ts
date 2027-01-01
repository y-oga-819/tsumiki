// うまくいけば値を、いかなければ理由を持つ。RustのResultに当たる
export type Result<T, E> = { ok: true; value: T } | { ok: false; reason: E }

export const ok = <T>(value: T) => ({ ok: true as const, value })

export const fail = <E>(reason: E) => ({ ok: false as const, reason })

// うまくいっていれば次の関数へ渡し、いかなければ理由をそのまま運ぶ
export const ifOk =
  <T, U, E>(next: (value: T) => Result<U, E> | Promise<Result<U, E>>) =>
  async (result: Result<T, E>): Promise<Result<U, E>> =>
    result.ok ? next(result.value) : result
