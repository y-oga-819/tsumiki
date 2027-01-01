import { AsyncResult, fail, ok, type Result } from './result'

// あるかないかによらず、そのままつなげるメソッド
type Steps<T> = {
  // あれば、値を作り替える。RustのOptionの map に当たる
  map<U>(change: (value: T) => U): Option<U>
  // あれば、次の待つ処理へ渡す。ここから先は AsyncOption になる
  asyncAndThen<U>(next: (value: T) => PromiseLike<Option<U>>): AsyncOption<U>
  // なければ、この理由で止まったことにする。RustのOptionの ok_or に当たる
  okOr<const E extends string>(reason: E): Result<T, E>
}

// 値があるか、ないか。RustのOptionに当たる。値を使う前に、some を確かめないと型が通らない
export type Option<T> = ({ some: true; value: T } | { some: false }) & Steps<T>

// Result と同じ理由で、メソッドは class に1つだけ置く
class Some<T> implements Steps<T> {
  readonly some = true
  constructor(readonly value: T) {}

  map<U>(change: (value: T) => U): Option<U> {
    return some(change(this.value))
  }
  asyncAndThen<U>(next: (value: T) => PromiseLike<Option<U>>): AsyncOption<U> {
    return AsyncOption.from(next(this.value))
  }
  okOr(): Result<T, never> {
    return ok(this.value)
  }
}

class None implements Steps<never> {
  readonly some = false

  map(): Option<never> {
    return none
  }
  asyncAndThen(): AsyncOption<never> {
    return AsyncOption.from(Promise.resolve(none))
  }
  okOr<const E extends string>(reason: E): Result<never, E> {
    return fail(reason)
  }
}

export const some = <T>(value: T): Option<T> => new Some(value)

export const none: Option<never> = new None()

// データベースや正規表現のように、ないことを null や undefined で返すものを受け取る
export const optionOf = <T>(found: T | null | undefined): Option<T> =>
  found === null || found === undefined ? none : some(found)

// あとで届く Option。await すると Option になる
export class AsyncOption<T> extends Promise<Option<T>> {
  // then の答えは、ただの Promise にする
  static override get [Symbol.species](): PromiseConstructor {
    return Promise
  }

  static from<T>(later: PromiseLike<Option<T>>): AsyncOption<T> {
    return new AsyncOption<T>((resolve) => resolve(later))
  }

  // あれば、値を作り替える。待つ処理で作り替えるときは、asyncMap を使う
  map<U>(change: (value: T) => U): AsyncOption<U> {
    return AsyncOption.from<U>(this.then((found) => found.map(change)))
  }
  // あれば、待つ処理で値を作り替える。渡した関数は中身だけを返し、some で包むのはこのメソッドがする
  asyncMap<U>(change: (value: T) => PromiseLike<U>): AsyncOption<U> {
    return this.asyncAndThen((value) => change(value).then(some))
  }
  // あれば、次の計算へ渡す。次も、ないかもしれない。RustのOptionの and_then に当たる
  andThen<U>(next: (value: T) => Option<U>): AsyncOption<U> {
    return AsyncOption.from<U>(this.then((found) => (found.some ? next(found.value) : none)))
  }
  // あれば、次の待つ処理へ渡す。andThen と分ける理由は、AsyncResult と同じ
  asyncAndThen<U>(next: (value: T) => PromiseLike<Option<U>>): AsyncOption<U> {
    return AsyncOption.from<U>(
      this.then((found): Option<U> | PromiseLike<Option<U>> =>
        found.some ? next(found.value) : none,
      ),
    )
  }
  // なければ、ほかを探す。RustのOptionの or_else に当たる
  orElse(next: () => PromiseLike<Option<T>>): AsyncOption<T> {
    return AsyncOption.from<T>(this.then((found) => (found.some ? found : next())))
  }
  // なければ、次の関数の答えを使って、つなぎ終える。RustのOptionの unwrap_or_else に当たる
  unwrapOrElse<U>(next: () => U | PromiseLike<U>): Promise<T | U> {
    return this.then((found): T | U | PromiseLike<U> => (found.some ? found.value : next()))
  }
  // なければ、この理由で止まったことにする
  okOr<const E extends string>(reason: E): AsyncResult<T, E> {
    return AsyncResult.from<T, E>(this.then((found) => found.okOr(reason)))
  }
}
