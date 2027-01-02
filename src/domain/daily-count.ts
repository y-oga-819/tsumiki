import type { Day } from './article'

// その日の実績。日付は、ほかの画面と同じように、日本の午前0時で変わる
export type DailyCount = {
  day: Day
  // 足した記事
  addedArticles: number
  // 感想を書いて「読んだ」にした記事
  finishedArticles: number
  // その日の終わりに残っていたタスク。今日なら、今残っているタスク
  openTasks: number
  // 終わらせたタスク
  finishedTasks: number
}
