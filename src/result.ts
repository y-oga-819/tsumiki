// 失敗していないあいだだけ進むメソッド。ok と fail のどちらからでもつなげる
type Steps<T, E extends string> = {
  // うまくいっていれば、値を作り替える。RustのResultの map に当たる
  map<U>(change: (value: T) => U): Result<U, E>
  // 当てはまれば、この理由で止める
  failIf<const R extends string>(bad: (value: T) => boolean, reason: R): Result<T, E | R>
  // うまくいっていれば、次の計算へ渡す。いかなければ理由をそのまま運ぶ。RustのResultの and_then に当たる
  andThen<U, F extends string>(next: (value: T) => Result<U, F>): Result<U, E | F>
  // うまくいっていれば、次の待つ処理へ渡す。ここから先は AsyncResult になる
  // andThen と分けるのは、途中で止まったときに、飛ばした関数が待つ処理だったかが分からないから
  asyncAndThen<U, F extends string>(
    next: (value: T) => PromiseLike<Result<U, F>>,
  ): AsyncResult<U, E | F>
}

// うまくいけば値を、いかなければ理由を持つ。RustのResultに当たる
export type Result<T, E extends string> = ({ ok: true; value: T } | { ok: false; reason: E }) &
  Steps<T, E>

// メソッドを値ごとに作らず、class に1つだけ置く。値ごとに作ると、同じ中身でもテストの toEqual で違う値になる
class Ok<T> implements Steps<T, never> {
  readonly ok = true
  constructor(readonly value: T) {}

  map<U>(change: (value: T) => U): Result<U, never> {
    return ok(change(this.value))
  }
  failIf<const R extends string>(bad: (value: T) => boolean, reason: R): Result<T, R> {
    return bad(this.value) ? fail(reason) : ok(this.value)
  }
  andThen<U, F extends string>(next: (value: T) => Result<U, F>): Result<U, F> {
    return next(this.value)
  }
  asyncAndThen<U, F extends string>(
    next: (value: T) => PromiseLike<Result<U, F>>,
  ): AsyncResult<U, F> {
    return AsyncResult.from(next(this.value))
  }
}

class Fail<E extends string> implements Steps<never, E> {
  readonly ok = false
  constructor(readonly reason: E) {}

  map(): Result<never, E> {
    return fail(this.reason)
  }
  failIf(): Result<never, E> {
    return fail(this.reason)
  }
  andThen(): Result<never, E> {
    return fail(this.reason)
  }
  asyncAndThen(): AsyncResult<never, E> {
    return AsyncResult.from(Promise.resolve(fail(this.reason)))
  }
}

export const ok = <T>(value: T): Result<T, never> => new Ok(value)

export const fail = <const E extends string>(reason: E): Result<never, E> => new Fail(reason)

// あとで届く Result。await すると Result になる。F#の AsyncResult に当たる
export class AsyncResult<T, E extends string> extends Promise<Result<T, E>> {
  // then の答えは、ただの Promise にする
  static override get [Symbol.species](): PromiseConstructor {
    return Promise
  }

  static from<T, E extends string>(later: PromiseLike<Result<T, E>>): AsyncResult<T, E> {
    return new AsyncResult<T, E>((resolve) => resolve(later))
  }

  // うまくいっていれば、次の計算へ渡す。待つ処理を渡すと、型の検査が止める
  andThen<U, F extends string>(next: (value: T) => Result<U, F>): AsyncResult<U, E | F> {
    return AsyncResult.from<U, E | F>(
      this.then((done) => (done.ok ? next(done.value) : fail(done.reason))),
    )
  }
  // うまくいっていれば、次の待つ処理へ渡す
  // もう待ち始めていても andThen と分けるのは、呼ぶ行を見るだけで、次が待つ処理だと分かるようにするため
  asyncAndThen<U, F extends string>(
    next: (value: T) => PromiseLike<Result<U, F>>,
  ): AsyncResult<U, E | F> {
    return AsyncResult.from<U, E | F>(
      this.then((done): Result<U, E | F> | PromiseLike<Result<U, E | F>> =>
        done.ok ? next(done.value) : fail(done.reason),
      ),
    )
  }
  // うまくいっていれば、待つ処理で値を作り替える。渡した関数は中身だけを返し、ok で包むのはこのメソッドがする
  asyncMap<U>(change: (value: T) => PromiseLike<U>): AsyncResult<U, E> {
    return this.asyncAndThen((value) => change(value).then(ok))
  }
  // うまくいかなければ、ほかのやり方を試す。RustのResultの or_else に当たる
  orElse<F extends string>(next: (reason: E) => PromiseLike<Result<T, F>>): AsyncResult<T, F> {
    return AsyncResult.from<T, F>(
      this.then((done) => (done.ok ? ok(done.value) : next(done.reason))),
    )
  }
  // うまくいったときと、起こりうる理由の全部を1行ずつ書いて、つなぎ終える。RustやF#の match に当たる
  // 足りない理由、起こらない理由、打ち間違いは、型の検査が止める
  match<A, B>(
    on: { ok: (value: T) => A | PromiseLike<A> } & Record<E, () => B | PromiseLike<B>>,
  ): Promise<A | B> {
    return this.then((done): A | B | PromiseLike<A | B> =>
      done.ok ? on.ok(done.value) : on[done.reason](),
    )
  }
}
