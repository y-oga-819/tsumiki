import { changeText, type TextChange, type TextChangeRefusal } from '../domain/change-text'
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

// 直す項目だけを渡す。登録日と終わらせた日は直せない
// 項目がない(undefined)なら変えず、null なら消す
export type TaskChange = Partial<Pick<Task, 'title' | 'memo' | 'body' | 'dueOn' | 'needsMac'>>

// SQLの SET に並べる「列 = 値」の1つと、? に入れる値
type Assignment = { sql: string; values: (string | number | null)[] }

// 渡されなかった列は、今の値のままにする。列の名前には、下の assignmentsOf に書いたものだけを渡す
const assign = (column: string, value: string | number | null | undefined): Assignment =>
  value === undefined
    ? { sql: `${column} = ${column}`, values: [] }
    : { sql: `${column} = ?`, values: [value] }

const assignmentsOf = (change: TaskChange): Assignment[] => [
  assign('title', change.title),
  assign('memo', change.memo),
  assign('body', change.body),
  assign('due_on', change.dueOn),
  assign('needs_mac', change.needsMac === undefined ? undefined : Number(change.needsMac)),
]

// タスクの題名、メモ、本文、期限、印を書く。同じ題名のタスクがほかに残っていれば、書かずに none
const saveTask = (db: D1Database, task: Task): AsyncOption<TaskListItem> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE OR IGNORE tasks SET title = ?2, memo = ?3, body = ?4, due_on = ?5,
           needs_mac = ?6
         WHERE id = ?1
         RETURNING ${LIST_COLUMNS}`,
      )
      .bind(task.id, task.title, task.memo, task.body, task.dueOn, Number(task.needsMac))
      .first<TaskListRow>()
      .then(optionOf),
  ).map(toListItem)

// タスクを直す。渡さなかった項目は変わらない
export const editTask = (
  db: D1Database,
  id: TaskId,
  change: TaskChange,
): AsyncResult<TaskListItem, 'タスクがない' | '同じ題名が残っている'> =>
  findTask(db, id)
    .okOr('タスクがない')
    .asyncAndThen((found) => saveTask(db, { ...found, ...change }).okOr('同じ題名が残っている'))

// 本文を書く。渡されれば、ほかの項目も一緒に書く
// 読んでから書くまでの間に、ほかの作業が本文を直していたら、書かずに止まる
const saveBody = (
  db: D1Database,
  before: Task,
  change: TaskChange & Pick<Task, 'body'>,
): AsyncResult<Pick<Task, 'id' | 'title'>, '先に直されていた'> =>
  AsyncResult.from(
    db
      .prepare(
        `UPDATE tasks SET ${assignmentsOf(change)
          .map((assignment) => assignment.sql)
          .join(', ')}
         WHERE id = ? AND body = ?`,
      )
      .bind(
        ...assignmentsOf(change).flatMap((assignment) => assignment.values),
        before.id,
        before.body,
      )
      .run()
      .then((updated) =>
        updated.meta.changes === 0
          ? fail('先に直されていた')
          : ok({ id: before.id, title: before.title }),
      ),
  )

// 本文の直す所。本文に合わせてメモも変えるときだけ、メモの全体も渡す
export type TaskBodyChange = TextChange & Partial<Pick<Task, 'memo'>>

// 本文を1か所だけ直す。本文がないときは、直す所がない。メモは、渡さなければ変わらない
export const editTaskBody = (
  db: D1Database,
  id: TaskId,
  change: TaskBodyChange,
): AsyncResult<Pick<Task, 'id' | 'title'>, 'タスクがない' | TextChangeRefusal> =>
  findTask(db, id)
    .okOr('タスクがない')
    .asyncAndThen((found) =>
      changeText(found.body ?? '', change).asyncAndThen((body) =>
        saveBody(db, found, { body, memo: change.memo })
          // ほかの作業が先に直していたら、もう1度読む所からやり直す
          // 外側につなぐと、直す所がないときまで、やり直してしまう
          .orElse(() => editTaskBody(db, id, change)),
      ),
    )
