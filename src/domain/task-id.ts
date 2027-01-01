import { none, type Option, some } from '../option'
import { createUuid, isUuid } from './uuid'

declare const taskId: unique symbol

// タスクの識別子。記事の識別子と取り違えないように、型の上だけの印を付ける
// この型にできるのは、このファイルの2つの関数だけにする
export type TaskId = string & { readonly [taskId]: true }

export const newTaskId = (): TaskId => createUuid() as TaskId

// URLやツールから届いた文字が、識別子の形でなければ none。そのタスクがあるかどうかまでは見ない
export const toTaskId = (text: string): Option<TaskId> =>
  isUuid(text) ? some(text as TaskId) : none
