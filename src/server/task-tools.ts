import type { McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { toEdit, toOverwriteOnly } from '../domain/edit'
import { newTaskId, toTaskId } from '../domain/task-id'
import { answer, refuse } from './answer'
import { DAY, TEXT } from './book-tools'
import { addTask, editTask, editTaskBody, findTask, finishTask, listTasks } from './tasks'
import { manyPlacesIn, noPlaceIn, TEXT_CHANGE } from './text-change'

const TASK_ID = z.uuid().describe('list_tasks や add_task が返した id')

// Notionが返す日時の形
const TIME = z.iso.datetime({ precision: 3 })

// タスクを足すときと直すときに、Claudeが渡すもの
const WRITTEN = {
  title: TEXT.describe('題名。何をするかが分かるように、「〜する」の形で書く'),
  memo: TEXT.nullable().describe(
    'やり方や理由を1〜3文で。Markdownで書ける。画面の一覧にそのまま出る。長い手順は body に書く。なければ null',
  ),
  body: TEXT.nullable().describe(
    '細かい手順や、調べたこと。Markdownで書き、長くてよい。一覧には出ない。なければ null',
  ),
  dueOn: DAY.nullable().describe(
    '期限(日本の日付)。本人が言った日か、元のお知らせにある日だけを入れ、Claudeが推測で決めない。なければ null',
  ),
  needsMac: z
    .boolean()
    .describe('Macを開かないとできないことなら true。iPhoneだけでできるなら false'),
}

// タスクを読み書きするツールを、コネクタに足す
export const registerTaskTools = (connector: McpServer): void => {
  // registerTool は、渡した connector を書き換える形しかないので、つながずに順に呼ぶ
  connector.registerTool(
    'add_task',
    {
      title: 'タスクを足す',
      description:
        '本人が1人でするタスクを1つ足す。Claudeと一緒に進めるタスクは、ここではなくClaude Duetのタスクに置く。同じ題名のタスクがまだ残っていれば足さず、added: false と前のタスクを返す。終わったものと同じ題名なら足せる。',
      inputSchema: z.object({
        ...WRITTEN,
        addedAt: TIME.optional().describe(
          'Notionから移すときだけ、Notionの作成日時を渡す。例: 2026-12-20T13:05:40.000Z。省くと、今になる',
        ),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      addTask(env.DB, {
        id: newTaskId(),
        addedAt: new Date().toISOString(),
        finishedAt: null,
        // addedAt が渡されていれば、上の「今」と入れ替わる
        ...written,
      }).then(answer),
  )

  connector.registerTool(
    'list_tasks',
    {
      title: 'タスクの一覧を読む',
      description:
        '本人が1人でするタスクを、メモも含めて読む。本文は長いので入らず、hasBody が true なら必要な場合のみ read_task で読む。残っているタスクは、期限が近い順で、期限のないものはそのあとに、足したのが新しい順。終わったタスクは、終わらせたのが新しい順。hasMore が true なら、続きがある。',
      inputSchema: z.object({
        state: z.enum(['残っている', '終わった']).default('残っている'),
        onlyNeedsMac: z
          .boolean()
          .default(false)
          .describe('true なら、Macを開かないとできないものだけ'),
        limit: z.int().min(1).max(100).default(50),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) => listTasks(env.DB, asked, asked.limit).then(answer),
  )

  connector.registerTool(
    'read_task',
    {
      title: 'タスクを1つ読む',
      description:
        'タスクを1つ、本文も含めて全部読む。本人が手順や中身を聞いたとき、本文を直すときのように、本文が必要な場合だけ使う。一覧を読むたびには呼ばない。',
      inputSchema: z.object({ id: TASK_ID }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      toTaskId(asked.id)
        .asyncAndThen((id) => findTask(env.DB, id))
        .map(answer)
        .unwrapOrElse(() => refuse(`${asked.id} のタスクはありません`)),
  )

  connector.registerTool(
    'finish_task',
    {
      title: 'タスクを終わらせる',
      description:
        '本人が終わらせたと言ったタスクを、終わったことにする。もう終わっていれば、前の日時のまま返す。本人が画面でチェックを付けたときは、呼ばなくてよい。',
      inputSchema: z.object({
        id: TASK_ID,
        finishedAt: TIME.optional().describe(
          '今ではないときに終わらせていた場合だけ渡す。例: 2026-12-24T22:38:31.000Z。省くと、今になる',
        ),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toTaskId(asked.id)
        .asyncAndThen((id) => finishTask(env.DB, id, asked.finishedAt ?? new Date().toISOString()))
        .map(answer)
        .unwrapOrElse(() => refuse(`${asked.id} のタスクはありません`)),
  )

  connector.registerTool(
    'edit_task',
    {
      title: 'タスクを直す',
      description:
        'タスクの題名、メモ、本文、期限、Macが要るかを直す。直す項目だけを渡し、渡さなかった項目は変わらない。メモ、本文、期限は、null を渡すと消える。メモと本文は、全体が置き換わる。本文の1か所を直すときや、書き足すときは、edit_task_body を使う。登録日と、終わらせた日は直せない。',
      // どの項目も省けるようにする
      inputSchema: z.object({ id: TASK_ID, change: z.object(WRITTEN).partial() }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toTaskId(asked.id)
        .okOr('タスクがない')
        .asyncAndThen((id) =>
          editTask(env.DB, id, {
            title: toOverwriteOnly(asked.change.title),
            memo: toEdit(asked.change.memo),
            body: toEdit(asked.change.body),
            dueOn: toEdit(asked.change.dueOn),
            needsMac: toOverwriteOnly(asked.change.needsMac),
          }),
        )
        .match({
          ok: answer,
          タスクがない: () => refuse(`${asked.id} のタスクはありません`),
          同じ題名が残っている: () =>
            refuse(
              '同じ題名のタスクがほかに残っています。別の題名にするか、どちらかを終わらせてください',
            ),
        }),
  )

  connector.registerTool(
    'edit_task_body',
    {
      title: 'タスクの本文の一部を直す',
      description:
        'タスクの本文の1か所を、before から after に置き換える。ほかの所は一字も変わらない。先に read_task で今の本文を読む。書き足すときは、すぐ上の文章を before に、その文章と足す文章をつなげたものを after に入れる。本文が変わって、今のメモと合わなくなるときは、memo も一緒に渡す。本文がまだないタスクには、edit_task で本文を入れる。',
      inputSchema: z.object({
        id: TASK_ID,
        ...TEXT_CHANGE,
        memo: WRITTEN.memo
          .optional()
          .describe(
            'メモも直すときだけ渡す。メモは全体が置き換わる。省くと変わらず、null を渡すと消える',
          ),
      }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toTaskId(asked.id)
        .okOr('タスクがない')
        .asyncAndThen((id) => editTaskBody(env.DB, id, { ...asked, memo: toEdit(asked.memo) }))
        .match({
          ok: answer,
          タスクがない: () => refuse(`${asked.id} のタスクはありません`),
          直す所がない: () => refuse(noPlaceIn('本文', 'read_task')),
          直す所が2つ以上ある: () => refuse(manyPlacesIn('本文')),
        }),
  )
}
