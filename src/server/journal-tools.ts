import type { McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import type { Day } from '../domain/article'
import { isSunday, toDay } from '../domain/day'
import { JOURNAL_KINDS, type JournalEntry } from '../domain/journal'
import { Option } from '../option'
import { journalPath } from '../view/journal-path'
import { answer, refuse } from './answer'
import { ALL } from './articles'
import { addJournalEntry, findJournalEntry, listJournal } from './journal'

const TEXT = z.string().trim().min(1)

// 日記や週報に、画面で開くURLを付ける。会話で話すときに、リンクにできる
const withPage =
  (site: string) =>
  <T extends Pick<JournalEntry, 'kind' | 'day'>>(entry: T) => ({
    page: `${site}${journalPath(entry)}`,
    ...entry,
  })

// 日記と週報を読み書きするツールを、コネクタに足す
export const registerJournalTools = (connector: McpServer, site: string): void => {
  // registerTool は、渡した connector を書き換える形しかないので、つながずに順に呼ぶ
  connector.registerTool(
    'add_journal_entry',
    {
      title: '日記か週報を足す',
      description:
        'Claudeが書いた日記か週報を1本足す。同じ日の日記か、同じ週の週報がもうあれば、書き換えずに、added: false と前の1本を返す。page は、本人が画面で読むURL。',
      inputSchema: z
        .object({
          kind: z.enum(JOURNAL_KINDS),
          day: z.iso
            .date()
            .describe(
              'ふり返った日(日本の日付)。書いている日ではない。週報は、その週の終わりの日曜日。例: 2027-01-03',
            ),
          title: TEXT.describe('題名'),
          headline: TEXT.describe('一覧で見せる、1、2文のひとこと'),
          body: TEXT.describe('本文。Markdownで書く。題名とひとことは含めない'),
        })
        .refine((written) => written.kind === '日記' || isSunday(written.day), {
          path: ['day'],
          message: '週報の日付は、その週の終わりの日曜日にしてください',
        }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      addJournalEntry(env.DB, {
        ...written,
        // 暦にある日付だと、上の z.iso.date() で確かめてある
        day: written.day as Day,
        writtenAt: new Date().toISOString(),
      }).then((result) => answer({ ...result, entry: withPage(site)(result.entry) })),
  )

  connector.registerTool(
    'list_journal',
    {
      title: '日記と週報の一覧を読む',
      description:
        '日記と週報を、日付の新しい順に読む。本文は入らないので、read_journal_entry で読む。hasMore が true なら、続きがある。page は、本人が画面で読むURL。',
      inputSchema: z.object({
        kind: z.enum([...JOURNAL_KINDS, ALL]).default(ALL),
        limit: z.int().min(1).max(100).default(20),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      listJournal(env.DB, asked.kind, asked.limit).then((found) =>
        answer({ ...found, entries: found.entries.map(withPage(site)) }),
      ),
  )

  connector.registerTool(
    'read_journal_entry',
    {
      title: '日記か週報を1本読む',
      description: '日記か週報を1本、本文も含めて全部読む。',
      inputSchema: z.object({
        kind: z.enum(JOURNAL_KINDS),
        day: z.iso.date().describe('ふり返った日。週報は、その週の終わりの日曜日'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      Option.chain(toDay(asked.day))
        .andThen((day) => findJournalEntry(env.DB, asked.kind, day))
        .andThen(withPage(site))
        .andThen(answer)
        .orElse(() => refuse(`${asked.day} の${asked.kind}はありません`)).value,
  )
}
