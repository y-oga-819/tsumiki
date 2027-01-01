import { type CheckPress, pressCheck } from '../domain/check'
import { changeText, type TextChange, type TextChangeRefusal } from '../domain/change-text'
import type { Edit, OverwriteOnly } from '../domain/edit'
import type { Task } from '../domain/task'
import type { TaskId } from '../domain/task-id'
import { AsyncOption, optionOf } from '../option'
import { AsyncResult, fail, ok } from '../result'

// 一覧で見せるタスク。長い本文は入れず、あるかどうかだけを持つ
export type TaskListItem = Omit<Task, 'body'> & { hasBody: boolean }

// 列の名前を、Taskの項目と同じにして読む
const COLUMNS =
  'id, title, memo, due_on AS dueOn, needs_mac AS needsMac, added_at AS addedAt, finished_at AS finishedAt'

const LIST_COLUMNS = `${COLUMNS}, body IS NOT NULL AS hasBody`

// tasksの表の1行。SQLiteには真偽値がないので、0か1で入っている
type TaskRow = Omit<Task, 'needsMac'> & { needsMac: 0 | 1 }

type TaskListRow = Omit<TaskListItem, 'needsMac' | 'hasBody'> & { needsMac: 0 | 1; hasBody: 0 | 1 }

const toTask = (row: TaskRow): Task => ({ ...row, needsMac: row.needsMac === 1 })

const toListItem = (row: TaskListRow): TaskListItem => ({
  ...row,
  needsMac: row.needsMac === 1,
  hasBody: row.hasBody === 1,
})

export type AddTaskResult = { added: boolean; task: TaskListItem }

// 題名が同じタスクがまだ残っていれば none
const insertTask = (db: D1Database, task: Task): AsyncOption<AddTaskResult> =>
  AsyncOption.from(
    db
      .prepare(
        `INSERT INTO tasks (id, title, memo, body, due_on, needs_mac, added_at, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT DO NOTHING
         RETURNING ${LIST_COLUMNS}`,
      )
      .bind(
        task.id,
        task.title,
        task.memo,
        task.body,
        task.dueOn,
        Number(task.needsMac),
        task.addedAt,
        task.finishedAt,
      )
      .first<TaskListRow>()
      .then(optionOf),
  ).map((inserted) => ({ added: true, task: toListItem(inserted) }))

const findOpenTask = (db: D1Database, title: string): AsyncOption<AddTaskResult> =>
  AsyncOption.from(
    db
      .prepare(`SELECT ${LIST_COLUMNS} FROM tasks WHERE title = ? AND finished_at IS NULL`)
      .bind(title)
      .first<TaskListRow>()
      .then(optionOf),
  ).map((before) => ({ added: false, task: toListItem(before) }))

// タスクを足す。同じ題名がまだ残っていれば、書き換えずに前の1つを返す。その間に前の1つが終わっていたら、もう1度足す
export const addTask = (db: D1Database, task: Task): Promise<AddTaskResult> =>
  insertTask(db, task)
    .orElse(() => findOpenTask(db, task.title))
    .unwrapOrElse(() => addTask(db, task))

// タスクを1つ、本文も含めて読む
export const findTask = (db: D1Database, id: TaskId): AsyncOption<Task> =>
  AsyncOption.from(
    db
      .prepare(`SELECT ${COLUMNS}, body FROM tasks WHERE id = ?`)
      .bind(id)
      .first<TaskRow>()
      .then(optionOf),
  ).map(toTask)

// どのタスクを読むか
export type TaskConditions = { state: '残っている' | '終わった'; onlyNeedsMac: boolean }

// 残っているタスクは、期限が近い順に読み、そのあとに、期限のないものを足したのが新しい順に読む
// 終わったタスクは、終わらせたのが新しい順に読む
export const listTasks = (
  db: D1Database,
  conditions: TaskConditions,
  limit: number,
): Promise<{ tasks: TaskListItem[]; hasMore: boolean }> =>
  db
    .prepare(
      // 残っているタスクの finished_at は全部 NULL で差が付かないので、次の due_on から先で並びが決まる
      `SELECT ${LIST_COLUMNS} FROM tasks
       WHERE (finished_at IS NOT NULL) = ?1 AND needs_mac >= ?2
       ORDER BY finished_at DESC, due_on IS NULL, due_on, added_at DESC, id
       LIMIT ?3`,
    )
    // 続きがあるかを知るために、1つ多く読む
    .bind(Number(conditions.state === '終わった'), Number(conditions.onlyNeedsMac), limit + 1)
    .all<TaskListRow>()
    .then((found) => ({
      tasks: found.results.slice(0, limit).map(toListItem),
      hasMore: found.results.length > limit,
    }))

// タスクを終わらせる。もう終わっていれば、前に終わらせた日時を変えない。タスクがなければ none
export const finishTask = (
  db: D1Database,
  id: TaskId,
  finishedAt: string,
): AsyncOption<TaskListItem> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE tasks SET finished_at = coalesce(finished_at, ?2) WHERE id = ?1 RETURNING ${LIST_COLUMNS}`,
      )
      .bind(id, finishedAt)
      .first<TaskListRow>()
      .then(optionOf),
  ).map(toListItem)

// 終わったタスクを、残っているタスクに戻す。タスクがなければ none
// 同じ題名のタスクがもう残っていれば、戻さずに none。2つ並べても、することは同じ
export const reopenTask = (db: D1Database, id: TaskId): AsyncOption<TaskListItem> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE OR IGNORE tasks SET finished_at = NULL WHERE id = ? RETURNING ${LIST_COLUMNS}`,
      )
      .bind(id)
      .first<TaskListRow>()
      .then(optionOf),
  ).map(toListItem)

// 直し方ごとの、SQLの SET に書く文
const SQL_OF = {
  更新しない: (column: string): string => `${column} = ${column}`,
  更新する: (column: string): string => `${column} = ?`,
  消す: (column: string): string => `${column} = NULL`,
}

// 上の文の ? に入れる値
const valuesOf = <T>(edit: Edit<T>): T[] => (edit.how === '更新する' ? [edit.value] : [])

// 項目ごとの直し方。題名とMacが要る印は消せない。登録日と終わらせた日は直せない
export type TaskChange = {
  title: OverwriteOnly<string>
  memo: Edit<string>
  body: Edit<string>
  dueOn: Edit<string>
  needsMac: OverwriteOnly<boolean>
}

// 更新する項目と消す項目だけを書く。同じ題名のタスクがほかに残っていれば、書かずに none
// 読んだタスクと合わせて全部の項目を書くと、同時に直された別の項目を、読んだときの値に戻してしまう
const saveChange = (db: D1Database, id: TaskId, change: TaskChange): AsyncOption<TaskListItem> =>
  AsyncOption.from(
    db
      .prepare(
        // ? の並びは、下の bind と同じ順にそろえる
        `UPDATE OR IGNORE tasks SET
           ${SQL_OF[change.title.how]('title')},
           ${SQL_OF[change.memo.how]('memo')},
           ${SQL_OF[change.body.how]('body')},
           ${SQL_OF[change.dueOn.how]('due_on')},
           ${SQL_OF[change.needsMac.how]('needs_mac')}
         WHERE id = ?
         RETURNING ${LIST_COLUMNS}`,
      )
      .bind(
        ...valuesOf(change.title),
        ...valuesOf(change.memo),
        ...valuesOf(change.body),
        ...valuesOf(change.dueOn),
        ...valuesOf(change.needsMac).map(Number),
        id,
      )
      .first<TaskListRow>()
      .then(optionOf),
  ).map(toListItem)

// タスクを直す
export const editTask = (
  db: D1Database,
  id: TaskId,
  change: TaskChange,
): AsyncResult<TaskListItem, 'タスクがない' | '同じ題名が残っている'> =>
  findTask(db, id)
    // 書けなかった理由が、タスクがないからか、題名が重なったからかを分けるために、先に読む
    .okOr('タスクがない')
    .asyncAndThen(() => saveChange(db, id, change).okOr('同じ題名が残っている'))

// 本文を書き、メモを直し方のとおりに直す
// 読んでから書くまでの間に、ほかの作業が本文を直していたら、書かずに止まる
const saveBody = (
  db: D1Database,
  before: Task,
  body: string,
  memo: Edit<string>,
): AsyncResult<Pick<Task, 'id' | 'title'>, '先に直されていた'> =>
  AsyncResult.from(
    db
      .prepare(`UPDATE tasks SET body = ?, ${SQL_OF[memo.how]('memo')} WHERE id = ? AND body = ?`)
      .bind(body, ...valuesOf(memo), before.id, before.body)
      .run()
      .then((updated) =>
        updated.meta.changes === 0
          ? fail('先に直されていた')
          : ok({ id: before.id, title: before.title }),
      ),
  )

// 本文の直す所と、本文に合わせてメモをどう直すか
export type TaskBodyChange = TextChange & { memo: Edit<string> }

// 本文を1か所だけ直す。本文がないときは、直す所がない
export const editTaskBody = (
  db: D1Database,
  id: TaskId,
  change: TaskBodyChange,
): AsyncResult<Pick<Task, 'id' | 'title'>, 'タスクがない' | TextChangeRefusal> =>
  findTask(db, id)
    .okOr('タスクがない')
    .asyncAndThen((found) =>
      changeText(found.body ?? '', change).asyncAndThen((body) =>
        saveBody(db, found, body, change.memo)
          // ほかの作業が先に直していたら、もう1度読む所からやり直す
          // 外側につなぐと、直す所がないときまで、やり直してしまう
          .orElse(() => editTaskBody(db, id, change)),
      ),
    )

// 本文のチェック欄を1つだけ、付けるか外す
export const checkTaskBody = (
  db: D1Database,
  id: TaskId,
  press: CheckPress,
): AsyncResult<Pick<Task, 'id' | 'title'>, 'タスクがない' | '本文が変わっていた'> =>
  findTask(db, id)
    .okOr('タスクがない')
    .asyncAndThen((found) =>
      pressCheck(found.body ?? '', press).asyncAndThen((body) =>
        saveBody(db, found, body, { how: '更新しない' })
          // ほかのチェックが同時に付いていたら、もう1度読む所からやり直す。文章が変わっていたら、次は止まる
          // 外側につなぐと、文章が変わっていたときまで、やり直し続けてしまう
          .orElse(() => checkTaskBody(db, id, press)),
      ),
    )
