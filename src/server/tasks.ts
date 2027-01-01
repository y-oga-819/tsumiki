import type { Task } from '../domain/task'
import type { TaskId } from '../domain/task-id'
import { AsyncOption, optionOf } from '../option'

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
