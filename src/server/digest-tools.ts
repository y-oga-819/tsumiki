import type { McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { GENRES } from '../domain/article'
import { createDigest, type Digest } from '../domain/digest'
import { newDigestId, toDigestId } from '../domain/digest-id'
import { option } from '../option'
import { answer, refuse } from './answer'
import { addDigest, editDigest, findDigest, listDigests, type EditRefusal } from './digests'

const TEXT = z.string().trim().min(1)

const DIGEST_ID = z.uuid().describe('list_digests や add_digest が返した id')

// Notionが返す日時の形
const TIME = z.iso.datetime({ precision: 3 })

// まとめを入れるときに、Claudeが渡す文章
const WRITTEN = {
  title: TEXT.describe('題名'),
  genre: z.enum(GENRES).nullable().describe('ジャンル。決められなければ null'),
  summary: TEXT.describe('1、2文の概要。どんなときに見返すかも書く'),
  body: TEXT.describe('本文。Markdownで書く。題名と概要は含めない'),
  claudePage: z
    .url({ protocol: /^https$/, hostname: /^claude\.ai$/ })
    .nullable()
    .describe('図を動かして読める、claude.aiのページのURL。文章だけのまとめは null'),
}

// まとめに、画面で開くURLを付ける。会話で話すときに、リンクにできる
const withPage =
  (site: string) =>
  <T extends Pick<Digest, 'id'>>(digest: T) => ({
    page: `${site}/digests/${digest.id}`,
    ...digest,
  })

// 直せなかったときに、次に何をすればよいかをClaudeに伝える
const EDIT_REFUSALS: Record<EditRefusal, string> = {
  まとめがない: 'この id のまとめはありません',
  直す所がない: 'before が本文にありません。read_digest で今の本文を読み、そのまま写してください',
  直す所が2つ以上ある:
    'before が本文に2か所以上あります。前後の文章も含めて、1か所に決めてください',
}

// まとめを読み書きするツールを、コネクタに足す
export const registerDigestTools = (connector: McpServer, site: string) => {
  // registerTool は、渡した connector を書き換える形しかないので、つながずに順に呼ぶ
  connector.registerTool(
    'add_digest',
    {
      title: 'まとめを足す',
      description:
        '1つのテーマについてClaudeが整理したまとめを、1本足す。題名かClaudeのページが同じまとめがもうあれば足さず、added: false と前のまとめを返す。page は、本人が画面で読むURL。',
      inputSchema: z.object(WRITTEN),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      addDigest(env.DB, createDigest(newDigestId(), new Date(), written)).then((result) =>
        answer({ ...result, digest: withPage(site)(result.digest) }),
      ),
  )

  connector.registerTool(
    'import_digest',
    {
      title: 'Notionのまとめを移す',
      description:
        'Notionにあるまとめを1本、作った日と直した日を変えずに移す。引っ越しだけに使い、新しいまとめは add_digest で足す。題名かClaudeのページが同じまとめがもうあれば移さず、added: false と前のまとめを返す。',
      inputSchema: z.object({
        ...WRITTEN,
        createdAt: TIME.describe('Notionの作成日時。例: 2026-12-20T13:05:40.000Z'),
        updatedAt: TIME.describe('Notionの最終更新日時'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (moved) =>
      addDigest(env.DB, { id: newDigestId(), ...moved }).then((result) =>
        answer({ ...result, digest: withPage(site)(result.digest) }),
      ),
  )

  connector.registerTool(
    'edit_digest',
    {
      title: 'まとめの一部を直す',
      description:
        'まとめの本文の1か所を、before から after に置き換える。ほかの所は一字も変わらない。先に read_digest で今の本文を読む。書き足すときは、すぐ上の文章を before に、その文章と足す文章をつなげたものを after に入れる。題名と概要は直せない。',
      inputSchema: z.object({
        id: DIGEST_ID,
        before: z
          .string()
          .regex(/\S/)
          .describe('今の本文から写した文章。本文の中で1か所に決まる長さにする'),
        after: z
          .string()
          .regex(/\S/)
          .describe(
            '置き換えたあとの文章。消すときは、消す文章の前後も before に入れ、残す文章だけを渡す',
          ),
      }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      option(toDigestId(asked.id))
        .andThen((id) => editDigest(env.DB, id, asked, new Date()))
        .andThen((edited) =>
          edited.ok
            ? // 本文は長いので返さない
              answer(
                withPage(site)({
                  id: edited.value.id,
                  title: edited.value.title,
                  updatedAt: edited.value.updatedAt,
                }),
              )
            : refuse(EDIT_REFUSALS[edited.reason]),
        )
        .orElse(() => refuse(EDIT_REFUSALS['まとめがない'])).value,
  )

  connector.registerTool(
    'list_digests',
    {
      title: 'まとめの一覧を読む',
      description:
        'まとめを、最後に直したのが新しい順に読む。本文は入らないので、read_digest で読む。hasMore が true なら、続きがある。page は、本人が画面で読むURL。claudePage は、図を動かして読めるClaudeのページ。',
      inputSchema: z.object({ limit: z.int().min(1).max(100).default(20) }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      listDigests(env.DB, asked.limit).then((found) =>
        answer({ ...found, digests: found.digests.map(withPage(site)) }),
      ),
  )

  connector.registerTool(
    'read_digest',
    {
      title: 'まとめを1本読む',
      description: 'まとめを1本、本文も含めて全部読む。',
      inputSchema: z.object({ id: DIGEST_ID }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      option(toDigestId(asked.id))
        .andThen((id) => findDigest(env.DB, id))
        .andThen(withPage(site))
        .andThen(answer)
        .orElse(() => refuse(`${asked.id} のまとめはありません`)).value,
  )
}
