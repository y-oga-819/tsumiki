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

  map<U>(change: (value: T) => U) {
    return some(change(this.value))
  }
  asyncAndThen<U>(next: (value: T) => PromiseLike<Option<U>>) {
    return AsyncOption.from(next(this.value))
  }
  okOr() {
    return ok(this.value)
  }
}

class None implements Steps<never> {
  readonly some = false

  map() {
    return none
  }
  asyncAndThen() {
    return AsyncOption.from(Promise.resolve(none))
  }
  okOr<const E extends string>(reason: E) {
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
  static override get [Symbol.species]() {
    return Promise
  }

  static from<T>(later: PromiseLike<Option<T>>) {
    return new AsyncOption<T>((resolve) => resolve(later))
  }

  // あれば、値を作り替える。待つ処理で作り替えるときは、asyncAndThen を使う
  map<U>(change: (value: T) => U) {
    return AsyncOption.from<U>(this.then((found) => found.map(change)))
  }
  // あれば、次の計算へ渡す。次も、ないかもしれない。RustのOptionの and_then に当たる
  andThen<U>(next: (value: T) => Option<U>) {
    return AsyncOption.from<U>(this.then((found) => (found.some ? next(found.value) : none)))
  }
  // あれば、次の待つ処理へ渡す。andThen と分ける理由は、AsyncResult と同じ
  asyncAndThen<U>(next: (value: T) => PromiseLike<Option<U>>) {
    return AsyncOption.from<U>(
      this.then((found): Option<U> | PromiseLike<Option<U>> =>
        found.some ? next(found.value) : none,
      ),
    )
  }
  // なければ、ほかを探す。RustのOptionの or_else に当たる
  orElse(next: () => PromiseLike<Option<T>>) {
    return AsyncOption.from<T>(this.then((found) => (found.some ? found : next())))
  }
  // なければ、次の関数の答えを使って、つなぎ終える。RustのOptionの unwrap_or_else に当たる
  unwrapOrElse<U>(next: () => U | PromiseLike<U>) {
    return this.then((found): T | U | PromiseLike<U> => (found.some ? found.value : next()))
  }
  // なければ、この理由で止まったことにする
  okOr<const E extends string>(reason: E) {
    return AsyncResult.from<T, E>(this.then((found) => found.okOr(reason)))
  }
}

// ここから下は、前の形。使う所がなくなったら消す
type Later<T> = T | Promise<T>

// 値がないかもしれないもの(V は null を含む)を、メソッドでつなぐ。待ってから次へ進むので、async の関数も渡せる
export type OptionChain<V> = {
  // 値があれば次の関数へ渡し、null なら飛ばす。RustのOptionの and_then と map に当たる
  andThen: <U>(next: (value: Exclude<V, null>) => Later<U>) => OptionChain<U | null>
  // 値がなければ、次の関数の結果を使う。値があれば、次の関数は呼ばない。RustのOptionの or_else に当たる
  orElse: <U>(next: () => Later<U>) => OptionChain<Exclude<V, null> | U>
  // つなぎ終えた結果
  value: Promise<V>
}

const hasValue = <V>(value: V): value is Exclude<V, null> => value !== null

const chain = <V>(start: Later<V>): OptionChain<V> => {
  const value = Promise.resolve(start) as Promise<V>
  return {
    andThen: (next) => chain(value.then((found) => (hasValue(found) ? next(found) : null))),
    orElse: (next) => chain(value.then((found) => (hasValue(found) ? found : next()))),
    value,
  }
}

export const Option = { chain }
