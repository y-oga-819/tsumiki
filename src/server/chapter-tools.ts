import type { McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { toBookId } from '../domain/book-id'
import { Option } from '../option'
import { answer, refuse } from './answer'
import { AS_WRITTEN, BOOK_ID, CHAPTER_SUMMARY, DAY, TEXT, withPage } from './book-tools'
import { addChapterThoughts, writeChapterSummary } from './chapters'

// どの章に書くか
const PLACE = {
  id: BOOK_ID,
  chapter: z.object({
    position: z
      .int()
      .min(1)
      .describe('章の番号。read_book が返す position。「第3章」が4番目のこともある'),
    title: TEXT.describe('章の題名。read_book が返すものを、そのまま写す'),
  }),
}

const NO_CHAPTER =
  'この番号と題名の章はありません。read_book で、章の番号と題名を確かめてください。章が1つもない本には、先に add_chapters で目次を足してください'

// 本の章に書くツールを、コネクタに足す
export const registerChapterTools = (connector: McpServer, site: string): void => {
  // registerTool は、渡した connector を書き換える形しかないので、つながずに順に呼ぶ
  connector.registerTool(
    'add_chapter_thoughts',
    {
      title: '章の感想を書く',
      description:
        '章を読んだ本人の感想、読み終えた日、読んだページを書き、本を「読んでいる」にする。感想がなく、読み終えたことだけを書くときにも使う。前の感想があれば、消さずに下に足す。null を渡した項目は、前のまま変わらない。書いたあとの章を返すので、本人の言葉が変わっていないかを確かめる。1冊を読み終えた感想は、ここには書かない。',
      inputSchema: z.object({
        ...PLACE,
        thoughts: AS_WRITTEN.nullable().describe(
          '今届いた分の、本人の感想。一字も変えずに渡す。前に書いた分は含めない。感想がなければ null',
        ),
        readOn: DAY.nullable().describe(
          '章を読み終えた日(日本の日付)。まだ途中か、いつか分からなければ null',
        ),
        pages: TEXT.nullable().describe('読んだページ。例: 39〜48。分からなければ null'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      Option.chain(toBookId(written.id))
        .andThen((id) => addChapterThoughts(env.DB, id, written))
        .andThen(withPage(site))
        .andThen(answer)
        .orElse(() => refuse(NO_CHAPTER)).value,
  )

  connector.registerTool(
    'write_chapter_summary',
    {
      title: '章の要約を書く',
      description:
        'Claudeが作った章の要約を書く。前の要約があれば、置き換わる。本人の感想と、本の状態には触らない。要約は、本人が開くまで画面では閉じている。',
      inputSchema: z.object({ ...PLACE, summary: CHAPTER_SUMMARY }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      Option.chain(toBookId(written.id))
        .andThen((id) => writeChapterSummary(env.DB, id, written))
        .andThen(withPage(site))
        .andThen(answer)
        .orElse(() => refuse(NO_CHAPTER)).value,
  )
}
