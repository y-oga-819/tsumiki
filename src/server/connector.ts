import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { createArticle, FINDERS, GENRES, STATES } from '../domain/article'
import { addArticle, ALL, findArticle, listArticles } from './articles'

const answer = (value: object) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value) }],
})

const createConnector = () => {
  const connector = new McpServer({ name: 'tsumiki', version: '0.1.0' })

  connector.registerTool(
    'check_connection',
    {
      title: 'つながりを確かめる',
      description: 'tsumikiにつながるかを確かめる。記事や感想は、読みも書きもしない。',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => ({ content: [{ type: 'text', text: 'tsumikiにつながりました' }] }),
  )

  connector.registerTool(
    'add_article',
    {
      title: '記事を足す',
      description:
        '記事を「あとで読む」に1本足す。URLか題名が同じ記事がもうあれば足さず、added: false と、前の記事(感想と評価も)を返す。題名だけが同じときは、同じ記事かを本人に聞く。',
      inputSchema: z.object({
        url: z.url({ protocol: /^https?$/ }).describe('元の記事のURL'),
        title: z.string().trim().min(1).describe('元の記事の題名。変えない'),
        genre: z.enum(GENRES).nullable().describe('ジャンル。決められなければ null'),
        foundBy: z.enum(FINDERS).describe('見つけた人。本人がURLを送ったものは「自分」'),
        summary: z.string().trim().min(1).describe('1、2行の概要'),
        guide: z.string().trim().min(1).describe('読む前のガイド。Markdownで書く'),
        allowSameTitle: z
          .boolean()
          .default(false)
          .describe('題名は同じでも別の記事だと、本人が答えたときだけ true'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (asked) =>
      answer(
        await addArticle(
          env.DB,
          createArticle(crypto.randomUUID(), new Date(), asked),
          asked.allowSameTitle,
        ),
      ),
  )

  connector.registerTool(
    'list_articles',
    {
      title: '記事の一覧を読む',
      description:
        '条件に合う記事を、足したのが新しい順に読む。条件は全部に合うものだけを返し、書かなければ絞らない。感想とガイドは入らないので、read_article で読む。hasMore が true なら、続きがある。',
      inputSchema: z.object({
        state: z.enum([...STATES, ALL]).default(ALL),
        genre: z
          .enum([...GENRES, ALL])
          .default(ALL)
          .describe('ジャンル'),
        foundBy: z
          .enum([...FINDERS, ALL])
          .default(ALL)
          .describe('見つけた人'),
        limit: z.int().min(1).max(100).default(20),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (conditions) => answer(await listArticles(env.DB, conditions, conditions.limit)),
  )

  connector.registerTool(
    'read_article',
    {
      title: '記事を1本読む',
      description: '記事を1本、ガイド、本人の感想、評価も含めて全部読む。',
      inputSchema: z.object({ id: z.uuid().describe('list_articles や add_article が返した id') }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (asked) => {
      const article = await findArticle(env.DB, asked.id).value
      return article
        ? answer(article)
        : { ...answer({ error: `${asked.id} の記事はありません` }), isError: true }
    },
  )

  return connector
}

// 呼び出しごとに新しく作る。前の呼び出しのことを覚えておく必要がない
export const connector = createMcpHandler(createConnector)
