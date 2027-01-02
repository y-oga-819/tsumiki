import type { Day } from '../domain/article'
import type { DailyCount } from '../domain/daily-count'
import { addDays } from '../domain/day'

// 世界標準時で入っている日時を、日本の日付にする
const inJapan = (column: string): string => `date(${column}, '+9 hours')`

// 最後の日まで続く何日かの実績を、古い日から順に数える。何もなかった日も、0で入る
export const countByDay = (db: D1Database, last: Day, days: number): Promise<DailyCount[]> =>
  db
    .prepare(
      // json_each は、並びの1つずつを1行にする。value に、その日の日付が入る
      `SELECT value AS day,
         (SELECT count(*) FROM articles WHERE ${inJapan('added_at')} = value) AS addedArticles,
         (SELECT count(*) FROM articles WHERE read_on = value) AS finishedArticles,
         (SELECT count(*) FROM tasks
          WHERE ${inJapan('added_at')} <= value
            AND (finished_at IS NULL OR ${inJapan('finished_at')} > value)) AS openTasks,
         (SELECT count(*) FROM tasks WHERE ${inJapan('finished_at')} = value) AS finishedTasks
       FROM json_each(?)
       ORDER BY value`,
    )
    .bind(JSON.stringify(Array.from({ length: days }, (_, index) => addDays(last, -index))))
    .all<DailyCount>()
    .then((found) => found.results)
