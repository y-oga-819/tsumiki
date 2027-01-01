import type { Day } from './article'
import type { TaskId } from './task-id'

// 本人が1人でするタスク。Claudeと一緒に進めるタスクは入れない
export type Task = {
  // 足すときにtsumikiが決める
  id: TaskId
  title: string
  // Markdownで書く。なければ null
  memo: string | null
  // なければ null
  dueOn: Day | null
  // Macを開かないとできないか
  needsMac: boolean
  addedAt: string
  // 終わらせた日時。まだなら null
  finishedAt: string | null
}
