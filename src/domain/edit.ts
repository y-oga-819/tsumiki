// 項目の直し方。更新しない、更新する、消す、の3つ
// 消せない項目には、消すのない OverwriteOnly を使う
export type OverwriteOnly<T> = { how: '更新しない' } | { how: '更新する'; value: T }
export type Edit<T> = OverwriteOnly<T> | { how: '消す' }

// ツールから届いた値を、直し方に分ける。渡されなければ更新しない
export const toOverwriteOnly = <T>(given: T | undefined): OverwriteOnly<T> =>
  given === undefined ? { how: '更新しない' } : { how: '更新する', value: given }

// null が届いたら消す
export const toEdit = <T>(given: T | null | undefined): Edit<T> =>
  given === null ? { how: '消す' } : toOverwriteOnly(given)
