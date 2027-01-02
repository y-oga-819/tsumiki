import type { Day } from './article'
import { daysBetween } from './day'
import type { TaskId } from './task-id'

// 本人が1人でするタスク。Claudeと一緒に進めるタスクは入れない
export type Task = {
  // 足すときにtsumikiが決める
  id: TaskId
  title: string
  // 1〜3文。一覧で見せる。Markdownで書く。なければ null
  memo: string | null
  // 細かい手順や、調べたこと。長さは決めない。Markdownで書く。なければ null
  body: string | null
  // なければ null
  dueOn: Day | null
  // Macを開かないとできないか
  needsMac: boolean
  addedAt: string
  // 終わらせた日時。まだなら null
  finishedAt: string | null
}

// 期限の何日前から、ホームに出すか
const SOON = 3

// 期限が近いか。過ぎたものも含める。期限がなければ、いつも false
export const isDueSoon = (task: Pick<Task, 'dueOn'>, today: Day): boolean =>
  task.dueOn !== null && daysBetween(today, task.dueOn) <= SOON
