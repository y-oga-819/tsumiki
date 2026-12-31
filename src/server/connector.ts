import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { FIELDS, FINDERS } from '../shelf/article'
import { addToReadLater } from './articles'

const answer = (value: object) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value) }],
})

const createConnector = () => {
  const connector = new McpServer({ name: 'tsumiki', version: '0.1.0' })

  connector.registerTool(
    'check_connection',
    {
      title: 'つながりを確かめる',
      description: '本棚「tsumiki」につながるかを確かめる。記事や感想は、読みも書きもしない。',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => ({ content: [{ type: 'text', text: 'tsumikiにつながりました' }] }),
  )

  connector.registerTool(
    'add_article',
    {
      title: '記事を足す',
      description:
        '記事を「あとで読む」に1本足す。同じ記事がもうあれば足さず、added: false と、前の記事(感想と評価も)を返す。',
      inputSchema: z.object({
        url: z.url({ protocol: /^https?$/ }).describe('元の記事のURL'),
        title: z.string().trim().min(1).describe('元の記事の題名。変えない'),
        field: z.enum(FIELDS).nullable().describe('分野。決められなければ null'),
        foundBy: z.enum(FINDERS).describe('見つけた人。本人がURLを送ったものは「自分」'),
        summary: z.string().trim().min(1).describe('1、2行の概要'),
        guide: z.string().trim().min(1).describe('読む前のガイド。Markdownで書く'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (article) => answer(await addToReadLater(env.SHELF, article, new Date())),
  )

  return connector
}

// 呼び出しごとに新しく作る。前の呼び出しのことを覚えておく必要がない
export const connector = createMcpHandler(createConnector)
