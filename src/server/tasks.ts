import type { Task } from '../domain/task'
import type { TaskId } from '../domain/task-id'
import { AsyncOption, none, optionOf, some } from '../option'
import type { AsyncResult } from '../result'

// 列の名前を、Taskの項目と同じにして読む
const COLUMNS =
  'id, title, memo, due_on AS dueOn, needs_mac AS needsMac, added_at AS addedAt, finished_at AS finishedAt'

// tasksの表の1行。SQLiteには真偽値がないので、0か1で入っている
type TaskRow = Omit<Task, 'needsMac'> & { needsMac: 0 | 1 }

const toTask = (row: TaskRow): Task => ({ ...row, needsMac: row.needsMac === 1 })

export type AddTaskResult = { added: boolean; task: Task }

// 題名が同じタスクがまだ残っていれば none
const insertTask = (db: D1Database, task: Task): AsyncOption<AddTaskResult> =>
  AsyncOption.from(
    db
      .prepare(
        `INSERT INTO tasks (id, title, memo, due_on, needs_mac, added_at, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
      )
      .bind(
        task.id,
        task.title,
        task.memo,
        task.dueOn,
        Number(task.needsMac),
        task.addedAt,
        task.finishedAt,
      )
      .run()
      .then((inserted) => (inserted.meta.changes === 0 ? none : some({ added: true, task }))),
  )

const findOpenTask = (db: D1Database, title: string): AsyncOption<AddTaskResult> =>
  AsyncOption.from(
    db
      .prepare(`SELECT ${COLUMNS} FROM tasks WHERE title = ? AND finished_at IS NULL`)
      .bind(title)
      .first<TaskRow>()
      .then(optionOf),
  ).map((before) => ({ added: false, task: toTask(before) }))

// タスクを足す。同じ題名がまだ残っていれば、書き換えずに前の1つを返す。その間に前の1つが終わっていたら、もう1度足す
export const addTask = (db: D1Database, task: Task): Promise<AddTaskResult> =>
  insertTask(db, task)
    .orElse(() => findOpenTask(db, task.title))
    .unwrapOrElse(() => addTask(db, task))

// どのタスクを読むか
export type TaskConditions = { state: '残っている' | '終わった'; onlyNeedsMac: boolean }

// 残っているタスクは、期限が近い順に読み、そのあとに、期限のないものを足したのが新しい順に読む
// 終わったタスクは、終わらせたのが新しい順に読む
export const listTasks = (
  db: D1Database,
  conditions: TaskConditions,
  limit: number,
): Promise<{ tasks: Task[]; hasMore: boolean }> =>
  db
    .prepare(
      // 残っているタスクの finished_at は全部 NULL で差が付かないので、次の due_on から先で並びが決まる
      `SELECT ${COLUMNS} FROM tasks
       WHERE (finished_at IS NOT NULL) = ?1 AND needs_mac >= ?2
       ORDER BY finished_at DESC, due_on IS NULL, due_on, added_at DESC, id
       LIMIT ?3`,
    )
    // 続きがあるかを知るために、1つ多く読む
    .bind(Number(conditions.state === '終わった'), Number(conditions.onlyNeedsMac), limit + 1)
    .all<TaskRow>()
    .then((found) => ({
      tasks: found.results.slice(0, limit).map(toTask),
      hasMore: found.results.length > limit,
    }))

// タスクを終わらせる。もう終わっていれば、前に終わらせた日時を変えない。タスクがなければ none
export const finishTask = (db: D1Database, id: TaskId, finishedAt: string): AsyncOption<Task> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE tasks SET finished_at = coalesce(finished_at, ?2) WHERE id = ?1 RETURNING ${COLUMNS}`,
      )
      .bind(id, finishedAt)
      .first<TaskRow>()
      .then(optionOf),
  ).map(toTask)

// 終わったタスクを、残っているタスクに戻す。タスクがなければ none
// 同じ題名のタスクがもう残っていれば、戻さずに none。2つ並べても、することは同じ
export const reopenTask = (db: D1Database, id: TaskId): AsyncOption<Task> =>
  AsyncOption.from(
    db
      .prepare(`UPDATE OR IGNORE tasks SET finished_at = NULL WHERE id = ? RETURNING ${COLUMNS}`)
      .bind(id)
      .first<TaskRow>()
      .then(optionOf),
  ).map(toTask)

const findTask = (db: D1Database, id: TaskId): AsyncOption<Task> =>
  AsyncOption.from(
    db
      .prepare(`SELECT ${COLUMNS} FROM tasks WHERE id = ?`)
      .bind(id)
      .first<TaskRow>()
      .then(optionOf),
  ).map(toTask)

// タスクの題名、メモ、期限、印を書く。同じ題名のタスクがほかに残っていれば、書かずに none
const saveTask = (db: D1Database, task: Task): AsyncOption<Task> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE OR IGNORE tasks SET title = ?2, memo = ?3, due_on = ?4, needs_mac = ?5
         WHERE id = ?1
         RETURNING ${COLUMNS}`,
      )
      .bind(task.id, task.title, task.memo, task.dueOn, Number(task.needsMac))
      .first<TaskRow>()
      .then(optionOf),
  ).map(toTask)

// 直す項目だけを渡す。登録日と終わらせた日は直せない
export type TaskChange = Partial<Pick<Task, 'title' | 'memo' | 'dueOn' | 'needsMac'>>

// タスクを直す。渡さなかった項目は変わらない
export const editTask = (
  db: D1Database,
  id: TaskId,
  change: TaskChange,
): AsyncResult<Task, 'タスクがない' | '同じ題名が残っている'> =>
  findTask(db, id)
    .okOr('タスクがない')
    .asyncAndThen((found) => saveTask(db, { ...found, ...change }).okOr('同じ題名が残っている'))
