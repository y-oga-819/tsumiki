import type { McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { createArticleFromX } from '../domain/article'
import { newArticleId } from '../domain/article-id'
import { answer } from './answer'
import { AS_WRITTEN, DAY, TEXT } from './book-tools'
import { importXPosts } from './x-posts'

const POST = z.object({
  url: z.url({ protocol: /^https?$/ }).describe('紹介した記事のURL'),
  title: TEXT.describe('記事の題名。変えない'),
  postedOn: DAY.describe('Xに投稿した日(日本の日付)'),
  comment: AS_WRITTEN.nullable().describe(
    '投稿に添えた本人のひとこと。改行も含めて、一字も変えずに渡す。リンクだけの投稿なら null',
  ),
})

// Xで紹介した記事を移すツールを、コネクタに足す
export const registerXPostTools = (connector: McpServer, site: string): void => {
  connector.registerTool(
    'import_x_posts',
    {
      title: 'Xで紹介した記事を移す',
      description:
        'Xで紹介した記事を、投稿した日を登録日にして、まとめて「あとで読む」に入れる。引っ越しだけに使う。同じURLの記事がもうあれば、足さずに、投稿した日とひとことだけを付け、marked に返す。もう付いていれば何も変えず、unchanged に数えるので、途中で止まったら、同じものをもう1度渡してよい。題名だけが同じ記事がもうあれば、入れずに sameTitle に返す。同じ記事なら、known の url を使って渡し直す。',
      inputSchema: z.object({
        posts: z.array(POST).min(1).max(50),
        allowSameTitle: z
          .boolean()
          .default(false)
          .describe('題名は同じでも別の記事だと、確かめたときだけ true'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (moved) =>
      importXPosts(
        env.DB,
        moved.posts.map((post) => createArticleFromX(newArticleId(), post)),
        moved.allowSameTitle,
      ).then((result) =>
        answer({
          ...result,
          marked: result.marked.map((known) => ({
            page: `${site}/articles/${known.id}`,
            ...known,
          })),
        }),
      ),
  )
}
